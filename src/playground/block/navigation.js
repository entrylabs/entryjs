import Thread from '../thread';
import Code from '../code';
import Block from '../block';

/**
 * 스레드 안에서 앞뒤 블록, 출력 블록, 맨 위 블록을 찾고 포인터로 위치를 나타내는 메서드.
 * block.js 가 Block.prototype 에 붙인다.
 */
export default {
    getPrevBlock() {
        return this.thread.getPrevBlock(this);
    },

    getNextBlock() {
        return this.thread.getNextBlock(this) || null;
    },

    getFirstBlock() {
        return this.thread.getFirstBlock();
    },

    getLastBlock() {
        return this.thread.getLastBlock();
    },

    getPrevOutputBlock() {
        const thread = this.thread;
        if (thread instanceof Entry.FieldOutput) {
            return thread._block;
        }
        return null;
    },

    getOutputBlock() {
        const params = this._schema.params;
        for (let i = 0; params && i < params.length; i++) {
            const paramDef = params[i];
            if (paramDef.type === 'Output') {
                return this.params[i];
            }
        }
        return null;
    },

    getTerminateOutputBlock() {
        let block = this;
        while (true) {
            const outputBlock = block.getOutputBlock();
            if (!outputBlock) {
                return block;
            }
            block = outputBlock;
        }
    },

    getOutputBlockCount(count = 0) {
        const outputBlock = this.getOutputBlock();
        if (outputBlock) {
            return outputBlock.getOutputBlockCount(count + 1);
        } else {
            return count;
        }
    },

    getBlockType() {
        if (!this.view) {
            return null;
        }
        const skeleton = Entry.skeleton[this._schema.skeleton];

        if (!skeleton.magnets) {
            return null;
        }

        const magnet = skeleton.magnets(this.view);
        if (magnet.next || magnet.previous) {
            return 'basic';
        } else if (magnet.boolean || magnet.string) {
            return 'field';
        } else if (magnet.output || magnet.param) {
            return 'output';
        } else {
            return null;
        }
    },

    indexOfStatements(statement) {
        return this.statements.indexOf(statement);
    },

    pointer(pointer = []) {
        return this.thread.pointer(pointer, this);
    },

    targetPointer() {
        const pointer = this.thread.pointer([], this);
        if (pointer.length === 4 && pointer[3] === 0) {
            pointer.pop();
        } else if (pointer[pointer.length - 2] > -1) {
            if (pointer[pointer.length - 1] === 0) {
                pointer.pop();
            } else {
                pointer[pointer.length - 1] = pointer[pointer.length - 1] - 1;
            }
        }
        return pointer;
    },

    getDataByPointer(pointer) {
        pointer = pointer.concat();
        const data = this.params[pointer.shift()];
        if (pointer.length) {
            if (data.getDataByPointer) {
                return data.getDataByPointer(pointer);
            } else {
                return null;
            }
        } else {
            return data;
        }
    },

    getBlockList(excludePrimitive, type) {
        const blocks = [];
        const currentType = type || this.type;

        if (!this._schema && !this.loadSchema()) {
            return blocks;
        }

        if (excludePrimitive && this._schema.isPrimitive) {
            return blocks;
        }

        currentType === this.type && blocks.push(this);

        return [...this.params, ...this.statements].reduce((blocks, value) => {
            const constructor = value && value.constructor;
            if (constructor !== Block && constructor !== Thread) {
                return blocks;
            }

            return blocks.concat(value.getBlockList(excludePrimitive, type));
        }, blocks);
    },

    getFuncId() {
        // 함수를 부를 때마다 읽는다. type 이 같으면 지난 결과를 쓴다.
        if (this._funcIdType === this.type) {
            return this._funcId;
        }
        const ret = /func_(.*)/.exec(this.type);
        this._funcIdType = this.type;
        this._funcId = ret ? ret[1] : undefined;
        return this._funcId;
    },

    getRootBlock() {
        let block = this;

        while (block) {
            const thread = block.getThread();
            const parent = thread.parent;

            if (!parent) {
                //field block
                block = thread._block;
            } else if (parent instanceof Code) {
                //thread
                block = thread.getFirstBlock();
                break;
            } else if (parent instanceof Block) {
                //statement
                block = thread.parent;
            } else if (parent instanceof Entry.FieldBlock) {
                break;
            } else {
                block = undefined;
            }
        }

        return block;
    },
};
