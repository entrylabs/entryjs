/**
 * pixelCollision.js 의 alpha 범위 계산 검증
 * 피라미드로 구한 범위가 직접 구한 최소·최대를 항상 포함해야(같거나 넓어야) 판정이 원래 방식과 같다.
 */
const PixelCollision = require('../../src/playground/pixelCollision').default;

function makeMask(w, h, fill) {
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < alpha.length; i++) {
        alpha[i] = fill(i % w, Math.floor(i / w));
    }
    return { version: 0, w, h, alpha };
}

// 반경 r 정사각형 안의 실제 최소·최대 (밖은 0)
function bruteRange(mask, u, v, r) {
    const x0 = Math.floor(u - r);
    const y0 = Math.floor(v - r);
    const x1 = Math.floor(u + r);
    const y1 = Math.floor(v + r);
    let min = 255;
    let max = 0;
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const a = x < 0 || y < 0 || x >= mask.w || y >= mask.h ? 0 : mask.alpha[y * mask.w + x];
            min = Math.min(min, a);
            max = Math.max(max, a);
        }
    }
    return [min, max];
}

describe('pixelCollision — alpha 범위', () => {
    let seed = 7;
    const rand = () => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
    };

    test('무작위 마스크·위치·반경에서 피라미드 범위가 실제 최소·최대를 포함한다', () => {
        const shapes = [
            [1, 1],
            [3, 5],
            [17, 9],
            [64, 64],
            [101, 37],
        ];
        for (const [w, h] of shapes) {
            const kinds = [
                () => Math.floor(rand() * 256),
                (x, y) => ((x - w / 2) ** 2 + (y - h / 2) ** 2 < (w * h) / 8 ? 255 : 0),
                (x) => (x * 37) % 256,
            ];
            for (const fill of kinds) {
                const mask = makeMask(w, h, fill);
                for (let n = 0; n < 2000; n++) {
                    const u = rand() * (w + 20) - 10;
                    const v = rand() * (h + 20) - 10;
                    const r = rand() < 0.3 ? rand() * 2 : rand() * 40;
                    const [min, max] = PixelCollision._alphaRange(mask, u, v, r);
                    const [bmin, bmax] = bruteRange(mask, u, v, r);
                    if (!(min <= bmin && max >= bmax)) {
                        throw new Error(
                            `${w}x${h} u=${u} v=${v} r=${r}: ${min},${max} vs ${bmin},${bmax}`
                        );
                    }
                }
            }
        }
    });

    test('완전히 불투명한 안쪽은 최소가 255, 이미지 밖은 0 이다', () => {
        const mask = makeMask(32, 32, () => 255);
        expect(PixelCollision._alphaRange(mask, 16, 16, 3)).toEqual([255, 255]);
        expect(PixelCollision._alphaRange(mask, 1, 16, 3)).toEqual([0, 255]);
        expect(PixelCollision._alphaRange(mask, -10, -10, 3)).toEqual([0, 0]);
    });
});
