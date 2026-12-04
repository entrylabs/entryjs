'use strict';

// Board 에서 끌고 있는 블록이 붙을 수 있는 자리(자석)를 모으고 가장 가까운 자리를 찾는 메서드.
// board.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import Comment from '../comment';

export default {
    generateCodeMagnetMap() {
        const code = this.code;
        const dragBlock = this.dragBlock;
        if (!(code && dragBlock)) {
            return;
        }

        //reset magnetMap
        this._magnetMap = {};

        for (const targetType in dragBlock.magnet) {
            if (
                targetType === 'next' &&
                dragBlock.thread && // 파이썬 변환 후 basic skeleton 블록이 필드에 있는 경우 제외
                dragBlock.block.getLastBlock().view.magnet.next === undefined
            ) {
                continue;
            }

            const metaData = this._getCodeBlocks(code, targetType).sort(
                (a, b) => a.point - b.point
            );

            metaData.unshift({ point: -Number.MAX_VALUE, blocks: [] });

            for (let i = 1; i < metaData.length; i++) {
                const pointData = metaData[i];
                let includeData = pointData;
                const block = pointData.startBlock;
                if (block) {
                    const limit = pointData.endPoint;
                    let index = i;
                    while (limit > includeData.point) {
                        includeData.blocks.push(block);
                        index++;
                        includeData = metaData[index];
                        if (!includeData) {
                            break;
                        }
                    }
                    delete pointData.startBlock;
                }
                pointData.endPoint = Number.MAX_VALUE;
                metaData[i - 1].endPoint = pointData.point;
            }

            this._magnetMap[targetType] = metaData;
        }
    },

    _getCodeBlocks(code, targetType) {
        let func;
        switch (targetType) {
            case 'previous':
                func = this._getNextMagnets;
                break;
            case 'next':
                func = this._getPreviousMagnets;
                break;
            case 'string':
            case 'boolean':
                func = this._getFieldMagnets;
                break;
            case 'param':
                func = this._getOutputMagnets;
                break;
            default:
                return [];
        }

        return code
            .getThreads()
            .reduce(
                (blocks, thread) =>
                    blocks.concat(func.call(this, thread, thread.view.zIndex, null, targetType)),
                []
            );
    },

    _getNextMagnets(thread, zIndex, offset, targetType) {
        offset = offset ? offset : { x: 0, y: 0 };
        const blocks = thread.getBlocks();
        let statementBlocks = [];
        const metaData = [];
        let cursorX = offset.x;
        let cursorY = offset.y;

        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            const blockView = block.view;
            blockView.zIndex = zIndex;
            if (blockView.dragInstance) {
                break;
            }

            cursorY += blockView.y / this.scale;
            cursorX += blockView.x;
            let endPoint = cursorY + 1;
            if (blockView.magnet.next) {
                endPoint += blockView.height;
                metaData.push({
                    point: cursorY,
                    endPoint,
                    startBlock: block,
                    blocks: [],
                });
                metaData.push({
                    point: endPoint,
                    blocks: [],
                });
                blockView.absX = cursorX;
            }
            if (block.statements) {
                zIndex += 0.01;
                for (let j = 0; j < block.statements.length; j++) {
                    const thread = block.statements[j];
                    const statement = block.view._statements[j];
                    statement.zIndex = zIndex;
                    statement.absX = cursorX + statement.x * this.scale;
                    metaData.push({
                        point: statement.y + cursorY - 30,
                        endPoint: statement.y + cursorY,
                        startBlock: statement,
                        blocks: [],
                    });
                    metaData.push({
                        point: statement.y + cursorY + statement.height,
                        blocks: [],
                    });
                    zIndex += 0.01;
                    statementBlocks = statementBlocks.concat(
                        this._getNextMagnets(
                            thread,
                            zIndex,
                            {
                                x: statement.x * this.scale + cursorX,
                                y: statement.y + cursorY,
                            },
                            targetType
                        )
                    );
                }
            }
            if (blockView.magnet.next) {
                cursorY += blockView.magnet.next.y;
                cursorX += blockView.magnet.next.x * this.scale;
            }
        }
        return statementBlocks.concat(metaData);
    },

    _getPreviousMagnets(thread, zIndex, offset) {
        offset = offset ? offset : { x: 0, y: 0 };
        const blocks = thread.getBlocks();
        const metaData = [];
        let cursorX = offset.x;
        let cursorY = offset.y;

        const block = blocks[0];
        const blockView = block.view;
        blockView.zIndex = zIndex;
        if (blockView.dragInstance) {
            return [];
        }
        cursorY += blockView.y / this.scale - 15;
        cursorX += blockView.x;
        let endPoint = cursorY + 1;
        if (blockView.magnet.previous) {
            endPoint += blockView.height;
            metaData.push({
                point: cursorY,
                endPoint,
                startBlock: block,
                blocks: [],
            });
            metaData.push({
                point: endPoint,
                blocks: [],
            });
            blockView.absX = cursorX;
            return metaData;
        }
        return [];
    },

    _getFieldMagnets(thread, zIndex, offset, targetType) {
        offset = offset ? offset : { x: 0, y: 0 };
        const blocks = thread.getBlocks();
        let statementBlocks = [];
        let metaData = [];
        let cursorX = offset.x;
        let cursorY = offset.y;
        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            if (block instanceof Comment) {
                break;
            }
            if (!block.assemble) {
                break;
            }
            const blockView = block.view;
            if (blockView.dragInstance) {
                break;
            }
            blockView.zIndex = zIndex;
            cursorY += blockView.y / this.scale;
            cursorX += blockView.x;
            metaData = metaData.concat(
                this._getFieldBlockMetaData(blockView, cursorX, cursorY, zIndex, targetType)
            );
            if (block.statements) {
                zIndex += 0.01;
            }
            for (let j = 0; j < block.statements.length; j++) {
                const thread = block.statements[j];
                const statement = block.view._statements[j];
                statementBlocks = statementBlocks.concat(
                    this._getFieldMagnets(
                        thread,
                        zIndex,
                        {
                            x: statement.x * this.scale + cursorX,
                            y: statement.y + cursorY,
                        },
                        targetType
                    )
                );
            }
            if (blockView.magnet.next) {
                cursorY += blockView.magnet.next.y;
                cursorX += blockView.magnet.next.x * this.scale;
            }
        }
        return statementBlocks.concat(metaData);
    },

    _getFieldBlockMetaData(blockView, cursorX, cursorY, zIndex, targetType) {
        const contents = blockView._contents;
        let metaData = [];
        cursorY += blockView.contentPos.y;
        for (let i = 0; i < contents.length; i++) {
            const content = contents[i];
            if (!(content instanceof Entry.FieldBlock)) {
                continue;
            }
            const contentBlock = content._valueBlock;
            if (contentBlock.view.dragInstance) {
                continue;
            }
            const startX = cursorX + content.box.x * this.scale;
            const startY = cursorY + content.box.y + (blockView.contentHeight % 1000) * -0.5;
            const endY = cursorY + content.box.y + content.box.height;
            if (content.acceptType !== targetType && content.acceptType !== 'boolean') {
                if (targetType === 'boolean') {
                    const contentBlockView = contentBlock.view;
                    metaData = metaData.concat(
                        this._getFieldBlockMetaData(
                            contentBlockView,
                            startX + contentBlockView.contentPos.x * this.scale,
                            startY + contentBlockView.contentPos.y,
                            zIndex,
                            targetType
                        )
                    );
                }
                continue;
            }
            if (content.acceptType === targetType) {
                metaData.push({
                    point: startY,
                    endPoint: endY,
                    startBlock: contentBlock,
                    blocks: [],
                });
                metaData.push({
                    point: endY,
                    blocks: [],
                });
            }
            const contentBlockView = contentBlock.view;
            contentBlockView.absX = startX;
            contentBlockView.zIndex = zIndex;
            metaData = metaData.concat(
                this._getFieldBlockMetaData(
                    contentBlockView,
                    startX + contentBlockView.contentPos.x * this.scale,
                    startY + contentBlockView.contentPos.y,
                    zIndex + 0.01,
                    targetType
                )
            );
        }
        return metaData;
    },

    _getOutputMagnets(thread, zIndex, offset, targetType) {
        offset = offset ? offset : { x: 0, y: 0 };
        const blocks = thread.getBlocks();
        let statementBlocks = [];
        let metaData = [];
        let cursorX = offset.x;
        let cursorY = offset.y;
        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            const blockView = block.view;
            if (blockView instanceof Comment) {
                continue;
            }
            if (blockView.dragInstance) {
                break;
            }
            blockView.zIndex = zIndex;
            cursorY += blockView.y / this.scale;
            cursorX += blockView.x;
            metaData = metaData.concat(
                this._getOutputMetaData(blockView, cursorX, cursorY, zIndex, targetType)
            );
            if (block.statements) {
                zIndex += 0.01;
            }
            for (let j = 0; j < block.statements.length; j++) {
                const thread = block.statements[j];
                const statement = block.view._statements[j];
                statementBlocks = statementBlocks.concat(
                    this._getOutputMagnets(
                        thread,
                        zIndex,
                        {
                            x: statement.x * this.scale + cursorX,
                            y: statement.y + cursorY,
                        },
                        targetType
                    )
                );
            }
            if (blockView.magnet.next) {
                cursorY += blockView.magnet.next.y;
                cursorX += blockView.magnet.next.x * this.scale;
            }
        }
        return statementBlocks.concat(metaData);
    },

    _getOutputMetaData(blockView, cursorX, cursorY, zIndex, targetType) {
        const contents = blockView._contents;
        let metaData = [];
        cursorX += blockView.contentPos.x * this.scale;
        cursorY += blockView.contentPos.y;
        for (let i = 0; i < contents.length; i++) {
            const content = contents[i];
            const contentScaleX = content.box.x * this.scale;
            const startX = cursorX + contentScaleX;
            const startY = cursorY - 24;
            const endY = cursorY;
            if (content instanceof Entry.FieldBlock) {
                if (content.acceptType === targetType) {
                    metaData.push({
                        point: startY,
                        endPoint: endY,
                        startBlock: content,
                        blocks: [],
                    });
                    metaData.push({
                        point: endY,
                        blocks: [],
                    });
                    content.absX = startX;
                    content.zIndex = zIndex;
                    content.width = 20;
                }

                const contentBlock = content._valueBlock;
                if (contentBlock) {
                    metaData = metaData.concat(
                        this._getOutputMetaData(
                            contentBlock.view,
                            startX,
                            cursorY + content.box.y,
                            zIndex + 0.01,
                            targetType
                        )
                    );
                }
                continue;
            } else if (content instanceof Entry.FieldOutput) {
                if (content.acceptType !== targetType) {
                    continue;
                }
                metaData.push({
                    point: startY,
                    endPoint: endY,
                    startBlock: content,
                    blocks: [],
                });
                metaData.push({
                    point: endY,
                    blocks: [],
                });
                content.absX = startX;
                content.zIndex = zIndex;
                content.width = 20;
                const contentBlock = content._valueBlock;
                if (!contentBlock) {
                    continue;
                }
                if (contentBlock.view.dragInstance) {
                    continue;
                }
                const contentBlockView = contentBlock.view;
                metaData = metaData.concat(
                    this._getOutputMetaData(
                        contentBlockView,
                        cursorX + contentScaleX,
                        cursorY + content.box.y,
                        zIndex + 0.01,
                        targetType
                    )
                );
            }
        }
        return metaData;
    },

    getNearestMagnet(x, y, targetType) {
        const targetArray = this._magnetMap[targetType];
        if (!targetArray || targetArray.length === 0) {
            return;
        }

        let minIndex = 0;
        let maxIndex = targetArray.length - 1;
        let index;
        let pointData;
        let result = null;
        const searchValue = targetType === 'previous' ? y - 15 : y;
        const leftOffset = ['previous', 'next'].indexOf(targetType) > -1 ? 20 : 0;
        while (minIndex <= maxIndex) {
            index = ((minIndex + maxIndex) / 2) | 0;
            pointData = targetArray[index];
            if (searchValue < pointData.point) {
                maxIndex = index - 1;
            } else if (searchValue > pointData.endPoint) {
                minIndex = index + 1;
            } else {
                const blocks = pointData.blocks;
                for (let i = 0; i < blocks.length; i++) {
                    const blockView = blocks[i].view;
                    const minX = blockView.absX / this.scale - leftOffset;
                    const maxX = blockView.width + minX;
                    if (minX < x && x < maxX) {
                        const resultBlock = pointData.blocks[i];
                        if (!result || result.view.zIndex < resultBlock.view.zIndex) {
                            result = pointData.blocks[i];
                        }
                    }
                }
                return result;
            }
        }
        return null;
    },
};
