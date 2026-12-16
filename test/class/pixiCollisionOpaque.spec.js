/**
 * PIXI-ndgmr 판정이 모양의 불투명 영역만 읽는지 확인한다.
 * jsdom에는 캔버스 구현이 없으므로 getContext를 가짜로 바꾼다.
 * 원본의 알파는 source.alpha(x, y)로 정하고, 판정 캔버스는 읽은 범위만 기록한다.
 */
jest.mock('pixi.js', () => {
    class Rectangle {
        constructor(x = 0, y = 0, width = 0, height = 0) {
            Object.assign(this, { x, y, width, height });
        }
    }
    class Point {
        constructor(x = 0, y = 0) {
            Object.assign(this, { x, y });
        }
    }
    class Container {}
    class Sprite extends Container {}
    return { Rectangle, Point, Container, Sprite };
});

const PIXI = require('pixi.js');
const { PIXICollision: ndgmr } = require('../../src/class/pixi/etc/PIXI-ndgmr.Collision');

const SIZE = 10;

function fakeContext(canvas, isOpaqueScan) {
    return {
        canvas,
        isOpaqueScan,
        reads: [],
        source: null,
        save() {},
        setTransform() {},
        translate() {},
        drawImage(source) {
            this.source = source;
            if (isOpaqueScan) {
                source.scans = (source.scans || 0) + 1;
            }
        },
        getImageData(x, y, w, h) {
            const data = new Uint8ClampedArray(w * h * 4).fill(255);
            if (isOpaqueScan) {
                const { alpha } = this.source;
                if (alpha === 'throw') {
                    throw new Error('SecurityError');
                }
                for (let j = 0; j < h; j++) {
                    for (let i = 0; i < w; i++) {
                        data[(j * w + i) * 4 + 3] = alpha ? alpha(i, j) : 255;
                    }
                }
            } else {
                this.reads.push([x, y, w, h]);
            }
            return { data };
        },
    };
}

let collisionContexts;

/** 판정 캔버스에서 읽은 범위 목록 */
function reads() {
    return collisionContexts.flatMap((ctx) => ctx.reads);
}

/** x 위치에 놓인 10x10 스프라이트. alpha 가 없으면 모두 불투명 */
function makeSprite(x, alpha, texture) {
    const sprite = new PIXI.Sprite();
    sprite.getBounds = (skip, rect) => {
        Object.assign(rect, { x, y: 0, width: SIZE, height: SIZE });
        return rect;
    };
    sprite.toLocal = (p, from, out) => {
        out.x = p.x - x;
        out.y = p.y;
        return out;
    };
    sprite.worldTransform = { a: 1, b: 0, c: 0, d: 1, tx: x, ty: 0 };
    const tex = texture || {
        frame: { x: 0, y: 0, width: SIZE, height: SIZE },
        baseTexture: { dirtyId: 1, resource: { source: { width: SIZE, height: SIZE, alpha } } },
    };
    sprite.internal_getOriginalTex = () => tex;
    return sprite;
}

describe('PIXI-ndgmr 불투명 영역만 읽기', () => {
    const origCreate = document.createElement.bind(document);
    let spies;

    beforeEach(() => {
        const created = [];
        spies = [
            jest
                .spyOn(HTMLCanvasElement.prototype, 'getContext')
                .mockImplementation(function (type, options) {
                    if (!this.__fakeCtx) {
                        this.__fakeCtx = fakeContext(
                            this,
                            !!(options && options.willReadFrequently)
                        );
                    }
                    return this.__fakeCtx;
                }),
            jest.spyOn(document, 'createElement').mockImplementation((tag) => {
                const el = origCreate(tag);
                created.push(el);
                return el;
            }),
        ];
        // initTempObject가 만드는 판정 캔버스 두 개만 모은다.
        ndgmr.initTempObject();
        collisionContexts = created.map((c) => c.getContext('2d'));
        spies.pop().mockRestore();
    });

    afterEach(() => {
        spies.forEach((s) => s.mockRestore());
    });

    test('겹친 영역 전체가 불투명하면 예전처럼 전체를 읽는다', () => {
        const a = makeSprite(0);
        const b = makeSprite(5);
        expect(ndgmr.checkPixelCollision(a, b, 0.2, true)).toMatchObject({ x: 5, width: 5 });
        expect(reads()).toEqual([
            [0, 0, 5, 10],
            [0, 0, 5, 10],
        ]);
    });

    test('불투명 영역끼리 겹치지 않으면 판정 캔버스를 읽지 않고 false', () => {
        // a 는 왼쪽 두 칸만, b 는 오른쪽 두 칸만 불투명. 여유 2px 을 더해도 떨어져 있다.
        const a = makeSprite(0, (x) => (x < 2 ? 255 : 0));
        const b = makeSprite(5, (x) => (x >= 8 ? 255 : 0));
        expect(ndgmr.checkPixelCollision(a, b, 0, false)).toBe(false);
        expect(reads()).toEqual([]);
    });

    test('불투명 영역이 겹친 범위만 읽고, 결과 좌표는 화면 좌표로 돌려준다', () => {
        // a 의 불투명 영역은 x 0~3, 여유를 더하면 화면 -2~6. b 는 모두 불투명(화면 5~15).
        const a = makeSprite(0, (x) => (x < 4 ? 255 : 0));
        const b = makeSprite(5);
        const rect = ndgmr.checkPixelCollision(a, b, 0.2, true);
        expect(reads()).toEqual([
            [0, 0, 1, 10],
            [0, 0, 1, 10],
        ]);
        // 가짜 판정 캔버스는 읽은 범위가 모두 불투명이므로 그 범위가 그대로 나온다.
        expect(rect).toMatchObject({ x: 5, x2: 5, y: 0, y2: 9, width: 1, height: 10 });
    });

    test('모두 투명한 모양은 false', () => {
        const a = makeSprite(0, () => 0);
        const b = makeSprite(5);
        expect(ndgmr.checkPixelCollision(a, b, 0, false)).toBe(false);
        expect(reads()).toEqual([]);
    });

    test('불투명 영역은 텍스처마다 한 번 계산하고 dirtyId나 frame이 바뀌면 다시 계산한다', () => {
        const source = { width: SIZE, height: SIZE };
        const tex = {
            frame: { x: 0, y: 0, width: SIZE, height: SIZE },
            baseTexture: { dirtyId: 1, resource: { source } },
        };
        const a = makeSprite(0, undefined, tex);
        const b = makeSprite(5);
        for (let i = 0; i < 3; i++) {
            ndgmr.checkPixelCollision(a, b, 0, false);
        }
        expect(source.scans).toBe(1);

        tex.baseTexture.dirtyId = 2;
        ndgmr.checkPixelCollision(a, b, 0, false);
        expect(source.scans).toBe(2);

        tex.frame.width = SIZE - 1;
        ndgmr.checkPixelCollision(a, b, 0, false);
        expect(source.scans).toBe(3);
    });

    test('원본을 읽을 수 없으면 줄이지 않고 전체를 읽는다', () => {
        const a = makeSprite(0, 'throw');
        const b = makeSprite(5);
        expect(ndgmr.checkPixelCollision(a, b, 0, false)).toBeTruthy();
        expect(reads()[0]).toEqual([0, 0, 5, 10]);
    });
});
