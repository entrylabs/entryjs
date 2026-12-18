'use strict';

import { GEHelper } from '../../graphicEngine/GEHelper';
import { GEDragHelper } from '../../graphicEngine/GEDragHelper';
import CloudVariable from '../../extensions/CloudVariable';
import BinPacking from '../../util/binPacking';
import ViewBatch from '../../playground/viewBatch';

const VariableBP = new BinPacking(460, 250);
/*
 * 예전에는 lodash throttle(wait 없음 = 0)로 감쌌다. wait 가 0 이면 throttle 은 매 호출을
 * 그 자리에서 같은 인자로 실행하고, trailing 타이머는 실행할 인자가 남지 않아 아무것도 하지 않는다.
 * 그래서 동작은 직접 호출과 같고, 호출마다 setTimeout/clearTimeout 만 더 들었다
 * (변수 값을 자주 바꾸는 작품에서 tick 의 약 3%).
 */
const bpReplace = VariableBP.replace.bind(VariableBP);

/*
 * 변수 표시창 좌표 허용 범위.
 * Number.MAX_VALUE 같은 극단값이 좌표로 저장된 프로젝트의 경우 스테이지 스케일과 곱해질 때
 * Infinity 로 오버플로되고, easeljs 히트테스트의 setTransform 이 non-finite 인자로 무시되어
 * 마우스 커서가 항상 변수 뷰에 걸리는 문제가 있었음.
 * 표시창을 화면 밖으로 숨기는 용도는 이 범위로 충분하다.
 */
const COORDINATE_LIMIT = 10000;

/*
 * 변수 값이 바뀔 때마다 updateView → getRealWidth/getRealHeight 가 불리고, createjs Text 는 그때마다
 * canvas measureText 로 글자 폭을 잰다. 숨겨진 변수도 똑같이 재므로, 변수를 많이 바꾸는 작품에서는
 * 이 측정이 tick 의 큰 부분을 차지했다.
 *
 * 측정 결과는 text·font·textAlign·textBaseline·lineHeight·lineWidth·maxHeight 로만 정해지고,
 * 웹 폰트 로딩이 끝나 결과가 바뀌는 일은 별도 task 로 일어난다. 그래서 같은 동기 구간(마이크로태스크가 돌기 전) 안에서는
 * 입력이 같으면 다시 재도 같은 값이 나온다. 그 구간 안에서만 결과를 재사용하고,
 * 구간이 끝나면(마이크로태스크) 세대를 올려 모두 버린다.
 * createjs.Text 가 아닌 경우(WebGL 의 PIXIText 는 updateText 부작용이 있음)는 예전 그대로 잰다.
 */
let measureEpoch = 0;
let measureEpochPending = false;
const advanceMeasureEpoch = () => {
    measureEpochPending = false;
    measureEpoch++;
};
function currentMeasureEpoch() {
    if (!measureEpochPending) {
        measureEpochPending = true;
        Promise.resolve().then(advanceMeasureEpoch);
    }
    return measureEpoch;
}
function isPlainCreatejsText(textView) {
    return (
        typeof createjs !== 'undefined' &&
        createjs.Text &&
        textView != null &&
        textView.constructor === createjs.Text
    );
}
function readMeasureCache(cache, textView, epoch) {
    return (
        cache !== undefined &&
        cache.epoch === epoch &&
        cache.text === textView.text &&
        cache.font === textView.font &&
        cache.textAlign === textView.textAlign &&
        cache.textBaseline === textView.textBaseline &&
        cache.lineHeight === textView.lineHeight &&
        cache.lineWidth === textView.lineWidth &&
        cache.maxHeight === textView.maxHeight
    );
}
function writeMeasureCache(textView, epoch, value) {
    return {
        epoch,
        text: textView.text,
        font: textView.font,
        textAlign: textView.textAlign,
        textBaseline: textView.textBaseline,
        lineHeight: textView.lineHeight,
        lineWidth: textView.lineWidth,
        maxHeight: textView.maxHeight,
        value,
    };
}

/**
 * 기본 변수블록 객체
 * @param {Object} variable variableMetadata
 */
class Variable {
    get RECT_RADIUS() {
        return 7;
    }

    get GL_VAR_POS() {
        return {
            VALUE_Y: -8.5,
            LABEL_Y: -9.5,
        };
    }

    get GL_LIST_POS() {
        return {
            INDEX_Y: 5,
            VALUE_Y: 6,
        };
    }

    constructor(variable) {
        Entry.assert(typeof variable.name === 'string', 'Variable name must be given');
        /** @type {string} */
        this.name_ = variable.name;
        /** @type {string} */
        this.id_ = variable.id ? variable.id : Entry.generateHash();
        this.type = variable.variableType || 'variable';
        /** @type {entry object.id} */
        this.object_ = variable.object || null;
        /** @type {boolean} */
        this.isCloud_ = variable.isCloud || false;
        this.isRealTime_ = variable.isRealTime || false;
        this.cloudDate = variable.cloudDate || false;
        this.cloudVariable = CloudVariable.getInstance();

        this._nameWidth = null;
        this._valueWidth = null;

        /** @type {number||string} */
        const parsedValue = Entry.parseNumber(variable.value);
        if (typeof parsedValue === 'number') {
            this.value_ = parsedValue;
        } else if (!variable.value) {
            this.value_ = 0;
        } else {
            this.value_ = variable.value;
        }

        if (!variable.isClone) {
            /** @type {boolean} */
            this.visible_ =
                variable.visible || typeof variable.visible === 'boolean' ? variable.visible : true;
            /** @type {number} */
            this.x_ = variable.x ? Variable.sanitizeCoordinate(variable.x) : null;
            /** @type {number} */
            this.y_ = variable.y ? Variable.sanitizeCoordinate(variable.y) : null;
            const fontFamily = EntryStatic.fontFamily || "NanumGothic, 'Nanum Gothic'";
            this.BORDER = 6;
            this.FONT = `10pt ${fontFamily}`;
            this.VALUE_FONT = `9pt ${fontFamily}`;
        }

        // 복제본 변수는 화면(view_)이 없어 updateView 가 아무 일도 하지 않고, 복제본을 지울 때 remove 도
        // 부르지 않는다. 구독하면 복제본이 사라진 뒤에도 리스너가 남으므로 원본 변수만 구독한다.
        if (!variable.isClone) {
            this._updateViewListener = this.updateView.bind(this);
            Entry.addEventListener('workspaceChangeMode', this._updateViewListener);
        }
    }

    /**
     * Generate variable view on canvas
     * @param {number} variableIndex index of this variable for render position
     */
    generateView(variableIndex) {
        const type = this.type;
        if (type === 'variable' || type === 'timer' || type === 'answer' || type === 'stt') {
            this.view_ = GEHelper.newContainer();
            this.rect_ = GEHelper.newGraphic();
            this.view_.addChild(this.rect_);
            this.view_.variable = this;
            this.view_.visible = this.visible_;
            this.view_.mouseEnabled = true;
            GEDragHelper.handleDrag(this.view_);

            // Stage 의 변수박스를 만든다.
            this.wrapper_ = GEHelper.newGraphic();
            this.view_.addChild(this.wrapper_);
            this.textView_ = GEHelper.textHelper.newText(
                'asdf',
                this.FONT,
                '#000000',
                'alphabetic'
            );
            this.textView_.x = 4;
            if (GEHelper.isWebGL) {
                this.textView_.y = this.GL_VAR_POS.LABEL_Y;
            } else {
                this.textView_.y = 2.5;
            }
            this.view_.addChild(this.textView_);
            this.valueView_ = GEHelper.textHelper.newText(
                'asdf',
                this.VALUE_FONT,
                '#ffffff',
                'alphabetic'
            );
            const variableLength = Entry.variableContainer.variables_.length;

            const { x, y } = VariableBP.add(
                this.id_,
                this.x_,
                this.y_,
                this.getRealWidth(),
                this.getRealHeight()
            );

            if (this.getX() && this.getY()) {
                this.setX(this.getX());
                this.setY(this.getY());
            } else {
                //TODO
                // console.log(10 - 240 + Math.floor((variableLength % 66) / 11) * 80, x);
                // console.log(
                //     variableIndex * 28 + 20 - 135 - Math.floor(variableLength / 11) * 264,
                //     y
                // );
                this.setX(x - 230);
                this.setY(y - 105);
                // this.setX(10 - 240 + Math.floor((variableLength % 66) / 11) * 80);
                // this.setY(variableIndex * 28 + 20 - 135 - Math.floor(variableLength / 11) * 264);
            }

            this.view_.addChild(this.valueView_);
            if (Entry.type === 'workspace') {
                this.view_.cursor = 'move';
            }
            this.view_.on(GEDragHelper.types.DOWN, function (evt) {
                if (Entry.type !== 'workspace') {
                    return;
                }
                this.offset = {
                    x: this.x - (evt.stageX * 0.75 - 240),
                    y: this.y - (evt.stageY * 0.75 - 135),
                };
            });

            this.view_.on(GEDragHelper.types.MOVE, function (evt) {
                if (Entry.type !== 'workspace') {
                    return;
                }
                this.variable.setX(evt.stageX * 0.75 - 240 + this.offset.x);
                this.variable.setY(evt.stageY * 0.75 - 135 + this.offset.y);
                this.variable.updateView();
            });
        }

        this.setVisible(this.isVisible());
        Entry.stage.loadVariable(this);
    }

    /**
     * this.view_ 를 수정 후, 엔트리에 새로 그리기 요청을 한다.
     * generateView 혹은 updateView 가 이상하게 그려진다면, 혹시 variableType 이 잘못되었는지 확인.
     */
    updateView() {
        if (!this.view_) {
            return;
        }

        if (this.isVisible()) {
            this._adjustSingleViewPosition();
            const oldContent = this.textView_.text;
            let newContent;
            if (this.object_) {
                const obj = Entry.container.getObject(this.object_);
                if (obj) {
                    newContent = `${obj.name}:${this.getName()}`;
                } else {
                    newContent = this.getName();
                }
            } else {
                newContent = this.getName();
            }

            if (oldContent !== newContent) {
                this.textView_.text = newContent;
                this._nameWidth = null;
            }

            if (this.isNumber()) {
                if (this.value_[0] !== 0 && Entry.isInteger(this.value_)) {
                    this.valueView_.text = `${this.getValue()}`;
                } else {
                    this.valueView_.text = Number(this.getValue()).toFixed(2).replace('.00', '');
                }
            } else {
                this.valueView_.text = this.getValue();
            }

            if (this._nameWidth === null) {
                this._nameWidth = this.textView_.getMeasuredWidth();
            }
            this._adjustSingleValueViewPosition();

            // INFO: Number체크는 slide 일때만 하도록 처리 기본 문자로 처리함(#4876)

            if (this._valueWidth === null) {
                this._valueWidth = this.valueView_.getMeasuredWidth();
            }
            const colorSet = EntryStatic.colorSet.canvas || {};
            this._adjustSingleViewBox(colorSet.variable || '#4f80ff');
        }

        bpReplace(this.id_, this.x_, this.y_, this.getRealWidth(), this.getRealHeight());
        Entry.requestUpdate = true;
    }

    /**
     * stage 내 변수 / 타이머 / 대답 뷰의 크기와 위치를 조정한다.
     * wrapper 의 이미지는 동일하다.
     * rr(RectRadius) 의 인자는 각각 x, y, width, height, radius
     * @param {string} boxFillAndStrokeColor
     * @protected
     */
    _adjustSingleViewBox(boxFillAndStrokeColor) {
        // TODO slider updateView 만 rect_.graphics 를 따로 씀. rr 인자 constants 로 묶을 것.
        const colorSet = EntryStatic.colorSet.canvas || {};
        this.rect_.graphics
            .clear()
            .f('#ffffff')
            .ss(1, 2, 0)
            .s(colorSet.border || '#aac5d5')
            .rr(0, -14, this._nameWidth + this._valueWidth + 35, 24, 4);
        this.wrapper_.graphics
            .clear()
            .f(boxFillAndStrokeColor)
            .ss(1, 2, 0)
            .s(boxFillAndStrokeColor)
            .rr(this._nameWidth + 14, -10, this._valueWidth + 15, 16, this.RECT_RADIUS);
    }

    _adjustSingleViewPosition() {
        this.view_.x = this.getX();
        this.view_.y = this.getY();
    }

    _adjustSingleValueViewPosition() {
        this.valueView_.x = this._nameWidth + 21;
        if (GEHelper.isWebGL) {
            this.valueView_.y = this.GL_VAR_POS.VALUE_Y;
        } else {
            this.valueView_.y = 1.5;
        }
    }

    /**
     * Variable name getter
     * @return {string}
     */
    getName() {
        return this.name_;
    }

    /**
     * Variable name setter
     * @param {!string} variableName
     */
    setName(variableName) {
        Entry.assert(typeof variableName === 'string', 'Variable name must be string');
        this.name_ = variableName;
        this._nameWidth = null;
        this.updateView();
        Entry.requestUpdateTwice = true;
    }

    /**
     * Variable id getter
     * @return {string}
     */
    getId() {
        return this.id_;
    }

    setId(id) {
        this.id_ = id;
    }

    /**
     * Variable value getter
     * @return {number}
     */
    getValue() {
        if (!this.isRealTime_) {
            return this.value_;
        } else {
            const { value } =
                this.cloudVariable.get({
                    variableType: this.type,
                    id: this.id_,
                }) || {};
            return value || this.value_;
        }
    }

    /**
     * Verify value is number
     * @return {boolean}
     */
    isNumber() {
        return Entry.Utils.isNumber(this.value_);
    }

    /**
     * Variable value setter
     * @param {!string} variableValue
     */
    setValue(value) {
        if (!this.isRealTime_) {
            this.value_ = value;
            this._valueWidth = null;
            // 실행 중이면 화면 갱신은 프레임 끝에 한 번만 한다(viewBatch.js)
            ViewBatch.defer(this) || this.updateView();
            Entry.requestUpdateTwice = true;
        } else {
            return new Promise(async (resolve, reject) => {
                try {
                    await this.cloudVariable.set(
                        {
                            variableType: this.type,
                            id: this.id_,
                        },
                        value
                    );
                    this.value_ = value;
                    this._valueWidth = null;
                    this.updateView();
                    Entry.requestUpdateTwice = true;
                    resolve();
                } catch (e) {
                    reject(e);
                }
            });
        }
    }

    /**
     * Variable visible state getter
     * @return {boolean}
     */
    isVisible() {
        return this.visible_;
    }

    /**
     * Variable visible state setter
     * @param {!boolean} visibleState
     */
    setVisible(visibleState) {
        Entry.assert(typeof visibleState === 'boolean', 'Variable visible state must be boolean');
        if (this.visible_ === visibleState) {
            return;
        }
        this.view_.visible = visibleState;
        this.visible_ = visibleState;
        this.updateView();
    }

    /**
     * 좌표값을 유한한 허용 범위로 보정한다.
     * 숫자가 아니거나 NaN 이면 0, 범위를 벗어나면 ±COORDINATE_LIMIT 로 clamp.
     * @param {number} value
     * @return {number}
     */
    static sanitizeCoordinate(value) {
        const num = Number(value);
        if (!Number.isFinite(num)) {
            return 0;
        }
        return Entry.adjustValueWithMaxMin(num, -COORDINATE_LIMIT, COORDINATE_LIMIT);
    }

    /**
     * X coordinate setter
     * @param {number} x
     */
    setX(x) {
        /** @type {number} */
        this.x_ = Variable.sanitizeCoordinate(x);
        this.updateView();
    }

    /**
     * X coordinate getter
     * @return {number}
     */
    getX() {
        return this.x_;
    }

    /**
     * Y coordinate setter
     * @param {number} y
     */
    setY(y) {
        /** @type {number} */
        this.y_ = Variable.sanitizeCoordinate(y);
        this.updateView();
    }

    /**
     * Y coordinate getter
     * @return {number}
     */
    getY() {
        return this.y_;
    }

    /**
     * width setter
     * @param {number} width
     */
    setWidth(width) {
        /** @type {number} */
        this.width_ = width < 100 ? 100 : width;
        this.updateView();
    }

    /**
     * width getter
     * @return {number}
     */
    getWidth() {
        return this.width_;
    }

    getRealWidth() {
        const textView = this.textView_;
        if (isPlainCreatejsText(textView)) {
            // createjs Text.getMeasuredWidth 는 인자를 쓰지 않고 this.text 를 잰다.
            // 예전 식(같은 값을 두 번 잰 합 + 40)을 그대로 따른다.
            const epoch = currentMeasureEpoch();
            if (!readMeasureCache(this._realWidthCache, textView, epoch)) {
                const measured = textView.getMeasuredWidth();
                this._realWidthCache = writeMeasureCache(
                    textView,
                    epoch,
                    Math.ceil(measured + measured + 40)
                );
            }
            return this._realWidthCache.value;
        }
        return Math.ceil(
            this.textView_.getMeasuredWidth(this.name_) +
                this.textView_.getMeasuredWidth(this.getValue()) +
                40
        );
    }

    /**
     * height setter
     * @param {number} height
     */
    setHeight(height) {
        /** @type {number} */
        this.height_ = height < 100 ? 100 : height;
        this.updateView();
    }

    /**
     * height getter
     * @return {number}
     */
    getHeight() {
        return this.height_;
    }

    getRealHeight() {
        const textView = this.textView_;
        if (isPlainCreatejsText(textView)) {
            const epoch = currentMeasureEpoch();
            if (!readMeasureCache(this._realHeightCache, textView, epoch)) {
                this._realHeightCache = writeMeasureCache(
                    textView,
                    epoch,
                    Math.ceil(textView.getMeasuredHeight() + 12)
                );
            }
            return this._realHeightCache.value;
        }
        return Math.ceil(this.textView_.getMeasuredHeight() + 12);
    }

    /**
     * save current state data to 'snapshot_'
     */
    takeSnapshot() {
        this.snapshot_ = this.toJSON();
    }

    /**
     * load snapshot to current variable
     */
    loadSnapshot() {
        this.snapshot_ && this.syncModel_(this.snapshot_);
        delete this.snapshot_;
    }

    /**
     * sync this model with parameter
     * @param {!entity model}variableModel
     * @protected
     */
    syncModel_(variableModel) {
        if (!this.isCloud_ && !this.isRealTime_) {
            this.setValue(variableModel.value);
        }

        this.setName(variableModel.name);
        this.setX(variableModel.x);
        this.setY(variableModel.y);
        this.setVisible(variableModel.visible);
        this.isCloud_ = variableModel.isCloud;
        this.isRealTime_ = variableModel.isRealTime;
        this.cloudDate = variableModel.cloudDate;
    }

    /**
     * convert this variable's data to JSON.
     * @return {JSON}
     */
    toJSON() {
        const json = {};
        json.name = this.name_;
        json.id = this.id_;
        json.visible = this.visible_;
        json.value = this.value_;
        json.variableType = this.type;
        json.isCloud = this.isCloud_;
        json.isRealTime = this.isRealTime_;
        json.cloudDate = this.cloudDate;
        json.object = this.object_;
        json.x = this.x_;
        json.y = this.y_;
        return json;
    }

    /**
     * Remove self
     */
    remove() {
        //this.parent.dialog = null;
        VariableBP.remove(this.id_);
        Entry.stage.removeVariable(this);
        if (this._updateViewListener) {
            Entry.removeEventListener('workspaceChangeMode', this._updateViewListener);
        }
    }

    /**
     * clone self
     */
    clone() {
        return Entry.Variable.create(Object.assign(this.toJSON(), { isClone: true }));
    }

    getType() {
        return this.type;
    }

    getMinValue() {
        return this.minValue_;
    }

    setMinValue(value) {
        this._valueWidth = null;

        const minValue = value || 0;
        this.minValue_ = minValue;
        if (this.value_ < minValue) {
            this.setValue(minValue);
        }
        this.isMinFloat = Entry.isFloat(this.minValue_);
        this.updateView();
    }

    getMaxValue() {
        return this.maxValue_;
    }

    setMaxValue(value) {
        this._valueWidth = null;

        const maxValue = value || 100;
        this.maxValue_ = maxValue;
        if (this.value_ > maxValue) {
            this.value_ = maxValue;
        }
        this.isMaxFloat = Entry.isFloat(this.maxValue_);
        this.updateView();
    }

    isFloatPoint() {
        return this.isMaxFloat || this.isMinFloat;
    }

    getCloudDate() {
        return this.cloudDate;
    }

    setCloudDate(cloudDate) {
        this.cloudDate = cloudDate;
    }

    getArray() {
        return this.array_;
    }

    setArray(array) {
        this.array_ = array;
        this.updateView();
        Entry.requestUpdateTwice = true;
    }
}

// Entry.Variable = Variable;
// add export
export default Variable;
