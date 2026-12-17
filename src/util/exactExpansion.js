/**
 * BigNumber 의 십진 계산을 BigInt·BigNumber 없이 같은 값으로 계산한다 (exactArithmetic.js 가 쓴다).
 *
 * BigNumber 는 number x 를 String(x) 의 십진 표기 그대로 받는다. 그 값을 M·10^k (M 은 17자리 이하의 정수)로
 * 나누면, 더하기·빼기·곱하기의 정확한 결과는 (정수)·10^k 꼴이고 toNumber() 는 그 값을 가장 가까운 double 로
 * 한 번 반올림한다(Number('...e...') 와 같이 반올림 경계에서는 짝수 쪽).
 *
 * 여기서는 정수들을 "부동소수 전개"(expansion: 합이 정확히 그 값인 double 여러 개, Shewchuk)로 들고
 *  - 곱은 TwoProduct(오차 없는 곱: 결과 + 오차 두 double), 합은 TwoSum 으로 정확하게 만들고
 *  - 10^k = 5^k·2^k 이므로 5^k 로 나눈 몫을 가장 가까운 double 로 정하고(나머지의 부호를 정확히 따져서)
 *    2^k 는 지수만 바꾼다(결과가 정규수 범위일 때만 쓰므로 정확하다).
 * 나누기는 BigNumber 가 몫을 소수 20자리에서 반올림(HALF_UP)한 뒤 double 로 바꾸므로, 정확한 몫과
 * double 반올림 경계 사이가 5e-21 보다 멀 때만 같은 값으로 보고 계산한다.
 *
 * 계산할 수 없거나(0·무한대·NaN, 17자리를 넘는 표기, 지수가 너무 큼, 결과가 정규수 범위 밖, 나누기의 경계 근처)
 * 확신할 수 없으면 undefined 를 돌려주고, 그때는 부른 쪽이 원래 방법(BigInt·BigNumber)으로 계산한다.
 * BigInt 가 없는 환경에서는 쓰지 않는다(5^k 표를 BigInt 로 만든다).
 */

/* global BigInt */
const HAS_BIGINT = typeof BigInt === 'function';
const MAX_POW5 = 64;

// ---- 오차 없는 곱 (Veltkamp 분할, Dekker). 입력이 2^996 보다 작고 결과가 언더플로하지 않아야 한다 ----
const SPLITTER = 134217729; // 2^27 + 1
let productHi = 0;
let productLo = 0;
function twoProduct(a, b) {
    const p = a * b;
    let c = SPLITTER * a;
    const ah = c - (c - a);
    const al = a - ah;
    c = SPLITTER * b;
    const bh = c - (c - b);
    const bl = b - bh;
    productHi = p;
    productLo = al * bl - (p - ah * bh - al * bh - ah * bl);
}

/**
 * src[0..n) 의 합을 겹치지 않고 크기가 커지는 순서인 전개로 out 에 모은다(grow-expansion, 0 은 뺀다).
 * 합의 부호는 out 의 가장 큰(마지막) 0 이 아닌 항의 부호다.
 */
function compress(src, n, out) {
    let m = 0;
    for (let i = 0; i < n; i++) {
        let q = src[i];
        if (q === 0) {
            continue;
        }
        let k = 0;
        for (let j = 0; j < m; j++) {
            const e = out[j];
            const s = q + e;
            const bv = s - q;
            const err = q - (s - bv) + (e - bv);
            q = s;
            if (err !== 0) {
                out[k++] = err;
            }
        }
        out[k++] = q;
        m = k;
    }
    return m;
}

function signOf(e, n) {
    for (let i = n - 1; i >= 0; i--) {
        if (e[i] > 0) {
            return 1;
        }
        if (e[i] < 0) {
            return -1;
        }
    }
    return 0;
}

// 5^d 를 정확히 나타내는 전개 (작은 항부터, d ≤ 64 는 세 항이면 된다)
const FIVE = [];
if (HAS_BIGINT) {
    const zero = BigInt(0);
    let power = BigInt(1);
    for (let d = 0; d <= MAX_POW5; d++) {
        const hi = Number(power);
        let rest = power - BigInt(hi);
        const mid = Number(rest);
        rest -= BigInt(mid);
        const lo = Number(rest);
        if (rest - BigInt(lo) !== zero) {
            throw new Error('exactExpansion: 5^d table');
        }
        FIVE.push(Float64Array.from([lo, mid, hi].filter((v) => v !== 0)));
        power *= BigInt(5);
    }
}
const FIVE_20 = 95367431640625; // 5^20
const POW10 = [1, 10, 100];

// ---- String(x) 를 부호, M(전개, 1~2항), 지수 k 로 나눈다: x = ±M·10^k ----
let partNegative = false;
let partExponent = 0;
let partLength = 0;
const partMantissa = new Float64Array(2);

function decompose(x) {
    const text = String(x);
    const length = text.length;
    let i = 0;
    partNegative = false;
    if (text.charCodeAt(0) === 45) {
        partNegative = true;
        i = 1;
    }
    // 앞 15자리는 hi(정확한 정수), 나머지 2자리까지는 lo
    let hi = 0;
    let hiDigits = 0;
    let lo = 0;
    let loDigits = 0;
    let fraction = 0;
    let afterDot = false;
    let started = false;
    for (; i < length; i++) {
        const code = text.charCodeAt(i);
        if (code === 46) {
            afterDot = true;
            continue;
        }
        if (code === 101) {
            break;
        }
        const digit = code - 48;
        if (afterDot) {
            fraction++;
        }
        if (!started) {
            if (digit === 0) {
                continue;
            }
            started = true;
        }
        if (hiDigits < 15) {
            hi = hi * 10 + digit;
            hiDigits++;
        } else {
            lo = lo * 10 + digit;
            loDigits++;
            if (loDigits > 2) {
                return false;
            }
        }
    }
    let exponent = 0;
    if (i < length) {
        i++;
        let negativeExponent = false;
        const sign = text.charCodeAt(i);
        if (sign === 45) {
            negativeExponent = true;
            i++;
        } else if (sign === 43) {
            i++;
        }
        for (; i < length; i++) {
            exponent = exponent * 10 + (text.charCodeAt(i) - 48);
        }
        if (negativeExponent) {
            exponent = -exponent;
        }
    }
    partExponent = exponent - fraction;
    if (loDigits === 0) {
        partMantissa[0] = hi;
        partLength = 1;
        return started;
    }
    // M = hi·10^t + lo 를 겹치지 않는 두 수로 만든다. hi·10^t = p + pe (정확), p + lo = s + e (정확).
    // e 와 pe 는 절댓값 8 이하의 정수라 e + pe 도 정확하다.
    twoProduct(hi, POW10[loDigits]);
    const sum = productHi + lo;
    const bv = sum - productHi;
    const err = productHi - (sum - bv) + (lo - bv);
    const low = err + productLo;
    if (low === 0) {
        partMantissa[0] = sum;
        partLength = 1;
    } else {
        partMantissa[0] = low;
        partMantissa[1] = sum;
        partLength = 2;
    }
    return true;
}

// 같은 값이 자주 다시 나오므로(리스트의 상수, 프레임마다 같은 행렬 값) 분해 결과를 기억한다 (직접 사상 4096칸)
const CACHE_SIZE = 4096;
const cacheKey = new Float64Array(CACHE_SIZE).fill(NaN);
const cacheExponent = new Int32Array(CACHE_SIZE);
const cacheMeta = new Int8Array(CACHE_SIZE); // 항 수 | (음수 << 2)
const cacheMantissa = new Float64Array(CACHE_SIZE * 2);
const hashFloat = new Float64Array(1);
const hashBits = new Uint32Array(hashFloat.buffer);

function decomposeCached(x) {
    hashFloat[0] = x;
    const slot = (Math.imul(hashBits[0] ^ hashBits[1], 0x9e3779b1) >>> 20) & (CACHE_SIZE - 1);
    if (cacheKey[slot] === x) {
        const meta = cacheMeta[slot];
        partLength = meta & 3;
        partNegative = (meta & 4) !== 0;
        partExponent = cacheExponent[slot];
        partMantissa[0] = cacheMantissa[slot * 2];
        partMantissa[1] = cacheMantissa[slot * 2 + 1];
        return true;
    }
    if (!decompose(x)) {
        return false;
    }
    cacheKey[slot] = x;
    cacheExponent[slot] = partExponent;
    cacheMeta[slot] = partLength | (partNegative ? 4 : 0);
    cacheMantissa[slot * 2] = partMantissa[0];
    cacheMantissa[slot * 2 + 1] = partLength > 1 ? partMantissa[1] : 0;
    return true;
}

// ---- double 의 이웃 간격 ----
const bitsFloat = new Float64Array(1);
const bitsWord = new Uint32Array(bitsFloat.buffer);
const powFloat = new Float64Array(1);
const powWord = new Uint32Array(powFloat.buffer);

// 지수 필드가 biased 인 2의 거듭제곱 (biased ≥ 1)
function powerOfTwo(biased) {
    powWord[0] = 0;
    powWord[1] = biased << 20;
    return powFloat[0];
}
// q(양의 정규수) 에서 다음 double 까지의 간격
function gapUp(q) {
    bitsFloat[0] = q;
    return powerOfTwo(((bitsWord[1] >>> 20) & 0x7ff) - 52);
}
// q 에서 이전 double 까지의 간격 (q 가 2의 거듭제곱이면 절반)
function gapDown(q) {
    bitsFloat[0] = q;
    const biased = (bitsWord[1] >>> 20) & 0x7ff;
    const powerOf2 = (bitsWord[1] & 0xfffff) === 0 && bitsWord[0] === 0;
    return powerOfTwo(biased - 52 - (powerOf2 ? 1 : 0));
}
// 2^n (-1022 ≤ n ≤ 1023). Math.pow 는 명세상 근삿값을 허용하므로 비트로 만든다.
function pow2(n) {
    return powerOfTwo(1023 + n);
}
function isEven(q) {
    bitsFloat[0] = q;
    return (bitsWord[0] & 1) === 0;
}

const MIN_NORMAL = 2.2250738585072014e-308;
const work = new Float64Array(96);
const remainder = new Float64Array(96);
const scratch = new Float64Array(96);
let remainderLength = 0;

function approximate(e, n) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
        sum += e[i];
    }
    return sum;
}

/**
 * N / P (둘 다 양수인 전개) 를 가장 가까운 double 로(경계면 짝수 쪽). 정할 수 없으면 NaN.
 * 끝나면 remainder 에 N - q·P 가 남는다.
 */
function roundQuotient(N, nLength, P, pLength) {
    let q = approximate(N, nLength) / approximate(P, pLength);
    // 중간 값이 언더플로·오버플로하지 않는 범위에서만 계산한다
    if (!(q > 1e-250 && q < 1e250)) {
        return NaN;
    }
    for (let iteration = 0; iteration < 4; iteration++) {
        let t = 0;
        for (let i = 0; i < nLength; i++) {
            work[t++] = N[i];
        }
        for (let j = 0; j < pLength; j++) {
            twoProduct(q, P[j]);
            work[t++] = -productHi;
            work[t++] = -productLo;
        }
        remainderLength = compress(work, t, remainder);
        const remainderSign = signOf(remainder, remainderLength);
        if (remainderSign === 0) {
            return q;
        }
        // 나머지 쪽 이웃과의 중점을 넘었는지: 2|r| 과 gap·P 비교
        const gap = remainderSign > 0 ? gapUp(q) : gapDown(q);
        t = 0;
        for (let i = 0; i < remainderLength; i++) {
            work[t++] = 2 * remainderSign * remainder[i];
        }
        for (let j = 0; j < pLength; j++) {
            work[t++] = -gap * P[j];
        }
        const side = signOf(scratch, compress(work, t, scratch));
        if (side < 0) {
            return q;
        }
        const neighbor = remainderSign > 0 ? q + gap : q - gap;
        if (side === 0) {
            return isEven(q) ? q : neighbor;
        }
        q = neighbor;
    }
    return NaN;
}

const left = new Float64Array(2);
const right = new Float64Array(2);
const numerator = new Float64Array(96);
const scaled = new Float64Array(96);
const divisor = new Float64Array(96);
const ONE = Float64Array.from([1]);

// N(양수 전개)·10^k 를 double 로. negative 면 부호를 바꾼다.
function scaleToNumber(N, nLength, k, negative) {
    if (k > MAX_POW5 || -k > MAX_POW5) {
        return undefined;
    }
    let q;
    if (k >= 0) {
        const five = FIVE[k];
        let t = 0;
        for (let i = 0; i < nLength; i++) {
            for (let j = 0; j < five.length; j++) {
                twoProduct(N[i], five[j]);
                work[t++] = productLo;
                work[t++] = productHi;
            }
        }
        const length = compress(work, t, scaled);
        q = roundQuotient(scaled, length, ONE, 1);
    } else {
        const five = FIVE[-k];
        q = roundQuotient(N, nLength, five, five.length);
    }
    if (q !== q) {
        return undefined;
    }
    const value = q * pow2(k);
    if (!(value >= MIN_NORMAL && value < Infinity)) {
        return undefined;
    }
    return negative ? -value : value;
}

let leftNegative = false;
let leftExponent = 0;
let leftLength = 0;
let rightNegative = false;
let rightExponent = 0;
let rightLength = 0;

// 두 수를 분해해 left·right 에 둔다
function readOperands(a, b) {
    if (!HAS_BIGINT || !isFinite(a) || !isFinite(b) || a === 0 || b === 0) {
        return false;
    }
    if (!decomposeCached(a)) {
        return false;
    }
    leftNegative = partNegative;
    leftExponent = partExponent;
    leftLength = partLength;
    left[0] = partMantissa[0];
    left[1] = partMantissa[1];
    if (!decomposeCached(b)) {
        return false;
    }
    rightNegative = partNegative;
    rightExponent = partExponent;
    rightLength = partLength;
    right[0] = partMantissa[0];
    right[1] = partMantissa[1];
    return true;
}

/**
 * new BigNumber(a)[plus|minus|times](b).toNumber() 와 같은 값. 계산할 수 없으면 undefined.
 * @param {number} a
 * @param {'PLUS'|'MINUS'|'MULTI'} operator
 * @param {number} b
 * @return {number|undefined}
 */
export function expansionArithmetic(a, operator, b) {
    if (!readOperands(a, b)) {
        return undefined;
    }
    if (operator === 'MULTI') {
        let t = 0;
        for (let i = 0; i < leftLength; i++) {
            for (let j = 0; j < rightLength; j++) {
                twoProduct(left[i], right[j]);
                work[t++] = productLo;
                work[t++] = productHi;
            }
        }
        const length = compress(work, t, numerator);
        return scaleToNumber(
            numerator,
            length,
            leftExponent + rightExponent,
            leftNegative !== rightNegative
        );
    }
    const subtractNegative = operator === 'MINUS' ? !rightNegative : rightNegative;
    // 지수를 작은 쪽(k)에 맞춘다: ±M·10^(kx - k) = ±M·5^d·2^d
    const k = Math.min(leftExponent, rightExponent);
    const leftShift = leftExponent - k;
    const rightShift = rightExponent - k;
    if (leftShift > MAX_POW5 || rightShift > MAX_POW5) {
        return undefined;
    }
    let t = 0;
    let five = FIVE[leftShift];
    let scale = (leftNegative ? -1 : 1) * pow2(leftShift);
    for (let i = 0; i < leftLength; i++) {
        for (let j = 0; j < five.length; j++) {
            twoProduct(left[i], five[j]);
            work[t++] = productLo * scale;
            work[t++] = productHi * scale;
        }
    }
    five = FIVE[rightShift];
    scale = (subtractNegative ? -1 : 1) * pow2(rightShift);
    for (let i = 0; i < rightLength; i++) {
        for (let j = 0; j < five.length; j++) {
            twoProduct(right[i], five[j]);
            work[t++] = productLo * scale;
            work[t++] = productHi * scale;
        }
    }
    const length = compress(work, t, numerator);
    const sign = signOf(numerator, length);
    if (sign === 0) {
        // BigNumber 의 x - x 는 +0
        return 0;
    }
    if (sign < 0) {
        for (let i = 0; i < length; i++) {
            numerator[i] = -numerator[i];
        }
    }
    return scaleToNumber(numerator, length, k, sign < 0);
}

// |e|·2^K / P > 5e-21 ⟺ |e|·5^20·2^(21+K) > P (e 의 부호는 sign 으로 준다)
function fartherThanHalfUlp20(e, eLength, sign, K, P, pLength) {
    const scale = sign * pow2(21 + K);
    let t = 0;
    for (let i = 0; i < eLength; i++) {
        twoProduct(e[i], FIVE_20);
        work[t++] = productLo * scale;
        work[t++] = productHi * scale;
    }
    for (let j = 0; j < pLength; j++) {
        work[t++] = -P[j];
    }
    return signOf(scratch, compress(work, t, scratch)) > 0;
}

const remainderCopy = new Float64Array(96);
const distance = new Float64Array(96);

/**
 * new BigNumber(a).dividedBy(b).toNumber() 와 같은 값 (BigNumber 설정이 소수 20자리·HALF_UP 일 때).
 * 계산할 수 없으면 undefined.
 * @param {number} a
 * @param {number} b
 * @return {number|undefined}
 */
export function expansionDivide(a, b) {
    if (!readOperands(a, b)) {
        return undefined;
    }
    // 몫 Q = (Ma / Mb)·10^K = (Ma·5^K / Mb)·2^K (K ≥ 0) 또는 (Ma / (Mb·5^-K))·2^K (K < 0)
    const K = leftExponent - rightExponent;
    if (K > MAX_POW5 || -K > MAX_POW5) {
        return undefined;
    }
    const five = FIVE[K >= 0 ? K : -K];
    const source = K >= 0 ? left : right;
    const sourceLength = K >= 0 ? leftLength : rightLength;
    let t = 0;
    for (let i = 0; i < sourceLength; i++) {
        for (let j = 0; j < five.length; j++) {
            twoProduct(source[i], five[j]);
            work[t++] = productLo;
            work[t++] = productHi;
        }
    }
    let nLength;
    let pLength;
    if (K >= 0) {
        nLength = compress(work, t, numerator);
        pLength = compress(right, rightLength, divisor);
    } else {
        pLength = compress(work, t, divisor);
        nLength = compress(left, leftLength, numerator);
    }
    const q = roundQuotient(numerator, nLength, divisor, pLength);
    if (q !== q) {
        return undefined;
    }
    // 소수 20자리 반올림(±5e-21)이 q 의 반올림 구간을 벗어나지 않는지 확인한다.
    // 구간 끝(중점)은 q + up, q - down 이고 나머지 r = N - qP 로 r - up·P (≤ 0), r + down·P (≥ 0) 를 본다.
    const up = gapUp(q) / 2;
    const down = gapDown(q) / 2;
    const rLength = remainderLength;
    for (let i = 0; i < rLength; i++) {
        remainderCopy[i] = remainder[i];
    }
    t = 0;
    for (let i = 0; i < rLength; i++) {
        work[t++] = remainderCopy[i];
    }
    for (let j = 0; j < pLength; j++) {
        work[t++] = -up * divisor[j];
    }
    let dLength = compress(work, t, distance);
    if (!fartherThanHalfUlp20(distance, dLength, -1, K, divisor, pLength)) {
        return undefined;
    }
    t = 0;
    for (let i = 0; i < rLength; i++) {
        work[t++] = remainderCopy[i];
    }
    for (let j = 0; j < pLength; j++) {
        work[t++] = down * divisor[j];
    }
    dLength = compress(work, t, distance);
    if (!fartherThanHalfUlp20(distance, dLength, 1, K, divisor, pLength)) {
        return undefined;
    }
    const value = q * pow2(K);
    if (!(value >= MIN_NORMAL && value < Infinity)) {
        return undefined;
    }
    return leftNegative !== rightNegative ? -value : value;
}
