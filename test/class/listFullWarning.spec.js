/**
 * 리스트 5,000개 초과 경고(ListVariable._showListFullWarning)
 *
 * 경고가 떠 있는 동안 다시 넘치면 새 경고를 만들지 않는다.
 */

global.Entry = {};
global._ = require('lodash');

const anyValue = new Proxy(function stub() {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => 'stub' : anyValue),
    apply: () => anyValue,
});
global.EntryStatic = anyValue;
global.Lang = anyValue;

jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../src/graphicEngine/GEDragHelper', () => ({ GEDragHelper: {} }));
jest.mock('../../src/extensions/CloudVariable', () => ({ getInstance: () => ({}) }));
jest.mock('../../src/class/DataTable', () => ({}));
jest.mock('../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../src/util/utils');

const { default: ListVariable } = require('../../src/class/variable/listVariable');

const LIMIT = 5000;

function createList(length) {
    const array = Array.from({ length }, (_, i) => ({ data: i + 1 }));
    return new ListVariable({ name: 'list', variableType: 'list', array });
}

// 실제 토스트처럼 화면에 붙은 요소를 돌려준다
function showToast() {
    const toast = document.createElement('div');
    document.body.appendChild(toast);
    return toast;
}

beforeEach(() => {
    document.body.innerHTML = '';
    ListVariable.fullWarningToast_ = undefined;
    Entry.toast = { warning: jest.fn(showToast) };
    Entry.modal = { alert: jest.fn() };
    Entry.addEventListener = jest.fn();
});

describe('리스트 5,000개 초과 경고', () => {
    test('경고가 떠 있는 동안에는 계속 넘쳐도 경고를 하나만 띄운다', () => {
        const list = createList(LIMIT);
        for (let i = 0; i < 1000; i++) {
            list.appendValue('x');
        }
        expect(list.getArray()).toHaveLength(LIMIT);
        expect(Entry.toast.warning).toHaveBeenCalledTimes(1);
    });

    test('경고가 사라진 뒤 다시 넘치면 경고를 다시 띄운다', () => {
        const list = createList(LIMIT);
        list.appendValue('x');
        ListVariable.fullWarningToast_.remove();
        list.appendValue('y');
        expect(Entry.toast.warning).toHaveBeenCalledTimes(2);
    });

    test('리스트가 여러 개여도 떠 있는 경고는 하나다', () => {
        const a = createList(LIMIT);
        const b = createList(LIMIT);
        a.appendValue('x');
        b.insertValue(1, 'y');
        expect(Entry.toast.warning).toHaveBeenCalledTimes(1);
    });

    test('5,000개를 넘지 않으면 경고를 띄우지 않는다', () => {
        const list = createList(LIMIT - 1);
        list.appendValue('x');
        expect(list.getArray()).toHaveLength(LIMIT);
        expect(Entry.toast.warning).not.toHaveBeenCalled();
    });
});
