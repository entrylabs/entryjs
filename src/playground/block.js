import Thread from './thread';
import Model from '../core/model';
import generateId from '../util/functions/generateId';
import Comment from './comment';
import navigation from './block/navigation';
import commands from './block/commands';
import params from './block/params';

class Block {
    schema = {
        id: null,
        x: 0,
        y: 0,
        type: null,
        params: [],
        statements: [],
        view: null,
        thread: null,
        movable: null,
        deletable: Block.DELETABLE_TRUE,
        emphasized: false,
        readOnly: null,
        copyable: true,
        assemble: true,
        events: {},
        extensions: [],
    };

    constructor(block, thread) {
        const that = this;
        Model(this, false);
        this._schema = null;
        this.defaultType = block.defaultType;

        if (block._backupParams) {
            this._backupParams = block._backupParams;
        }

        this.setThread(thread);
        this.load(block);

        const category = block.category;
        if (category) {
            this.category = category;
            const entryBlock = Entry.block[this.type];
            if (entryBlock) {
                entryBlock.isFor = [`category_${category}`];
            }
        }

        const code = this.getCode();

        if (block.display !== undefined) {
            this.display = block.display;
        }

        code.registerBlock(this);
        if (code.object) {
            (this.events.dataAdd || []).forEach((fn) => {
                if (_.isFunction(fn)) {
                    fn(that);
                }
            });
        }

        const board = code.board;
        if (
            Entry.getMainWS() &&
            Entry.isTextMode &&
            (!board || (board && board.constructor !== Entry.BlockMenu))
        ) {
            (this.events.viewAdd || []).forEach((fn) => {
                if (_.isFunction(fn)) {
                    fn.apply(that, [that]);
                }
            });
        }

        if (block.comment) {
            this._comment = block.comment;
        }
    }

    get comment() {
        return this._comment;
    }

    load(block) {
        if (!block.id) {
            block.id = generateId();
        }

        this.set(block);
        this.loadSchema();
    }

    changeSchema(diff, changeData) {
        let params = [];

        if (changeData) {
            if (changeData.isRestore) {
                params = this._backupParams || [];
                delete this._backupParams;
            } else {
                switch (changeData.type) {
                    case 'noChange':
                        params = this.params;
                        break;
                    case 'cut': {
                        const pos = changeData.pos;
                        this.params.splice(pos);
                        params = this.params;
                        break;
                    }
                    case 'insert': {
                        const startPos = changeData.startPos;
                        const endPos = changeData.endPos;
                        const schemaParams = Entry.block[this.type].params;
                        params = new Array(schemaParams.length);

                        for (let i = 0; i < startPos; i++) {
                            params[i] = this.params[i];
                        }

                        const adjust = endPos - startPos + 1;
                        for (let i = endPos + 1; i < schemaParams.length; i++) {
                            params[i] = this.params[i - adjust];
                        }
                        break;
                    }
                }
            }
        }

        params.forEach((p) => {
            if (p instanceof Block) {
                p.destroyView();
            }
        });

        this.set({ params });

        this.loadSchema();
        this.view && this.view.changeType();
    }

    getSchema() {
        // for lazy loading
        if (!this._schema) {
            this.loadSchema();
        }
        return this._schema;
    }

    loadSchema() {
        const that = this;
        this._schema = Entry.block[this.type];

        if (!this._schema) {
            return;
        }

        const { changeEvent, paramsBackupEvent, destroyParamsBackupEvent } = this._schema;

        if (!this._schemaChangeEvent && changeEvent) {
            this._schemaChangeEvent = changeEvent.attach(this, this.changeSchema);
        }

        if (!this._paramsBackupEvent && paramsBackupEvent) {
            this._paramsBackupEvent = paramsBackupEvent.attach(this, this.paramsBackup);
        }

        if (!this._destroyParamsBackupEvent && destroyParamsBackupEvent) {
            this._destroyParamsBackupEvent = destroyParamsBackupEvent.attach(
                this,
                this.destroyParamsBackup
            );
        }

        const events = this._schema.events;
        if (events) {
            for (const key in events) {
                if (!this.events[key]) {
                    this.events[key] = [];
                }
                const funcs = events[key];
                for (let i = 0; i < funcs.length; i++) {
                    const func = funcs[i];
                    if (!func) {
                        continue;
                    }
                    if (this.events[key].indexOf(func) < 0) {
                        this.events[key].push(func);
                    }
                }
            }
        }

        if (this._schema.event) {
            this.thread.registerEvent(this, this._schema.event);
        }
        const thisParams = this.params;

        const params = this._schema.params;
        for (let i = 0; params && i < params.length; i++) {
            let value =
                thisParams[i] === undefined || thisParams[i] === null
                    ? params[i].value
                    : thisParams[i];

            const paramInjected = thisParams[i] || i < thisParams.length;

            if (value && (params[i].type === 'Output' || params[i].type === 'Block')) {
                if (typeof value !== 'object') {
                    value = {
                        type: 'number',
                        params: [value],
                    };
                }
                value = new Block(value, this.thread);
            }

            if (paramInjected) {
                thisParams.splice(i, 1, value);
            } else {
                thisParams.push(value);
            }
        }

        const statements = this._schema.statements || [];
        for (let i = 0; i < statements.length; i++) {
            if (!(this.statements[i] instanceof Thread)) {
                this.statements.splice(i, 1, new Thread(this.statements[i], that.getCode(), this));
            }
        }

        return true;
    }

    changeType(type) {
        const _destroyFunc = _.partial(_.result, _, 'destroy');

        _destroyFunc(this._schemaChangeEvent);
        _destroyFunc(this._backupEvent);
        _destroyFunc(this._destroyBackupEvent);

        this.set({ type });
        this.loadSchema();
        if (this.view) {
            this.view.changeType(type);
        }
    }

    setThread(thread) {
        this.set({ thread });
    }

    getThread() {
        return this.thread;
    }

    getStatements() {
        return this.statements[0];
    }

    insertAfter(blocks) {
        this.thread.insertByBlock(this, blocks);
    }

    _updatePos() {
        if (!this.view) {
            return;
        }
        this.set({
            x: this.view.x,
            y: this.view.y,
        });
    }

    moveTo(x, y) {
        if (this.view) {
            this.view.moveTo(x, y);
        }
        this._updatePos();
        this.getCode().changeEvent.notify();
    }

    createView(board, mode) {
        board = board || this.getCode().view.board;
        if (!this.view) {
            this.set({
                view: new Entry.BlockView(this, board, mode),
            });
            this._updatePos();
        }
        if (this.comment) {
            const comment = this.comment;
            if (comment instanceof Comment) {
                if (!comment.svgGroup) {
                    comment.createComment(board, comment.toJSON());
                }
            } else {
                this.connectComment(new Comment(comment, board, this));
            }
        }
    }

    destroyView() {
        _.result(this.view, 'destroy');
        this.comment && this.comment.destroyView();
    }

    clone(thread) {
        return new Block(this.toJSON(true), thread);
    }

    toJSON(isNew, excludeData = [], option = {}) {
        const jsonBlackList = ['view', 'thread', 'events'];
        const json = this._toJSON();
        const view = this.view;

        if (isNew) {
            jsonBlackList.push('id');
        }

        json.params = json.params.map((p, i) => {
            if (p instanceof Block) {
                return p.toJSON(isNew, excludeData, option);
            } else if (
                option.captureDynamic &&
                view.getParam(i) instanceof Entry.FieldDropdownDynamic
            ) {
                return view.getParam(i).getTextValue();
            } else {
                return p;
            }
        });

        const params = [isNew, undefined, excludeData, option];
        json.statements = json.statements.map((s) => s.toJSON(...params));

        if (this._backupParams) {
            json._backupParams = this._backupParams.map((p) => {
                if (p instanceof Block) {
                    return p.toJSON();
                } else {
                    return p;
                }
            });
        }

        if (this._comment) {
            let comment = this._comment;
            if (this._comment instanceof Comment) {
                comment = this._comment.toJSON();
                delete comment.id;
            }
            json.comment = comment;
        }

        return Object.assign(
            _.omit(json, [...jsonBlackList, ...excludeData]),
            _.pick(this, ['x', 'y', 'movable', 'deletable', 'emphasized', 'readOnly'])
        );
    }

    destroy(animate, next, isNotForce) {
        if (isNotForce && !this.isDeletable()) {
            return;
        }

        this.comment && this.comment.destroy && this.comment.destroy();

        const blockType = this.getBlockType();

        if (blockType === 'output' && !next) {
            const prevOutput = this.getPrevOutputBlock();
            const nextOutput = this.getOutputBlock();

            if (prevOutput) {
                this.separate(1);

                if (nextOutput) {
                    nextOutput.separate();
                    nextOutput.doInsert(prevOutput.view._contents[1]);
                }
            } else if (nextOutput) {
                _.result(nextOutput.view, '_toGlobalCoordinate');
                nextOutput.doInsert(this.getThread());
            }
        }

        const that = this;
        const params = this.params || [];
        for (let i = 0; i < params.length; i++) {
            const param = params[i];
            if (param instanceof Block) {
                param.doNotSplice = !(param.thread instanceof Entry.FieldOutput);
                param.destroy(animate);
            }
        }

        const statements = this.statements || [];
        for (let i = 0; i < statements.length; i++) {
            statements[i].destroy(animate);
        }

        const code = this.getCode();

        code.unregisterBlock(this);

        const thread = this.getThread();
        if (this._schema && this._schema.event) {
            thread.unregisterEvent(this, this._schema.event);
        }

        if (blockType === 'basic') {
            const prevBlock = this.getPrevBlock();
            const nextBlock = this.getNextBlock();
            if (nextBlock) {
                if (next) {
                    nextBlock.destroy(animate, next);
                } else {
                    const nextBlockView = nextBlock.view;
                    if (!prevBlock) {
                        if (thread.view) {
                            const parent = thread.view.getParent();
                            const pConstructor = parent.constructor;
                            if (pConstructor === Entry.FieldStatement) {
                                nextBlockView && nextBlockView.bindPrev(parent);
                                parent.insertTopBlock(nextBlock);
                            } else if (pConstructor === Entry.FieldStatement) {
                                nextBlock.replace(parent._valueBlock);
                            } else {
                                nextBlockView && nextBlockView._toGlobalCoordinate();
                            }
                        }
                    } else {
                        nextBlockView && nextBlockView.bindPrev(prevBlock, true);
                    }
                }
            }
        }

        const notSpliced = this.doNotSplice;
        if (!this.doNotSplice && thread.spliceBlock) {
            thread.spliceBlock(this);
        } else {
            delete this.doNotSplice;
        }

        this.view && this.view.destroy(animate);

        const _destroyFunc = _.partial(_.result, _, 'destroy');

        _destroyFunc(this._schemaChangeEvent);
        _destroyFunc(this._paramsBackupEvent);
        _destroyFunc(this._destroyParamsBackupEvent);

        let events = [];
        if (code.object) {
            events = events.concat(this.events.dataDestroy || []);
        }

        const board = this.getCode().board;
        if (
            Entry.getMainWS() &&
            Entry.isTextMode &&
            (!board || (board && board.constructor !== Entry.BlockMenu))
        ) {
            events = events.concat(this.events.viewDestroy || []);
        }

        events.forEach((fn) => {
            if (_.isFunction(fn)) {
                fn.apply(that, [that, notSpliced]);
            }
        });
    }

    getView() {
        return this.view;
    }

    setMovable(movable) {
        if (this.movable == movable) {
            return;
        }
        this.set({ movable });
    }

    setCopyable(copyable) {
        if (this.copyable == copyable) {
            return;
        }
        this.set({ copyable });
    }

    isMovable() {
        return this.movable;
    }

    isCopyable() {
        return this.copyable;
    }

    setDeletable(deletable) {
        if (this.deletable == deletable) {
            return;
        }
        this.set({ deletable });
    }

    isDeletable() {
        const deletable = this.deletable;
        return deletable === Block.DELETABLE_TRUE || deletable === true;
    }

    isReadOnly() {
        return this.readOnly;
    }

    isCommentable() {
        const exclusion = ['basic_string_field', 'basic_boolean_field', 'basic_param'];
        const skeleton = this._schema && this._schema.skeleton;
        return !exclusion.includes(skeleton);
    }

    hasComment() {
        return '_comment' in this;
    }

    getCode() {
        return this.thread.getCode();
    }

    // separate 는 block/commands.js 에서 prototype 에 붙는다.
    doSeparate = this.separate;

    stringify(excludeData) {
        return JSON.stringify(this.toJSON(false, excludeData));
    }

    isInOrigin() {
        return this.x === 0 && this.y === 0;
    }

    connectComment(comment) {
        this._comment = comment;
    }

    disconnectComment() {
        delete this._comment;
    }

    getCommentValue() {
        return this._comment && this._comment.value;
    }
}

// 블록 찾기, 명령, 인자 메서드는 block/ 에 나눠 두었다. 클래스 메서드처럼 열거되지 않게 붙인다.
[navigation, commands, params].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(Block.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});

Block.MAGNET_RANGE = 10;
Block.MAGNET_OFFSET = 0.4;

Block.DELETABLE_TRUE = 1;
Block.DELETABLE_FALSE = 2;
Block.DELETABLE_FALSE_LIGHTEN = 3;

Entry.Block = Block;

export default Block;
