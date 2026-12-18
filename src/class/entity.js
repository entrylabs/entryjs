/**
 * @fileoverview entity object is class for entry object canvas view.
 */

'use strict';

import { GEHelper } from '../graphicEngine/GEHelper';
import { GEDragHelper } from '../graphicEngine/GEDragHelper';
import textBox from './entity/text_box';
import effect from './entity/effect';
import brush from './entity/brush';
import { cacheWithSharedFilters } from '../graphicEngine/sharedFilterCache';

/**
 * Construct entity class
 * @param {!Entry.EntryObject} object
 * @constructor
 */
class EntityObject {
    constructor(object) {
        /** @type {!string} */
        this.parent = object;
        this.type = object.objectType;
        /** @type {Array<xml script>} */
        this.flip = false;
        this.collision = Entry.Utils.COLLISION.NONE;
        this.id = Entry.generateHash();
        this.removed = false;
        this.stamps = [];
        this.shapes = [];
        this.paintShapes = [];
        this._rndPosX = 0;
        this._rndPosY = 0;
        this.scaleOriginX = 0;
        this.scaleOriginY = 0;
        this.voice = { speed: 0, pitch: 0, speaker: 'kyuri', volume: 1 };
        this.defaultLog = {
            textEffect: {},
        };

        if (this.type === 'sprite') {
            this._rndPosX = GEHelper.rndPosition();
            this._rndPosY = GEHelper.rndPosition();
            this.object = GEHelper.newEmptySprite();
            this.object.pixelPerfect = true;
            this._scaleAdaptor = GEHelper.newAScaleAdaptor(this.object);
            this.setInitialEffectValue();
        } else if (this.type === 'textBox') {
            this.object = GEHelper.newContainer();
            this._scaleAdaptor = GEHelper.newAScaleAdaptor(this.object);
            this.textObject = GEHelper.textHelper.newText(
                '',
                '20px Nanum Gothic',
                '',
                'middle',
                'center'
            );

            /*
             bgObject 가 transparent 인 경우에도 textObject 가 hit 처리되어서
             container on event 가 동작해버리는 이슈가 있었음. (issues/10463)
             textObject 를 정확히 그려진 부분만 interactive 하도록 플래그 수정
             */
            this.textObject.pixelPerfect = true;

            if (GEHelper.isWebGL) {
                this.textObject.anchor.set(0.5, 0.5);
            }
            this.bgObject = GEHelper.newGraphic();
            this.bgObject.graphics.beginFill('#ffffff').drawRect(0, 0, 100, 100);
            this.object.addChild(this.bgObject);
            this.object.addChild(this.textObject);

            this.fontType = 'Nanum Gothic';
            this.fontSize = 20;
            this.fontBold = false;
            this.fontItalic = false;
            this.underLine = false;
            this.strike = false;
        }

        this.object.entity = this;
        this.object.cursor = 'pointer';
        this.object.mouseEnabled = true;
        GEDragHelper.handleDrag(this.object);

        this.object.on(GEDragHelper.types.DOWN, function ({ stageX, stageY }) {
            const id = this.entity.parent.id;
            Entry.dispatchEvent('entityClick', this.entity);
            Entry.stage.isObjectClick = true;

            if (Entry.type !== 'minimize' && Entry.stage.isEntitySelectable()) {
                if (Entry.objectEditable) {
                    this.offset = {
                        x: -this.parent.x + this.entity.getX() - (stageX * 0.75 - 240),
                        y: -this.parent.y - this.entity.getY() - (stageY * 0.75 - 135),
                    };
                    this.cursor = 'move';
                    this.entity.initCommand();
                }
                Entry.container.selectObject(id);
            }
        });

        this.object.on(GEDragHelper.types.UP, function () {
            Entry.dispatchEvent('entityClickCanceled', this.entity);
            this.cursor = 'pointer';
            this.entity.checkCommand();
        });

        if (Entry.type !== 'minimize' && Entry.objectEditable) {
            this.object.on(GEDragHelper.types.MOVE, function ({ stageX, stageY }) {
                if (Entry.stage.isEntitySelectable()) {
                    const entity = this.entity;
                    if (entity.parent.getLock()) {
                        return;
                    }

                    if (this.offset) {
                        entity.setX(stageX * 0.75 - 240 + this.offset.x);
                        entity.setY(-(stageY * 0.75 - 135) - this.offset.y);
                    }
                    Entry.stage.updateObject();
                }
            });
        }
    }

    /**
     * Construct entity class
     * @param {?picture model} pictureModel
     * @param {?entity model} entityModel
     * @constructor
     */
    injectModel(pictureModel, entityModel) {
        const type = this.type;
        if (type === 'sprite') {
            this.setImage(pictureModel);
        } else if (type === 'textBox') {
            const parent = this.parent;
            entityModel.text = entityModel.text || parent.text || parent.name;
            this.setFont(entityModel.font);
            this.setBGColour(entityModel.bgColor);
            this.setColour(entityModel.colour);
            this.setUnderLine(entityModel.underLine);
            this.setStrike(entityModel.strike);
            this.setText(entityModel.text);
        }

        //entity
        if (entityModel) {
            this.syncModel_(entityModel);
        }
    }

    /**
     * sync this model with parameter
     * @param {!entity model} entityModel
     * @private
     */
    syncModel_({
        x,
        y,
        regX,
        regY,
        scaleX,
        scaleY,
        rotation,
        direction,
        lineBreak,
        width,
        height,
        text,
        textAlign,
        fontSize,
        visible,
    }) {
        this.setX(x);
        this.setY(y);
        this.setRegX(regX);
        this.setRegY(regY);
        this.setScaleX(scaleX);
        this.setScaleY(scaleY);
        this.scaleOriginX = scaleX;
        this.scaleOriginY = scaleY;
        this.setRotation(rotation);
        this.setDirection(direction, true);
        this.setLineBreak(lineBreak);
        this.setWidth(width);
        this.setHeight(height);
        this.setText(text);
        this.setTextAlign(textAlign);
        this.setFontSize(fontSize || this.getFontSize());
        this.setVisible(visible);
    }

    initCommand() {
        if (!Entry.engine.isState('stop')) {
            return;
        }

        this._entityModelBefore = this.toJSON();
    }

    checkCommand() {
        if (!Entry.engine.isState('stop')) {
            return;
        }

        const oldModel = this._entityModelBefore;
        delete this._entityModelBefore;
        const json = this.toJSON();

        if (_.isEqual(json, oldModel)) {
            return;
        }

        Entry.do('entitySetModel', this.parent.id, json, oldModel);
    }

    /**
     * for redo and undo
     * @param {!entity model} entityModel
     * @return {Entry.State} capture current state
     */
    setModel(entityModel) {
        this.syncModel_(entityModel);
        Entry.dispatchEvent('updateObject');
        Entry.stage.updateObject();
    }

    /**
     * X coordinate setter
     * @param {number} x
     */
    setX(x) {
        if (typeof x !== 'number') {
            return;
        }

        /** @type {number} */
        this.x = x;
        this.object.x = this.x + this._rndPosX;
        !this.isClone && this.parent.updateCoordinateView();
        this.updateDialog();
        Entry.requestUpdate = true;
    }

    /**
     * X coordinate getter
     * @return {number}
     */
    getX(toFixedValue) {
        if (toFixedValue) {
            return Entry.Utils.toFixed(this.x, toFixedValue);
        } else {
            return this.x;
        }
    }

    /**
     * Y coordinate setter
     * @param {number} y
     */
    setY(y) {
        if (typeof y !== 'number') {
            return;
        }

        /** @type {number} */
        this.y = y;
        this.object.y = -this.y + this._rndPosY;
        !this.isClone && this.parent.updateCoordinateView();
        this.updateDialog();
        Entry.requestUpdate = true;
    }

    /**
     * Y coordinate getter
     * @return {number}
     */
    getY(toFixedValue) {
        if (toFixedValue) {
            return Entry.Utils.toFixed(this.y, toFixedValue);
        } else {
            return this.y;
        }
    }

    /**
     * direction getter
     * @return {number}
     */
    getDirection(toFixedValue) {
        if (toFixedValue) {
            return Entry.Utils.toFixed(this.direction, toFixedValue);
        } else {
            return this.direction;
        }
    }

    /**
     * direction setter
     * @param {number} direction
     * @param {boolean} flippable
     */
    setDirection(dir = 0, flippable) {
        const direction = dir.mod(360);
        const parent = this.parent;

        if (parent.getRotateMethod() === 'vertical' && !flippable) {
            const previousIsRight = this.direction >= 0 && this.direction < 180;
            const afterIsRight = direction >= 0 && direction < 180;
            if (previousIsRight != afterIsRight) {
                this.setScaleX(-this.getScaleX());
                Entry.stage.updateObject();
                this.flip = !this.flip;
            }
        }
        /** @type {number} */
        this.direction = direction;
        this.object.direction = this.direction * GEHelper.rotateWrite;
        !this.isClone && parent.updateRotationView();
        Entry.dispatchEvent('updateObject');
        Entry.requestUpdate = true;
    }

    /**
     * rotation setter
     * @param {number} rotation
     * */
    setRotation(rotation) {
        /** @type {number} */
        if (this.parent.getRotateMethod() !== 'free') {
            rotation = 0;
        }

        this.rotation = rotation.mod(360);
        this.object.rotation = this.rotation * GEHelper.rotateWrite;
        this.updateDialog();
        !this.isClone && this.parent.updateRotationView();
        Entry.dispatchEvent('updateObject');
        Entry.requestUpdate = true;
    }

    /**
     * rotation getter
     * @return {number}
     */
    getRotation(toFixedValue) {
        if (toFixedValue) {
            return Entry.Utils.toFixed(this.rotation, toFixedValue);
        } else {
            return this.rotation;
        }
    }

    /**
     * regX coordinate setter
     * @param {number} regX
     */
    setRegX(regX) {
        if (this.type === 'textBox') {
            regX = 0;
        }
        /** @type {number} */
        this.regX = regX;
        if (GEHelper.isWebGL) {
            this._scaleAdaptor.pivot.setX(regX);
        } else {
            this.object.regX = this.regX;
        }
        Entry.requestUpdate = true;
    }

    /**
     * regX coordinate getter
     * @return {number}
     */
    getRegX() {
        return this.regX;
    }

    /**
     * regY coordinate setter
     * @param {number} regY
     */
    setRegY(regY) {
        if (this.type === 'textBox') {
            regY = 0;
        }
        /** @type {number} */
        this.regY = regY;
        if (GEHelper.isWebGL) {
            this._scaleAdaptor.pivot.setY(regY);
        } else {
            this.object.regY = this.regY;
        }
        Entry.requestUpdate = true;
    }

    /**
     * regY coordinate getter
     * @return {number}
     */
    getRegY() {
        return this.regY;
    }

    /**
     * scaleX coordinate setter
     * @param {number} scaleX
     */
    setScaleX(scaleX) {
        /** @type {number} */
        this.scaleX = scaleX;
        if (Entry.engine.isState('stop')) {
            this.scaleOriginX = scaleX;
        }
        if (GEHelper.isWebGL) {
            this._scaleAdaptor.scale.setX(scaleX);
            if (this.textObject) {
                this.textObject.setFontScaleX(scaleX);
            }
        } else {
            this.object.scaleX = this.scaleX;
        }
        this.parent.updateCoordinateView();
        this.updateDialog();
        Entry.requestUpdate = true;
    }

    /**
     * scaleX coordinate getter
     * @return {number}
     */
    getScaleX() {
        return this.scaleX;
    }

    /**
     * scaleY coordinate setter
     * @param {number} scaleY
     */
    setScaleY(scaleY) {
        /** @type {number} */
        this.scaleY = scaleY;
        if (Entry.engine.isState('stop')) {
            this.scaleOriginY = scaleY;
        }
        if (GEHelper.isWebGL) {
            this._scaleAdaptor.scale.setY(scaleY);
            if (this.textObject) {
                this.textObject.setFontScaleY(scaleY);
            }
        } else {
            this.object.scaleY = this.scaleY;
        }
        this.parent.updateCoordinateView();
        this.updateDialog();
        Entry.requestUpdate = true;
    }

    /**
     * scaleY coordinate getter
     * @return {number}
     */
    getScaleY() {
        return this.scaleY;
    }

    /**
     * object size setter
     * @param {number} size
     */
    setSize(size) {
        const scale = Math.max(1, size) / this.getSize();
        this.setScaleX(this.getScaleX() * scale);
        this.setScaleY(this.getScaleY() * scale);
        !this.isClone && this.parent.updateCoordinateView();
        Entry.requestUpdate = true;
    }

    resetSize() {
        this.setScaleX(this.scaleOriginX);
        this.setScaleY(this.scaleOriginY);
        !this.isClone && this.parent.updateCoordinateView();
        Entry.requestUpdate = true;
    }

    setXSize(size) {
        const scale = Math.max(1, size) / this.getSize();
        this.setScaleX(this.getScaleX() * scale);
        !this.isClone && this.parent.updateCoordinateView();
        Entry.requestUpdate = true;
    }

    setYSize(size) {
        const scale = Math.max(1, size) / this.getSize();
        this.setScaleY(this.getScaleY() * scale);
        !this.isClone && this.parent.updateCoordinateView();
        Entry.requestUpdate = true;
    }

    /**
     * get object size
     * @return {number}
     */
    getSize(toFixedValue) {
        const value =
            (this.getWidth() * Math.abs(this.getScaleX()) +
                this.getHeight() * Math.abs(this.getScaleY())) /
            2;
        if (toFixedValue) {
            return Entry.Utils.toFixed(value, toFixedValue);
        }
        return value;
    }

    /**
     * width coordinate setter
     * @param {number} width
     */
    setWidth(width) {
        /** @type {number} */
        this.width = width;
        //todo [박봉배] object.width -> object.$width 로 변경
        this.object.$width = this.width;
        if (this.textObject && this.getLineBreak()) {
            if (GEHelper.isWebGL) {
                this.textObject.style.wordWrapWidth = this.width;
            } else {
                this.textObject.lineWidth = this.width;
            }
        }
        this.updateDialog();
        this.updateBG();
        Entry.requestUpdate = true;
    }

    /**
     * width coordinate getter
     * @return {number}
     */
    getWidth() {
        return this.width;
    }

    /**
     * height coordinate setter
     * @param {number} height
     */
    setHeight(height) {
        /** @type {number} */
        //todo [박봉배] object.height -> object.$height 로 변경
        this.height = height;
        if (this.textObject) {
            this.object.$height = this.height;
            this.alignTextBox();
        }
        this.updateDialog();
        this.updateBG();
        Entry.requestUpdate = true;
    }

    /**
     * height coordinate getter
     * @return {number}
     */
    getHeight() {
        return this.height;
    }

    /**
     * visible setter
     * @param {boolean} visible
     */
    setVisible(visible = true) {
        /** @type {string} */
        this.visible = visible;
        this.object.visible = this.visible;
        if (this.dialog) {
            this.syncDialogVisible();
        }
        Entry.requestUpdate = true;
        return this.visible;
    }

    /**
     * visible getter
     * @return {boolean}
     */
    getVisible() {
        return this.visible;
    }

    /**
     * Change picture
     * @param {?picture model} pictureModel
     */
    setImage(pictureModel) {
        if (!pictureModel) {
            return;
        }
        const that = this;
        delete pictureModel._id;

        Entry.assert(this.type === 'sprite', 'Set image is only for sprite object');
        if (!pictureModel.id) {
            pictureModel.id = Entry.generateHash();
        }

        this.picture = pictureModel;
        const dimension = this.picture.dimension;
        const entityWidth = this.getWidth();
        const entityHeight = this.getHeight();

        const absoluteRegX = this.getRegX() - entityWidth / 2;
        const absoluteRegY = this.getRegY() - entityHeight / 2;
        this.setWidth(dimension.width);
        this.setHeight(dimension.height);
        if (!dimension.scaleX) {
            dimension.scaleX = this.getScaleX();
            dimension.scaleY = this.getScaleY();
        }

        this.setScaleX(this.scaleX);
        this.setScaleY(this.scaleY);
        this.setRegX(this.width / 2 + absoluteRegX);
        this.setRegY(this.height / 2 + absoluteRegY);

        /**
         * //이 코드는 createjs 일때만 호출 됨.
         * @param {AtlasImageLoadingInfo} info
         */
        const onImageLoad = GEHelper.isWebGL
            ? null
            : (info) => {
                  if (this.removed) {
                      return;
                  }
                  const isResizedImage = info.source() !== this.object.image;
                  if (isResizedImage) {
                      this.object.image = info.source();
                  }
                  const hasFilter = !_.isEmpty(that.object.filters);
                  GEHelper.colorFilter.setCache(this, hasFilter);
                  Entry.requestUpdate = true;
              };

        GEHelper.resManager.reqResource(
            this.object,
            this.parent.scene.id,
            pictureModel,
            onImageLoad
        );
        if (GEHelper.isWebGL) {
            this._scaleAdaptor.updateScaleFactor();
            this.object.refreshFilter();
        }

        Entry.dispatchEvent('updateObject');
    }

    /**
     * update dialog position if exist
     */
    updateDialog() {
        if (this.dialog) {
            this.dialog.update();
        }
        Entry.requestUpdate = true;
    }

    /**
     * save current state data to 'snapshot_'
     */
    takeSnapshot() {
        this.snapshot_ = this.toJSON();
        this.collision = Entry.Utils.COLLISION.NONE;
    }

    /**
     * load snapshot to current entity
     */
    loadSnapshot() {
        if (this.snapshot_) {
            this.syncModel_(this.snapshot_);
        }
        if (this.parent.objectType === 'sprite') {
            this.setImage(this.parent.getPicture());
        }

        Entry.requestUpdate = true;
    }

    /**
     * Remove itself when this is clone
     */
    removeClone(isLast) {
        if (!this.isClone) {
            return;
        }

        const clonedEntities = this.parent.clonedEntities;

        if (isLast !== true) {
            const index = clonedEntities.indexOf(this);
            if (index > -1) {
                clonedEntities.splice(index, 1);
            }
        } else {
            clonedEntities.pop();
        }

        _.result(this, 'clearExecutor');
        this.destroy(true);
    }

    clearExecutor() {
        this.parent.script.clearExecutorsByEntity(this);
    }

    /**
     * convert this entity's data to JSON.
     * @return {JSON}
     */
    toJSON() {
        const _cut = Entry.cutDecimal;

        const json = {};
        json.x = _cut(this.getX());
        json.y = _cut(this.getY());
        json.regX = _cut(this.getRegX());
        json.regY = _cut(this.getRegY());
        json.scaleX = this.getScaleX();
        json.scaleY = this.getScaleY();
        json.rotation = _cut(this.getRotation());
        json.direction = _cut(this.getDirection());
        json.width = _cut(this.getWidth());
        json.height = _cut(this.getHeight());
        json.font = this.getFont();
        json.visible = this.getVisible();

        if (this.parent.objectType === 'textBox') {
            json.colour = this.getColour();
            json.text = this.getText();
            json.textAlign = this.getTextAlign();
            json.lineBreak = this.getLineBreak();
            json.bgColor = this.getBGColour();
            json.underLine = this.getUnderLine();
            json.strike = this.getStrike();
            json.fontSize = this.getFontSize();
        }
        return json;
    }

    /*
     * Return initial effect value
     * @return {effect}
     */
    setVoiceProp(prop) {
        const { speed = 0, pitch = 0, speaker = 'kyuri', volume = 1 } = prop;
        this.voice = { speed, pitch, speaker, volume };
    }

    /*
     * Return initial effect value
     * @return {effect}
     */
    getVoiceProp() {
        return this.voice;
    }

    syncDialogVisible() {
        if (this.dialog?.object) {
            this.dialog.object.visible = this.visible;
        }
    }

    destroy(isClone) {
        if (this.removed) {
            return;
        }

        this.removed = true;

        const object = this.object;
        if (object) {
            GEHelper.colorFilter.setCache(this, false);
            this._spareCacheCanvas = null;
            object.removeAllEventListeners && object.removeAllEventListeners();
            delete object.image;
            delete object.entity;
        }

        if (this._scaleAdaptor) {
            this._scaleAdaptor.destroy();
            this._scaleAdaptor = null;
        }

        if (this.stamps && this.stamps.length) {
            this.removeStamps();
        }

        _.result(this.dialog, 'remove');
        this.brush && this.removeBrush();
        this.paint && this.removePaint();
        Entry.stage.unloadEntity(this);

        //pixi 전용 코드
        object && object.destroy && object.destroy({ children: true });
    }

    cache() {
        const { object } = this;
        if (object) {
            if (!GEHelper.isWebGL) {
                // uncache()에서 보관한 캔버스가 있으면 createjs가 새로 만들지 않고 그것을 쓴다.
                if (!object.cacheCanvas && this._spareCacheCanvas) {
                    object.cacheCanvas = this._spareCacheCanvas;
                }
                this._spareCacheCanvas = null;
                // 같은 모양·같은 효과의 필터 결과는 공유 캐시에서 복사한다(sharedFilterCache.js)
                cacheWithSharedFilters(object, 0, 0, this.getWidth(), this.getHeight());
            }
            Entry.requestUpdate = true;
        }
    }

    /**
     * createjs 캐시를 해제한다. 캐시 캔버스는 버리지 않고 다음 cache()에서 다시 쓴다.
     *
     * 모양 바꾸기(setImage)는 캐시를 해제하고 효과 블록(applyFilter)은 다시 캐시하므로
     * 둘을 매 tick 쓰는 작품은 모양 크기(예: 960x540)의 캔버스를 매번 새로 만들고 버렸다.
     * createjs updateCache는 크기가 같으면 clearRect로 지우고, 다르면 width/height를
     * 다시 설정해 비우므로 새 캔버스와 같은 내용이 그려진다.
     * 캐시 캔버스는 해당 오브젝트만 참조한다(createjs clone은 cacheCanvas를 복사하지 않음).
     */
    uncache() {
        const { object } = this;
        if (!object) {
            return;
        }
        if (object.cacheCanvas && !this.removed) {
            this._spareCacheCanvas = object.cacheCanvas;
        }
        object.uncache();
    }

    reset() {
        this.resetTextEffect();
        this.loadSnapshot();
        this.resetFilter();

        _.result(this.dialog, 'remove');
        this.shapes.length && this.removeBrush();
        this.paintShapes.length && this.removePaint();
    }
}

Entry.EntityObject = EntityObject;

// 글상자, 그래픽 효과, 붓을 다루는 메서드는 entity/ 에 나눠 두었다. 클래스 메서드처럼 열거되지 않게 붙인다.
[textBox, effect, brush].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(Entry.EntityObject.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});

export default EntityObject;
