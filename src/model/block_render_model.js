import Model from '../core/model';
import STATIC from '../util/static';

class BlockRenderModel {
    constructor() {
        this.schema = {
            id: 0,
            type: STATIC.BLOCK_RENDER_MODEL,
            x: 0,
            y: 0,
            width: 0,
            height: 0,
            magneting: false,
        };
        Model(this);
    }
}

Entry.BlockRenderModel = BlockRenderModel;

export default BlockRenderModel;
