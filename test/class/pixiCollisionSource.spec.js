/**
 * PIXI-ndgmr 판정이 캔버스 원본을 사본으로 바꿔 그리는 규칙을 확인한다.
 * jsdom에는 캔버스 구현이 없으므로 getContext를 가짜로 바꿔 drawImage 호출만 기록한다.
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

let contexts;

function fakeContext(canvas) {
    const calls = [];
    return {
        canvas,
        calls,
        save() {},
        setTransform() {},
        translate() {},
        drawImage(...args) {
            calls.push(args);
        },
        getImageData(x, y, w, h) {
            // 모든 픽셀이 불투명하다고 가정해 겹치면 항상 충돌로 나오게 한다.
            return { data: new Uint8ClampedArray(w * h * 4).fill(255) };
        },
    };
}

function makeSprite(source, baseTexture, x) {
    const sprite = new PIXI.Sprite();
    sprite.getBounds = (skip, rect) => {
        Object.assign(rect, { x, y: 0, width: 10, height: 10 });
        return rect;
    };
    sprite.toLocal = (p, from, out) => {
        out.x = p.x - x;
        out.y = p.y;
        return out;
    };
    sprite.worldTransform = { a: 1, b: 0, c: 0, d: 1, tx: x, ty: 0 };
    const frame = { x: 0, y: 0, width: source.width, height: source.height };
    sprite.internal_getOriginalTex = () => ({ frame, baseTexture });
    baseTexture.resource = { source };
    return sprite;
}

function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}

/** 판정 캔버스(사본이 아닌 것)에 그려진 원본 목록 */
function collisionDraws() {
    return contexts
        .filter((ctx) => ctx.isCollision)
        .flatMap((ctx) => ctx.calls.map((args) => args[0]));
}

/** 사본 캔버스(판정 캔버스·불투명 영역 계산 캔버스가 아닌 것) */
function copyContexts() {
    return contexts.filter((ctx) => !ctx.isCollision && !ctx.isOpaqueScan);
}

/** 사본을 만들면서 원본을 그린 횟수 */
function copyCount(source) {
    return copyContexts().filter((ctx) => ctx.calls.some((args) => args[0] === source)).length;
}

describe('PIXI-ndgmr 판정 원본 사본', () => {
    let spy;

    beforeEach(() => {
        contexts = [];
        spy = jest
            .spyOn(HTMLCanvasElement.prototype, 'getContext')
            .mockImplementation(function (type, options) {
                if (!this.__fakeCtx) {
                    this.__fakeCtx = fakeContext(this);
                    // 불투명 영역 계산 캔버스만 willReadFrequently 로 만든다.
                    this.__fakeCtx.isOpaqueScan = !!(options && options.willReadFrequently);
                }
                if (!contexts.includes(this.__fakeCtx)) {
                    contexts.push(this.__fakeCtx);
                }
                return this.__fakeCtx;
            });
        ndgmr.initTempObject();
        // initTempObject가 만든 판정 캔버스 두 개
        contexts.forEach((ctx) => {
            ctx.isCollision = true;
        });
    });

    afterEach(() => {
        spy.mockRestore();
    });

    test('같은 dirtyId 동안 사본을 한 번만 만들고 판정 캔버스에는 사본을 그린다', () => {
        const source = makeCanvas(40, 30);
        const bt = { dirtyId: 1 };
        const a = makeSprite(source, bt, 0);
        const b = makeSprite(makeCanvas(40, 30), { dirtyId: 1 }, 5);

        for (let i = 0; i < 5; i++) {
            expect(ndgmr.checkPixelCollision(a, b, 0, false)).toBeTruthy();
        }

        expect(copyCount(source)).toBe(1);
        const drawn = collisionDraws();
        expect(drawn).not.toContain(source);
        expect(drawn.every((s) => s instanceof HTMLCanvasElement)).toBe(true);
    });

    test('dirtyId가 바뀌면 사본을 다시 만든다', () => {
        const source = makeCanvas(40, 30);
        const bt = { dirtyId: 1 };
        const a = makeSprite(source, bt, 0);
        const b = makeSprite(makeCanvas(40, 30), { dirtyId: 1 }, 5);

        ndgmr.checkPixelCollision(a, b, 0, false);
        bt.dirtyId = 2;
        ndgmr.checkPixelCollision(a, b, 0, false);
        ndgmr.checkPixelCollision(a, b, 0, false);

        expect(copyCount(source)).toBe(2);
    });

    test('원본 크기가 바뀌면 사본을 다시 만든다', () => {
        const source = makeCanvas(40, 30);
        const a = makeSprite(source, { dirtyId: 1 }, 0);
        const b = makeSprite(makeCanvas(40, 30), { dirtyId: 1 }, 5);

        ndgmr.checkPixelCollision(a, b, 0, false);
        source.width = 41;
        ndgmr.checkPixelCollision(a, b, 0, false);

        expect(copyCount(source)).toBe(2);
    });

    test('이미지 원본은 사본 없이 그대로 그린다', () => {
        const img = new Image();
        Object.defineProperty(img, 'width', { value: 40 });
        Object.defineProperty(img, 'height', { value: 30 });
        const a = makeSprite(img, { dirtyId: 1 }, 0);
        const b = makeSprite(new Image(), { dirtyId: 1 }, 5);
        b.internal_getOriginalTex().frame.width = 40;
        b.internal_getOriginalTex().frame.height = 30;

        expect(ndgmr.checkPixelCollision(a, b, 0, false)).toBeTruthy();
        expect(collisionDraws()).toContain(img);
        expect(copyContexts()).toHaveLength(0);
    });
});
