/**
 * 계산 블록(block_calc.js)의 실행 결과
 *
 * 블록 func 를 직접 부른다. 입력값 변환은 실제 Scope(src/playground/scope.js)와 같게
 * getStringValue 는 String(값), getNumberValue 는 parseFloat(값) || 0 으로 맞춘다.
 * 마우스 좌표·타이머·날짜·사용자 이름처럼 실행 환경에 따라 값이 달라지는 블록은 다루지 않는다.
 * 더하기 블록(calc_basic)은 calc_basic.spec.js 에 있다.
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
// isPracticalCourse 가 참이면 계산 블록의 연산 목록이 4개로 줄어든다. 일반 버전으로 둔다.
global.EntryStatic = new Proxy(
    {},
    { get: (target, key) => (key === 'isPracticalCourse' ? false : anyValue) }
);
global.Lang = anyValue;

jest.mock('../../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../../src/class/DataTable', () => ({}));
jest.mock('../../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../../src/util/utils');

// 블록 정의가 참조하는 파라미터 컨버터. 실제로는 block_entry.js 가 채운다.
Entry.block = { converters: anyValue };

const blocks = require('../../../src/playground/blocks/block_calc').getBlocks();

/**
 * 블록을 실행한다. values 는 입력칸 값, fields 는 드롭다운 값이다.
 */
function run(type, values = {}, fields = {}) {
    const script = {
        getField: (key) => fields[key],
        getValue: (key) => values[key],
        getStringValue: (key) => String(values[key]),
        getNumberValue: (key) => parseFloat(values[key]) || 0,
    };
    return blocks[type].func({}, script);
}

const operation = (operator, value) =>
    run('calc_operation', { LEFTHAND: value }, { VALUE: operator });

describe('무작위 수 (calc_rand)', () => {
    afterEach(() => jest.restoreAllMocks());

    const pick = (left, right, random) => {
        jest.spyOn(Math, 'random').mockReturnValue(random);
        return run('calc_rand', { LEFTHAND: left, RIGHTHAND: right });
    };

    test('정수 범위는 양 끝을 포함한 정수를 고른다', () => {
        expect(pick(1, 10, 0)).toBe(1);
        expect(pick(1, 10, 0.9999)).toBe(10);
        expect(pick(1, 10, 0.5)).toBe(6);
    });

    test('두 수의 순서가 바뀌어도 같은 범위에서 고른다', () => {
        expect(pick(10, 1, 0)).toBe(1);
        expect(pick(10, 1, 0.9999)).toBe(10);
    });

    test('한쪽이라도 소수면 소수 둘째 자리까지의 글자로 돌려준다', () => {
        expect(pick(0, 1.5, 0.5)).toBe('0.75');
        expect(pick('1.0', 2, 0)).toBe('1.00');
    });

    test('음수 범위도 고른다', () => {
        expect(pick(-3, 3, 0)).toBe(-3);
        expect(pick(-3, 3, 0.9999)).toBe(3);
    });
});

describe('몫과 나머지 (quotient_and_mod)', () => {
    const calc = (left, operator, right) =>
        run('quotient_and_mod', { LEFTHAND: left, RIGHTHAND: right }, { OPERATOR: operator });

    test('몫과 나머지를 구한다', () => {
        expect(calc(7, 'QUOTIENT', 2)).toBe(3);
        expect(calc(7, 'MOD', 2)).toBe(1);
    });

    test('음수는 몫을 내림하고 나머지는 나누는 수의 부호를 따른다', () => {
        expect(calc(-7, 'QUOTIENT', 2)).toBe(-4);
        expect(calc(-7, 'MOD', 2)).toBe(1);
        expect(calc(7, 'MOD', -2)).toBe(-1);
    });

    test('소수도 나눈다', () => {
        expect(calc(7.5, 'QUOTIENT', 2)).toBe(3);
        expect(calc(7.5, 'MOD', 2)).toBe(1.5);
    });

    test('숫자가 아닌 값은 0으로 본다', () => {
        expect(calc('사과', 'QUOTIENT', 2)).toBe(0);
    });
});

describe('수학 연산 (calc_operation)', () => {
    test('제곱·제곱근·절댓값·계승', () => {
        expect(operation('square', 3)).toBe(9);
        expect(operation('root', 16)).toBe(4);
        expect(operation('abs', -5)).toBe(5);
        expect(operation('factorial', 5)).toBe(120);
        expect(operation('factorial', 0)).toBe(1);
    });

    test('반올림·올림·내림', () => {
        expect(operation('round', 2.5)).toBe(3);
        expect(operation('ceil', 2.1)).toBe(3);
        expect(operation('floor', 2.9)).toBe(2);
        expect(operation('floor', -2.1)).toBe(-3);
    });

    test('소수점 부분은 오차 없이 구하고, 음수는 소수점 아래 숫자를 그대로 준다', () => {
        expect(operation('unnatural', 3.7)).toBe(0.7);
        expect(operation('unnatural', -3.7)).toBe(0.7);
        expect(operation('unnatural', 5)).toBe(0);
    });

    test('로그는 상용로그와 자연로그를 구한다', () => {
        expect(operation('log', 100)).toBe(2);
        expect(operation('ln', Math.E)).toBe(1);
    });

    test.failing('상용로그는 10의 거듭제곱에서 오차 없이 정수를 준다', () => {
        // Math.log(값) / Math.LN10 으로 계산해서 지금은 log 1000 이 2.9999999999999996,
        // log 0.1 이 -0.9999999999999998 이다. Math.log10 은 정확하다.
        expect(operation('log', 1000)).toBe(3);
        expect(operation('log', 1000000)).toBe(6);
        expect(operation('log', 0.1)).toBe(-1);
    });

    test('삼각함수는 도 단위이고 자주 쓰는 각도는 정확한 값을 준다', () => {
        expect(operation('sin', 30)).toBe(0.5);
        expect(operation('cos', 60)).toBe(0.5);
        expect(operation('tan', 45)).toBe(1);
        expect(operation('cos', 90)).toBe(0);
        expect(operation('sin', 390)).toBe(0.5);
    });

    test('표에 없는 각도는 Math 로 계산한다', () => {
        expect(operation('sin', 10)).toBeCloseTo(0.173648, 6);
    });

    test.failing('음수 각도도 자주 쓰는 각도는 정확한 값을 준다', () => {
        // -30 % 360 은 -30 이라 정확한 값 표를 거치지 않는다. 지금은 -0.49999999999999994 와 6.1e-17.
        expect(operation('sin', -30)).toBe(-0.5);
        expect(operation('cos', -90)).toBe(0);
    });

    test('역삼각함수는 도 단위로 돌려준다', () => {
        expect(operation('asin_radian', 1)).toBe(90);
        expect(operation('acos_radian', 1)).toBe(0);
        expect(operation('atan_radian', 1)).toBeCloseTo(45, 10);
    });

    test('asin·acos 는 -1~1 밖의 값이면 오류를 낸다', () => {
        expect(() => operation('asin_radian', 2)).toThrow('x range exceeded');
        expect(() => operation('acos_radian', -1.5)).toThrow('x range exceeded');
    });

    test('목록에 없는 연산은 반올림한다', () => {
        expect(operation('없는연산', 2.6)).toBe(3);
    });
});

describe('글자 처리', () => {
    test('글자 수를 센다. 숫자는 글자로 바꿔 센다', () => {
        expect(run('length_of_string', { STRING: '엔트리' })).toBe(3);
        expect(run('length_of_string', { STRING: 12345 })).toBe(5);
        expect(run('length_of_string', { STRING: '' })).toBe(0);
    });

    test('글자를 뒤집는다', () => {
        expect(run('reverse_of_string', { STRING: '엔트리123' })).toBe('321리트엔');
    });

    test.failing('이모지도 한 글자로 센다', () => {
        // 지금은 UTF-16 코드 단위로 세서 이모지가 두 글자가 되고, 뒤집으면 깨진다.
        expect(run('length_of_string', { STRING: '가😀' })).toBe(2);
        expect(run('reverse_of_string', { STRING: '가😀' })).toBe('😀가');
    });

    test('두 값을 글자로 이어 붙인다. 숫자도 더하지 않는다', () => {
        expect(run('combine_something', { VALUE1: '안녕', VALUE2: '엔트리' })).toBe('안녕엔트리');
        expect(run('combine_something', { VALUE1: 1, VALUE2: 2 })).toBe('12');
    });

    describe('번째 글자 (char_at)', () => {
        const charAt = (str, index) => run('char_at', { LEFTHAND: str, RIGHTHAND: index });

        test('번호는 1부터 센다', () => {
            expect(charAt('엔트리', 1)).toBe('엔');
            expect(charAt('엔트리', '3')).toBe('리');
        });

        test('범위를 넘는 번호는 오류를 낸다', () => {
            expect(() => charAt('엔트리', 0)).toThrow();
            expect(() => charAt('엔트리', 4)).toThrow();
            expect(() => charAt('엔트리', -1)).toThrow();
        });

        test.failing('소수 번호는 오류를 낸다', () => {
            // 지금은 '엔트리'[0.5] 를 읽어 오류 없이 undefined 를 돌려준다.
            expect(() => charAt('엔트리', 1.5)).toThrow();
        });
    });

    describe('부분 글자 (substring)', () => {
        const sub = (str, start, end) => run('substring', { STRING: str, START: start, END: end });

        test('시작과 끝 번호를 포함해 자른다', () => {
            expect(sub('엔트리봇', 2, 3)).toBe('트리');
            expect(sub('엔트리봇', 1, 1)).toBe('엔');
        });

        test('시작이 끝보다 커도 같은 범위를 자른다', () => {
            expect(sub('엔트리봇', 3, 2)).toBe('트리');
        });

        test('범위를 넘는 번호는 오류를 낸다', () => {
            expect(() => sub('엔트리봇', 0, 2)).toThrow();
            expect(() => sub('엔트리봇', 2, 5)).toThrow();
        });
    });

    test('찾는 글자가 몇 번 나오는지 센다', () => {
        expect(run('count_match_string', { STRING: '바나나', TARGET: '나' })).toBe(2);
        expect(run('count_match_string', { STRING: '바나나', TARGET: '사과' })).toBe(0);
    });

    test('찾는 글자의 위치를 1부터 세고, 없으면 0이다', () => {
        expect(run('index_of_string', { LEFTHAND: '엔트리봇', RIGHTHAND: '리봇' })).toBe(3);
        expect(run('index_of_string', { LEFTHAND: '엔트리봇', RIGHTHAND: '사과' })).toBe(0);
    });

    test('찾는 글자를 모두 바꾼다', () => {
        expect(run('replace_string', { STRING: '바나나', OLD_WORD: '나', NEW_WORD: '다' })).toBe(
            '바다다'
        );
    });

    test('바꿀 글자에 정규식 기호가 있어도 글자 그대로 찾는다', () => {
        expect(run('replace_string', { STRING: 'a.b.c', OLD_WORD: '.', NEW_WORD: '-' })).toBe(
            'a-b-c'
        );
    });

    test('영문 대소문자를 바꾼다', () => {
        const changeCase = (str, caseType) =>
            run('change_string_case', { STRING: str }, { CASE: caseType });

        expect(changeCase('Entry 엔트리', 'toUpperCase')).toBe('ENTRY 엔트리');
        expect(changeCase('Entry 엔트리', 'toLowerCase')).toBe('entry 엔트리');
    });
});

describe('색 변환', () => {
    const toHex = (red, green, blue) =>
        run('change_rgb_to_hex', { RED: red, GREEN: green, BLUE: blue });
    const toRgb = (hex, color) => run('change_hex_to_rgb', { HEX: hex }, { COLOR: color });

    test('RGB 값을 #rrggbb 로 바꾼다', () => {
        expect(toHex(255, 128, 0)).toBe('#ff8000');
        expect(toHex(0, 0, 0)).toBe('#000000');
        expect(toHex('255', '255', '255')).toBe('#ffffff');
    });

    test.failing('0~255 밖의 값은 0이나 255로, 소수는 반올림해 색 코드를 만든다', () => {
        // 지금은 비트 연산이 칸을 넘어가 256 → '#000000', 초록 256 → '#010000'(빨강이 바뀜),
        // -1 → '#f0000'(5자리), 1.5 → '#000001.8' 이 된다. 맞추는 방식은 고칠 때 정한다.
        expect(toHex(256, 0, 0)).toBe('#ff0000');
        expect(toHex(0, 256, 0)).toBe('#00ff00');
        expect(toHex(-1, 0, 0)).toBe('#000000');
        expect(toHex(0, 0, 1.5)).toBe('#000002');
    });

    test('색 코드에서 R·G·B 값을 꺼낸다. # 은 없어도 된다', () => {
        expect(toRgb('#ff8000', 'r')).toBe(255);
        expect(toRgb('ff8000', 'g')).toBe(128);
        expect(toRgb('#FF8000', 'b')).toBe(0);
    });

    test('세 자리 색 코드는 한 자리씩 두 번 쓴 것으로 본다', () => {
        expect(toRgb('#f80', 'r')).toBe(255);
        expect(toRgb('#f80', 'g')).toBe(136);
    });

    test('올바르지 않은 색 코드는 검은색으로 본다', () => {
        expect(toRgb('사과', 'r')).toBe(0);
        expect(toRgb('#gg0000', 'r')).toBe(0);
    });
});

describe('판단 값 (get_boolean_value)', () => {
    test('참과 거짓을 TRUE·FALSE 글자로 바꾼다', () => {
        expect(run('get_boolean_value', { BOOLEAN: true })).toBe('TRUE');
        expect(run('get_boolean_value', { BOOLEAN: false })).toBe('FALSE');
    });
});
