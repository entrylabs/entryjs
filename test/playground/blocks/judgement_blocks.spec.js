/**
 * 판단 블록(block_judgement.js)의 실행 결과
 *
 * 블록 func 를 직접 부른다. 입력칸에 직접 쓴 값은 글자로, 계산 블록 결과는 숫자로 들어온다.
 * 입력값 변환은 실제 Scope(src/playground/scope.js)와 같게 맞춘다.
 * 닿았는가(reach_something)는 그림 픽셀 충돌 검사라서, 터치 지원 여부는 브라우저 환경이라서 다루지 않는다.
 *
 * test.failing 은 지금 코드의 버그를 표시해 둔 것이다. 고치면 일반 test 로 바꾼다.
 */

// 실제 실행 환경에서는 index.html 의 script 태그가 이 전역들을 채운다.
global.Entry = {};
global._ = require('lodash');

// EntryStatic 과 Lang 은 블록의 색상·표시 문구에만 쓰인다.
const anyValue = new Proxy(function stub() {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => 'stub' : anyValue),
    apply: () => anyValue,
});
global.EntryStatic = anyValue;
global.Lang = anyValue;

jest.mock('../../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../../src/class/DataTable', () => ({}));
jest.mock('../../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../../src/util/utils');

// 블록 정의가 참조하는 파라미터 컨버터. 실제로는 block_entry.js 가 채운다.
Entry.block = { converters: anyValue };

const blocks = require('../../../src/playground/blocks/block_judgement').getBlocks();

/** 블록을 실행한다. values 는 입력칸 값, fields 는 드롭다운 값이다. */
function run(type, values = {}, fields = {}, sprite = {}) {
    const script = {
        getField: (key) => fields[key],
        getValues: (keys) => keys.map((key) => values[key]),
        getStringValue: (key) => String(values[key]),
        // src/playground/scope.js 의 getBooleanValue 와 같다.
        getBooleanValue: (key) => {
            const value = values[key];
            if (value === undefined) {
                return false;
            }
            const number = Number(value);
            return isNaN(number) ? true : number;
        },
    };
    return blocks[type].func(sprite, script);
}

const OPERATORS = ['EQUAL', 'NOT_EQUAL', 'GREATER', 'LESS', 'GREATER_OR_EQUAL', 'LESS_OR_EQUAL'];

/** 비교 블록을 여섯 연산자로 모두 실행해 { EQUAL: true, ... } 로 돌려준다. */
function compareAll(left, right) {
    return Object.fromEntries(
        OPERATORS.map((operator) => [
            operator,
            run(
                'boolean_basic_operator',
                { LEFTHAND: left, RIGHTHAND: right },
                { OPERATOR: operator }
            ),
        ])
    );
}

describe('비교 (boolean_basic_operator)', () => {
    test('숫자로 읽히는 글자는 숫자로 비교한다', () => {
        expect(compareAll('10', '9')).toEqual({
            EQUAL: false,
            NOT_EQUAL: true,
            GREATER: true,
            LESS: false,
            GREATER_OR_EQUAL: true,
            LESS_OR_EQUAL: false,
        });
    });

    test('같은 수는 크거나 같고 작거나 같지만, 크지도 작지도 않다', () => {
        expect(compareAll('7', 7)).toEqual({
            EQUAL: true,
            NOT_EQUAL: false,
            GREATER: false,
            LESS: false,
            GREATER_OR_EQUAL: true,
            LESS_OR_EQUAL: true,
        });
    });

    test('표기가 달라도 같은 수면 같다', () => {
        expect(compareAll('10', 10).EQUAL).toBe(true);
        expect(compareAll('10', '10.0').EQUAL).toBe(true);
        expect(compareAll('1e3', '1000').EQUAL).toBe(true);
        expect(compareAll(' 5 ', '5').EQUAL).toBe(true);
    });

    test('글자는 대소문자를 구분하고 글자 순서로 비교한다', () => {
        expect(compareAll('A', 'a').EQUAL).toBe(false);
        expect(compareAll('사과', '사과').EQUAL).toBe(true);
        expect(compareAll('가', '나').LESS).toBe(true);
    });

    test('숫자와 숫자가 아닌 글자는 같지 않고 크기도 비교되지 않는다', () => {
        expect(compareAll('10', 'abc')).toEqual({
            EQUAL: false,
            NOT_EQUAL: true,
            GREATER: false,
            LESS: false,
            GREATER_OR_EQUAL: false,
            LESS_OR_EQUAL: false,
        });
    });

    test('빈 글자끼리는 같다', () => {
        expect(compareAll('', '').EQUAL).toBe(true);
    });

    test('판단 블록의 참은 글자 true 와 같지 않다', () => {
        expect(compareAll(true, 'true').EQUAL).toBe(false);
    });

    test.failing('같다와 다르다는 언제나 반대 결과를 낸다', () => {
        // 같다는 ===, 다르다는 != 로 비교해서, 빈 대답('')과 계산 결과 0 은 둘 다 거짓이 된다.
        const result = compareAll('', 0);
        expect(result.NOT_EQUAL).toBe(!result.EQUAL);
    });

    test.failing('공백만 있는 글자는 0과 같지 않다', () => {
        // Number(' ') 이 0 이라서 지금은 공백 한 칸이 0 과 같다고 나온다.
        expect(compareAll(' ', '0').EQUAL).toBe(false);
    });
});

describe('그리고·또는·아니다', () => {
    const andOr = (left, operator, right) =>
        run('boolean_and_or', { LEFTHAND: left, RIGHTHAND: right }, { OPERATOR: operator });

    test.each([
        [true, true, true, true],
        [true, false, false, true],
        [false, true, false, true],
        [false, false, false, false],
    ])('%p 와 %p: 그리고 %p, 또는 %p', (left, right, and, or) => {
        expect(andOr(left, 'AND', right)).toBe(and);
        expect(andOr(left, 'OR', right)).toBe(or);
    });

    test('빈 칸은 거짓으로 본다', () => {
        expect(andOr(undefined, 'OR', undefined)).toBe(false);
        expect(andOr(undefined, 'AND', true)).toBe(false);
        expect(andOr(true, 'AND', undefined)).toBe(false);
    });

    test('아니다는 참과 거짓을 뒤집는다. 빈 칸은 거짓이라 참이 된다', () => {
        expect(run('boolean_not', { VALUE: true })).toBe(false);
        expect(run('boolean_not', { VALUE: false })).toBe(true);
        expect(run('boolean_not', {})).toBe(true);
    });
});

describe('글자 종류 (is_type)', () => {
    const isType = (value, type) => run('is_type', { VALUE: value }, { TYPE: type });

    test('숫자인지 본다. 정수·소수·음수·지수 표기는 숫자다', () => {
        ['10', '-3', '3.14', '1e3', 42].forEach((value) =>
            expect(isType(value, 'number')).toBe(true)
        );
        ['', 'abc', '1,000', '10개'].forEach((value) =>
            expect(isType(value, 'number')).toBe(false)
        );
    });

    test('영어인지 본다. 영문자로만 되어 있어야 한다', () => {
        expect(isType('Entry', 'en')).toBe(true);
        expect(isType('Entry bot', 'en')).toBe(false);
        expect(isType('Entry1', 'en')).toBe(false);
        expect(isType('', 'en')).toBe(false);
    });

    test('한글인지 본다. 자음·모음만 있어도 한글이고, 공백이 있으면 아니다', () => {
        expect(isType('엔트리', 'ko')).toBe(true);
        expect(isType('ㅋㅋ', 'ko')).toBe(true);
        expect(isType('ㅏ', 'ko')).toBe(true);
        expect(isType('엔트리 봇', 'ko')).toBe(false);
        expect(isType('엔트리A', 'ko')).toBe(false);
    });

    test.failing('| 기호는 한글이 아니다', () => {
        // 정규식 [ㄱ-ㅎ|ㅏ-ㅣ|가-힣] 의 | 가 글자 그대로 포함되어 지금은 한글로 본다.
        expect(isType('|', 'ko')).toBe(false);
        expect(isType('ㅋ|ㅋ', 'ko')).toBe(false);
    });

    test('모르는 종류는 거짓이다', () => {
        expect(isType('10', '없는종류')).toBe(false);
    });
});

describe('입력 상태', () => {
    test('마우스를 클릭했는가는 무대 클릭 상태를 그대로 준다', () => {
        Entry.stage = { isClick: true };
        expect(run('is_clicked')).toBe(true);
        Entry.stage = { isClick: false };
        expect(run('is_clicked')).toBe(false);
    });

    test('오브젝트를 클릭했는가는 클릭한 오브젝트가 자신인지 본다', () => {
        Entry.stage = { clickedObjectId: 'obj1' };

        expect(run('is_object_clicked', {}, {}, { id: 'obj1' })).toBe(true);
        expect(run('is_object_clicked', {}, {}, { id: 'obj2' })).toBe(false);
    });

    test('키를 눌렀는가는 눌린 키 목록에 키 코드가 있는지 본다', () => {
        Entry.pressedKeys = [65, 32];

        expect(run('is_press_some_key', {}, { VALUE: '65' })).toBe(true);
        expect(run('is_press_some_key', {}, { VALUE: '13' })).toBe(false);
    });

    test('부스트 모드인가는 WebGL 사용 여부다', () => {
        Entry.options = { useWebGL: true };
        expect(run('is_boost_mode')).toBe(true);
        Entry.options = {};
        expect(run('is_boost_mode')).toBe(false);
    });
});

describe('기기 종류 (is_current_device_type)', () => {
    afterEach(() => jest.restoreAllMocks());

    const isDevice = (actual, device) => {
        jest.spyOn(Entry.Utils, 'getDeviceType').mockReturnValue(actual);
        return run('is_current_device_type', {}, { DEVICE: device });
    };

    test('모바일·태블릿은 기기 종류가 같은지 본다', () => {
        expect(isDevice('mobile', 'mobile')).toBe(true);
        expect(isDevice('tablet', 'mobile')).toBe(false);
        expect(isDevice('tablet', 'tablet')).toBe(true);
    });

    test('데스크톱은 모바일·태블릿이 아닌 모든 기기다', () => {
        // 데스크톱 브라우저는 기기 종류를 알려 주지 않아 undefined 가 된다.
        expect(isDevice(undefined, 'desktop')).toBe(true);
        expect(isDevice('smarttv', 'desktop')).toBe(true);
        expect(isDevice('mobile', 'desktop')).toBe(false);
        expect(isDevice('tablet', 'desktop')).toBe(false);
    });
});
