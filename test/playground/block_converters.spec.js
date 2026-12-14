/**
 * 블록 파라미터 컨버터의 codeMap 해석
 *
 * 컨버터는 블록 → 텍스트 코딩 변환에서 드롭다운 값을 파이썬 코드 표기로 바꾼다.
 * codeMap 은 'Entry.CodeMap.Entry.set_color[0]' 같은 전역 경로 문자열이고,
 * 컨버터는 그 경로가 가리키는 객체에서 값을 찾아 치환한다.
 */

global.Entry = {
    HARDWARE_LIST: {},
    HARDWARE_LITE_LIST: {},
    TextCodingUtil: { dropdownDynamicIdToNameConvertor: () => undefined },
};
// EntryStatic 은 블록 색상 등에만 쓰이므로 어떤 속성을 읽어도 자기 자신을 돌려주는
// 스텁으로 대신한다. fonts 만은 codeMap.js 가 reduce 로 순회하므로 배열을 준다.
const anyValue = new Proxy(function stub() {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => 'stub' : anyValue),
    apply: () => anyValue,
});
global.EntryStatic = new Proxy({}, { get: (target, key) => (key === 'fonts' ? [] : anyValue) });
// block_entry.js 가 Lang 을 채우기 전에 util/location 이 먼저 Lang 을 읽는다.
global.Lang = anyValue;

// 블록 정의 전체(하드웨어 포함)는 컨버터 검증과 관계가 없으므로 비워 둔다.
jest.mock('../../src/playground/blocks', () => ({
    getBlocks: () => ({}),
    destroyBlockList: [],
}));
jest.mock('../../src/class/DataTable', () => ({}));

require('../../src/textcoding/static/codeMap');
require('../../src/playground/block_entry');

const { converters } = Entry.block;
const colorParam = { codeMap: 'Entry.CodeMap.Entry.set_color[0]' };

describe('codeMap 경로가 가리키는 값으로 치환한다', () => {
    test.each([
        ['returnStringKey', '"#FF0000"'],
        ['returnStringValue', '"#FF0000"'],
        ['returnObjectOrStringValue', '"#FF0000"'],
        ['returnStringValueUpperCase', '"#FF0000"'],
        ['returnValueUpperCase', '#FF0000'],
        ['returnStringValueLowerCase', '"#ff0000"'],
    ])('%s', (name, expected) => {
        expect(converters[name].call(colorParam, 'red', 'red')).toBe(expected);
    });

    test('returnValuePartialUpperCase', () => {
        const param = { codeMap: 'Entry.CodeMap.Entry.set_color[0]' };
        Entry.CodeMap.Entry.set_color[0].dotted = 'Entry.ab';
        expect(converters.returnValuePartialUpperCase.call(param, 'dotted', 'dotted')).toBe(
            converters.returnValuePartialUpperCase.call({}, 'Entry.ab', 'Entry.ab')
        );
        delete Entry.CodeMap.Entry.set_color[0].dotted;
    });
});

describe('codeMap 에 없는 값은 그대로 둔다', () => {
    test('맵에 없는 키', () => {
        expect(converters.returnStringValue.call(colorParam, 'x', 'unknown')).toBe('"unknown"');
    });

    test('codeMap 이 없는 파라미터', () => {
        expect(converters.returnStringValue.call({}, 'x', 'red')).toBe('"red"');
    });

    test('마지막 단계만 없는 경로', () => {
        const param = { codeMap: 'Entry.CodeMap.Entry.set_color[9]' };
        expect(converters.returnStringValue.call(param, 'x', 'red')).toBe('"red"');
    });
});

// 예전 eval(codeMap) 과 같은 결과를 유지한다. 하드웨어 블록 일부가 실제로 이런 경로를 참조한다.
describe('중간 경로가 없으면 eval 처럼 TypeError 를 던진다', () => {
    const missing = 'Entry.CodeMap.Arduino.not_defined_list[0]';

    test('eval 의 동작', () => {
        expect(() => eval(missing)).toThrow(TypeError);
    });

    test.each(['returnStringKey', 'returnStringValue', 'returnValueUpperCase'])('%s', (name) => {
        expect(() => converters[name].call({ codeMap: missing }, 'x', 'red')).toThrow(TypeError);
    });
});
