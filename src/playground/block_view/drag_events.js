'use strict';

// BlockView 의 마우스·터치로 블록을 끌고 놓는 메서드.
// block_view.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import Board from '../board';

export default {
    onMouseDown(e) {
        if (!this.isInBlockMenu && e.stopPropagation) {
            e.stopPropagation();
        }
        if (e.preventDefault) {
            e.preventDefault();
        }
        if (e.which == 2) {
            console.log('mouse wheel click disabled');
            return;
        }
        if (e.button == 1) {
            return;
        }
        if (Entry.disposeEvent) {
            Entry.disposeEvent.notify();
        }

        this.longPressTimer = null;

        const board = this.getBoard();
        if (board.workingEvent) {
            return;
        }

        if (this.readOnly || board.viewOnly) {
            return;
        }

        board.workingEvent = true;
        this.setSelectedBlock(board);

        //left mousedown
        if (
            (e.button === 0 || (e.originalEvent && e.originalEvent.touches) || e.touches) &&
            !this._board.readOnly
        ) {
            const eventType = e.type;
            let mouseEvent;
            if (e.originalEvent && e.originalEvent.touches) {
                mouseEvent = e.originalEvent.touches[0];
            } else if (e.touches) {
                mouseEvent = e.touches[0];
            } else {
                mouseEvent = e;
            }

            this.mouseDownCoordinate = {
                x: mouseEvent.pageX,
                y: mouseEvent.pageY,
            };
            const $doc = $(document);

            if (!this.disableMouseEvent) {
                $doc.bind('mousemove.block', this.onMouseMove);
                document.addEventListener('touchmove', this.onMouseMove, { passive: false });
            }
            $doc.bind('mouseup.block', this.onMouseUp);
            document.addEventListener('touchend', this.onMouseUp);
            this.dragInstance = new Entry.DragInstance({
                startX: mouseEvent.pageX,
                startY: mouseEvent.pageY,
                offsetX: mouseEvent.pageX,
                offsetY: mouseEvent.pageY,
                height: 0,
                mode: true,
            });
            board.set({ dragBlock: this });
            this.addDragging();
            this.dragMode = Entry.DRAG_MODE_MOUSEDOWN;

            if (eventType === 'touchstart' || Entry.isMobile()) {
                this.longPressTimer = setTimeout(() => {
                    if (this.longPressTimer) {
                        this.longPressTimer = null;
                        this.onMouseUp(e);
                        this._rightClick(e, 'longPress');
                    }
                }, 700);
            }
        } else if (Entry.Utils.isRightButton(e)) {
            this._rightClick(e);
        }

        if (board.workspace.getMode() === Entry.Workspace.MODE_VIMBOARD && e) {
            document
                .getElementsByClassName('CodeMirror')[0]
                .dispatchEvent(Entry.Utils.createMouseEvent('dragStart', e));
        }
    },

    getVerticalMove(mouseEvent, dragInstance) {
        const dx = Math.abs(mouseEvent.pageX - dragInstance.offsetX);
        const dy = Math.abs(mouseEvent.pageY - dragInstance.offsetY);
        return dy / dx > 1.75;
    },

    onMouseMove(e) {
        e.stopPropagation();
        e.preventDefault();
        const board = this.getBoard();
        const workspaceMode = board.workspace.getMode();

        let mouseEvent;
        if (workspaceMode === Entry.Workspace.MODE_VIMBOARD) {
            this.vimBoardEvent(e, 'dragOver');
        }
        if (e.originalEvent && e.originalEvent.touches) {
            mouseEvent = e.originalEvent.touches[0];
        } else if (e.touches) {
            mouseEvent = e.touches[0];
        } else {
            mouseEvent = e;
        }

        const mouseDownCoordinate = this.mouseDownCoordinate;
        const diff = Math.sqrt(
            Math.pow(mouseEvent.pageX - mouseDownCoordinate.x, 2) +
                Math.pow(mouseEvent.pageY - mouseDownCoordinate.y, 2)
        );
        if (this.dragMode == Entry.DRAG_MODE_DRAG || diff > Entry.BlockView.DRAG_RADIUS) {
            const blockView = this;
            if (
                (blockView.isInBlockMenu &&
                    this.longPressTimer &&
                    this.getVerticalMove(mouseEvent, blockView.dragInstance)) ||
                this.isVerticalMove
            ) {
                this.isVerticalMove = true;
                return;
            } else {
                $(document).unbind('.blockMenu');
            }

            if (this.longPressTimer) {
                clearTimeout(this.longPressTimer);
                this.longPressTimer = null;
            }
            if (!this.movable) {
                return;
            }

            if (!this.isInBlockMenu) {
                let isFirst = false;

                if (this.dragMode != Entry.DRAG_MODE_DRAG) {
                    this._toGlobalCoordinate(undefined, true);
                    this.dragMode = Entry.DRAG_MODE_DRAG;
                    this.block.getThread().changeEvent.notify();
                    Entry.GlobalSvg.setView(this, workspaceMode);
                    isFirst = true;
                    this.fromBlockMenu = this.dragInstance && this.dragInstance.isNew;
                }

                if (this.animating) {
                    this.set({ animating: false });
                }

                if (this.dragInstance.height === 0) {
                    const height = -1 + this.height;
                    this.dragInstance.set({ height });
                }

                const dragInstance = this.dragInstance;
                this.moveBy(
                    mouseEvent.pageX - dragInstance.offsetX,
                    mouseEvent.pageY - dragInstance.offsetY,
                    false,
                    true
                );
                Entry.GlobalSvg.position();

                dragInstance.set({
                    offsetX: mouseEvent.pageX,
                    offsetY: mouseEvent.pageY,
                });

                if (!this.originPos) {
                    this.originPos = {
                        x: this.x,
                        y: this.y,
                    };
                }
                if (isFirst) {
                    board.generateCodeMagnetMap();
                }
                this._updateCloseBlock();
            } else {
                board.cloneToGlobal(e);
                // this.terminateEvent();
            }
        }
    },

    terminateEvent() {
        const $doc = $(document);
        document.removeEventListener('touchmove', this.onMouseMove, { passive: false });
        document.removeEventListener('touchend', this.onMouseUp);
        $doc.unbind('.block', this.onMouseUp);
        $doc.unbind('.block', this.onMouseMove);
    },

    onMouseUp(e) {
        if (e.which == 2) {
            console.log('mouse wheel click disabled');
            return;
        }
        if (e.button == 1) {
            return;
        }
        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }
        this.terminateEvent();
        this.terminateDrag(e);
        const board = this.getBoard();
        if (board) {
            board.set({ dragBlock: null });
            delete board.workingEvent;
        }
        this._setHoverBlockView({ that: this });
        Entry.GlobalSvg.remove();
        this.mouseUpEvent.notify();

        delete this.isVerticalMove;
        delete this.mouseDownCoordinate;
        delete this.dragInstance;
        delete this.magnetsOfThread;
    },

    vimBoardEvent(event, type, block) {
        if (!event) {
            return;
        }
        const dragEvent = Entry.Utils.createMouseEvent(type, event);
        if (block) {
            dragEvent.block = block;
        }
        $('.entryVimBoard>.CodeMirror')[0].dispatchEvent(dragEvent);
    },

    terminateDrag(e) {
        const gs = Entry.GlobalSvg;
        const board = this.getBoard();
        const dragMode = this.dragMode;
        const block = this.block;
        const workspaceMode = board.workspace.getMode();
        this.removeDragging();
        this.set({ visible: true });
        this.dragMode = Entry.DRAG_MODE_NONE;

        const gsRet = gs.terminateDrag(this);

        if (workspaceMode === Entry.Workspace.MODE_VIMBOARD) {
            if (board instanceof Entry.BlockMenu) {
                board.terminateDrag();
                gsRet === gs.DONE && this.vimBoardEvent(e, 'dragEnd', block);
            } else {
                board.clear();
            }
        } else {
            const fromBlockMenu = this.dragInstance && this.dragInstance.isNew;
            if (dragMode === Entry.DRAG_MODE_DRAG) {
                let ripple = false;
                const prevBlock = this.block.getPrevBlock(this.block);
                let suffix = this._board.workspace.trashcan.isOver ? 'ForDestroy' : '';
                switch (gsRet) {
                    case gs.DONE: {
                        let closeBlock = board.magnetedBlockView;
                        if (closeBlock instanceof Entry.BlockView) {
                            closeBlock = closeBlock.block;
                        }
                        if (prevBlock && !closeBlock) {
                            Entry.do(`separateBlock${suffix}`, block);
                        } else if (!prevBlock && !closeBlock && !fromBlockMenu) {
                            if (!block.getThread().view.isGlobal()) {
                                Entry.do(`separateBlock${suffix}`, block);
                            } else {
                                Entry.do(`moveBlock${suffix}`, block);
                                this.dominate();
                            }
                        } else {
                            suffix = fromBlockMenu ? 'FromBlockMenu' : '';
                            if (closeBlock) {
                                if (closeBlock.view.magneting === 'next') {
                                    this.dragMode = dragMode;
                                    const targetPointer = closeBlock.pointer();
                                    targetPointer[3] = -1;
                                    Entry.do(`insertBlock${suffix}`, block, targetPointer).isPass(
                                        fromBlockMenu
                                    );

                                    Entry.ConnectionRipple.setView(closeBlock.view).dispose();
                                    this.dragMode = Entry.DRAG_MODE_NONE;
                                } else {
                                    if (closeBlock.getThread) {
                                        const thread = closeBlock.getThread();
                                        const closeBlockType = closeBlock.type;
                                        if (
                                            closeBlockType &&
                                            thread instanceof Entry.FieldBlock &&
                                            !Entry.block[closeBlockType].isPrimitive
                                        ) {
                                            suffix += 'FollowSeparate';
                                        }
                                    }
                                    Entry.do(`insertBlock${suffix}`, block, closeBlock).isPass(
                                        fromBlockMenu
                                    );
                                    ripple = true;
                                }
                                Entry.Utils.playSound('entryMagneting');
                            } else {
                                Entry.do(`moveBlock${suffix}`, block).isPass(fromBlockMenu);
                                this.dominate();
                            }
                        }
                        break;
                    }
                    case gs.RETURN: {
                        const block = this.block;
                        if (fromBlockMenu) {
                            Entry.do('destroyBlockBelow', this.block).isPass(true);
                        } else {
                            if (prevBlock) {
                                this.set({ animating: false });
                                Entry.Utils.playSound('entryMagneting');
                                this.bindPrev(prevBlock);
                                block.insert(prevBlock);
                            } else {
                                const parent = block.getThread().view.getParent();

                                if (!(parent instanceof Board)) {
                                    Entry.Utils.playSound('entryMagneting');
                                    Entry.do('insertBlock', block, parent);
                                } else {
                                    const originPos = this.originPos;
                                    this.moveTo(originPos.x, originPos.y, false);
                                    this.dominate();
                                }
                            }
                        }
                        break;
                    }
                    case gs.REMOVE:
                        Entry.Utils.playSound('entryDelete');
                        Entry.do('destroyBlockBelow', this.block).isPass(fromBlockMenu);
                        break;
                }

                board.setMagnetedBlock(null);
                if (ripple) {
                    Entry.ConnectionRipple.setView(block.view).dispose();
                }
            } else if (
                gsRet === gs.REMOVE &&
                fromBlockMenu &&
                dragMode === Entry.DRAG_MODE_MOUSEDOWN
            ) {
                Entry.do('destroyBlockBelow', this.block).isPass(true);
            }
        }

        this.destroyShadow();
        delete this.originPos;
    },

    _getMagnetsInThread() {
        const magnet = { ...this.magnet };

        const lastBlock = this.block.thread?.getLastBlock?.();
        const next = lastBlock?.view?.magnet?.next;
        if (next) {
            magnet.next = next;
        } else {
            delete magnet.next;
        }

        return magnet;
    },

    _updateCloseBlock() {
        if (!this._skeleton.magnets) {
            return;
        }

        const board = this.getBoard();
        const { scale = 1 } = board || {};
        const x = this.x / scale;
        const y = this.y / scale;
        if (!this.magnetsOfThread) {
            this.magnetsOfThread = this._getMagnetsInThread();
        }
        for (const type in this.magnetsOfThread) {
            const view = _.result(
                board.getNearestMagnet(x, type === 'next' ? y + this.getBelowHeight() : y, type),
                'view'
            );

            if (view) {
                return board.setMagnetedBlock(view, type);
            }
        }
        board.setMagnetedBlock(null);
    },
};
