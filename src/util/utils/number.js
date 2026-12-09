'use strict';

// 숫자 판별·연산, 삼각함수, 좌표 판정

import _round from 'lodash/round';

// INFO: 기존에 사용하던 isNaN에는 숫자 체크의 문자가 있을수 있기때문에 regex로 체크하는 로직으로 변경
// isNaN 문제는 https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Global_Objects/isNaN
// 에서 확인.
// INFO: 지수 표기(1e+21)도 숫자로 인정한다. JS 는 |x| >= 1e21 부터 String(x) 와
// Number.prototype.toFixed() 가 지수 표기를 반환하므로, 엔트리가 스스로 만들어낸
// 값이 다시 입력으로 들어왔을 때 숫자로 판정되지 않던 문제가 있었다.
Entry.Utils.isNumber = function (num) {
    if (typeof num === 'number') {
        return true;
    }
    const reg = /^-?\d+\.?\d*(?:[eE][+-]?\d+)?$/;
    if (typeof num === 'string' && reg.test(num)) {
        return true;
    }
    return false;
};

Entry.Utils.isPointInMatrix = function (matrix, point, offset) {
    offset = offset === undefined ? 0 : offset;
    const x = matrix.offsetX ? matrix.x + matrix.offsetX : matrix.x;
    const y = matrix.offsetY ? matrix.y + matrix.offsety : matrix.y;
    return (
        x - offset <= point.x &&
        x + matrix.width + offset >= point.x &&
        y - offset <= point.y &&
        y + matrix.height + offset >= point.y
    );
};

/**
 * Add two number properly.
 *
 * @return {number}
 *
 * @param {!number} a
 * @param {!number} b
 */
Entry.addTwoNumber = function (a, b) {
    if (!Entry.Utils.isNumber(a) || !Entry.Utils.isNumber(b)) {
        return a + b;
    }
    a += '';
    b += '';

    const indexA = a.indexOf('.');
    const indexB = b.indexOf('.');
    let fixedA = 0;
    let fixedB = 0;
    if (indexA > 0) {
        fixedA = a.length - indexA - 1;
    }

    if (indexB > 0) {
        fixedB = b.length - indexB - 1;
    }

    if (fixedA > 0 || fixedB > 0) {
        if (fixedA >= fixedB) {
            return (parseFloat(a) + parseFloat(b)).toFixed(fixedA);
        } else {
            return (parseFloat(a) + parseFloat(b)).toFixed(fixedB);
        }
    } else {
        return parseInt(a, 10) + parseInt(b, 10);
    }
};

/*
 * Adjustment input value by max and min value
 * @param {!Number} value, min, max
 */
Entry.adjustValueWithMaxMin = function (input, min, max) {
    if (input > max) {
        return max;
    } else if (input < min) {
        return min;
    } else {
        return input;
    }
};

/*
 * parse string to number
 * @param {String||Number} value
 * @return {Boolean||Number} arr
 */
Entry.parseNumber = function (value) {
    if (typeof value === 'string') {
        if (
            (Entry.Utils.isNumber(value) && value[0] === '0') ||
            (value[0] === '0' && value[1].toLowerCase() === 'x')
        ) {
            return value;
        } else if (Entry.Utils.isNumber(value)) {
            return Number(value);
        }
    } else if (typeof value === 'number' && Entry.Utils.isNumber(value)) {
        return value;
    }

    return false;
};

Entry.checkCollisionRect = function (rectA, rectB) {
    // 내용이 빈 글상자처럼 bounds를 구할 수 없는(null) 대상은 충돌하지 않은 것으로 처리한다.
    if (!rectA || !rectB) {
        return false;
    }
    return !(
        rectA.y + rectA.height < rectB.y ||
        rectA.y > rectB.y + rectB.height ||
        rectA.x + rectA.width < rectB.x ||
        rectA.x > rectB.x + rectB.width
    );
};

Entry.factorial = _.memoize((n) => {
    if (n === 0 || n == 1) {
        return 1;
    }
    return Entry.factorial(n - 1) * n;
});

Entry.getListRealIndex = function (index, list) {
    if (!Entry.Utils.isNumber(index)) {
        switch (index) {
            case 'FIRST':
                index = 1;
                break;
            case 'LAST':
                index = list.getArray().length;
                break;
            case 'RANDOM':
                index = Math.floor(Math.random() * list.getArray().length) + 1;
                break;
        }
    }
    return index;
};

Entry.toRadian = function (angle) {
    return (angle * Math.PI) / 180;
};

Entry.toDegrees = function (radians) {
    return (radians * 180) / Math.PI;
};

const SQRT3 = Math.sqrt(3);

const TRIG_VALUES = {
    sin: {
        0: 0,
        30: 0.5,
        45: Math.SQRT2 / 2,
        60: SQRT3 / 2,
        90: 1,
        120: SQRT3 / 2,
        135: Math.SQRT2 / 2,
        150: 0.5,
        180: 0,
        210: -0.5,
        225: -Math.SQRT2 / 2,
        240: -SQRT3 / 2,
        270: -1,
        300: -SQRT3 / 2,
        315: -Math.SQRT2 / 2,
        330: -0.5,
        360: 0,
    },
    cos: {
        0: 1,
        30: SQRT3 / 2,
        45: Math.SQRT2 / 2,
        60: 0.5,
        90: 0,
        120: -0.5,
        135: -Math.SQRT2 / 2,
        150: -SQRT3 / 2,
        180: -1,
        210: -SQRT3 / 2,
        225: -Math.SQRT2 / 2,
        240: -0.5,
        270: 0,
        300: 0.5,
        315: Math.SQRT2 / 2,
        330: SQRT3 / 2,
        360: 1,
    },
    tan: {
        0: 0,
        30: SQRT3 / 3,
        45: 1,
        60: SQRT3,
        90: Infinity,
        120: -SQRT3,
        135: -1,
        150: -SQRT3 / 3,
        180: 0,
        210: SQRT3 / 3,
        225: 1,
        240: SQRT3,
        270: -Infinity,
        300: -SQRT3,
        315: -1,
        330: -SQRT3 / 3,
        360: 0,
    },
};

Entry.preciseTrig = (degrees, operator) => {
    const angle = degrees % 360;

    if (
        TRIG_VALUES[operator] &&
        Object.prototype.hasOwnProperty.call(TRIG_VALUES[operator], angle)
    ) {
        return TRIG_VALUES[operator][angle];
    }

    return Math[operator](Entry.toRadian(angle));
};

Entry.cutDecimal = function (number) {
    return Math.round(number * 100) / 100;
};

Entry.isFloat = function (num) {
    return /\d+\.{1}\d+$/.test(num);
};

Entry.isInteger = function (value) {
    return isFinite(value) && Math.floor(value) == value;
};

Entry.getMaxFloatPoint = function (numbers) {
    let max = 0;
    for (let i = 0, len = numbers.length; i < len; i++) {
        const n = String(numbers[i]);
        const idx = n.indexOf('.');
        if (idx !== -1) {
            const tmp = n.length - (idx + 1);
            if (tmp > max) {
                max = tmp;
            }
        }
    }
    return Math.min(max, 20);
};

Entry.convertToRoundedDecimals = function (value, decimals) {
    if (!Entry.Utils.isNumber(value) || !this.isFloat(value)) {
        return value;
    } else {
        return Number(`${Math.round(`${value}e${decimals}`)}e-${decimals}`);
    }
};

Entry.Utils.isPointInRect = ({ x, y }, { top, bottom, left, right }) =>
    _.inRange(x, left, right) && _.inRange(y, top, bottom);

Entry.Utils.toFixed = function (value, len) {
    const length = len || 1;
    const powValue = Math.pow(10, length);

    let retValue = Math.round(value * powValue) / powValue;

    if (Entry.isFloat(retValue)) {
        return String(retValue);
    } else {
        retValue += '.';
        for (let i = 0; i < length; i++) {
            retValue += '0';
        }
        return retValue;
    }
};

Entry.Utils.shortenNumber = (num = 0) => {
    if (num >= 1000000000) {
        return `${_round(num / 1000000000, 1)}B`;
    }
    if (num >= 1000000) {
        return `${_round(num / 1000000, 1)}M`;
    }
    if (num >= 100000) {
        return `${_round(num / 1000, 1)}K`;
    }
    return num;
};
