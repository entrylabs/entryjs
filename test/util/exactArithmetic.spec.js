/**
 * calc_basic 의 빠른 경로(util/exactArithmetic.js)가 바꾸기 전 BigNumber 계산과 같은 값을 내는지 확인한다.
 * 기준은 바꾸기 전 block_calc.js calc_basic 의 func 를 그대로 옮긴 legacyCalcBasic 이다.
 */

global.Entry = {};
global._ = require('lodash');
global.BigNumber = require('../../extern/util/bignumber.min.js');

const anyValue = new Proxy(function stub() {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => 'stub' : anyValue),
    apply: () => anyValue,
});
global.EntryStatic = anyValue;
global.Lang = anyValue;

jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../src/class/DataTable', () => ({}));
jest.mock('../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../src/util/utils');
Entry.block = { converters: anyValue };

const calcBasic = require('../../src/playground/blocks/block_calc').getBlocks().calc_basic;
const {
    exactArithmetic,
    refreshExactArithmetic,
    isExactDecimalEnabled,
} = require('../../src/util/exactArithmetic');

// Scope 스텁. getNumberValue 는 src/playground/scope.js 와 같다.
function makeScript(left, operator, right) {
    const params = { LEFTHAND: left, RIGHTHAND: right };
    return {
        getField: () => operator,
        getValue: (key) => params[key],
        getNumberValue: (key) => parseFloat(params[key]) || 0,
    };
}

// 바꾸기 전 block_calc.js calc_basic 의 func
function legacyCalcBasic(sprite, script) {
    const operator = script.getField('OPERATOR', script);
    let leftValue = script.getNumberValue('LEFTHAND', script);
    let rightValue = script.getNumberValue('RIGHTHAND', script);
    if (operator === 'PLUS') {
        const leftStringValue = script.getValue('LEFTHAND', script);
        const rightStringValue = script.getValue('RIGHTHAND', script);
        if (!Entry.Utils.isNumber(leftStringValue)) {
            leftValue = leftStringValue;
        }
        if (!Entry.Utils.isNumber(rightStringValue)) {
            rightValue = rightStringValue;
        }
        if (typeof leftValue === 'number' && typeof rightValue === 'number') {
            return new BigNumber(leftValue).plus(rightValue).toNumber();
        } else {
            return leftValue + rightValue;
        }
    }
    leftValue = new BigNumber(leftValue);
    rightValue = new BigNumber(rightValue);
    if (operator === 'MINUS') {
        return leftValue.minus(rightValue).toNumber();
    } else if (operator === 'MULTI') {
        return leftValue.times(rightValue).toNumber();
    } else {
        return leftValue.dividedBy(rightValue).toNumber();
    }
}

function outcome(fn) {
    try {
        return { value: fn() };
    } catch (e) {
        return { threw: e.message };
    }
}
const sameOutcome = (a, b) =>
    a.threw !== undefined || b.threw !== undefined
        ? a.threw === b.threw
        : Object.is(a.value, b.value);
const show = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));

// 시드가 있는 난수 (실패를 재현할 수 있게)
function random(seed) {
    let state = seed;
    return () => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return state / 2147483648;
    };
}

function valueMaker(r) {
    const makers = [
        () => Math.sin(r() * 100) * 300,
        () => r() / 3,
        () => (r() - 0.5) * 1e6,
        () => (r() - 0.5) * 1e25,
        () => (r() - 0.5) * 1e-9,
        () => Math.floor(r() * 1000) / 10,
        () => Number((r() * 100).toFixed(Math.floor(r() * 6))),
        () => Math.floor((r() - 0.5) * 2000),
        () => Math.floor((r() - 0.5) * 2 ** 60),
        () => Math.floor((r() - 0.5) * 2 * Number.MAX_SAFE_INTEGER),
        () => String(Math.cos(r() * 9)),
        () => String(Math.floor(r() * 200) - 100),
        () => `${Math.floor(r() * 9)}e${Math.floor(r() * 60) - 30}`,
        () => `0x${Math.floor(r() * 255).toString(16)}`,
        () =>
            [
                0,
                -0,
                0.1,
                0.2,
                1e21,
                -1e-7,
                5e-324,
                1.7976931348623157e308,
                Number.MAX_SAFE_INTEGER,
                -Number.MAX_SAFE_INTEGER,
                2 ** 53,
                2 ** 53 + 2,
                '9007199254740993',
                '',
                ' ',
                'abc',
                '한글',
                '1,000',
                '.5',
                NaN,
                Infinity,
                -Infinity,
                'Infinity',
                true,
                null,
                undefined,
            ][Math.floor(r() * 26)],
    ];
    return () => makers[Math.floor(r() * makers.length)]();
}

function compareWithLegacy(seed, count) {
    const r = random(seed);
    const pick = valueMaker(r);
    const operators = ['PLUS', 'MINUS', 'MULTI', 'DIVIDE', 'OTHER'];
    const mismatches = [];
    for (let i = 0; i < count && mismatches.length < 5; i++) {
        const left = pick();
        const right = pick();
        const operator = operators[i % operators.length];
        const before = outcome(() => legacyCalcBasic(null, makeScript(left, operator, right)));
        const after = outcome(() => calcBasic.func(null, makeScript(left, operator, right)));
        if (!sameOutcome(before, after)) {
            mismatches.push(
                `${show(left)} ${operator} ${show(right)} → ${show(before.value)}/${before.threw} ↔ ${show(after.value)}/${after.threw}`
            );
        }
    }
    return mismatches;
}

describe('calc_basic 빠른 경로', () => {
    const savedErrors = BigNumber.config().ERRORS;
    afterEach(() => {
        BigNumber.config({ ERRORS: savedErrors });
        refreshExactArithmetic();
    });

    test('운영 설정(ERRORS false): 무작위 입력 30만 개에서 바꾸기 전과 같다', () => {
        BigNumber.config({ ERRORS: false });
        expect(refreshExactArithmetic()).toBe(true);
        expect(compareWithLegacy(20261210, 300000)).toEqual([]);
    });

    test('기본 설정(ERRORS true): BigInt 경로를 쓰지 않고, 예외까지 바꾸기 전과 같다', () => {
        BigNumber.config({ ERRORS: true });
        expect(refreshExactArithmetic()).toBe(false);
        expect(compareWithLegacy(20261211, 100000)).toEqual([]);
    });

    test('경계값: 0 의 부호, 아주 크거나 작은 수, 안전한 정수 경계', () => {
        BigNumber.config({ ERRORS: false });
        refreshExactArithmetic();
        const M = Number.MAX_SAFE_INTEGER;
        const cases = [
            [0.1, 'PLUS', 0.2],
            [0.3, 'MINUS', 0.1],
            [1.1, 'MULTI', 1.1],
            [-2.5, 'MULTI', 0],
            [0, 'MULTI', -2.5],
            [-3, 'MULTI', 0],
            [2.5, 'MINUS', 2.5],
            [M, 'PLUS', 1],
            [M, 'PLUS', 2],
            [-M, 'MINUS', 2],
            [94906266, 'MULTI', 94906266],
            [1e21, 'PLUS', 1],
            [1.7976931348623157e308, 'MULTI', 10],
            [1.7976931348623157e308, 'PLUS', 1.7976931348623157e308],
            [5e-324, 'MULTI', 0.5],
            [5e-324, 'MINUS', 5e-324],
            [1 / 3, 'PLUS', 2 / 3],
            [Math.PI, 'MULTI', Math.E],
            [1e-7, 'PLUS', 1e-7],
            [123456789.123, 'MULTI', 0.001],
        ];
        cases.forEach(([left, operator, right]) => {
            const L = new BigNumber(left);
            const expected =
                operator === 'PLUS'
                    ? L.plus(right).toNumber()
                    : operator === 'MINUS'
                      ? L.minus(right).toNumber()
                      : L.times(right).toNumber();
            expect([left, operator, right, exactArithmetic(left, operator, right)]).toEqual([
                left,
                operator,
                right,
                expected,
            ]);
            expect(Object.is(exactArithmetic(left, operator, right), expected)).toBe(true);
        });
    });

    test('설정을 처음 쓸 때 읽는다 (그 전에 ERRORS false 가 아니면 BigInt 경로를 쓰지 않을 뿐)', () => {
        BigNumber.config({ ERRORS: true });
        refreshExactArithmetic();
        expect(isExactDecimalEnabled()).toBe(false);
        // 실수는 BigNumber 로 넘긴다
        expect(exactArithmetic(0.1, 'PLUS', 0.2)).toBe(undefined);
        // 안전한 정수는 설정과 무관하게 같은 값이다
        expect(exactArithmetic(2, 'MULTI', 3)).toBe(6);
    });
});
