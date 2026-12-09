import debounce from 'lodash/debounce';
import _get from 'lodash/get';
import Hammer from 'hammerjs';
import dragEvents from './block_view/drag_events';
import contextMenu from './block_view/context_menu';
import imageExport from './block_view/image_export';
import appearance from './block_view/appearance';
import Board from './board';
import Comment from './comment';

// 요소와 그 하위의 jQuery 이벤트를 지우되, 다른 블록의 뷰(class="block") 하위는 건드리지 않는다.
function offOwnJQueryEvents(el) {
    $(el).off();
    const children = el.children || [];
    for (let i = 0; i < children.length; i++) {
        const child = children[i];
        if (child.classList && child.classList.contains('block')) {
            continue;
        }
        offOwnJQueryEvents(child);
    }
}

Entry.BlockView = class BlockView {
    schema = {
        id: 0,
        type: Entry.STATIC.BLOCK_RENDER_MODEL,
        x: 0,
        y: 0,
        offsetX: 0,
        offsetY: 0,
        width: 0,
        height: 0,
        contentWidth: 0,
        contentHeight: 0,
        topFieldHeight: 0,
        marginBottom: 0,
        magneting: false,
        visible: true,
        animating: false,
        shadow: true,
        display: true,
    };

    constructor(block, board, mode) {
        const that = this;
        Entry.Model(this, false);
        this.block = block;
        this._lazyUpdatePos = debounce(block._updatePos.bind(block), 200);
        this.mouseUpEvent = new Entry.Event(this);
        this.disableMouseEvent = false;

        this.dAlignContent = this.alignContent;
        this._board = board;
        this._observers = [];
        this.set(block);
        const hash = Entry.generateHash();
        this.svgGroup = board.svgBlockGroup.elem('g');
        this.svgGroup.attr('id', hash);
        this.svgGroup.blockView = this;
        if (block.isCommentable() && board.svgCommentGroup) {
            this.svgCommentGroup = board.svgCommentGroup.elem('g');
            this.svgCommentGroup.attr('id', `${hash}C`);
            this.svgCommentGroup.blockView = this;
        }

        this._schema = Entry.skinContainer.getSkin(block);

        if (this._schema === undefined) {
            this.block.destroy(false, false);
            return;
        }

        if (mode === undefined) {
            const workspace = this.getBoard().workspace;
            if (workspace && workspace.getBlockViewRenderMode) {
                this.renderMode = workspace.getBlockViewRenderMode();
            } else {
                this.renderMode = Entry.BlockView.RENDER_MODE_BLOCK;
            }
        } else {
            this.renderMode = Entry.BlockView.RENDER_MODE_BLOCK;
        }

        if (this._schema.deletable) {
            this.block.setDeletable(this._schema.deletable);
        }
        if (this._schema.copyable) {
            this.block.setCopyable(this._schema.copyable);
        }
        if (this._schema.display === false || block.display === false) {
            this.set({ display: false });
        }
        this._skeleton = Entry.skeleton[this._schema.skeleton];
        const skeleton = this._skeleton;
        this._contents = [];
        this._statements = [];
        this._extensions = [];
        this.magnet = {};
        this._paramMap = {};

        if (skeleton.magnets && skeleton.magnets(this).next) {
            this.svgGroup.nextMagnet = this.block;
            this._nextGroup = this.svgGroup.elem('g');
            this._nextCommentGroup = this.svgCommentGroup && this.svgCommentGroup.elem('g');
            this._observers.push(this.observe(this, '_updateMagnet', ['contentHeight']));
        }

        this.isInBlockMenu = this.getBoard() instanceof Entry.BlockMenu;
        this.mouseHandler = function (...args) {
            const [e] = args;
            (_.result(that.block.events, 'mousedown') || []).forEach((fn) => {
                if (Entry.documentMousedown) {
                    Entry.documentMousedown.notify(e);
                }
                return fn(that);
            });
            that.onMouseDown(...args);
        };

        this._startRender(block, mode);

        // observe
        const thisBlock = this.block;
        this._observers.push(thisBlock.observe(this, '_setMovable', ['movable']));
        this._observers.push(thisBlock.observe(this, '_setReadOnly', ['movable']));
        this._observers.push(thisBlock.observe(this, '_setCopyable', ['copyable']));
        this._observers.push(thisBlock.observe(this, '_updateColor', ['deletable'], false));
        this._observers.push(this.observe(this, '_updateBG', ['magneting'], false));

        this._observers.push(this.observe(this, '_updateOpacity', ['visible'], false));
        this._observers.push(this.observe(this, '_updateDisplay', ['display']));
        this._observers.push(this.observe(this, '_updateMagnet', ['offsetY']));
        this._observers.push(board.code.observe(this, '_setBoard', ['board'], false));

        this.dragMode = Entry.DRAG_MODE_NONE;
        Entry.Utils.disableContextmenu(this.svgGroup.node);
        const events = block.events.viewAdd || [];
        if (Entry.type === 'workspace' && this._board instanceof Board) {
            events.forEach((fn) => {
                if (_.isFunction(fn)) {
                    fn(block);
                }
            });
        }

        this.onMouseMove = this.onMouseMove.bind(this);
        this.onMouseUp = this.onMouseUp.bind(this);
    }

    _startRender(block, mode) {
        const skeleton = this._skeleton;
        const attr = { class: 'block' };

        if (this.display === false) {
            attr.display = 'none';
        }

        const svgGroup = this.svgGroup;

        svgGroup.attr(attr);

        (skeleton.classes || []).forEach((c) => svgGroup.addClass(c));

        const path = skeleton.path(this);

        this.pathGroup = svgGroup.prepend('g');
        this._updateMagnet();

        this._path = this.pathGroup.elem('path');

        let fillColor = this._schema.color;
        const { deletable, emphasized } = this.block;

        if (deletable === Entry.Block.DELETABLE_FALSE_LIGHTEN || emphasized) {
            fillColor = this._schema.emphasizedColor || Entry.Utils.getEmphasizeColor(fillColor);
        }

        this._fillColor = fillColor;

        const pathStyle = {
            d: path,
            fill: fillColor,
            class: 'blockPath',
            blockId: this.id,
        };

        const blockSchema = this._schema;
        const { outerLine } = blockSchema;
        pathStyle.stroke = outerLine || skeleton.outerLine;
        pathStyle['stroke-linejoin'] = 'round';
        pathStyle['stroke-linecap'] = 'round';

        if (skeleton.stroke) {
            pathStyle['stroke-width'] = '1';
        }
        this._path.attr(pathStyle);
        this.moveTo(this.x, this.y, false);
        this._startContentRender(mode);
        this._startExtension(mode);
        if (this._board.disableMouseEvent !== true) {
            this._addControl();
        }

        const guide = this.guideSvgGroup;
        guide && svgGroup.insertBefore(guide, svgGroup.firstChild);

        this.bindPrev();
    }

    _startContentRender(mode) {
        mode = _.isUndefined(mode) ? this.renderMode : mode;

        const _removeFunc = _.partial(_.result, _, 'remove');
        const _destroyObserversFunc = _.partial(_.result, _, '_destroyObservers');

        //필드가 jQuery 로 붙인 이벤트는 $.cache 에 남아서, 요소만 떼면 버려진 필드와 그 블록이 메모리에 남는다.
        //모드를 바꿀 때마다 옛 스레드가 쌓였다. 떼기 전에 옛 내용 요소와 그 하위의 jQuery 이벤트를 지운다.
        //슬롯 안 값 블록(class="block")은 다시 그린 뒤에도 같은 뷰를 그대로 쓰므로 건너뛴다.
        //그 블록의 mousedown 까지 지우면 안쪽 블록을 잡았을 때 바깥 블록째 끌려 나온다.
        if (this.contentSvgGroup) {
            offOwnJQueryEvents(this.contentSvgGroup);
        }
        _removeFunc(this.contentSvgGroup);
        _removeFunc(this.statementSvgGroup);
        if (this.statementCommentGroup) {
            _removeFunc(this.statementCommentGroup);
        }

        this.contentSvgGroup = this.svgGroup.elem('g');
        //버려지는 필드가 슬롯 안 블록에 걸어둔 옵저버를 끊는다.
        //끊지 않으면 이미 버려진 필드가 나중에 깨어나 params 를 빈 슬롯 기본값으로 덮어쓴다.
        (this._contents || []).forEach(_destroyObserversFunc);
        this._contents = [];

        const schema = this._schema;
        const statements = schema.statements;

        if (!_.isEmpty(statements)) {
            this.statementSvgGroup = this.svgGroup.elem('g');
            this.statementCommentGroup = this.svgCommentGroup && this.svgCommentGroup.elem('g');
        }

        const reg = /(%\d+)/im;
        const parsingReg = /%(\d+)/im;
        let parsingRet;

        let template = this._getTemplate(mode) || '';
        const params = this._getSchemaParams(mode);

        if (mode === Entry.BlockView.RENDER_MODE_TEXT) {
            if (
                /(if)+(.|\n)+(else)+/gim.test(template) &&
                !reg.test(template) &&
                this.isInBlockMenu
            ) {
                template = template.replace('else', `%${params.length} else`);
            }
        }

        const _renderMode = mode || this.renderMode;
        template &&
            template.split(reg).forEach((param, i) => {
                if (param[0] === ' ') {
                    param = param.substring(1);
                }
                if (param[param.length - 1] === ' ') {
                    param = param.substring(0, param.length - 1);
                }
                if (!param?.length) {
                    return;
                }

                parsingRet = parsingReg.exec(param);
                if (parsingRet) {
                    const paramIndex = parsingRet[1] - 1;
                    param = params[paramIndex];
                    // params[paramIndex]= null||undefined 일 수 있는 경우에 대한 방어 코드
                    if (!param) {
                        return;
                    }
                    const field = new Entry[`Field${param.type}`](
                        param,
                        this,
                        paramIndex,
                        _renderMode,
                        i
                    );
                    this._contents.push(field);
                    this._paramMap[paramIndex] = field;
                } else {
                    this._contents.push(
                        new Entry.FieldText({ text: param, color: schema.fontColor }, this)
                    );
                }
            });

        (schema.statements || []).forEach((s, i) => {
            this._statements.push(new Entry.FieldStatement(s, this, i));
        });

        this.alignContent(false);
    }

    _startExtension(mode) {
        this._extensions = this.block.extensions.map(
            (e) => new Entry[`Ext${e.type}`](e, this, mode)
        );
    }

    _updateSchema = this._startContentRender;

    changeType(type) {
        this._schema = Entry.block[type || this.type];
        this._skeleton = Entry.skeleton[this._schema.skeleton];

        this._updateSchema();
    }

    alignContent(animate) {
        this.resetBackgroundPath();
        if (animate !== true) {
            animate = false;
        }
        const cursor = { x: 0, y: 0, height: 0 };
        let statementIndex = 0;
        let width = 0;
        let secondLineHeight = 0;

        for (let i = 0; i < this._contents.length; i++) {
            const c = this._contents[i];
            if (c instanceof Entry.FieldLineBreak) {
                this._alignStatement(animate, statementIndex);
                c.align(statementIndex);
                statementIndex++;
                cursor.y = c.box.y;
                cursor.x = 8;
            } else {
                c.align(cursor.x, cursor.y, animate);
                // space between content
                if (
                    i !== this._contents.length - 1 &&
                    !(c instanceof Entry.FieldText && c._text.length === 0)
                ) {
                    cursor.x += Entry.BlockView.PARAM_SPACE;
                }
            }

            const box = c.box;
            if (statementIndex !== 0) {
                secondLineHeight = Math.max(Math.round(box.height) * 1000000, secondLineHeight);
            } else {
                cursor.height = Math.max(box.height, cursor.height);
            }

            cursor.x += box.width;
            width = Math.max(width, cursor.x);
            if (this.contentWidth !== width || this.contentHeight !== cursor.height) {
                this.set({
                    contentWidth: width,
                    contentHeight: cursor.height,
                });
            }
        }

        if (secondLineHeight) {
            this.set({
                contentHeight: cursor.height + secondLineHeight,
            });
        }

        if (this._statements.length != statementIndex) {
            this._alignStatement(animate, statementIndex);
        }

        const contentPos = this.getContentPos();
        this.contentSvgGroup.attr('transform', `translate(${contentPos.x},${contentPos.y})`);
        this.contentPos = contentPos;
        this._render();
        const comment = this.block.comment;
        if (comment instanceof Comment) {
            comment.updateParentPos();
        }

        this._updateMagnet();
        const ws = this.getBoard().workspace;
        if (ws && (this.isFieldEditing() || ws.widgetUpdateEveryTime)) {
            ws.widgetUpdateEvent.notify();
        }
    }

    isFieldEditing() {
        const contents = this._contents;
        for (let i = 0; i < contents.length; i++) {
            const content = contents[i] || {};
            if (content.isEditing && content.isEditing()) {
                return true;
            }
        }
        return false;
    }

    _alignStatement(animate, index) {
        const positions = this._skeleton.statementPos ? this._skeleton.statementPos(this) : [];
        const statement = this._statements[index];
        if (!statement) {
            return;
        }
        const pos = positions[index];
        if (pos) {
            statement.align(pos.x, pos.y, animate);
        }
    }

    _render() {
        this._renderPath();
        this.set(this._skeleton.box(this));
    }

    _renderPath() {
        const newPath = this._skeleton.path(this);

        //no change occured
        if (this._path.getAttribute('d') === newPath) {
            return;
        }

        if (false && Entry.ANIMATION_DURATION !== 0) {
            const that = this;
            setTimeout(() => {
                that._path.animate({ d: newPath }, Entry.ANIMATION_DURATION, mina.easeinout);
            }, 0);
        } else {
            this._path.attr({ d: newPath });
            this.animating === true && this.set({ animating: false });
        }
    }

    _setPosition() {
        const board = this.getBoard();
        const { scale = 1 } = board || {};
        if (!(this.x || this.y)) {
            this.svgGroup.removeAttr('transform');
            this.svgCommentGroup && this.svgCommentGroup.removeAttr('transform');
        } else {
            const transform = `translate(${this.x / scale},${this.y / scale})`;
            this.svgGroup.attr('transform', transform);
            this.svgCommentGroup && this.svgCommentGroup.attr('transform', transform);
        }
    }

    moveTo(x, y, animate, doNotUpdatePos) {
        const thisX = this.x;
        const thisY = this.y;
        if (!this.display) {
            x = -99999;
            y = -99999;
        }
        if (thisX !== x || thisY !== y) {
            this.set({ x, y });
        }

        doNotUpdatePos !== true && this._lazyUpdatePos();

        if (this.visible && this.display) {
            this._setPosition(animate);
        }
    }

    moveBy(x, y, animate, doNotUpdatePos) {
        return this.moveTo(this.x + x, this.y + y, animate, doNotUpdatePos);
    }

    _addControl() {
        this._mouseEnable = true;

        const dblclick = _.result(this.block.events, 'dblclick');
        if (dblclick) {
            const hammer = new Hammer(this.pathGroup);
            hammer.on('doubletap', () => {
                if (this._board.readOnly) {
                    return;
                }
                dblclick.forEach((fn) => {
                    if (fn) {
                        fn(this);
                    }
                });
            });
            $(this.pathGroup).dblclick(() => {
                if (this._board.readOnly) {
                    return;
                }
                dblclick.forEach((fn) => {
                    if (fn) {
                        fn(this);
                    }
                });
            });
        }

        $(this.svgGroup).bind(
            'mousedown.blockViewMousedown touchstart.blockViewMousedown',
            this.mouseHandler
        );
    }

    removeControl() {
        this._mouseEnable = false;
        $(this.svgGroup).unbind('.blockViewMousedown');
    }

    setSelectedBlock(board) {
        const { workspace } = board;
        const { selectedBlockView } = workspace;
        const wsBoard = selectedBlockView ? selectedBlockView.getBoard() : board;
        if (board !== wsBoard) {
            wsBoard.setSelectedBlock(null);
        } else {
            board.setSelectedBlock(this);
        }
    }

    dominate() {
        this.block.getThread().view.dominate();
        const board = this.getBoard();
        board.scroller.resizeScrollBar.call(board.scroller);
    }

    getSvgRoot() {
        const svgBlockGroup = this.getBoard().svgBlockGroup;
        let node = this.svgGroup;
        while (node.parentNode !== svgBlockGroup) {
            node = node.parentNode;
        }
        return node;
    }

    getBoard() {
        return this._board;
    }

    getComment() {
        return this.block.comment;
    }

    _setBoard() {
        this._board = this._board.code.board;
    }

    destroy(animate) {
        this.block.set({ view: null });
        $(this.svgGroup).unbind('.blockViewMousedown');
        this._destroyObservers();
        const svgGroup = this.svgGroup;

        const _destroyFunc = _.partial(_.result, _, 'destroy');

        if (animate) {
            $(svgGroup).fadeOut(100, () => svgGroup.remove());
        } else {
            svgGroup.remove();
        }
        this.svgCommentGroup && this.svgCommentGroup.remove();

        (this._contents || []).forEach(_destroyFunc);
        (this._statements || []).forEach(_destroyFunc);

        const block = this.block;
        if (Entry.type === 'workspace' && !this.isInBlockMenu) {
            (block.events.viewDestroy || []).forEach((fn) => {
                if (_.isFunction(fn)) {
                    const notIncludeSelf = !!block?.thread?.acceptType;
                    fn(block, notIncludeSelf);
                }
            });
        }
    }

    getShadow() {
        if (!this._shadow) {
            this._shadow = Entry.SVG.createElement(this.svgGroup.cloneNode(true), { opacity: 0.5 });
            this.getBoard().svgGroup.appendChild(this._shadow);
        }
        return this._shadow;
    }

    destroyShadow() {
        _.result(this._shadow, 'remove');
        delete this._shadow;
    }

    _updateMagnet() {
        if (!this._skeleton.magnets) {
            return;
        }
        const magnet = this._skeleton.magnets(this);

        if (magnet.next) {
            this._nextGroup &&
                this._nextGroup.attr('transform', `translate(${magnet.next.x},${magnet.next.y})`);
            this._nextCommentGroup &&
                this._nextCommentGroup.attr(
                    'transform',
                    `translate(${magnet.next.x},${magnet.next.y})`
                );
        }
        this.magnet = magnet;
        this.block.getThread().changeEvent.notify();
    }

    getSkeleton() {
        return this._skeleton;
    }

    getContentPos() {
        return this._skeleton.contentPos(this);
    }

    renderText() {
        this.renderMode = Entry.BlockView.RENDER_MODE_TEXT;
        this._startContentRender(Entry.BlockView.RENDER_MODE_TEXT);
    }

    renderBlock() {
        this.renderMode = Entry.BlockView.RENDER_MODE_BLOCK;
        this._startContentRender(Entry.BlockView.RENDER_MODE_BLOCK);
    }

    renderByMode(mode, isReDraw) {
        if (this.isRenderMode(mode) && !isReDraw) {
            return;
        }

        this.renderMode = mode;
        this._startContentRender(mode);
    }

    bumpAway(distance = 15, delay) {
        const that = this;
        if (delay) {
            const oldX = this.x;
            const oldY = this.y;
            window.setTimeout(() => {
                //only when position not changed
                if (oldX === that.x && oldY === that.y) {
                    that.moveBy(distance, distance, false);
                }
            }, delay);
        } else {
            that.moveBy(distance, distance, false);
        }
    }

    _toLocalCoordinate(view) {
        this.disableMouseEvent = false;
        this.moveTo(0, 0, false);
        const { _nextGroup: parentSvgGroup, _nextCommentGroup: parentCommentGroup } = view;
        parentSvgGroup && parentSvgGroup.appendChild && parentSvgGroup.appendChild(this.svgGroup);
        parentCommentGroup &&
            parentCommentGroup.appendChild &&
            parentCommentGroup.appendChild(this.svgCommentGroup);
    }

    _toGlobalCoordinate(dragMode, doNotUpdatePos) {
        this.disableMouseEvent = false;
        const { x, y } = this.getAbsoluteCoordinate(dragMode);
        this.moveTo(x, y, false, doNotUpdatePos);
        this.getBoard().svgBlockGroup.appendChild(this.svgGroup);
        this.svgCommentGroup && this.getBoard().svgCommentGroup.appendChild(this.svgCommentGroup);
    }

    bindPrev(prevBlock, isDestroy) {
        if (prevBlock) {
            this._toLocalCoordinate(prevBlock.view);
            const nextBlock = prevBlock.getNextBlock();
            if (nextBlock) {
                if (nextBlock && nextBlock !== this.block) {
                    const endBlock = this.block.getLastBlock();
                    if (isDestroy) {
                        nextBlock.view._toLocalCoordinate(prevBlock.view);
                    } else if (endBlock.view.magnet.next) {
                        nextBlock.view._toLocalCoordinate(endBlock.view);
                    } else {
                        nextBlock.view._toGlobalCoordinate();
                        nextBlock.separate();
                        nextBlock.view.bumpAway(null, 100);
                    }
                }
            }
        } else {
            prevBlock = this.block.getPrevBlock();
            if (prevBlock) {
                const prevBlockView = prevBlock.view;
                this._toLocalCoordinate(prevBlockView);
                const nextBlock = this.block.getNextBlock();
                if (nextBlock && nextBlock.view) {
                    nextBlock.view._toLocalCoordinate(this);
                }
            }
        }
    }

    getAbsoluteCoordinate(dragMode) {
        const board = this.getBoard();
        const { scale = 1 } = board || {};
        dragMode = dragMode !== undefined ? dragMode : this.dragMode;
        if (dragMode === Entry.DRAG_MODE_DRAG) {
            return {
                x: this.x,
                y: this.y,
                scaleX: this.x / scale,
                scaleY: this.y / scale,
            };
        }

        const pos = this.block.getThread().view.requestAbsoluteCoordinate(this);
        pos.x += this.x;
        pos.y += this.y;
        pos.scaleX = pos.x / scale;
        pos.scaleY = pos.y / scale;
        return pos;
    }

    getBelowHeight() {
        return this.block.getThread().view.requestPartHeight(this);
    }

    _updateContents(isReDraw) {
        const params = [undefined, undefined, this.renderMode, isReDraw];
        this._contents.forEach((c) => c.renderStart(...params));
        this.alignContent(false);
    }

    _destroyObservers() {
        const observers = this._observers;
        while (observers.length) {
            observers.pop().destroy();
        }
    }

    reDraw() {
        if (!(this.visible && this.display)) {
            return;
        }

        this._updateContents(true);

        //해당 블럭이 가진 파라미터가 다른 블럭인 경우 재귀로 동작. indicator(undefined), string 은 제외
        (this.block.data.params || []).forEach((param) => {
            if (_get(param, 'data.view')) {
                param.data.view.reDraw();
            }
        });
        (this.block.statements || []).forEach(({ view }) => view.reDraw());
        (this._extensions || []).forEach((ext) => _.result(ext, 'updatePos'));
    }

    getParam(index) {
        return this._paramMap[index];
    }

    clone() {
        return this.svgGroup.cloneNode(true);
    }

    _getTemplate(renderMode) {
        let template;

        if (renderMode === Entry.BlockView.RENDER_MODE_TEXT) {
            const board = this.getBoard();
            let syntax;
            const workspace = board.workspace;
            if (workspace && workspace.vimBoard) {
                syntax = workspace.vimBoard.getBlockSyntax(this);
            } else {
                if (board.getBlockSyntax) {
                    syntax = board.getBlockSyntax(this, renderMode);
                }
            }

            if (syntax) {
                if (typeof syntax === 'string') {
                    template = syntax;
                } else {
                    template = syntax.template;
                }
            }
        }

        return template || this._schema.template || Lang.template[this.block.type];
    }

    _getSchemaParams(mode) {
        let params = this._schema.params;
        if (mode === Entry.BlockView.RENDER_MODE_TEXT) {
            const workspace = this.getBoard().workspace;
            if (workspace && workspace.vimBoard) {
                const syntax = workspace.vimBoard.getBlockSyntax(this);
                if (syntax && syntax.textParams) {
                    params = syntax.textParams;
                }
            }
        }
        return params;
    }

    detach() {
        this.svgGroup.remove();
    }

    attach(target) {
        (target || this._board.svgBlockGroup).appendChild(this.svgGroup);
    }

    getMagnet(query) {
        const selector = query.shift() || 'next';
        let halfWidth = query.shift();
        if (halfWidth === undefined) {
            halfWidth = 20;
        }
        return {
            getBoundingClientRect: function () {
                const coord = this.getAbsoluteCoordinate();
                const boardOffset = this._board.relativeOffset;
                const magnet = this.magnet[selector];

                return {
                    top: coord.y + boardOffset.top + magnet.y - halfWidth,
                    left: coord.x + boardOffset.left + magnet.x - halfWidth,
                    width: 2 * halfWidth,
                    height: 2 * halfWidth,
                };
            }.bind(this),
        };
    }

    isRenderMode(mode) {
        return this.renderMode === mode;
    }

    _setHoverBlockView(data) {
        if (!data) {
            return;
        }

        const { that, blockView } = data;

        const target = _.result(that.getBoard(), 'workspace');
        if (!target) {
            return;
        }
        target.setHoverBlockView(blockView);
    }

    setHoverBlockView = this._setHoverBlockView;

    getFields() {
        if (!this._schema) {
            return [];
        }

        const THREAD = Entry.Thread;
        const FIELD_BLOCK = Entry.FieldBlock;
        const FIELD_OUTPUT = Entry.FieldOutput;

        return (this._statements || []).reduce(
            (fields, statement) => {
                statement = statement && statement._thread;
                if (!(statement instanceof THREAD)) {
                    return fields;
                }

                return fields.concat(statement.view.getFields());
            },
            (this._contents || []).reduce((fields, c) => {
                if (!c) {
                    return fields;
                }

                fields.push(c);

                if (c instanceof FIELD_BLOCK || c instanceof FIELD_OUTPUT) {
                    //some output block doesn't have value block
                    const valueBlock = c.getValueBlock && c.getValueBlock();
                    if (!valueBlock) {
                        return fields;
                    }
                    fields = fields.concat(valueBlock.view.getFields());
                }

                return fields;
            }, [])
        );
    }
};

// 드래그, 오른쪽 클릭 메뉴, 이미지 내보내기, 겉모습을 바꾸는 메서드는 block_view/ 에 나눠 두었다.
// 클래스 메서드처럼 열거되지 않게 붙인다.
[dragEvents, contextMenu, imageExport, appearance].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(Entry.BlockView.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});

Entry.BlockView.PARAM_SPACE = 7;
Entry.BlockView.DRAG_RADIUS = 5;
Entry.BlockView.pngMap = {};

Entry.BlockView.RENDER_MODE_BLOCK = 1;
Entry.BlockView.RENDER_MODE_TEXT = 2;
