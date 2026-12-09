'use strict';

// 공통 상수와 객체 헬퍼. Entry.Utils 를 만드므로 가장 먼저 불러야 한다.

import numberMod from '../functions/numberMod';
import generateHash from '../functions/generateHash';
import generateId from '../functions/generateId';

Entry.Utils = {};

Entry.TEXT_ALIGN_CENTER = 0;

Entry.TEXT_ALIGN_LEFT = 1;

Entry.TEXT_ALIGN_RIGHT = 2;

Entry.TEXT_ALIGNS = ['center', 'left', 'right'];

Entry.clipboard = null;

Entry.CANVAS_MIN_WIDTH = 162;

Entry.CANVAS_DEFAULT_WIDTH = 324;

Entry.CANVAS_MAX_WIDTH = 640;

//block drag mode for Entry.BlockView
Entry.DRAG_MODE_NONE = 0;

Entry.DRAG_MODE_MOUSEDOWN = 1;

Entry.DRAG_MODE_DRAG = 2;

/**
 * override native prototype to add useful method.
 */
Entry.overridePrototype = function () {
    /** modulo include negative number */
    Number.prototype.mod = function (n) {
        // 음수 보정을 위해서 존재하는 기능
        // INFO : https://stackoverflow.com/q/4467539 (javascript modulo gives a negative result)
        return numberMod(this, n);
    };

    //polyfill
    if (!String.prototype.repeat) {
        String.prototype.repeat = function (count) {
            'use strict';
            if (this == null) {
                throw new TypeError(`can't convert ${this} to object`);
            }
            let str = `${this}`;
            count = +count;
            if (count != count) {
                count = 0;
            }
            if (count < 0) {
                throw new RangeError('repeat count must be non-negative');
            }
            if (count == Infinity) {
                throw new RangeError('repeat count must be less than infinity');
            }
            count = Math.floor(count);
            if (str.length == 0 || count == 0) {
                return '';
            }
            // Ensuring count is a 31-bit integer allows us to heavily optimize the
            // main part. But anyway, most current (August 2014) browsers can't handle
            // strings 1 << 28 chars or longer, so:
            if (str.length * count >= 1 << 28) {
                throw new RangeError('repeat count must not overflow maximum string size');
            }
            let rpt = '';
            for (;;) {
                if ((count & 1) == 1) {
                    rpt += str;
                }
                count >>>= 1;
                if (count == 0) {
                    break;
                }
                str += str;
            }
            // Could we try:
            // return Array(count + 1).join(this);
            return rpt;
        };
    }
};

Entry.Utils.generateId = generateId;

/**
 * Raise error when assert condition fail.
 * @param {!boolean} condition assert condition.
 * @param {?string} message assert message will be shown when assert fail.
 */
Entry.assert = function (condition, message) {
    if (!condition) {
        throw Error(message || 'Assert failed');
    }
};

/**
 * Generate random hash
 * @return {string}
 */
Entry.generateHash = generateHash;

/*
 * Inspect input value exists already in an array
 * @param {String} targetValue
 * @param {String} identifier
 * @param {Array} arr
 * @return {boolean} return true when target value exists already
 */
Entry.isExist = function (targetValue, identifier, arr) {
    return !!_.find(arr, { [identifier]: targetValue });
};

Entry.cloneSimpleObject = function (object) {
    return _.clone(object);
};

//maybe deprecated
Entry.findObjsByKey = function (arr, keyName, key) {
    const result = [];
    for (let i = 0; i < arr.length; i++) {
        if (arr[i][keyName] == key) {
            result.push(arr[i]);
        }
    }
    return result;
};

Entry.isEmpty = _.isEmpty;

Entry.Utils.inherit = function (parent, child) {
    function F() {}

    F.prototype = parent.prototype;
    child.prototype = new F();
    return child;
};

Entry.Utils.COLLISION = {
    NONE: 0,
    UP: 1,
    RIGHT: 2,
    LEFT: 3,
    DOWN: 4,
};

Entry.Utils.copy = function (target) {
    return JSON.parse(JSON.stringify(target));
};
