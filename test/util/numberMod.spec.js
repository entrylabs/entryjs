/**
 * Number.prototype.mod 의 음수 보정 나머지 연산
 *
 * 오브젝트 방향·회전 계산(entity.js)에서 매 프레임 쓰인다.
 * mathjs 의 bignumber/chain 구현을 decimal.js 로 옮기면서, 아래 기대값은 옮기기 전
 * mathjs 구현으로 계산한 결과를 그대로 적었다.
 */
import numberMod from '../../src/util/functions/numberMod';

describe('numberMod', () => {
    describe('각도 정규화', () => {
        test.each([
            [370, 360, 10],
            [-90, 360, 270],
            [-360, 360, 0],
            [-721, 360, 359],
            [359.9, 360, 359.9],
        ])('%p mod %p = %p', (value, n, expected) => {
            expect(numberMod(value, n)).toBe(expected);
        });
    });

    describe('소수는 부동소수점 오차 없이 계산한다', () => {
        test.each([
            [0.1, 360, 0.1],
            [-0.1, 360, 359.9],
            [12.345, 1, 0.345],
            [-12.345, 1, 0.655],
            [0.3, 0.1, 0],
        ])('%p mod %p = %p', (value, n, expected) => {
            expect(numberMod(value, n)).toBe(expected);
        });
    });

    describe('지수 표기 숫자', () => {
        test.each([
            [1e21, 360, 280],
            [-1e21, 7, 1],
        ])('%p mod %p = %p', (value, n, expected) => {
            expect(numberMod(value, n)).toBe(expected);
        });
    });

    describe('특수한 나누는 수', () => {
        test.each([
            [5, 0, 5],
            [-5, 0, -5],
            // 음수로 나누면 decimal 계산을 포기하고 JS 나머지 연산으로 계산한다.
            [5, -3, -1],
            [5, NaN, NaN],
            [NaN, 360, NaN],
            [Infinity, 360, NaN],
            [5, Infinity, NaN],
            [-5, Infinity, NaN],
        ])('%p mod %p = %p', (value, n, expected) => {
            expect(numberMod(value, n)).toBe(expected);
        });
    });

    describe('숫자가 아닌 나누는 수는 mathjs bignumber 변환 규칙을 따른다', () => {
        test.each([
            [5, '3', 2],
            [5, null, 5],
            [5, undefined, NaN],
            [5, true, 0],
            [5, false, 5],
            [5, 'abc', NaN],
        ])('%p mod %p = %p', (value, n, expected) => {
            expect(numberMod(value, n)).toBe(expected);
        });
    });
});
