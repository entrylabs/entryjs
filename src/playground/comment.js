import render from './comment/render';
import drag from './comment/drag';
import textArea from './comment/text_area';
import connect from './comment/connect';

class Comment {
    dragMode = Entry.DRAG_MODE_NONE;
    offsetX = 50;
    offsetY = 10;
    schema = {
        id: null,
        x: 0,
        y: 0,
        moveX: 0,
        moveY: 0,
        parentWidth: 0,
        parentHeight: 0,
        width: 160,
        height: 160,
        value: '',
        readOnly: false,
        visible: true,
        display: true,
        movable: true,
        isOpened: true,
        deletable: Entry.Block.DELETABLE_TRUE,
    };

    constructor(schema, board, block) {
        Entry.Model(this, false);

        if (schema) {
            this.set(schema);
        }
        this.generateId(schema);
        this._block = block;
        if (block) {
            this.createComment(board, schema);
        }
        this.magnet = {};
    }

    get block() {
        return this._block;
    }

    get board() {
        return this._board;
    }

    get blockView() {
        return this._blockView;
    }

    get view() {
        return this;
    }

    get defaultLineLength() {
        return 40;
    }

    get titleHeight() {
        return 22;
    }

    get scale() {
        return this.board.scale || 1;
    }

    get fontSize() {
        return this.scale * 10;
    }

    get value() {
        return this.value;
    }

    get thread() {
        return this._thread || (this.block && this.block.thread);
    }

    get code() {
        if (this.board && this.board.getCode) {
            return this.board.getCode();
        }
        if (this.thread && this.thread.getCode) {
            return this.thread.getCode();
        }
    }

    get textAreaPath() {
        let d = '';
        let { width, height } = this;
        width = Math.max(width, 100);
        height = Math.max(height, 100);

        for (let y = 14; y < height - this.titleHeight - 4; y += 16) {
            d += `M6,${y} H${width - 12} `;
        }
        return d;
    }

    get titleAreaPath() {
        let d = '';
        d = `M0 4 C 0 2 2 0 4 0 H${this.width - 4}`;
        d += ` C ${this.width - 2} 0 ${this.width} 2 ${this.width} 4 `;
        if (this.isOpened) {
            d += `V22 H0 V4`;
        } else if (this.block) {
            d = 'M0 11 C 0 5 5 0 11 0 C 17 0 22 5 22 11 ';
            d += 'C 22 17 17 22 11 22 C 5 22 0 17 0 11';
        } else {
            d += `V18 C ${this.width} 20 ${this.width - 2} 22 ${this.width - 4} 22 H4`;
            d += `C 2 22 0 20 0 18 V4`;
        }
        return d;
    }

    get titleTextAreaPath() {
        return `M22,14 H${this.width - 22}`;
    }

    generateId(schema = {}) {
        const id = schema.id || Entry.Utils.generateId();
        this.set({ id });
    }

    createComment(board, schema) {
        if (board) {
            this._board = board;
        }
        const { view } = this.block || {};
        this._blockView = view;
        const { svgGroup, pathGroup, svgCommentGroup } = this.blockView || {};
        this.pathGroup = pathGroup;
        this.parentGroup = svgGroup;

        if (this.block && svgCommentGroup) {
            this.svgGroup = svgCommentGroup.prepend('g');
        } else if (this.board.svgCommentGroup) {
            this.svgGroup = this.board.svgCommentGroup.elem('g');
        } else {
            return;
        }
        this.mouseDown = this.mouseDown.bind(this);
        this.mouseMove = this.mouseMove.bind(this);
        this.mouseUp = this.mouseUp.bind(this);
        this.resizeMouseDown = this.resizeMouseDown.bind(this);
        this.resizeMouseMove = this.resizeMouseMove.bind(this);
        this.resizeMouseUp = this.resizeMouseUp.bind(this);
        this.toggleMouseDown = this.toggleMouseDown.bind(this);
        this.toggleMouseUp = this.toggleMouseUp.bind(this);

        this.startRender();
        this.initParentSize();
        if (schema) {
            this.initSchema(schema);
        }
        this.setFrame();
        this.addControl();
        this.setPosition();
        this.code && this.code.registerBlock(this);
        this.setObservers();
    }

    initSchema(schema = {}) {
        const { titleHeight, defaultLineLength } = this;
        const x = this.parentWidth + defaultLineLength;
        const y = this.parentHeight / 2 - titleHeight / 2;

        schema.x = schema.x || x;
        schema.y = schema.y || y;
        schema.width = schema.width || 160;
        schema.height = schema.height || 160;
        this.set(schema);
    }

    initParentSize() {
        if (!this.pathGroup) {
            return;
        }
        const parentWidth = this.pathGroup.getBBox().width;
        const { topFieldHeight, height } = this._blockView;
        const parentHeight = topFieldHeight || height;

        this.set({
            parentWidth,
            parentHeight,
        });
    }

    setObservers() {
        this._observers = [];
        this._observers.push(this.observe(this, 'updateOpacity', ['visible'], false));
        this._observers.push(this.observe(this, 'toggleContent', ['isOpened']));
        this._observers.push(this.observe(this, 'setValue', ['value']));
        this._observers.push(
            this.observe(this, 'setPosition', [
                'x',
                'y',
                'width',
                'height',
                'parentWidth',
                'parentHeight',
                'isOpened',
            ])
        );
    }

    updatePos() {
        this.set({
            x: this.moveX,
            y: this.moveY,
        });
    }

    updateParentPos() {
        if (this.pathGroup) {
            const { width: parentWidth } = this.pathGroup.getBBox();
            const { topFieldHeight, height } = this._blockView;
            const parentHeight = topFieldHeight || height;
            const { parentWidth: beforeParentWidth, parentHeight: beforeParentHeight } = this;
            const defferenceWidth = parentWidth - beforeParentWidth;
            const defferenceHeight = parentHeight - beforeParentHeight;

            if (defferenceWidth || defferenceHeight) {
                let { x, y } = this;
                x += defferenceWidth;
                y += defferenceHeight;

                this.set({
                    x,
                    y,
                    parentWidth,
                    parentHeight,
                });
            }
        }
    }

    moveTo(x, y) {
        if (!this.display) {
            this.set({ x: -99999, y: -99999 });
        } else {
            this.set({ x, y });
        }
    }

    moveBy(x, y) {
        return this.moveTo(this.x + x / this.scale, this.y + y / this.scale);
    }

    resize(x, y) {
        this.set({
            width: this.width + x,
            height: this.height + y,
        });
    }

    isReadOnly() {
        return this.readOnly;
    }

    getBoard() {
        return this.board;
    }

    getAbsoluteCoordinate(dragMode = this.dragMode) {
        const scale = this.scale;
        let pos = null;
        let parentX = 0;
        let parentY = 0;
        let x = this.moveX || this.x;
        let y = this.moveY || this.y;
        if (this.mouseDownCoordinate) {
            parentX = this.mouseDownCoordinate.parentX;
            parentY = this.mouseDownCoordinate.parentY;
        }
        if (this.blockView && dragMode !== Entry.DRAG_MODE_DRAG) {
            x += this.blockView.getAbsoluteCoordinate().x;
            y += this.blockView.getAbsoluteCoordinate().y;
        }
        pos = {
            x,
            y,
            scaleX: x + parentX / scale,
            scaleY: y + parentY / scale,
        };
        return pos;
    }

    writeComment(value) {
        this.set({ value });
    }

    setThread(thread) {
        this._thread = thread;
    }

    getThread() {
        let thread;
        if (this.block) {
            thread = this.block.getThread();
        } else {
            thread = this.thread;
        }
        return thread;
    }

    copy() {
        const cloned = this.toJSON(true);
        const { x, y } = this.getAbsoluteCoordinate();
        cloned.x = x + 15;
        cloned.y = y + 15;
        cloned.id = Entry.Utils.generateId();
        cloned.type = 'comment';

        return cloned;
    }

    copyToClipboard() {
        Entry.clipboard = this.copy();
    }

    connectToBlock(block) {
        const data = this.toJSON();
        const board = this.board;
        delete data.x;
        delete data.y;
        delete data.visible;
        this.destroy();
        block.connectComment(new Comment(data, board, block));
    }

    separateFromBlock() {
        const data = this.toJSON();
        const { x, y } = this.getAbsoluteCoordinate();
        const board = this.board;
        data.x = x;
        data.y = y;
        this.destroy();
        const comment = new Comment(data, board);
        this.board.code.createThread([comment], 0);
    }

    destroy() {
        if (this.board) {
            this.destroyView();
            this._destroyObservers();
            this.code.unregisterBlock(this);
        }
        if (this.block) {
            this.block.disconnectComment();
        } else {
            this.code.destroyThread(this.thread);
        }
    }

    destroyView() {
        this.removeControl();
        this.svgGroup && this.svgGroup.remove();
        delete this.svgGroup;
    }

    isInOrigin() {
        return false;
    }

    reDraw() {}

    _destroyObservers() {
        const observers = this._observers;
        while (observers.length) {
            observers.pop().destroy();
        }
    }

    isDeletable() {
        return this.deletable;
    }

    getCode() {
        return this.code;
    }

    toJSON() {
        const json = this._toJSON();
        json.type = 'comment';
        delete json.parentWidth;
        delete json.parentHeight;
        delete json.moveX;
        delete json.moveY;
        return json;
    }
}

Entry.Comment = Comment;

// 화면과 마우스 조작을 다루는 메서드는 comment/ 에 나눠 두었다. 클래스 메서드처럼 열거되지 않게 붙인다.
[render, drag, textArea, connect].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(Comment.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});

export default Comment;
