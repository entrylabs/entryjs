'use strict';

// Comment 를 마우스로 옮기고, 크기를 바꾸고, 접고 펴고, 우클릭 메뉴를 여는 메서드.
// comment.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

export default {
    setDragInstance(e) {
        const mouseEvent = Entry.Utils.convertMouseEvent(e);
        const matrix = this.svgGroup.getCTM();
        const { x, y } = Entry.GlobalSvg.getRelativePoint(matrix);
        const { left: startX, top: startY } = (this.pathGroup &&
            this.pathGroup.getBoundingClientRect()) || { left: x, top: y };
        this.mouseDownCoordinate = {
            x: mouseEvent.pageX,
            y: mouseEvent.pageY,
            parentX: x,
            parentY: y,
        };
        this.dragInstance = new Entry.DragInstance({
            startX,
            startY,
            offsetX: mouseEvent.pageX,
            offsetY: mouseEvent.pageY,
            mode: true,
        });
    },

    bindDomEvent(mouseMove, mouseUp) {
        document.addEventListener('mousemove', mouseMove);
        document.addEventListener('touchmove', mouseMove);
        document.addEventListener('mouseup', mouseUp);
        document.addEventListener('touchend', mouseUp);
    },

    removeDomEvent(mouseMove, mouseUp) {
        document.removeEventListener('mousemove', mouseMove);
        document.removeEventListener('touchmove', mouseMove);
        document.removeEventListener('mouseup', mouseUp);
        document.removeEventListener('touchend', mouseUp);
    },

    getMouseMoveDiff(mouseEvent) {
        return Math.sqrt(
            Math.pow(mouseEvent.pageX - this.mouseDownCoordinate.x, 2) +
                Math.pow(mouseEvent.pageY - this.mouseDownCoordinate.y, 2)
        );
    },

    mouseDown(e) {
        e.stopPropagation();
        e.preventDefault();
        this.longPressTimer = null;
        if (this.board.workingEvent) {
            return;
        }
        this.board.workingEvent = true;

        if ((e.button === 0 || e.type === 'touchstart') && !this.board.readOnly) {
            this.setDragInstance(e);
            this.dragMode = Entry.DRAG_MODE_MOUSEDOWN;
            this.bindDomEvent(this.mouseMove, this.mouseUp);
            const eventType = e.type;
            this.board.set({ dragBlock: this });

            if (eventType === 'touchstart' || Entry.isMobile()) {
                this.longPressTimer = setTimeout(() => {
                    if (this.longPressTimer) {
                        this.longPressTimer = null;
                        this.rightClick(e);
                        this.mouseUp(e);
                    }
                }, 700);
            }
        } else if (Entry.Utils.isRightButton(e)) {
            this.rightClick(e);
        }
    },

    rightClick(e) {
        const disposeEvent = Entry.disposeEvent;
        if (disposeEvent) {
            disposeEvent.notify(e);
        }
        delete this.board.workingEvent;
        this.dragMode = Entry.DRAG_MODE_NONE;

        const { clientX: x, clientY: y } = Entry.Utils.convertMouseEvent(e);

        const board = this.board;
        return Entry.ContextMenu.show(_getOptions(this), null, { x, y });

        function _getOptions(comment) {
            const readOnly = comment.readOnly;

            const copyAndPaste = {
                text: Lang.Blocks.copy_paste_comment,
                enable: !readOnly,
                callback() {
                    Entry.do('cloneComment', comment.copy(), board);
                },
            };

            const copy = {
                text: Lang.Blocks.copy_comment,
                enable: !readOnly,
                callback() {
                    comment.copyToClipboard();
                },
            };

            const remove = {
                text: Lang.Blocks.delete_comment,
                enable: !readOnly,
                callback() {
                    Entry.do('removeComment', comment);
                },
            };

            const toggle = {
                text: comment.isOpened ? Lang.Blocks.fold_comment : Lang.Blocks.open_comment,
                enable: !readOnly,
                callback() {
                    Entry.do('toggleComment', comment);
                },
            };

            const separate = {
                text: Lang.Blocks.separate_comment,
                enable: !!comment.block,
                callback() {
                    Entry.do('separateComment', comment);
                },
            };

            const options = [copyAndPaste, copy, remove, toggle, separate];

            return options;
        }
    },

    mouseMove(e) {
        e.stopPropagation();
        const mouseEvent = Entry.Utils.convertMouseEvent(e);
        if (
            this.dragMode === Entry.DRAG_MODE_DRAG ||
            this.getMouseMoveDiff(mouseEvent) > Entry.BlockView.DRAG_RADIUS
        ) {
            if (this.longPressTimer) {
                clearTimeout(this.longPressTimer);
                this.longPressTimer = null;
            }
            if (this.isEditing) {
                this.destroyTextArea();
            }
            const workspaceMode = this.board.workspace.getMode();
            if (this.dragMode !== Entry.DRAG_MODE_DRAG) {
                this.set({
                    moveX: this.x,
                    moveY: this.y,
                });
                this.dragMode = Entry.DRAG_MODE_DRAG;
                Entry.GlobalSvg.setComment(this, workspaceMode);
                this.visible && this.set({ visible: false });
                this.generateCommentableBlocks();
            }

            this.set({
                moveX: this.moveX + (mouseEvent.pageX - this.dragInstance.offsetX) / this.scale,
                moveY: this.moveY + (mouseEvent.pageY - this.dragInstance.offsetY) / this.scale,
            });

            this.checkConnectableBlock();
            this.dragInstance.set({
                offsetX: mouseEvent.pageX,
                offsetY: mouseEvent.pageY,
            });
            Entry.GlobalSvg.commentPosition(this.dragInstance);
        }
    },

    mouseUp(e) {
        e.stopPropagation();
        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }

        if (!this.isEditing && this.isOpened && this.dragMode === Entry.DRAG_MODE_MOUSEDOWN) {
            this.renderTextArea();
        } else if (this.dragMode === Entry.DRAG_MODE_DRAG) {
            this.destroyTextArea();
            Entry.do('moveComment', this);
            if (this.connectableBlockView) {
                Entry.do('connectComment', this.toJSON(), this.connectableBlockView.block).isPass(
                    true,
                    true
                );
                this.removeSelected();
            }
        }
        if (this.board) {
            this.board.set({ dragBlock: null });
            delete this.board.workingEvent;
        }

        this.removeMoveSetting(this.mouseMove, this.mouseUp);
    },

    removeMoveSetting(mouseMove, mouseUp) {
        const dragMode = this.dragMode;
        this.dragMode = Entry.DRAG_MODE_NONE;
        this.board.set({ dragBlock: null });
        delete this.connectableBlocks;
        this.set({ visible: true });
        this.setPosition();
        this.removeDomEvent(mouseMove, mouseUp);
        const gs = Entry.GlobalSvg;
        const gsRet = gs.terminateDrag(this);
        if (gsRet === gs.REMOVE && dragMode === Entry.DRAG_MODE_DRAG) {
            Entry.do('removeComment', this).isPass(true, true);
        }
        Entry.GlobalSvg.remove();
        delete this.mouseDownCoordinate;
        delete this.dragInstance;
    },

    addControl() {
        const bindEvent = (dom, func) => {
            dom.addEventListener('mousedown', func);
            dom.addEventListener('touchstart', func, false);
        };
        bindEvent(this._contentGroup, this.mouseDown);
        bindEvent(this._title, this.mouseDown);
        bindEvent(this._titleGroup, this.mouseDown);
        bindEvent(this._resizeArea, this.resizeMouseDown);
        bindEvent(this._toggleArea, this.toggleMouseDown);
    },

    removeControl() {
        const destroyEvent = (dom, func) => {
            dom.removeEventListener('mousedown', func);
            dom.removeEventListener('touchstart', func, false);
        };
        destroyEvent(this._contentGroup, this.mouseDown);
        destroyEvent(this._title, this.mouseDown);
        destroyEvent(this._titleGroup, this.mouseDown);
        destroyEvent(this._resizeArea, this.resizeMouseDown);
        destroyEvent(this._toggleArea, this.toggleMouseDown);
    },

    resizeMouseDown(e) {
        e.stopPropagation();
        e.preventDefault();
        if (Entry.documentMousedown) {
            Entry.documentMousedown.notify(e);
        }

        if ((e.button === 0 || e.type === 'touchstart') && !this.board.readOnly) {
            this.setDragInstance(e);
            this.dragMode = Entry.DRAG_MODE_MOUSEDOWN;
            this.bindDomEvent(this.resizeMouseMove, this.resizeMouseUp);
        } else if (Entry.Utils.isRightButton(e)) {
            this.rightClick(e);
        }
    },

    resizeMouseMove(e) {
        e.stopPropagation();

        const mouseEvent = Entry.Utils.convertMouseEvent(e);
        if (
            this.dragMode === Entry.DRAG_MODE_DRAG ||
            this.getMouseMoveDiff(mouseEvent) > Entry.BlockView.DRAG_RADIUS
        ) {
            if (this.dragMode !== Entry.DRAG_MODE_DRAG) {
                this.dragMode = Entry.DRAG_MODE_DRAG;
            }
            this.resize(
                (mouseEvent.pageX - this.dragInstance.offsetX) / this.scale,
                (mouseEvent.pageY - this.dragInstance.offsetY) / this.scale
            );

            this.dragInstance.set({
                offsetX: mouseEvent.pageX,
                offsetY: mouseEvent.pageY,
            });
        }
    },

    resizeMouseUp(e) {
        e.stopPropagation();

        this.set({
            width: Number(this._comment.getAttribute('width')),
            height: Number(this._comment.getAttribute('height')),
        });

        this.removeMoveSetting(this.resizeMouseMove, this.resizeMouseUp);
    },

    toggleMouseDown(e) {
        e.stopPropagation();
        e.preventDefault();
        if (Entry.documentMousedown) {
            Entry.documentMousedown.notify(e);
        }

        if ((e.button === 0 || e.type === 'touchstart') && !this.board.readOnly) {
            this.setDragInstance(e);
            this.dragMode = Entry.DRAG_MODE_MOUSEDOWN;
            this.bindDomEvent(this.mouseMove, this.toggleMouseUp);
        } else if (Entry.Utils.isRightButton(e)) {
            this.rightClick(e);
        }
    },

    toggleMouseUp(e) {
        e.stopPropagation();

        if (this.dragMode === Entry.DRAG_MODE_MOUSEDOWN) {
            Entry.do('toggleComment', this);
        } else {
            Entry.do('moveComment', this);
        }
        this.removeMoveSetting(this.mouseMove, this.toggleMouseUp);
    },
};
