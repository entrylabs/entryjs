'use strict';

// BlockView 의 배경·색·선택·드래그 표시 등 블록의 겉모습을 바꾸는 메서드.
// block_view.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import _get from 'lodash/get';

export default {
    _updateBG() {
        const dragBlock = this._board.dragBlock;
        if (!dragBlock || !dragBlock.dragInstance) {
            return;
        }

        const blockView = this;
        const svgGroup = blockView.svgGroup;
        if (!(this.magnet.next || this.magnet.previous)) {
            // field block
            if (this.magneting) {
                svgGroup.attr({
                    filter: `url(#entryBlockHighlightFilter_${this.getBoard().suffix})`,
                });
                svgGroup.addClass('outputHighlight');
            } else {
                svgGroup.removeClass('outputHighlight');
                svgGroup.removeAttr('filter');
            }
            return;
        }
        const magneting = blockView.magneting;
        if (magneting) {
            const shadow = dragBlock.getShadow();
            const pos = this.getAbsoluteCoordinate();
            let magnet;
            let transform;
            if (magneting === 'previous') {
                magnet = this.magnet.next;
                transform = `translate(${pos.scaleX + magnet.x},${pos.scaleY + magnet.y})`;
            } else if (magneting === 'next') {
                magnet = this.magnet.previous;
                const dragHeight = dragBlock.getBelowHeight();
                const nextX = _get(dragBlock, 'magnet.next.x');
                transform = `translate(${pos.scaleX + magnet.x - nextX},${
                    pos.scaleY + magnet.y - dragHeight
                })`;
            }

            const $shadow = $(shadow);
            $shadow.attr({
                transform,
            });
            $shadow.removeAttr('display');

            this._clonedShadow = shadow;

            if (blockView.background) {
                blockView.background.remove();
                blockView.nextBackground.remove();
                delete blockView.background;
                delete blockView.nextBackground;
            }

            if (magneting === 'previous' && dragBlock.block.thread instanceof Entry.Thread) {
                const height = dragBlock.getBelowHeight() + this.offsetY;
                blockView.originalHeight = blockView.offsetY;
                blockView.set({
                    offsetY: height,
                });
            }
        } else {
            if (this._clonedShadow) {
                this._clonedShadow.attr({
                    display: 'none',
                });
                delete this._clonedShadow;
            }

            const height = blockView.originalHeight;
            if (height !== undefined) {
                if (blockView.background) {
                    blockView.background.remove();
                    blockView.nextBackground.remove();
                    delete blockView.background;
                    delete blockView.nextBackground;
                }
                blockView.set({
                    offsetY: height,
                });
                delete blockView.originalHeight;
            }
        }

        _.result(blockView.block.thread.changeEvent, 'notify');
    },

    addDragging() {
        this.svgGroup.addClass('dragging');
        Entry.playground.setBackpackPointEvent(true);
    },

    removeDragging() {
        this.svgGroup.removeClass('dragging');
        Entry.playground.setBackpackPointEvent(false);
    },

    addSelected() {
        document?.activeElement?.blur();
        $(this.pathGroup).insertAfter(this._nextGroup);
        this.svgGroup.removeClass('activated');
        this.svgGroup.addClass('selected');
    },

    removeSelected() {
        $(this.pathGroup).insertBefore(this._nextGroup);
        this.svgGroup.removeClass('selected');
    },

    addActivated() {
        $(this.pathGroup).insertAfter(this._nextGroup);
        this.svgGroup.removeClass('selected');
        this.svgGroup.addClass('activated');
    },

    removeActivated() {
        $(this.pathGroup).insertBefore(this._nextGroup);
        this.svgGroup.removeClass('activated');
    },

    _updateOpacity() {
        if (this.visible === false) {
            this.svgGroup.attr({ opacity: 0 });
            this.svgCommentGroup && this.svgCommentGroup.attr({ opacity: 0 });
        } else {
            this.svgGroup.removeAttr('opacity');
            this.svgCommentGroup && this.svgCommentGroup.removeAttr('opacity');
            this._setPosition();
        }
    },

    _setMovable() {
        if (this.block.isMovable() !== null) {
            this.movable = this.block.isMovable();
        } else if (this._skeleton.movable !== undefined) {
            this.movable = this._skeleton.movable;
        } else {
            this.movable = true;
        }
    },

    _setReadOnly() {
        if (this.block.isReadOnly() !== null) {
            this.readOnly = this.block.isReadOnly();
        } else if (this._skeleton.readOnly !== undefined) {
            this.readOnly = this._skeleton.readOnly;
        } else {
            this.readOnly = false;
        }
    },

    _setCopyable() {
        if (this.block.isCopyable() !== null) {
            this.copyable = this.block.isCopyable();
        } else if (this._skeleton.copyable !== undefined) {
            this.copyable = this._skeleton.copyable;
        } else {
            this.copyable = true;
        }
    },

    _updateDisplay() {
        if (this.display) {
            $(this.svgGroup).removeAttr('display');
            this._setPosition();
        } else {
            this.svgGroup.attr({
                display: 'none',
            });
        }
    },

    _updateColor() {
        let fillColor = this._schema.color;
        const { deletable, emphasized } = this.block;

        if (deletable === Entry.Block.DELETABLE_FALSE_LIGHTEN || emphasized) {
            const emphasizedColor = this._schema.emphasizedColor;
            if (!emphasizedColor) {
                fillColor = Entry.Utils.getEmphasizeColor(fillColor);
            } else {
                fillColor = emphasizedColor;
            }
        }
        this._fillColor = fillColor;
        this._path.attr({ fill: fillColor });
        this._updateContents();
    },

    setBackgroundPath() {
        const board = this.getBoard();
        if (board.dragBlock) {
            return;
        }

        this.resetBackgroundPath();

        const originPath = this._path;

        const clonedPath = originPath.cloneNode(true);
        clonedPath.setAttribute('class', 'blockBackgroundPath');
        clonedPath.setAttribute('fill', this._fillColor);

        this._backgroundPath = clonedPath;
        this.pathGroup.insertBefore(clonedPath, originPath);

        board.enablePattern();
        originPath.attr({
            fill: `url(#blockHoverPattern_${board.suffix})`,
        });
    },

    resetBackgroundPath() {
        const board = this.getBoard();
        if (!this._backgroundPath || !board || !board.disablePattern) {
            return;
        }

        board.disablePattern();
        _.result($(this._backgroundPath), 'remove');
        this._backgroundPath = null;
        this._path.attr({ fill: this._fillColor });
    },
};
