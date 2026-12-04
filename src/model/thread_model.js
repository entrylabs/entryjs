import Model from '../core/model';
import STATIC from '../util/static';

class ThreadModel {
    constructor() {
        this.schema = {
            id: 0,
            type: STATIC.THREAD_MODEL,
            x: 0,
            y: 0,
            width: 0,
            minWidth: 0,
            height: 0,
        };
        Model(this);
    }
}

Entry.ThreadModel = ThreadModel;

export default ThreadModel;
