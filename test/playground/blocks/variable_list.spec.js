/**
 * 변수·리스트 블록(block_variable.js)의 실행 결과
 *
 * 블록 func 를 직접 부르고, 변수·리스트는 실제 Variable / ListVariable 클래스의 메서드를 쓴다.
 * 생성자는 무대 표시와 클라우드 변수를 건드리므로 prototype 만 이어 받은 객체에 값을 채워 쓴다.
 * 표시창(view_)이 없으면 updateView 는 아무것도 하지 않는다.
 *
 * test.failing 은 지금 코드의 버그를 표시해 둔 것이다. 고치면 일반 test 로 바꾼다.
 */

// 실제 실행 환경에서는 index.html 의 script 태그가 이 전역들을 채운다.
global.Entry = {};
global._ = require('lodash');
global.BigNumber = require('../../../extern/util/bignumber.min.js');

// EntryStatic 과 Lang 은 블록의 색상·표시 문구에만 쓰인다.
const anyValue = new Proxy(function stub() {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => 'stub' : anyValue),
    apply: () => anyValue,
});
global.EntryStatic = anyValue;
global.Lang = anyValue;

jest.mock('../../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../../src/graphicEngine/GEDragHelper', () => ({ GEDragHelper: {} }));
jest.mock('../../../src/extensions/CloudVariable', () => ({ getInstance: () => ({}) }));
jest.mock('../../../src/class/DataTable', () => ({}));
jest.mock('../../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../../src/util/utils');

// 블록 정의가 참조하는 파라미터 컨버터. 실제로는 block_entry.js 가 채운다.
Entry.block = { converters: anyValue };

const blocks = require('../../../src/playground/blocks/block_variable').getBlocks();
const { default: Variable } = require('../../../src/class/variable/variable');
const { default: ListVariable } = require('../../../src/class/variable/listVariable');

function createVariable(value) {
    return Object.assign(Object.create(Variable.prototype), { value_: value, isRealTime_: false });
}

function createList(items) {
    return Object.assign(Object.create(ListVariable.prototype), {
        array_: items.map((data) => ({ data })),
        isRealTime_: false,
    });
}

// 1보다 작거나 정수가 아닌 번호
const INVALID_INDEXES = [0, '0', -1, '-1', 0.5, 1.5, '1.5', NaN, -Infinity];

const itemsOf = (list) => list.getArray().map(({ data }) => data);

/**
 * 블록을 실행한다. Entry.Scope 를 대신하는 최소 스텁으로 블록 입력값을 넘긴다.
 * target 은 블록의 변수·리스트 드롭다운이 가리키는 대상이다.
 */
function run(type, target, values = {}) {
    Entry.variableContainer = { getVariable: () => target, getList: () => target };
    const script = {
        getField: () => 'target-id',
        getValue: (key) => values[key],
        getValues: (keys) => keys.map((key) => values[key]),
        getStringValue: (key) => String(values[key]),
        callReturn: () => 'next',
    };
    return blocks[type].func({}, script);
}

describe('변수 블록', () => {
    test('변수 값을 가져온다', () => {
        expect(run('get_variable', createVariable(10))).toBe(10);
    });

    test('변수를 정하면 값이 바뀌고 다음 블록으로 넘어간다', () => {
        const variable = createVariable(10);

        expect(run('set_variable', variable, { VALUE: '안녕' })).toBe('next');
        expect(variable.getValue()).toBe('안녕');
    });

    test('숫자끼리 더하면 소수점 오차 없이 더한다', () => {
        const variable = createVariable(0.1);

        run('change_variable', variable, { VALUE: 0.2 });

        // toFixed 결과라 문자열로 저장된다.
        expect(variable.getValue()).toBe('0.3');
    });

    test('정수끼리 더하면 소수점 없이 더한다', () => {
        const variable = createVariable(10);

        run('change_variable', variable, { VALUE: -3 });

        expect(variable.getValue()).toBe('7');
    });

    test('변수 값이나 더할 값이 숫자가 아니면 이어 붙인다', () => {
        const textVariable = createVariable('점수');
        const numberVariable = createVariable(1);

        run('change_variable', textVariable, { VALUE: 5 });
        run('change_variable', numberVariable, { VALUE: '개' });

        expect(textVariable.getValue()).toBe('점수5');
        expect(numberVariable.getValue()).toBe('1개');
    });

    test('판단값 거짓을 더하면 오류를 낸다', () => {
        expect(() => run('change_variable', createVariable(1), { VALUE: false })).toThrow(
            'Type is not correct'
        );
    });
});

describe('리스트 블록: 읽기', () => {
    test('번호로 항목을 가져온다. 번호는 1부터 센다', () => {
        const list = createList(['가', '나', '다']);

        expect(run('value_of_index_from_list', list, { INDEX: 1 })).toBe('가');
        expect(run('value_of_index_from_list', list, { INDEX: '3' })).toBe('다');
    });

    test('처음·마지막 항목을 가져온다', () => {
        const list = createList(['가', '나', '다']);

        expect(run('value_of_index_from_list', list, { INDEX: 'FIRST' })).toBe('가');
        expect(run('value_of_index_from_list', list, { INDEX: 'LAST' })).toBe('다');
    });

    test('리스트 길이보다 큰 번호는 오류를 낸다', () => {
        expect(() => run('value_of_index_from_list', createList(['가']), { INDEX: 2 })).toThrow(
            'can not get value from array'
        );
    });

    test.each(INVALID_INDEXES)('%p 번째 항목을 가져오면 오류를 낸다', (index) => {
        const list = createList(['가', '나', '다']);

        expect(() => run('value_of_index_from_list', list, { INDEX: index })).toThrow(
            'can not get value from array'
        );
    });

    test('항목 수를 센다', () => {
        expect(run('length_of_list', createList(['가', '나']))).toBe(2);
        expect(run('length_of_list', createList([]))).toBe(0);
    });

    test('포함 여부는 글자로 바꿔 비교한다', () => {
        const list = createList([1, '둘']);

        expect(run('is_included_in_list', list, { DATA: '1' })).toBe(true);
        expect(run('is_included_in_list', list, { DATA: '둘' })).toBe(true);
        expect(run('is_included_in_list', list, { DATA: '셋' })).toBe(false);
    });

    test('리스트가 없으면 포함되지 않은 것으로 본다', () => {
        expect(run('is_included_in_list', undefined, { DATA: '1' })).toBe(false);
    });
});

describe('리스트 블록: 바꾸기', () => {
    test('항목을 맨 뒤에 추가한다', () => {
        const list = createList(['가']);

        expect(run('add_value_to_list', list, { VALUE: '나' })).toBe('next');
        expect(itemsOf(list)).toEqual(['가', '나']);
    });

    test('번호의 항목을 삭제한다', () => {
        const list = createList(['가', '나', '다']);

        run('remove_value_from_list', list, { VALUE: '2' });

        expect(itemsOf(list)).toEqual(['가', '다']);
    });

    test('리스트 길이보다 큰 번호는 삭제하지 않고 오류를 낸다', () => {
        const list = createList(['가']);

        expect(() => run('remove_value_from_list', list, { VALUE: 2 })).toThrow(
            'can not remove value from array'
        );
        expect(itemsOf(list)).toEqual(['가']);
    });

    test('번호 자리에 항목을 넣는다. 길이+1 번째는 맨 뒤다', () => {
        const list = createList(['가', '다']);

        run('insert_value_to_list', list, { DATA: '나', INDEX: 2 });
        run('insert_value_to_list', list, { DATA: '라', INDEX: 4 });

        expect(itemsOf(list)).toEqual(['가', '나', '다', '라']);
    });

    test('0번째나 길이+2 번째에는 넣지 않고 오류를 낸다', () => {
        const list = createList(['가']);

        expect(() => run('insert_value_to_list', list, { DATA: 'x', INDEX: 0 })).toThrow(
            'can not insert value to array'
        );
        expect(() => run('insert_value_to_list', list, { DATA: 'x', INDEX: 3 })).toThrow(
            'can not insert value to array'
        );
        expect(itemsOf(list)).toEqual(['가']);
    });

    test('번호의 항목을 바꾼다', () => {
        const list = createList(['가', '나']);

        run('change_value_list_index', list, { DATA: '다', INDEX: 2 });

        expect(itemsOf(list)).toEqual(['가', '다']);
    });

    test('리스트 길이보다 큰 번호는 바꾸지 않고 오류를 낸다', () => {
        const list = createList(['가']);

        expect(() => run('change_value_list_index', list, { DATA: 'x', INDEX: 2 })).toThrow(
            'can not replace value in array'
        );
        expect(itemsOf(list)).toEqual(['가']);
    });

    test.each(INVALID_INDEXES)('%p 번째 항목은 바꾸지 않고 오류를 낸다', (index) => {
        const list = createList(['가', '나', '다']);

        expect(() => run('change_value_list_index', list, { DATA: 'x', INDEX: index })).toThrow(
            'can not replace value in array'
        );
        expect(itemsOf(list)).toEqual(['가', '나', '다']);
    });

    test('정수로 읽히는 문자열 번호의 항목을 바꾼다', () => {
        const list = createList(['가', '나', '다']);

        run('change_value_list_index', list, { DATA: 'x', INDEX: '1' });
        run('change_value_list_index', list, { DATA: 'y', INDEX: '3.0' });

        expect(itemsOf(list)).toEqual(['x', '나', 'y']);
    });
});

describe('리스트 블록: 1보다 작거나 정수가 아닌 번호 (현재 버그)', () => {
    /** 블록을 실행하고, 오류가 나도 무시한 뒤 리스트 항목을 돌려준다. */
    function itemsAfter(type, values) {
        const list = createList(['가', '나', '다']);
        try {
            run(type, list, values);
        } catch (e) {
            // 오류를 낼지 무시할지는 아직 정하지 않았다. 리스트가 망가지지 않는지만 본다.
        }
        return itemsOf(list);
    }

    test.failing('0번째 항목 삭제는 리스트를 바꾸지 않는다 (지금은 마지막 항목이 지워짐)', () => {
        expect(itemsAfter('remove_value_from_list', { VALUE: 0 })).toEqual(['가', '나', '다']);
    });

    test.failing(
        '-1번째 항목 삭제는 리스트를 바꾸지 않는다 (지금은 끝에서 두 번째가 지워짐)',
        () => {
            expect(itemsAfter('remove_value_from_list', { VALUE: -1 })).toEqual(['가', '나', '다']);
        }
    );

    test.failing('1.5번째 항목 삭제는 리스트를 바꾸지 않는다 (지금은 첫 항목이 지워짐)', () => {
        expect(itemsAfter('remove_value_from_list', { VALUE: 1.5 })).toEqual(['가', '나', '다']);
    });

    test.failing('-1번째 자리에 넣기는 리스트를 바꾸지 않는다 (지금은 2번째 자리에 들어감)', () => {
        expect(itemsAfter('insert_value_to_list', { DATA: 'x', INDEX: -1 })).toEqual([
            '가',
            '나',
            '다',
        ]);
    });
});
