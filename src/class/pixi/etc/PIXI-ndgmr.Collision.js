/*
  The MIT License

  Copyright (c) 2012 Olaf Horstmann, indiegamr.com

  Permission is hereby granted, free of charge, to any person obtaining a copy
  of this software and associated documentation files (the "Software"), to deal
  in the Software without restriction, including without limitation the rights
  to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
  copies of the Software, and to permit persons to whom the Software is
  furnished to do so, subject to the following conditions:

  The above copyright notice and this permission notice shall be included in
  all copies or substantial portions of the Software.

  THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
  IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
  FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
  AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
  LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
  OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
  THE SOFTWARE.
*/

/**
 * [original]
 * A Pixel Perfect Collision Detection for EaselJS Bitmap-Objects
 * @author olsn, indiegamr.com
 *
 * [edit 2018.09.01]
 * A Pixel Perfect Collision Detection for entryjs PIXI.Sprite-Object
 *
 **/
import * as PIXI from 'pixi.js';
const ndgmr = {};

/**
 * 판정에 쓰는 원본 캔버스의 사본. key: 원본 canvas, value: { canvas, width, height, dirtyId }
 *
 * 모양 이미지를 리사이즈한 캔버스(AtlasImageLoadingInfo)는 WebGL 텍스처로 올라간 뒤
 * 브라우저가 CPU 메모리 쪽에 두는 경우가 있다. 그러면 판정 캔버스에 그릴 때마다 원본
 * 전체(563x360이면 약 810KB)를 GPU로 다시 올리느라 판정 1회에 0.6~0.9ms가 든다.
 * 원본을 기본 설정 캔버스에 1:1로 한 번 복사해 두고 그 사본에서 그리면 같은 GPU
 * 경로로 같은 픽셀을 그리면서도 매번 올리는 비용이 없어진다.
 * 원본 캔버스를 다시 그리는 곳은 모두 baseTexture.update()로 dirtyId를 올리므로
 * dirtyId나 크기가 바뀌면 사본을 다시 만든다.
 */
const sourceCopies = new WeakMap();

function getCollisionSource(source, baseTexture) {
    if (typeof HTMLCanvasElement === 'undefined' || !(source instanceof HTMLCanvasElement)) {
        return source;
    }
    const { width, height } = source;
    const dirtyId = baseTexture.dirtyId;
    let copy = sourceCopies.get(source);
    if (!copy || copy.width !== width || copy.height !== height || copy.dirtyId !== dirtyId) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        if (width && height) {
            canvas.getContext('2d').drawImage(source, 0, 0);
        }
        copy = { canvas, width, height, dirtyId };
        sourceCopies.set(source, copy);
    }
    return copy.canvas;
}

/**
 * 텍스처마다 알파가 0보다 큰 픽셀을 감싸는 사각형(텍스처 로컬 좌표). key: texture
 *
 * 판정은 두 오브젝트의 bounds가 겹친 영역 전체를 읽어 비교하는데, 모양의 투명 여백까지
 * 읽느라 시간이 든다. 불투명 영역끼리 겹치는 부분만 읽으면 비교할 픽셀이 줄고,
 * 겹치지 않으면 그리지 않고 끝낼 수 있다.
 * 판정 캔버스 크기는 그대로 두고 읽는 범위만 줄인다. 캔버스 크기를 줄이면 브라우저가
 * 경계 픽셀을 다르게 그려 결과가 드물게 바뀐다(WebKit에서 확인).
 */
const opaqueRects = new WeakMap();
/** 보간으로 번지는 픽셀을 덮는 여유(텍스처 픽셀). 0이면 Firefox에서 1px 번짐을 놓친다. */
const OPAQUE_MARGIN = 2;
let opaqueCanvas;
let opaqueCtx;

/**
 * @return {null | false | {x0, y0, x1, y1}} null: 알 수 없음(줄이지 않음), false: 모두 투명
 */
function computeOpaqueRect(tex, source) {
    const fr = tex.frame;
    const w = Math.ceil(fr.width);
    const h = Math.ceil(fr.height);
    if (!opaqueCanvas) {
        opaqueCanvas = document.createElement('canvas');
        // 한 번 그리고 바로 읽으므로 CPU 캔버스가 GPU 캔버스보다 빠르다.
        opaqueCtx = opaqueCanvas.getContext('2d', { willReadFrequently: true });
    }
    opaqueCanvas.width = w;
    opaqueCanvas.height = h;
    let data;
    try {
        opaqueCtx.drawImage(source, fr.x, fr.y, fr.width, fr.height, 0, 0, fr.width, fr.height);
        ({ data } = opaqueCtx.getImageData(0, 0, w, h));
    } catch (e) {
        return null;
    } finally {
        // 다 읽었으면 메모리를 붙잡지 않도록 비운다.
        opaqueCanvas.width = 0;
        opaqueCanvas.height = 0;
    }
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < h; y++) {
        let offset = y * w * 4 + 3;
        for (let x = 0; x < w; x++, offset += 4) {
            if (data[offset]) {
                if (x < x0) {
                    x0 = x;
                }
                if (x > x1) {
                    x1 = x;
                }
                if (y < y0) {
                    y0 = y;
                }
                y1 = y;
            }
        }
    }
    if (x1 < 0) {
        return false;
    }
    return {
        x0: x0 - OPAQUE_MARGIN,
        y0: y0 - OPAQUE_MARGIN,
        x1: x1 + 1 + OPAQUE_MARGIN,
        y1: y1 + 1 + OPAQUE_MARGIN,
    };
}

function getOpaqueRect(tex) {
    const fr = tex && tex.frame;
    const baseTexture = tex && tex.baseTexture;
    const { source } = (baseTexture && baseTexture.resource) || {};
    if (!fr || !fr.width || !fr.height || !source) {
        return null;
    }
    const { dirtyId } = baseTexture;
    let cache = opaqueRects.get(tex);
    if (
        !cache ||
        cache.dirtyId !== dirtyId ||
        cache.x !== fr.x ||
        cache.y !== fr.y ||
        cache.width !== fr.width ||
        cache.height !== fr.height
    ) {
        cache = {
            dirtyId,
            x: fr.x,
            y: fr.y,
            width: fr.width,
            height: fr.height,
            rect: computeOpaqueRect(tex, source),
        };
        opaqueRects.set(tex, cache);
    }
    return cache.rect;
}

/**
 * 불투명 영역을 화면 좌표의 축 정렬 사각형으로. 텍스처는 로컬 (0,0)에 그려지므로 render()와 같은 좌표다.
 * @return {null | false | {left, top, right, bottom}}
 */
function getOpaqueBounds(obj) {
    const rect = getOpaqueRect(obj.internal_getOriginalTex());
    if (!rect) {
        return rect;
    }
    const { a, b, c, d, tx, ty } = obj.worldTransform;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    [rect.x0, rect.x1].forEach((x) => {
        [rect.y0, rect.y1].forEach((y) => {
            const gx = a * x + c * y + tx;
            const gy = b * x + d * y + ty;
            left = Math.min(left, gx);
            right = Math.max(right, gx);
            top = Math.min(top, gy);
            bottom = Math.max(bottom, gy);
        });
    });
    return { left, top, right, bottom };
}

/**
 * 판정 캔버스에서 읽을 범위. 겹친 영역(IR)의 픽셀 격자에 맞춰 정수 칸만 줄인다.
 * @return {null | {x, y, width, height}} null: 읽을 곳 없음
 */
function getReadRect(IR, bitmap1, bitmap2) {
    const all = { x: 0, y: 0, width: IR.width, height: IR.height };
    const b1 = getOpaqueBounds(bitmap1);
    const b2 = getOpaqueBounds(bitmap2);
    if (b1 === false || b2 === false) {
        return null;
    }
    if (!b1 || !b2) {
        return all;
    }
    const x0 = Math.max(0, Math.floor(Math.max(b1.left, b2.left) - IR.x));
    const x1 = Math.min(IR.width | 0, Math.ceil(Math.min(b1.right, b2.right) - IR.x));
    const y0 = Math.max(0, Math.floor(Math.max(b1.top, b2.top) - IR.y));
    const y1 = Math.min(IR.height | 0, Math.ceil(Math.min(b1.bottom, b2.bottom) - IR.y));
    if (x1 <= x0 || y1 <= y0) {
        return null;
    }
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/**
 * 예전 비교는 겹친 영역 전체를 읽고 그 마지막 픽셀(오른쪽 아래)을 비교하지 않았다.
 * 읽는 범위를 줄여도 같은 픽셀만 빼도록, 그 픽셀의 읽은 데이터 안 알파 위치를 돌려준다. 범위 밖이면 -1.
 */
function getSkipOffset(IR, readRect) {
    const x = (IR.width | 0) - 1 - readRect.x;
    const y = (IR.height | 0) - 1 - readRect.y;
    const width = readRect.width | 0;
    if (x < 0 || y < 0 || x >= width || y >= (readRect.height | 0)) {
        return -1;
    }
    return (y * width + x) * 4 + 3;
}

//--------- Class CollisionCanvas -------
class CollisionCanvas {
    constructor() {
        /** @readonly **/
        this._canvas = document.createElement('canvas');
        this._ctx = this._canvas.getContext('2d');
        this._ctx.save();
        this._prepended = false;
    }

    /**
     * for debug
     * @param color css style color
     */
    __prepend(color) {
        if (this._prepended) {
            return;
        }
        this._prepended = true;
        $('body').prepend(this._canvas);
        $(this._canvas).css('border', `1px solid ${color}`);
    }

    /**
     * @param intersectRect 판정 캔버스 크기(겹친 영역)
     * @param readRect 캔버스에서 읽을 범위
     */
    render(obj, intersectRect, readRect) {
        const tex = obj.internal_getOriginalTex();
        if (!tex) {
            return;
        }
        const fr = tex.frame;
        if (!fr || fr.width === 0 || fr.height === 0) {
            return;
        }
        if (!tex.baseTexture) {
            return;
        }
        const { source } = tex.baseTexture.resource || {};
        if (!source) {
            return;
        }

        const IR = intersectRect;
        const canvas = this._canvas;
        const ctx = this._ctx;

        canvas.width = IR.width;
        canvas.height = IR.height;

        obj.toLocal(IR, null, _LP);

        const { a, b, c, d } = obj.worldTransform;
        ctx.setTransform(a, b, c, d, 0, 0);
        ctx.translate(-_LP.x, -_LP.y);

        ctx.drawImage(
            getCollisionSource(source, tex.baseTexture),
            fr.x,
            fr.y,
            fr.width,
            fr.height,
            0,
            0,
            fr.width,
            fr.height
        );
        const RR = readRect;
        return ctx.getImageData(RR.x, RR.y, RR.width, RR.height).data;
    }
}

//--------- end of Class CollisionCanvas -------

const threshold = 1;

/** @type PIXI.Rectangle; **/
let _RECT1;
let _RECT2;

/** @type PIXI.Point. for global to local point **/
let _LP; //localPoint

/** @type CollisionCanvas **/
let canvas1;
let canvas2;

/** @private  use only debug. **/
ndgmr.___debugIntersectionRect = null;

ndgmr.initTempObject = function () {
    _RECT1 = new PIXI.Rectangle();
    _RECT2 = new PIXI.Rectangle();
    _LP = new PIXI.Point();
    canvas1 = new CollisionCanvas();
    canvas2 = new CollisionCanvas();
};

function isContainer(obj) {
    const isSprite = obj instanceof PIXI.Sprite;
    if (isSprite) {
        return false;
    }
    return obj instanceof PIXI.Container;
}

ndgmr.checkPixelCollision = function (bitmap1, bitmap2, alphaThreshold, getRect) {
    if (ndgmr.DEBUG || ndgmr.DEBUG_COLLISION) {
        canvas2.__prepend('blue');
        canvas1.__prepend('red');
    }

    bitmap1.getBounds(false, _RECT1);
    bitmap2.getBounds(false, _RECT2);

    if (!_collisionDistancePrecheck(_RECT1, _RECT2)) {
        return false;
    }

    const intersection = _checkRectCollisionForPIXIRect(_RECT1, _RECT2);

    ndgmr.___debugIntersectionRect = intersection;

    if (!intersection) {
        return false;
    }

    //글상자와 벽 충돌 체크
    if (isContainer(bitmap1) || isContainer(bitmap2)) {
        return intersection;
    }

    if (intersection.width === 0 || intersection.height === 0) {
        return false;
    }

    //chrome float point number bug
    if (intersection.width / threshold < 1 || intersection.height / threshold < 1) {
        return false;
    }

    const readRect = getReadRect(intersection, bitmap1, bitmap2);
    if (!readRect) {
        return false;
    }
    const iw = readRect.width;
    const ih = readRect.height;

    alphaThreshold = Math.min(0.99999, alphaThreshold || 0);

    let imgData1;
    let imgData2;

    if (
        !(imgData1 = canvas1.render(bitmap1, intersection, readRect)) ||
        !(imgData2 = canvas2.render(bitmap2, intersection, readRect))
    ) {
        return false;
    }

    const pixelIntersection = _compareAlphaValues(
        imgData1,
        imgData2,
        iw / threshold,
        ih / threshold,
        alphaThreshold,
        getRect,
        getSkipOffset(intersection, readRect)
    );

    if (!pixelIntersection) {
        return false;
    }

    const offsetX = intersection.x + readRect.x;
    const offsetY = intersection.y + readRect.y;
    pixelIntersection.x += offsetX;
    pixelIntersection.x2 += offsetX;
    pixelIntersection.y += offsetY;
    pixelIntersection.y2 += offsetY;

    return pixelIntersection;
};

/**
 * precheck if objects are even close enough
 * @param {PIXI.Rectangle} ir1
 * @param {PIXI.Rectangle} ir2
 * @return {boolean}
 * @private
 */
function _collisionDistancePrecheck(ir1, ir2) {
    return (
        Math.abs(ir2.x - ir1.x) < (ir1.x < ir2.x ? ir1.width : ir2.width) &&
        Math.abs(ir2.y - ir1.y) < (ir1.y < ir2.y ? ir1.height : ir2.height)
    );
}

/**
 * TODO createjs 코드 인데.. 사용하느곳이 있는지 확인.
 * createjs legacy interface. not use internally.
 * @param bitmap1
 * @param bitmap2
 * @return {null| Rect}
 */
ndgmr.checkRectCollision = function (bitmap1, bitmap2) {
    let b1;
    let b2;
    if (bitmap1 instanceof createjs.Container || bitmap2 instanceof createjs.Container) {
        b1 = bitmap1.getTransformedBounds();
        b2 = bitmap2.getTransformedBounds();
    } else {
        b1 = bitmap1.getBounds();
        b2 = bitmap2.getBounds();
    }
    return _checkRectCollisionForPIXIRect(b1, b2);
};

function _checkRectCollisionForPIXIRect(b1, b2) {
    // 2018.12.14 박봉배 - 불필요한 연산이라 비활성화함. 상단에서 threshold 의 기본값을 1로 고정
    // if (Math.min(b1.width, b1.height, b2.width, b2.height) < 2)
    //     threshold = 1;
    // else
    //     threshold = 1;
    return ndgmr.calculateIntersection(b1, b2);
}

ndgmr.calculateIntersection = function (rect1, rect2) {
    // first we have to calculate the
    // center of each rectangle and half of
    // width and height
    let dx;
    let dy;
    const r1 = {};
    const r2 = {};
    r1.cx = rect1.x + (r1.hw = rect1.width / 2);
    r1.cy = rect1.y + (r1.hh = rect1.height / 2);
    r2.cx = rect2.x + (r2.hw = rect2.width / 2);
    r2.cy = rect2.y + (r2.hh = rect2.height / 2);

    dx = Math.abs(r1.cx - r2.cx) - (r1.hw + r2.hw);
    dy = Math.abs(r1.cy - r2.cy) - (r1.hh + r2.hh);

    if (dx < 0 && dy < 0) {
        dx = Math.min(Math.min(rect1.width, rect2.width), -dx);
        dy = Math.min(Math.min(rect1.height, rect2.height), -dy);
        return {
            x: Math.max(rect1.x, rect2.x),
            y: Math.max(rect1.y, rect2.y),
            width: dx,
            height: dy,
            rect1,
            rect2,
        };
    } else {
        return null;
    }
};

const _compareAlphaValues = function (
    imageData1,
    imageData2,
    width,
    height,
    alphaThreshold,
    getRect,
    skipOffset
) {
    let x;
    let y;
    let offset = 3;
    const pixelRect = { x: Infinity, y: Infinity, x2: -Infinity, y2: -Infinity };

    const _alphaThreshold = Math.round(alphaThreshold * 255) | 0;
    const _width = width | 0;
    const _height = height | 0;
    const _imgData1 = imageData1;
    const _imgData2 = imageData2;

    // parsing through the pixels checking for an alpha match
    // TODO: intelligent parsing, not just from 0 to end!
    for (y = 0; y < _height; ++y) {
        for (x = 0; x < _width; ++x) {
            if (
                offset !== skipOffset &&
                _imgData1[offset] > _alphaThreshold &&
                _imgData2[offset] > _alphaThreshold
            ) {
                if (getRect) {
                    if (x < pixelRect.x) {
                        pixelRect.x = x;
                    }
                    if (x > pixelRect.x2) {
                        pixelRect.x2 = x;
                    }
                    if (y < pixelRect.y) {
                        pixelRect.y = y;
                    }
                    if (y > pixelRect.y2) {
                        pixelRect.y2 = y;
                    }
                } else {
                    return { x, y, width: 1, height: 1 };
                }
            }
            offset += 4;
        }
    }

    if (pixelRect.x != Infinity) {
        pixelRect.width = pixelRect.x2 - pixelRect.x + 1;
        pixelRect.height = pixelRect.y2 - pixelRect.y + 1;
        return pixelRect;
    }

    return null;
};

export const PIXICollision = ndgmr;
