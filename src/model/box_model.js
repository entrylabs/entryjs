import Model from '../core/model';
import STATIC from '../util/static';

class BoxModel {
    constructor() {
        this.schema = {
            id: 0,
            type: STATIC.BOX_MODEL,
            x: 0,
            y: 0,
            width: 0,
            height: 0,
        };
        Model(this);
    }
}

Entry.BoxModel = BoxModel;

export default BoxModel;
