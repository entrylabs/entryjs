import Decimal from 'decimal.js';

// Number.prototype.mod 가 쓰는 음수 보정 나머지 연산.
// 예전에는 mathjs 의 bignumber/chain 으로 계산했는데, mathjs 전체(약 2MB)가 번들에 들어갔다.
// mathjs 의 BigNumber 는 decimal.js 를 precision 64 로 복제한 것이므로, 같은 설정과
// mathjs 의 bignumber 변환·mod 규칙을 그대로 옮겨 결과를 맞춘다.
const ModDecimal = Decimal.clone({ precision: 64 });

// mathjs bignumber() 의 타입별 변환. 그 밖의 타입은 mathjs 처럼 예외를 던진다.
function toDecimal(value) {
    if (value === null) {
        return new ModDecimal(0);
    }
    switch (typeof value) {
        case 'number':
            // 15자리 넘는 숫자에서 decimal.js 가 오류를 내지 않도록 문자열로 넘긴다.
            return new ModDecimal(`${value}`);
        case 'string':
            return new ModDecimal(value);
        case 'boolean':
            return new ModDecimal(Number(value));
        default:
            throw new TypeError(`Unexpected type of argument: ${typeof value}`);
    }
}

// mathjs mod() 의 BigNumber 규칙.
function decimalMod(x, y) {
    if (y.isNeg()) {
        throw new Error('Cannot calculate mod for a negative divisor');
    }
    return y.isZero() ? x : x.mod(y);
}

export default function numberMod(value, n) {
    // 둘 다 안전한 정수면 JS 나머지로도 결과가 정확히 같다(decimal.js 를 거치지 않는다)
    if (
        typeof value === 'number' &&
        typeof n === 'number' &&
        n > 0 &&
        Number.isSafeInteger(value) &&
        Number.isSafeInteger(n)
    ) {
        return ((value % n) + n) % n || 0;
    }
    // 실험: fastMath 에서는 정수가 아니어도 실수 나머지로 계산한다(소수 오차가 생길 수 있다)
    if (
        typeof Entry !== 'undefined' &&
        Entry.turboFastMath &&
        typeof value === 'number' &&
        typeof n === 'number' &&
        n > 0 &&
        Number.isFinite(value) &&
        Number.isFinite(n)
    ) {
        return ((value % n) + n) % n || 0;
    }
    try {
        const left = toDecimal(value);
        const right = toDecimal(n);
        return decimalMod(decimalMod(left, right).plus(right), right).toNumber();
    } catch (e) {
        return ((value % n) + n) % n;
    }
}
