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

describe('pixelCollision — 빠른 경로로 판정하지 않는 경우 (PIXI)', () => {
    // PIXI 판 calculateIntersection 과 같은 겹친 사각형
    global.ndgmr = {
        calculateIntersection(r1, r2) {
            const x = Math.max(r1.x, r2.x);
            const y = Math.max(r1.y, r2.y);
            const width = Math.min(r1.x + r1.width, r2.x + r2.width) - x;
            const height = Math.min(r1.y + r1.height, r2.y + r2.height) - y;
            return width > 0 && height > 0 ? { x, y, width, height } : null;
        },
    };
    class Rect {
        constructor() {
            Object.assign(this, { x: 0, y: 0, width: 0, height: 0 });
        }
    }
    // 10x10 텍스처 하나를 그대로 그리는 PIXI 스프라이트
    function sprite(source, x = 0) {
        return {
            source,
            getBounds(skip, out) {
                return Object.assign(out || new Rect(), { x, y: 0, width: 10, height: 10 });
            },
            toLocal: (point) => ({ x: point.x - x, y: point.y }),
            worldTransform: { a: 1, b: 0, c: 0, d: 1 },
            internal_getOriginalTex: jest.fn(() => ({
                frame: { x: 0, y: 0, width: 10, height: 10 },
                baseTexture: { dirtyId: 0, resource: { source } },
            })),
        };
    }
    // 2d 컨텍스트를 흉내 낸다. unreadable 이면 교차 출처 이미지처럼 getImageData 가 예외를 던진다.
    let unreadable = new Set();
    let reads = 0;
    beforeEach(() => {
        unreadable = new Set();
        reads = 0;
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function () {
            let drawn = null;
            return {
                drawImage(source) {
                    drawn = source;
                },
                getImageData(sx, sy, w, h) {
                    reads++;
                    if (unreadable.has(drawn)) {
                        throw new DOMException('tainted', 'SecurityError');
                    }
                    return { data: new Uint8ClampedArray(w * h * 4).fill(255) };
                },
            };
        });
    });
    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('로드가 끝나지 않은 이미지는 마스크를 만들지 않고, 로드된 뒤에는 빠른 경로로 판정한다', () => {
        const loading = document.createElement('img');
        let loaded = false;
        Object.defineProperty(loading, 'complete', { get: () => loaded });
        Object.defineProperty(loading, 'naturalWidth', { get: () => (loaded ? 10 : 0) });
        const a = sprite(loading);
        const b = sprite(document.createElement('canvas'), 5);

        expect(PixelCollision.check(a, b, 0)).toBeUndefined();
        expect(reads).toBe(0);

        loaded = true;
        // 로드 중에 만든 빈 마스크가 남아 있으면 계속 "닿지 않음"이 된다
        expect(PixelCollision.check(a, b, 0)).toEqual(expect.objectContaining({ width: 1 }));
        expect(reads).toBe(2);
    });

    test('픽셀을 못 읽은 이미지의 주인만 빠른 경로에서 빼고, 상대는 계속 빠른 경로로 판정한다', () => {
        const tainted = document.createElement('canvas');
        unreadable.add(tainted);
        const bad = sprite(tainted);
        const good = sprite(document.createElement('canvas'), 5);
        const other = sprite(document.createElement('canvas'), 3);

        expect(PixelCollision.check(bad, good, 0)).toBeUndefined();
        // 못 읽은 쪽은 다시 시도하지 않는다
        bad.internal_getOriginalTex.mockClear();
        expect(PixelCollision.check(bad, other, 0)).toBeUndefined();
        expect(bad.internal_getOriginalTex).not.toHaveBeenCalled();
        // 상대(good)는 빠른 경로에 남는다
        expect(PixelCollision.check(good, other, 0)).toEqual(expect.objectContaining({ width: 1 }));
        expect(PixelCollision.check(other, bad, 0)).toBeUndefined();
    });
});
