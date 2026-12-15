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

    render(obj, intersectRect) {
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
        return ctx.getImageData(0, 0, IR.width, IR.height).data;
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

    const iw = intersection.width;
    const ih = intersection.height;

    if (iw === 0 || ih === 0) {
        return false;
    }

    //chrome float point number bug
    if (iw / threshold < 1 || ih / threshold < 1) {
        return false;
    }

    alphaThreshold = Math.min(0.99999, alphaThreshold || 0);

    let imgData1;
    let imgData2;

    if (
        !(imgData1 = canvas1.render(bitmap1, intersection)) ||
        !(imgData2 = canvas2.render(bitmap2, intersection))
    ) {
        return false;
    }

    const pixelIntersection = _compareAlphaValues(
        imgData1,
        imgData2,
        iw / threshold,
        ih / threshold,
        alphaThreshold,
        getRect
    );

    if (!pixelIntersection) {
        return false;
    }

    pixelIntersection.x += intersection.x;
    pixelIntersection.x2 += intersection.x;
    pixelIntersection.y += intersection.y;
    pixelIntersection.y2 += intersection.y;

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
    getRect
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
    const LEN1 = _imgData1.length;
    const LEN2 = _imgData2.length;

    // parsing through the pixels checking for an alpha match
    // TODO: intelligent parsing, not just from 0 to end!
    for (y = 0; y < _height; ++y) {
        for (x = 0; x < _width; ++x) {
            if (
                LEN1 > offset + 1 &&
                LEN2 > offset + 1 &&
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
