/**
 * 계산 블록(calc_basic)의 더하기·빼기·곱하기를 BigNumber 없이 같은 값으로 계산한다.
 *
 * calc_basic 은 숫자마다 BigNumber 를 만들어 계산한다(실수 곱셈 1회 약 0.8µs). BigNumber 는
 *  - number 를 String(x) 의 십진 표기 그대로 받고 (new BigNumber(x) → x + '')
 *  - 더하기·빼기·곱하기는 반올림 없이 정확히 계산하고
 *  - toNumber() 는 그 결과의 십진 문자열을 Number() 로 바꾼다 (한 번만 반올림).
 * 그래서 String(x) 의 숫자들을 BigInt 로 정확히 계산하고 Number('가수e지수') 로 한 번 반올림하면
 * 같은 값이 나온다. 안전한 정수끼리이고 결과도 안전한 정수면 보통 연산이 정확하므로 그대로 쓴다.
 *
 *  - 나누기는 BigNumber 가 소수 20자리에서 반올림하므로 다루지 않는다.
 *  - BigNumber 가 15자리 넘는 실수에 예외를 던지는 설정(ERRORS: true)이면 BigInt 경로를 쓰지 않는다.
 *    엔트리는 Entry.init 에서 ERRORS: false 로 둔다. 설정은 처음 쓸 때 한 번 읽고, 그 전에
 *    ERRORS: false 가 아니었으면 BigInt 경로를 쓰지 않을 뿐이라 결과는 그대로다.
 *    설정을 바꾼 뒤에는 refreshExactArithmetic() 을 불러 다시 읽게 한다.
 *  - BigInt 가 없는 환경도 BigInt 경로를 쓰지 않는다.
 */

/* global BigInt */
const HAS_BIGINT = typeof BigInt === 'function';
const BIG_TEN = HAS_BIGINT ? BigInt(10) : null;
const BIG_ZERO = HAS_BIGINT ? BigInt(0) : null;
const bigPow10Cache = HAS_BIGINT ? [BigInt(1)] : [];

// null: 아직 BigNumber 설정을 읽지 않음
let decimalEnabled = null;

export function refreshExactArithmetic() {
    decimalEnabled =
        HAS_BIGINT && typeof BigNumber !== 'undefined' && BigNumber.config().ERRORS === false;
    return decimalEnabled;
}

export function isExactDecimalEnabled() {
    if (decimalEnabled === null) {
        refreshExactArithmetic();
    }
    return decimalEnabled;
}

function bigPow10(n) {
    for (let i = bigPow10Cache.length; i <= n; i++) {
        bigPow10Cache.push(bigPow10Cache[i - 1] * BIG_TEN);
    }
    return bigPow10Cache[n];
}

// String(x) 를 정수 가수와 10의 지수로 나눈다: x = partMantissa × 10^-partScale
let partMantissa = null;
let partScale = 0;
function splitDecimal(x) {
    const text = String(x);
    let mantissa = text;
    let exponent = 0;
    const e = text.indexOf('e');
    if (e >= 0) {
        mantissa = text.slice(0, e);
        exponent = Number(text.slice(e + 1));
    }
    const dot = mantissa.indexOf('.');
    let scale = 0;
    if (dot >= 0) {
        scale = mantissa.length - dot - 1;
        mantissa = mantissa.slice(0, dot) + mantissa.slice(dot + 1);
    }
    partMantissa = BigInt(mantissa);
    partScale = scale - exponent;
}

function bigToNumber(mantissa, scale) {
    return Number(`${mantissa.toString()}e${-scale}`);
}

/**
 * new BigNumber(left)[plus|minus|times](right).toNumber() 와 같은 값.
 * 두 인자는 number 여야 하고 -0 이 아니어야 한다(calc_basic 은 parseFloat(v) || 0 이라 -0 이 없다).
 * 이 경로로 계산할 수 없으면 undefined 를 돌려주고, 그때는 BigNumber 로 계산한다.
 * @param {number} left
 * @param {'PLUS'|'MINUS'|'MULTI'} operator
 * @param {number} right
 * @return {number|undefined}
 */
export function exactArithmetic(left, operator, right) {
    if (Number.isSafeInteger(left) && Number.isSafeInteger(right)) {
        let value;
        if (operator === 'PLUS') {
            value = left + right;
        } else if (operator === 'MINUS') {
            value = left - right;
        } else {
            value = left * right;
        }
        if (Number.isSafeInteger(value)) {
            return value;
        }
    }
    if (!isExactDecimalEnabled() || !isFinite(left) || !isFinite(right)) {
        return undefined;
    }
    splitDecimal(left);
    let leftMantissa = partMantissa;
    let leftScale = partScale;
    splitDecimal(right);
    let rightMantissa = partMantissa;
    let rightScale = partScale;
    if (operator === 'MULTI') {
        const product = leftMantissa * rightMantissa;
        if (product === BIG_ZERO) {
            // BigNumber 는 0 의 부호를 두 수의 부호 곱으로 둔다
            return left < 0 !== right < 0 ? -0 : 0;
        }
        return bigToNumber(product, leftScale + rightScale);
    }
    if (leftScale > rightScale) {
        rightMantissa *= bigPow10(leftScale - rightScale);
        rightScale = leftScale;
    } else if (rightScale > leftScale) {
        leftMantissa *= bigPow10(rightScale - leftScale);
        leftScale = rightScale;
    }
    const sum = operator === 'PLUS' ? leftMantissa + rightMantissa : leftMantissa - rightMantissa;
    return bigToNumber(sum, leftScale);
}
