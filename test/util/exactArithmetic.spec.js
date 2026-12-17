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
    exactDivide,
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

describe('calc_basic 나누기 빠른 경로 (exactDivide)', () => {
    const saved = BigNumber.config();
    beforeEach(() => {
        BigNumber.config({ ERRORS: false });
        refreshExactArithmetic();
    });
    afterEach(() => {
        BigNumber.config({
            ERRORS: saved.ERRORS,
            DECIMAL_PLACES: saved.DECIMAL_PLACES,
            ROUNDING_MODE: saved.ROUNDING_MODE,
        });
        refreshExactArithmetic();
    });

    const legacyDivide = (a, b) => new BigNumber(a).dividedBy(new BigNumber(b)).toNumber();

    function check(pairs) {
        const mismatches = [];
        let fast = 0;
        for (const [a, b] of pairs) {
            const value = exactDivide(a, b);
            if (value === undefined) {
                continue;
            }
            fast++;
            const expected = legacyDivide(a, b);
            if (!Object.is(value, expected) && mismatches.length < 5) {
                mismatches.push(`${a} / ${b} → ${value} ↔ ${expected}`);
            }
        }
        return { mismatches, fast };
    }

    test('작은 정수끼리 전부(-400 ~ 400): BigNumber 와 같다', () => {
        const pairs = [];
        for (let a = -400; a <= 400; a++) {
            for (let b = -400; b <= 400; b++) {
                pairs.push([a, b]);
            }
        }
        const { mismatches, fast } = check(pairs);
        expect(mismatches).toEqual([]);
        // 대부분 빠른 경로로 계산한다
        expect(fast).toBeGreaterThan(pairs.length * 0.6);
    });

    test('무작위 정수 50만 쌍(여러 크기, 경계 근처): BigNumber 와 같다', () => {
        const r = random(20261215);
        const magnitude = () => 10 ** Math.floor(r() * 16);
        const pairs = [];
        for (let i = 0; i < 500000; i++) {
            const b = Math.floor((r() - 0.5) * 2 * magnitude()) || 7;
            let a;
            const kind = i % 4;
            if (kind === 0) {
                a = Math.floor((r() - 0.5) * 2 * magnitude());
            } else if (kind === 1) {
                // 빠른 경로 문턱(|a/b| ≈ 4e-4·|b|) 근처
                a = Math.round(4e-4 * b * b * (0.5 + r()));
            } else if (kind === 2) {
                // 나누어떨어지기 직전·직후
                a = b * Math.floor((r() - 0.5) * 2000) + (Math.floor(r() * 3) - 1);
            } else {
                a = Math.floor((r() - 0.5) * 2 * Number.MAX_SAFE_INTEGER);
            }
            if (Number.isSafeInteger(a) && Number.isSafeInteger(b)) {
                pairs.push([a, b]);
            }
        }
        const { mismatches, fast } = check(pairs);
        expect(mismatches).toEqual([]);
        expect(fast).toBeGreaterThan(pairs.length * 0.3);
    });

    test('0 의 부호와 나누어떨어지는 큰 수', () => {
        expect(Object.is(exactDivide(0, -5), -0)).toBe(true);
        expect(Object.is(exactDivide(0, -5), legacyDivide(0, -5))).toBe(true);
        expect(Object.is(exactDivide(-0, 5), legacyDivide(-0, 5))).toBe(true);
        const M = Number.MAX_SAFE_INTEGER;
        expect(exactDivide(M, 1)).toBe(legacyDivide(M, 1));
        expect(exactDivide(M, -M)).toBe(legacyDivide(M, -M));
        expect(exactDivide(2 ** 52, 2 ** 20)).toBe(legacyDivide(2 ** 52, 2 ** 20));
    });

    test('0 으로 나누기·NaN 은 BigNumber 에 맡기고, 정수가 아니거나 문턱 아래면 정확한 몫으로 따진다', () => {
        expect(exactDivide(1, 0)).toBe(undefined);
        expect(exactDivide(0, 0)).toBe(undefined);
        expect(exactDivide(NaN, 3)).toBe(undefined);
        // 정수 빠른 경로가 아닌 입력도 계산하면 BigNumber 와 같다 (util/exactExpansion.js)
        [
            [0.5, 2],
            [1, 0.5],
            [2 ** 53, 3],
            [1, 1e9],
            [-27.469059781343056, 4],
            [0.04469553487859479, 7.124075444575246],
        ].forEach(([a, b]) => {
            const value = exactDivide(a, b);
            if (value !== undefined) {
                expect([a, b, value]).toEqual([a, b, legacyDivide(a, b)]);
            }
        });
        expect(exactDivide(0.5, 2)).toBe(0.25);
    });

    test('BigNumber 설정이 운영 설정과 다르면 쓰지 않는다', () => {
        BigNumber.config({ DECIMAL_PLACES: 10 });
        refreshExactArithmetic();
        expect(exactDivide(1, 3)).toBe(undefined);
        BigNumber.config({ DECIMAL_PLACES: 20, ROUNDING_MODE: 1 });
        refreshExactArithmetic();
        expect(exactDivide(1, 3)).toBe(undefined);
        BigNumber.config({ ROUNDING_MODE: 4, ERRORS: true });
        refreshExactArithmetic();
        expect(exactDivide(1, 3)).toBe(undefined);
        BigNumber.config({ ERRORS: false });
        refreshExactArithmetic();
        expect(exactDivide(1, 3)).toBe(legacyDivide(1, 3));
    });
});
