import Thread from '../thread';
import generateId from '../../util/functions/generateId';

/**
 * 명령(undo 기록)을 거쳐 블록을 더하고, 옮기고, 끼우고, 지우고, 복사하는 메서드.
 * block.js 가 Block.prototype 에 붙인다.
 */
export default {
    doAdd() {
        this.getCode().changeEvent.notify();
    },

    doMove() {
        this._updatePos();
        this.getCode().changeEvent.notify();
    },

    doInsert(targetBlock) {
        if (this.getBlockType() === 'basic') {
            this.insert(targetBlock);
        } else {
            this.replace(targetBlock);
        }
    },

    doDestroy(animate) {
        this.destroy(animate);
        if (this.thread && this.thread.updateValueBlock) {
            this.thread.updateValueBlock();
        }
        this.getCode().changeEvent.notify();
        return this;
    },

    doDestroyBelow(animate) {
        this.destroy(animate, true);
        this.getCode().changeEvent.notify();
        return this;
    },

    copy() {
        const thread = this.getThread();
        const cloned = [];
        if (thread instanceof Thread) {
            const index = thread.getBlocks().indexOf(this);
            const json = thread.toJSON(true, index);
            for (let i = 0; i < json.length; i++) {
                cloned.push(json[i]);
            }
        } else {
            cloned.push(this.toJSON(true));
        }

        const { x, y } = this.view.getAbsoluteCoordinate();
        const block = cloned[0];
        block.x = x + 15;
        block.y = y + 15;
        block.id = generateId();

        return cloned;
    },

    copyToClipboard() {
        Entry.clipboard = this.copy();
    },

    separate(count, index) {
        this.thread.separate(this, count, index);
        this._updatePos();
        this.getCode().changeEvent.notify();
    },

    insert(targetBlock) {
        const blocks = this.thread.cut(this);
        if (targetBlock instanceof Thread) {
            targetBlock.insertByBlock(null, blocks);
        } else {
            targetBlock.insertAfter(blocks);
        }
        this._updatePos();
        this.getCode().changeEvent.notify();
    },

    replace(targetBlock) {
        if (!targetBlock) {
            console.error('replace error: target not exist');
            return;
        }
        this.thread.cut(this);
        targetBlock.getThread().replace(this);
        this.getCode().changeEvent.notify();
    },
};
