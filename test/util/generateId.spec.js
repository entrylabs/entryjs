/**
 * Common.generateId: 클라우드 변수 데이터(dmet)의 행과 항목 키
 *
 * 예전에는 uid(8) + cuid() 로 만들었다. cuid 는 지원이 끝나 직접 만드는데, 서버로 가는 키라서
 * 뒤쪽 25자는 cuid 와 같은 형식('c' + 소문자·숫자 24자)이어야 한다.
 * 앞쪽 uid(8) 는 Math.random().toString(35) 를 잘라 쓰므로 8자보다 짧을 수 있다.
 */
import Common from '../../src/util/common';

const CUID_LIKE_SUFFIX = /c[0-9a-z]{24}$/;

describe('Common.generateId', () => {
    test('뒤쪽 25자는 cuid 와 같은 형식이다', () => {
        for (let i = 0; i < 1000; i++) {
            const id = Common.generateId();
            expect(id).toMatch(CUID_LIKE_SUFFIX);
            expect(id).toMatch(/^[0-9a-y]{0,8}c[0-9a-z]{24}$/);
        }
    });

    test('겹치지 않는다', () => {
        const ids = new Set();
        for (let i = 0; i < 10000; i++) {
            ids.add(Common.generateId());
        }
        expect(ids.size).toBe(10000);
    });

    test('36 글자가 고르게 나온다', () => {
        const counts = {};
        const count = 8000;
        for (let i = 0; i < count; i++) {
            const suffix = Common.generateId().slice(-24);
            for (const char of suffix) {
                counts[char] = (counts[char] || 0) + 1;
            }
        }
        const values = Object.values(counts);
        const expected = (count * 24) / 36;
        expect(values).toHaveLength(36);
        values.forEach((n) => {
            // 기대값의 ±6% 안(표준편차의 약 4배). 바이트를 그대로 % 36 하면 0~3 이 12.5% 많아져 걸린다.
            expect(Math.abs(n - expected) / expected).toBeLessThan(0.06);
        });
    });
});
