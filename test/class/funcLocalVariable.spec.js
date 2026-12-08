/**
 * 함수 지역변수 getValue/setValue 가 예전 _.find 구현과 결과·에러가 같은지 확인한다.
 */
global.Entry = {};
require('../../src/class/function');
const _find = require('lodash/find');

// 예전 구현 (src/class/function.js HEAD)
function legacyGetValue(variableId, localVariables) {
    const localVariable = _find(
        localVariables || this.localVariables,
        (localVariable) => localVariable.id === variableId
    );
    return localVariable?.value || 0;
}
function legacySetValue(value, variableId, localVariables) {
    const localVariable = _find(
        localVariables || this.localVariables,
        (localVariable) => localVariable.id === variableId
    );
    localVariable.value = value;
}

const outcome = (fn) => {
    try {
        return { value: fn() };
    } catch (e) {
        return { threw: `${e.name}: ${e.message}` };
    }
};

function makeLists() {
    const sparse = [{ id: 'a', value: 1 }];
    sparse[2] = { id: 'b', value: 2 };
    return {
        normal: [
            { id: 'a', value: 3 },
            { id: 'b', value: '' },
            { id: 'c', value: 0 },
            { id: 'a', value: 'dup' },
            { id: 'd', value: '문자' },
        ],
        empty: [],
        sparse,
        withUndefined: [{ id: 'a', value: 1 }, undefined, { id: 'b', value: 2 }],
        withNull: [null, { id: 'a', value: 1 }],
        object: { x: { id: 'a', value: 5 }, y: { id: 'b', value: 6 } },
        none: undefined,
    };
}
const IDS = ['a', 'b', 'c', 'd', 'missing', '', undefined, null, 0];

describe('Entry.Func 지역변수 찾기', () => {
    test('getValue: 목록 모양·id 조합 모두에서 예전 구현과 같다', () => {
        const lists = makeLists();
        const self = { localVariables: [{ id: 'a', value: 'own' }] };
        Object.entries(lists).forEach(([name, list]) => {
            IDS.forEach((id) => {
                const expected = outcome(() => legacyGetValue.call(self, id, list));
                const actual = outcome(() => Entry.Func.prototype.getValue.call(self, id, list));
                expect([name, id, actual]).toEqual([name, id, expected]);
            });
        });
    });

    test('setValue: 목록 모양·id 조합 모두에서 결과 목록과 에러가 예전 구현과 같다', () => {
        Object.keys(makeLists()).forEach((name) => {
            IDS.forEach((id) => {
                const before = makeLists()[name];
                const after = makeLists()[name];
                const selfA = { localVariables: [{ id: 'a', value: 'own' }] };
                const selfB = { localVariables: [{ id: 'a', value: 'own' }] };
                const expected = outcome(() => legacySetValue.call(selfA, 9, id, before));
                const actual = outcome(() =>
                    Entry.Func.prototype.setValue.call(selfB, 9, id, after)
                );
                expect([name, id, actual]).toEqual([name, id, expected]);
                expect(after).toEqual(before);
                expect(selfB).toEqual(selfA);
            });
        });
    });
});
