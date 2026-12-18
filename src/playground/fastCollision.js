/**
 * 벽 충돌 빠른 경로 (실험)
 *
 * Entry.turboFastCollision 을 켜면 오브젝트와 벽의 충돌을 픽셀을 다시 읽지 않고 판정한다.
 *   - 이미지마다 불투명 픽셀을 감싸는 사각형을 처음 한 번만 계산해 둔다(getImageData 1번).
 *   - 그 사각형의 네 꼭짓점을 오브젝트의 현재 변환(위치·회전·크기)으로 화면 좌표에 옮기고,
 *     꼭짓점을 감싸는 사각형이 벽 사각형과 겹치는지 본다.
 * 원래 방식(ndgmr.checkPixelCollision)은 겹칠 때마다 캔버스에 그린 뒤 getImageData 로 픽셀을
 * 읽어 비교한다. 이 경로는 회전한 오브젝트에서 실제 픽셀보다 조금 일찍 닿은 것으로 볼 수 있다.
 * 벽이 아니거나 이미지를 읽을 수 없으면 원래 방식으로 판정한다.
 */

import PixelCollision, { isLoaded } from './pixelCollision';

const rectCache = new WeakMap();
let matrixForCreatejs = null;

function createjsMatrix() {
    if (!matrixForCreatejs) {
        matrixForCreatejs = new createjs.Matrix2D();
    }
    return matrixForCreatejs;
}

function alphaKey(alphaThreshold) {
    return Math.max(0, Math.min(254, Math.floor((alphaThreshold || 0) * 255)));
}

/** 이미지(또는 그 일부)에서 alpha 가 기준보다 큰 픽셀을 감싸는 사각형. 없으면 null */
function opaqueRect(source, sx, sy, width, height, minAlpha) {
    let perSource = rectCache.get(source);
    if (!perSource) {
        perSource = new Map();
        rectCache.set(source, perSource);
    }
    const key = `${sx},${sy},${width},${height},${minAlpha}`;
    if (perSource.has(key)) {
        return perSource.get(key);
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, sx, sy, width, height, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height).data;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let y = 0; y < height; y++) {
        let offset = (y * width + 0) * 4 + 3;
        for (let x = 0; x < width; x++, offset += 4) {
            if (data[offset] > minAlpha) {
                if (x < minX) {
                    minX = x;
                }
                if (x > maxX) {
                    maxX = x;
                }
                if (y < minY) {
                    minY = y;
                }
                maxY = y;
            }
        }
    }
    const rect =
        minX === Infinity ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
    perSource.set(key, rect);
    return rect;
}

/**
 * 오브젝트의 불투명 사각형을 화면 좌표로 옮긴 뒤 감싸는 사각형. 판정할 수 없으면 undefined.
 * minAlpha 가 null 이면 픽셀을 읽지 않고 이미지 전체를 쓴다(벽).
 */
function globalOpaqueBounds(object, minAlpha) {
    if (typeof createjs !== 'undefined' && object instanceof createjs.Bitmap) {
        const image = object.image;
        // 로드 중인 이미지는 불투명 영역이 캐시에 굳지 않도록 원래 방식으로 판정한다
        if (!image || !image.width || !image.height || !isLoaded(image)) {
            return undefined;
        }
        const sr = object.sourceRect;
        const sx = sr ? sr.x : 0;
        const sy = sr ? sr.y : 0;
        const width = sr ? sr.width : image.width;
        const height = sr ? sr.height : image.height;
        const rect =
            minAlpha === null
                ? { x: 0, y: 0, w: width, h: height }
                : opaqueRect(image, sx, sy, width, height, minAlpha);
        if (!rect) {
            return null;
        }
        return transformedBox(rect, object.getConcatenatedMatrix(createjsMatrix()));
    }
    if (object && object.texture && typeof object.toGlobal === 'function') {
        const texture = object.texture;
        const base = texture.baseTexture;
        const source = base && base.resource && base.resource.source;
        const frame = texture.frame;
        if (!source || !frame || texture.trim || texture.rotate || !isLoaded(source)) {
            return undefined;
        }
        const rect =
            minAlpha === null
                ? { x: 0, y: 0, w: frame.width, h: frame.height }
                : opaqueRect(source, frame.x, frame.y, frame.width, frame.height, minAlpha);
        if (!rect) {
            return null;
        }
        const anchor = object.anchor || { x: 0, y: 0 };
        const shifted = {
            x: rect.x - anchor.x * frame.width,
            y: rect.y - anchor.y * frame.height,
            w: rect.w,
            h: rect.h,
        };
        // toGlobal 이 부모까지 변환을 갱신한다. 그 뒤 worldTransform 을 쓴다.
        object.toGlobal({ x: 0, y: 0 });
        return transformedBox(shifted, object.worldTransform);
    }
    return undefined;
}

function transformedBox(rect, matrix) {
    // matrix: 로컬 → 화면 좌표 변환 (a, b, c, d, tx, ty)
    const { a, b, c, d, tx, ty } = matrix;
    const x0 = rect.x;
    const y0 = rect.y;
    const x1 = rect.x + rect.w;
    const y1 = rect.y + rect.h;
    const xs = [a * x0 + c * y0, a * x1 + c * y0, a * x0 + c * y1, a * x1 + c * y1];
    const ys = [b * x0 + d * y0, b * x1 + d * y0, b * x0 + d * y1, b * x1 + d * y1];
    return {
        minX: Math.min(xs[0], xs[1], xs[2], xs[3]) + tx,
        maxX: Math.max(xs[0], xs[1], xs[2], xs[3]) + tx,
        minY: Math.min(ys[0], ys[1], ys[2], ys[3]) + ty,
        maxY: Math.max(ys[0], ys[1], ys[2], ys[3]) + ty,
    };
}

function isWall(object) {
    const wall = Entry.stage && Entry.stage.wall;
    return (
        !!wall &&
        (object === wall.up ||
            object === wall.down ||
            object === wall.left ||
            object === wall.right)
    );
}

/** 벽은 불투명한 사각형으로 본다. 화면 크기가 바뀔 수 있어 매번 화면 좌표로 계산한다. */
function wallBox(wall) {
    return globalOpaqueBounds(wall, null);
}

function overlaps(a, b) {
    return a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY;
}

/**
 * ndgmr.checkPixelCollision 과 같은 인자를 받는다. 한쪽이 벽이고 빠른 경로를 쓸 수 있으면
 * 사각형으로 판정하고, 아니면 원래 함수를 부른다. 반환값은 참·거짓만 맞춘다.
 */
function check(bitmap1, bitmap2, alphaThreshold, getRect) {
    if (Entry.turboFastCollision && !getRect) {
        let wall = null;
        if (isWall(bitmap1)) {
            wall = bitmap1;
        } else if (isWall(bitmap2)) {
            wall = bitmap2;
        }
        const object = wall === bitmap1 ? bitmap2 : bitmap1;
        if (wall && object) {
            try {
                const box = globalOpaqueBounds(object, alphaKey(alphaThreshold));
                if (box === null) {
                    return false;
                }
                const wallBounds = box && wallBox(wall);
                if (box && wallBounds) {
                    return overlaps(box, wallBounds);
                }
            } catch (e) {
                // 교차 출처 이미지 등으로 픽셀을 읽을 수 없으면 원래 방식으로 판정한다
            }
        }
    }
    if (Entry.fastPixelCollision !== false) {
        const result = PixelCollision.check(bitmap1, bitmap2, alphaThreshold, getRect);
        if (result !== undefined) {
            return result;
        }
    }
    return ndgmr.checkPixelCollision(bitmap1, bitmap2, alphaThreshold, getRect);
}

Entry.FastCollision = { check };

export default Entry.FastCollision;
