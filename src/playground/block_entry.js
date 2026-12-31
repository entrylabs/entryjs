'use strict';

// DataTable 과 location 을 쓰는 블록은 blocks/block_entry/looks_moving.js 로 옮겼다.
// 두 모듈이 처음 실행되는 시점은 그대로 두려고 여기서 계속 불러온다.
import '../class/DataTable';
import _toPath from 'lodash/toPath';
require('../util/location');

if (typeof global.Entry !== 'object') {
    global.Entry = {};
}

if (typeof exports === 'object') {
    /* IGNORE_WEBPACK:START */
    const Lang = require('../../extern/lang/ko.js').Lang;
    global.Lang = Lang;
    /* IGNORE_WEBPACK:END */
    if (typeof EntryStatic !== 'object') {
        global.EntryStatic = {};
    }
}

if (!Entry.block) {
    Entry.block = {};
}

// 블록 파라미터의 codeMap 은 'Entry.CodeMap.Entry.set_color[0]' 처럼 Entry 에서 시작하는 경로다.
// 예전 eval(codeMap) 과 결과를 맞추려고 Entry 부터 경로를 한 단계씩 그대로 따라간다.
// 중간 경로가 없으면 eval 처럼 TypeError 를 던진다. (하드웨어 블록 일부가 없는 경로를 참조한다)
function getCodeMap(codeMap) {
    if (!codeMap) {
        return undefined;
    }
    return _toPath(codeMap).reduce((target, key) => target[key], { Entry });
}

function getConverters() {
    const c = {};
    c.keyboardCode = function (key, value) {
        let code;

        if (key) {
            code = key.toUpperCase();
        }

        const map = {
            32: 'space',
            13: 'enter',
            38: 'up',
            37: 'left',
            39: 'right',
            40: 'down',
        };

        code = map[value] || code || value;
        if (!Entry.Utils.isNumber(code)) {
            return code;
        } else {
            return '"()"'.replace('"()"', code);
        }
    };

    c.returnStringKey = function (key, value) {
        if ((!value && typeof value !== 'number') || value === 'null') {
            return 'None';
        }
        key = String(key);
        if (value === 'mouse') {
            key = 'mouse';
        }

        const name = Entry.TextCodingUtil.dropdownDynamicIdToNameConvertor(value, this.menuName);
        if (name) {
            key = name;
        }
        const codeMap = getCodeMap(this.codeMap);
        const codeMapKey = value;
        if (codeMap) {
            const codeMapValue = codeMap[codeMapKey];
            if (codeMapValue) {
                key = codeMapValue;
            }
        }

        key = key.replace(/"/gi, '');
        return '"()"'.replace('()', key);
    };

    c.returnRawStringKey = function (key, value) {
        if ((!value && typeof value !== 'number') || value === 'null') {
            return 'None';
        }
        key = String(key);
        if (value === 'mouse') {
            key = value;
        }
        const name = Entry.TextCodingUtil.dropdownDynamicIdToNameConvertor(value, this.menuName);
        if (name) {
            key = name;
        }
        key = key.replace(/"/gi, '');
        return '"()"'.replace('"()"', key);
    };

    c.returnStringValue = function (key, value) {
        if ((!value && typeof value !== 'number') || value === 'null') {
            return 'None';
        }

        const codeMap = getCodeMap(this.codeMap);
        const codeMapKey = value;
        if (codeMap) {
            const codeMapValue = codeMap[codeMapKey];
            if (codeMapValue) {
                value = codeMapValue;
            }
        }
        return '"()"'.replace('()', value);
    };

    c.returnOperator = function (key, value) {
        const map = {
            EQUAL: '==',
            GREATER: '>',
            LESS: '<',
            GREATER_OR_EQUAL: '>=',
            LESS_OR_EQUAL: '<=',
            PLUS: '+',
            MINUS: '-',
            MULTI: '*',
            DIVIDE: '/',
            NOT_EQUAL: '!=',
            '!=': 'NOT_EQUAL',
            '==': 'EQUAL',
            '>': 'GREATER',
            '<': 'LESS',
            '>=': 'GREATER_OR_EQUAL',
            '<=': 'LESS_OR_EQUAL',
            '+': 'PLUS',
            '-': 'MINUS',
            '*': 'MULTI',
            '/': 'DIVIDE',
            AND: 'and',
            OR: 'or',
            QUOTIENT: '//',
            MOD: '%',
        };
        return map[value];
    };

    c.returnRawNumberValueByKey = function (key, value) {
        //return String(key).replace(/\D/, '');
        return key;
    };

    c.returnStringOrNumberByValue = function (key, value) {
        if (!Entry.Utils.isNumber(value)) {
            value = value.replace(/"/gi, '');
            return '"()"'.replace('()', value);
        } else {
            return value;
        }
    };

    c.returnObjectOrStringValue = function (key, value) {
        if (Entry.container && Entry.container.getObject(value)) {
            const objectName = Entry.container.getObject(value).name;
            return '"()"'.replace('()', objectName);
        } else {
            const codeMap = getCodeMap(this.codeMap);
            const codeMapKey = value;
            if (codeMap) {
                const codeMapValue = codeMap[codeMapKey];
                if (codeMapValue) {
                    value = codeMapValue;
                }
            }
            value = value.replace(/"/gi, '');
            return '"()"'.replace('()', value);
        }
    };

    c.returnStringValueUpperCase = function (key, value) {
        const codeMap = getCodeMap(this.codeMap);
        const codeMapKey = value;
        if (codeMap) {
            const codeMapValue = codeMap[codeMapKey];
            if (codeMapValue) {
                value = codeMapValue;
            }
        }
        return '"()"'.replace('()', value).toUpperCase();
    };

    c.returnValueUpperCase = function (key, value) {
        const codeMap = getCodeMap(this.codeMap);
        const codeMapKey = value;
        if (codeMap) {
            const codeMapValue = codeMap[codeMapKey];
            if (codeMapValue) {
                value = codeMapValue;
            }
        }
        return value.toUpperCase();
    };

    c.returnStringValueLowerCase = function (key, value) {
        const codeMap = getCodeMap(this.codeMap);
        const codeMapKey = value;
        if (codeMap) {
            const codeMapValue = codeMap[codeMapKey];
            if (codeMapValue) {
                value = codeMapValue;
            }
        }
        return '"()"'.replace('()', value).toLowerCase();
    };

    c.returnValuePartialUpperCase = function (key, value) {
        const codeMap = getCodeMap(this.codeMap);
        const codeMapKey = value;
        if (codeMap) {
            const codeMapValue = codeMap[codeMapKey];
            if (codeMapValue) {
                value = codeMapValue;
            }
        }
        const dot = value.indexOf('.') + 1;
        if (dot > 1) {
            return (
                value.charAt(0).toUpperCase() +
                value.substring(1, dot) +
                value.substring(dot).toUpperCase()
            );
        } else {
            return value.toUpperCase();
        }
    };
    return c;
}

const blocks = require('./blocks');

// 블록 정의는 blocks/block_entry/ 에 나눠 두었다. 배열 순서가 Entry.block 의 키 순서다.
const entryBlockList = [
    require('./blocks/block_entry/helper'),
    require('./blocks/block_entry/values_calc'),
    require('./blocks/block_entry/looks_moving'),
    require('./blocks/block_entry/sound_judgement'),
    require('./blocks/block_entry/jr'),
    require('./blocks/block_entry/maze'),
    require('./blocks/block_entry/ai_maze'),
    require('./blocks/block_entry/hidden'),
];

function getBlocks() {
    return Object.assign({}, ...entryBlockList.map((item) => item.getBlocks()));
}

function inheritBlockSchemaOf(type) {
    const block = Entry.block[type];
    if (!block.isNotFor) {
        block.isNotFor = [];
    }
    if (block.parent) {
        const F = function () {};
        F.prototype = Entry.block[block.parent];
        const schema = new F();
        schema.syntax = undefined;
        for (const key in block) {
            schema[key] = block[key];
        }
        Entry.block[type] = schema;
    }
}

function inheritBlockSchema() {
    for (const type in Entry.block) {
        inheritBlockSchemaOf(type);
    }
}

function assignBlocks() {
    Entry.block.converters = getConverters();
    Entry.block.changeBlockText = function (key, text) {
        const block = this[key];
        if (block) {
            block.params[0].text = text;
        }
    };
    Entry.block.changeBlockEvent = function (key, event, callback) {
        const block = this[key];
        if (block) {
            block.events[event] = [callback];
        }
    };
    Entry.block = Object.assign(Entry.block, getBlocks(), blocks.getBlocks());
}

function applySetLanguage(hasSetLanguageObj) {
    if ('setLanguage' in hasSetLanguageObj) {
        const hwLang = hasSetLanguageObj.setLanguage();
        const data = hwLang[Lang.type] || hwLang[Lang.fallbackType];
        for (const key in data) {
            Object.assign(Lang[key], data[key]);
        }
    }
}

Entry.reloadBlock = function () {
    Object.values(Entry.HARDWARE_LIST).forEach(applySetLanguage);
    Object.values(Entry.HARDWARE_LITE_LIST).forEach(applySetLanguage);
    assignBlocks();
    inheritBlockSchema();
};

/**
 * 늦게 도착한 하드웨어 블록을 등록한다. reloadBlock 과 같은 순서(언어 적용 -> 블록 등록 ->
 * 상속 처리)로 하되, 이미 등록된 블록은 다시 만들지 않고 하드웨어 블록만 더한다.
 * @return {string[]} 등록한 하드웨어 블록 이름
 */
Entry.applyHardwareBlocks = function () {
    Object.values(Entry.HARDWARE_LIST).forEach(applySetLanguage);
    Object.values(Entry.HARDWARE_LITE_LIST).forEach(applySetLanguage);
    const hardwareBlocks = blocks.getHardwareBlocks();
    Object.assign(Entry.block, hardwareBlocks);
    const types = Object.keys(hardwareBlocks);
    types.forEach(inheritBlockSchemaOf);
    return types;
};

Entry.reloadBlock();

Entry.destroyBlock = function () {
    blocks.destroyBlockList.forEach((fn) => {
        fn();
    });
};

if (typeof exports === 'object') {
    exports.block = Entry.block;
    exports.assignBlocks = assignBlocks;
}
