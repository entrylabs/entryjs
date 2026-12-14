'use strict';

// 블록에 붙지 않은 Comment 를 끌 때 붙일 수 있는 블록을 찾고 표시하는 메서드.
// comment.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

export default {
    getBlocksInThreads(threads) {
        let blockMap = [];
        for (const thread of threads) {
            const blocks = thread.getBlocks();
            for (const block of blocks) {
                let blocksInStatement = [];
                if (block.statements) {
                    blocksInStatement = this.getBlocksInThreads(block.statements);
                }
                blockMap = [block, ...blocksInStatement, ...blockMap];
            }
        }
        return blockMap;
    },

    generateCommentableBlocks() {
        this.connectableBlocks = [];
        this.connectableBlockCoordinate = null;
        if (this.block) {
            return;
        }

        const threads = (this.code && this.code.getThreads()) || [];
        const blockMap = this.getBlocksInThreads(threads);
        for (const index in blockMap) {
            const block = blockMap[index];
            if (block instanceof Entry.Block && !block.comment && block.isCommentable()) {
                const coordinate = block.view.getAbsoluteCoordinate();
                const { width, height, topFieldHeight } = block.view;
                this.connectableBlocks.push({
                    id: block.id,
                    x1: coordinate.scaleX,
                    y1: coordinate.scaleY,
                    x2: coordinate.scaleX + width,
                    y2: coordinate.scaleY + (topFieldHeight || height),
                });
            }
        }
    },

    checkConnectableBlock() {
        if (this.block) {
            return;
        }
        if (
            this.connectableBlockCoordinate &&
            this.isOnConnectableBlock(this.connectableBlockCoordinate)
        ) {
            return;
        }
        this.removeSelected();
        for (const coordinate of this.connectableBlocks) {
            if (this.isOnConnectableBlock(coordinate)) {
                this.connectableBlockView = this.code.findById(coordinate.id).view;
                this.board.setSelectedBlock(this.connectableBlockView);
                this.connectableBlockCoordinate = coordinate;
                return;
            }
        }
    },

    removeSelected() {
        if (this.connectableBlockView) {
            this.connectableBlockView.removeSelected();
            this.connectableBlockView = null;
        }
        this.connectableBlockCoordinate = null;
    },

    isOnConnectableBlock(coordinate) {
        const { x1, y1, x2, y2 } = coordinate;
        const { moveX: x, moveY: y } = this;
        return x1 <= x && x < x2 && y1 <= y && y < y2;
    },
};
