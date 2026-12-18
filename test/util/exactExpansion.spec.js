/**
 * exactExpansion — BigInt·BigNumber 없이 계산한 값이 BigNumber 의 십진 계산과 같은지 확인한다.
 * 기준: new BigNumber(a)[plus|minus|times|dividedBy](b).toNumber() (엔트리 운영 설정 ERRORS false).
 * 계산하지 못한 경우(undefined)는 부른 쪽이 BigNumber 로 계산하므로 비교에서 빼고, 대신 대부분을 계산하는지 본다.
 */
const BigNumber = require('../../extern/util/bignumber.min.js');
const { expansionArithmetic, expansionDivide } = require('../../src/util/exactExpansion');

BigNumber.config({ ERRORS: false });

const legacy = (a, operator, b) => {
    const left = new BigNumber(a);
    if (operator === 'PLUS') {
        return left.plus(b).toNumber();
    }
    if (operator === 'MINUS') {
        return left.minus(b).toNumber();
    }
    if (operator === 'MULTI') {
        return left.times(b).toNumber();
    }
    return left.dividedBy(b).toNumber();
};
const compute = (a, operator, b) =>
    operator === 'DIVIDE' ? expansionDivide(a, b) : expansionArithmetic(a, operator, b);

function random(seed) {
    let state = seed;
    return () => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return state / 2147483648;
    };
}

function compare(pairs, operators) {
    const mismatches = [];
    let computed = 0;
    let total = 0;
    for (const [a, b] of pairs) {
        for (const operator of operators) {
            total++;
            const value = compute(a, operator, b);
            if (value === undefined) {
                continue;
            }
            computed++;
            const expected = legacy(a, operator, b);
            if (!Object.is(value, expected) && mismatches.length < 5) {
                mismatches.push(`${a} ${operator} ${b} → ${value} ↔ ${expected}`);
            }
        }
    }
    return { mismatches, ratio: computed / total };
}

function valueMaker(r) {
    const makers = [
        () => Math.sin(r() * 1000) * 300,
        () => r() / 3,
        () => (r() - 0.5) * 1e6,
        () => (r() - 0.5) * 1e-5,
        () => Math.floor(r() * 1000) / 10,
        () => Number((r() * 100).toFixed(Math.floor(r() * 8))),
        () => (r() - 0.5) * 1e25,
        () => (r() - 0.5) * 1e-12,
        () => Math.floor((r() - 0.5) * 2e6),
        () => 1 / (Math.floor(r() * 1000) + 1),
        () => Math.floor(r() * 20) + 1,
        () => (r() - 0.5) * 10 ** (Math.floor(r() * 60) - 30),
        () => Math.cos(r() * 9) * Math.floor(r() * 100),
        () => 0.1 * Math.floor(r() * 30),
    ];
    return () => makers[Math.floor(r() * makers.length)]();
}

describe('exactExpansion — BigNumber 십진 계산과 같은 값', () => {
    test('무작위 20만 쌍 × 더하기·빼기·곱하기·나누기', () => {
        const r = random(20261215);
        const pick = valueMaker(r);
        const pairs = Array.from({ length: 200000 }, () => [pick(), pick()]);
        const { mismatches, ratio } = compare(pairs, ['PLUS', 'MINUS', 'MULTI', 'DIVIDE']);
        expect(mismatches).toEqual([]);
        expect(ratio).toBeGreaterThan(0.8);
    });

    test('17자리 실수끼리(대부분 BigInt 경로를 타던 입력)', () => {
        const r = random(7);
        const pairs = Array.from({ length: 100000 }, (_, i) => [
            Math.sin(i + r()) * 300,
            i % 2 ? 1 / (i + 3) : Math.cos(i) * 7.3,
        ]);
        const { mismatches, ratio } = compare(pairs, ['PLUS', 'MINUS', 'MULTI', 'DIVIDE']);
        expect(mismatches).toEqual([]);
        expect(ratio).toBeGreaterThan(0.9);
    });

    test('정확히 두 double 의 가운데인 합은 짝수 쪽으로 (2^52~2^54 근처)', () => {
        const pairs = [];
        for (let i = 0; i < 2000; i++) {
            pairs.push([2 ** 52 + i, 0.5]);
            pairs.push([2 ** 52 + i, -0.5]);
            pairs.push([2 ** 53 + 2 * i, 1]);
            pairs.push([2 ** 53 + 2 * i, -1]);
            pairs.push([2 ** 54 + 4 * i, 2]);
            pairs.push([(2 ** 53 + 2 * i) * 0.001, 0.0005]);
        }
        const { mismatches, ratio } = compare(pairs, ['PLUS', 'MINUS']);
        expect(mismatches).toEqual([]);
        expect(ratio).toBeGreaterThan(0.5);
    });

    test('나누기: 몫이 double 반올림 경계에 아주 가까운 입력은 계산하지 않거나 같은 값', () => {
        // b·(q 와 이웃의 중점) 을 17자리로 자른 a 로 a / b 가 중점 근처가 되게 한다
        const r = random(99);
        const pairs = [];
        for (let i = 0; i < 50000; i++) {
            const q = (r() - 0.5) * 10 ** (Math.floor(r() * 12) - 6);
            const next = q + Math.abs(q) * 2 ** -52;
            const b = Number((r() * 1000).toPrecision(1 + Math.floor(r() * 6)));
            const a = Number((((q + next) / 2) * b).toPrecision(17));
            pairs.push([a, b]);
        }
        const { mismatches } = compare(pairs, ['DIVIDE']);
        expect(mismatches).toEqual([]);
    });

    test('0·무한대·NaN 과 17자리를 넘는 표기는 계산하지 않는다', () => {
        const values = [0, -0, NaN, Infinity, -Infinity];
        values.forEach((v) => {
            expect(expansionArithmetic(v, 'PLUS', 1.5)).toBe(undefined);
            expect(expansionArithmetic(1.5, 'MULTI', v)).toBe(undefined);
            expect(expansionDivide(v, 1.5)).toBe(undefined);
            expect(expansionDivide(1.5, v)).toBe(undefined);
        });
        // String 이 정수 21자리로 나오는 수
        expect(expansionArithmetic(123456789012345680000, 'PLUS', 0.5)).toBe(undefined);
        // 결과가 정규수 범위 밖
        expect(expansionArithmetic(1e-200, 'MULTI', 1e-200)).toBe(undefined);
        expect(expansionArithmetic(1e200, 'MULTI', 1e200)).toBe(undefined);
    });

    test('같은 값을 되풀이·번갈아 써도(분해 결과 기억) 결과가 같다', () => {
        const r = random(5);
        const pool = Array.from({ length: 300 }, () => Math.sin(r() * 100) * 50);
        const pairs = [];
        for (let i = 0; i < 60000; i++) {
            pairs.push([pool[i % 300], pool[(i * 7 + 3) % 300]]);
        }
        const { mismatches } = compare(pairs, ['PLUS', 'MULTI', 'DIVIDE']);
        expect(mismatches).toEqual([]);
    });

    test('0 이 되는 빼기는 +0, 부호가 다른 곱·나누기는 음수', () => {
        expect(Object.is(expansionArithmetic(0.1, 'MINUS', 0.1), 0)).toBe(true);
        expect(Object.is(expansionArithmetic(-0.3, 'PLUS', 0.3), 0)).toBe(true);
        expect(expansionArithmetic(-1.5, 'MULTI', 2.5)).toBe(-3.75);
        expect(expansionDivide(1.5, -0.5)).toBe(-3);
        expect(expansionArithmetic(0.1, 'PLUS', 0.2)).toBe(0.3);
        expect(expansionArithmetic(1.1, 'MULTI', 1.1)).toBe(1.21);
    });
});
