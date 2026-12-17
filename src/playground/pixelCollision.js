/**
 * 픽셀 충돌 빠른 경로
 *
 * 원래 방식(ndgmr.checkPixelCollision, createjs 판과 PIXI 판)은 두 오브젝트의 사각형이 겹칠 때마다
 * 겹친 부분 크기의 캔버스 두 개에 각 이미지를 변환해 그리고 getImageData 로 픽셀을 읽어 비교한다.
 * 판정 한 번에 캔버스 크기 변경·그리기·GPU 읽기가 두 번씩 일어나서, 닿기 블록을 많이 쓰는 작품에서
 * 프레임 시간 대부분이 여기에 쓰였다.
 *
 * 이 경로는 이미지마다 alpha 값을 처음 한 번만 읽어 두고(마스크), 원래 코드가 캔버스에 그릴 때 쓰는
 * 것과 같은 변환으로 각 픽셀 중심이 이미지의 어디에 오는지 계산한다.
 *   - 캔버스가 이미지를 줄여 그릴 때는 여러 텍셀을 평균 내고(밉맵), 그 방식은 브라우저·GPU 마다 다르다.
 *     그래서 픽셀 값을 흉내 내지 않고, 그 픽셀이 될 수 있는 값의 범위만 구한다. 그린 픽셀의 alpha 는
 *     주변 텍셀 alpha 의 가중 평균이므로, 넉넉히 잡은 주변 영역의 최소·최대 alpha 사이에 있다.
 *   - 한쪽 이미지의 최대값이 기준 이하인 픽셀은 겹치지 않는다. 두 이미지 모두 최소값이 기준보다 큰
 *     픽셀이 하나라도 있으면 겹친다. 둘 다 아닌 픽셀(가장자리가 기준값에 걸친 경우)만 남고 겹치는
 *     픽셀을 찾지 못하면 undefined 를 돌려주어, 부르는 쪽이 원래 방식으로 실제로 그려 판정한다.
 *     그래서 닿았는지 여부는 원래 방식과 항상 같다(돌려주는 좌표는 다를 수 있지만 엔트리는 참·거짓만 쓴다).
 *   - 원래 코드의 특이한 동작도 그대로 따른다. createjs 판은 회전을 π/181 로 계산하고, 겹친 부분의
 *     폭이 소수이면 행이 어긋난 채로 비교하며, 두 판 모두 마지막 픽셀은 보지 않는다.
 * 이미지를 읽을 수 없거나(교차 출처 등) 지원하지 않는 오브젝트면 undefined 를 돌려주고, 부르는 쪽이
 * 원래 함수로 판정한다.
 *
 * Entry.fastPixelCollision = false 로 끄면 원래 방식만 쓴다.
 */

// 이미지(소스)마다 { key: Mask }
const maskCache = new WeakMap();

/**
 * 소스의 (sx, sy, width, height) 부분 alpha 마스크. 읽을 수 없으면 예외를 던진다.
 * version 이 바뀌면(PIXI 텍스처를 다시 그린 경우) 새로 읽는다.
 */
function getMask(source, sx, sy, width, height, version) {
    let perSource = maskCache.get(source);
    if (!perSource) {
        perSource = new Map();
        maskCache.set(source, perSource);
    }
    const key = `${sx},${sy},${width},${height}`;
    const cached = perSource.get(key);
    if (cached && cached.version === version) {
        return cached;
    }
    const w = Math.max(0, Math.floor(width));
    const h = Math.max(0, Math.floor(height));
    const alpha = new Uint8Array(w * h);
    if (w && h) {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(source, sx, sy, width, height, 0, 0, width, height);
        const data = ctx.getImageData(0, 0, w, h).data;
        for (let i = 0, j = 3; i < alpha.length; i++, j += 4) {
            alpha[i] = data[j];
        }
    }
    const mask = { version, w, h, alpha };
    perSource.set(key, mask);
    return mask;
}

/**
 * 블록 최소·최대 피라미드. levels[k] 는 2^k × 2^k 텍셀 블록마다 최소·최대 alpha 를 담는다.
 * levels[0] 은 마스크 자체다. 처음 쓸 때 만든다.
 */
function getLevels(mask) {
    if (mask.levels) {
        return mask.levels;
    }
    const levels = [{ w: mask.w, h: mask.h, min: mask.alpha, max: mask.alpha }];
    let prev = levels[0];
    while (prev.w > 1 || prev.h > 1) {
        const w = Math.ceil(prev.w / 2);
        const h = Math.ceil(prev.h / 2);
        const min = new Uint8Array(w * h);
        const max = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) {
            const y0 = y * 2;
            const y1 = Math.min(y0 + 1, prev.h - 1);
            for (let x = 0; x < w; x++) {
                const x0 = x * 2;
                const x1 = Math.min(x0 + 1, prev.w - 1);
                const a = y0 * prev.w + x0;
                const b = y0 * prev.w + x1;
                const c = y1 * prev.w + x0;
                const d = y1 * prev.w + x1;
                min[y * w + x] = Math.min(prev.min[a], prev.min[b], prev.min[c], prev.min[d]);
                max[y * w + x] = Math.max(prev.max[a], prev.max[b], prev.max[c], prev.max[d]);
            }
        }
        prev = { w, h, min, max };
        levels.push(prev);
    }
    mask.levels = levels;
    return levels;
}

// alphaRange 의 결과 (할당을 줄이려고 모듈 변수에 담는다)
let rangeMin = 0;
let rangeMax = 0;

/**
 * 마스크의 (u, v) 를 중심으로 반경 r 텍셀 정사각형 안의 최소·최대 alpha 를 rangeMin·rangeMax 에 담는다.
 * 정사각형이 이미지 밖으로 나가면 투명(0)도 들어간다. 블록 경계에 맞춰 넓게 읽으므로 범위는 실제보다
 * 넓을 수 있다(넓으면 원래 방식으로 넘기는 경우가 늘 뿐 결과는 그대로다).
 */
function alphaRange(mask, u, v, r) {
    const w = mask.w;
    const h = mask.h;
    let x0 = Math.floor(u - r);
    let y0 = Math.floor(v - r);
    let x1 = Math.floor(u + r);
    let y1 = Math.floor(v + r);
    if (x1 < 0 || y1 < 0 || x0 >= w || y0 >= h || !w || !h) {
        rangeMin = 0;
        rangeMax = 0;
        return;
    }
    const outside = x0 < 0 || y0 < 0 || x1 >= w || y1 >= h;
    if (x0 < 0) {
        x0 = 0;
    }
    if (y0 < 0) {
        y0 = 0;
    }
    if (x1 >= w) {
        x1 = w - 1;
    }
    if (y1 >= h) {
        y1 = h - 1;
    }
    const levels = getLevels(mask);
    // 블록 크기가 정사각형 폭의 1/4 이하인 가장 큰 단계(축마다 블록 다섯 개 안쪽). 블록이 클수록 덜 읽지만
    // 정사각형 밖까지 넓게 읽어 범위가 넓어지므로, 넘쳐 읽는 폭을 정사각형 폭의 1/4 로 묶는다.
    const span = Math.max(x1 - x0, y1 - y0) + 1;
    let k = 0;
    while (8 << k <= span && k < levels.length - 1) {
        k++;
    }
    const level = levels[k];
    const bx0 = x0 >> k;
    const by0 = y0 >> k;
    const bx1 = Math.min(x1 >> k, level.w - 1);
    const by1 = Math.min(y1 >> k, level.h - 1);
    let min = 255;
    let max = 0;
    for (let by = by0; by <= by1; by++) {
        for (let bx = bx0; bx <= bx1; bx++) {
            const i = by * level.w + bx;
            if (level.min[i] < min) {
                min = level.min[i];
            }
            if (level.max[i] > max) {
                max = level.max[i];
            }
        }
    }
    rangeMin = outside ? 0 : min;
    rangeMax = max;
}

/**
 * 캔버스 픽셀 (i + 0.5, j + 0.5) 를 이미지 좌표로 옮기는 변환: u = m0*px + m1*py + m2, v = m3*px + m4*py + m5
 * r 은 캔버스가 그 픽셀을 그릴 때 읽을 수 있는 텍셀 범위의 반경이다. 캔버스 1 픽셀이 이미지에서 최대
 * s 텍셀 길이가 될 때(변환의 최대 특이값, 회전에는 바뀌지 않는다)
 *   - s <= 1 (그대로·확대): 쌍선형 보간은 픽셀 중심에서 1.5 텍셀 안쪽만 읽는다. 여유를 두고 2.
 *   - s > 1 (축소): 밉맵 단계의 텍셀 크기는 2s 보다 작고 쌍선형은 그 1.5 개 거리까지 읽어 3s,
 *     밉맵을 만들 때 필터가 퍼지는 몫(홀수 크기에서 3 탭)을 넉넉히 더해 6s + 2 로 잡는다.
 */
function makeSampler(mask, m0, m1, m2, m3, m4, m5) {
    const sum = m0 * m0 + m1 * m1 + m3 * m3 + m4 * m4;
    const det = m0 * m4 - m1 * m3;
    const s = Math.sqrt((sum + Math.sqrt(Math.max(0, sum * sum - 4 * det * det))) / 2);
    return { mask, m0, m1, m2, m3, m4, m5, r: s <= 1 ? 2 : 6 * s + 2 };
}

function rangeAt(sampler, px, py) {
    alphaRange(
        sampler.mask,
        sampler.m0 * px + sampler.m1 * py + sampler.m2,
        sampler.m3 * px + sampler.m4 * py + sampler.m5,
        sampler.r
    );
}

/**
 * 픽셀 (W*H - 1) 개를 차례로 보며 판정한다. above(a) 는 alpha a(0~255)가 기준보다 큰지.
 * 겹치는 픽셀이 확실하면 그 픽셀의 (i, j), 확실히 겹치지 않으면 null, 알 수 없으면 undefined.
 */
function scan(s1, s2, W, H, above) {
    const count = W * H - 1;
    let unsure = false;
    let i = 0;
    let j = 0;
    for (let k = 0; k < count; k++) {
        const px = i + 0.5;
        const py = j + 0.5;
        rangeAt(s1, px, py);
        if (above(rangeMax)) {
            const min1 = rangeMin;
            rangeAt(s2, px, py);
            if (above(rangeMax)) {
                if (above(min1) && above(rangeMin)) {
                    return { i, j, k };
                }
                unsure = true;
            }
        }
        if (++i === W) {
            i = 0;
            j++;
        }
    }
    return unsure ? undefined : null;
}

// ---- createjs (ndgmr.Collision.js) ----

// ndgmr 의 _getParentalCumulatedProperty 와 같다(부모 값이 0 이면 거기서 멈추는 것까지)
function cumulated(child, propName, multiply) {
    if (child.parent && child.parent[propName]) {
        const own = child[propName];
        const parentValue = cumulated(child.parent, propName, multiply);
        return multiply ? own * parentValue : own + parentValue;
    }
    return child[propName];
}

function createjsPrecheck(bitmap1, bitmap2) {
    const ir1 = bitmap1.getTransformedBounds();
    const ir2 = bitmap2.getTransformedBounds();
    return (
        Math.abs(ir2.x - ir1.x) < (ir1.x < ir2.x ? ir1.width : ir2.width) &&
        Math.abs(ir2.y - ir1.y) < (ir1.y < ir2.y ? ir1.height : ir2.height)
    );
}

/** ndgmr 의 _intersectingImagePart 가 그리는 것과 같은 변환의 sampler. 지원하지 않으면 undefined */
function createjsSampler(bitmap, intersection, rect) {
    if (!(bitmap instanceof createjs.Bitmap)) {
        return undefined;
    }
    const image = bitmap.image;
    if (!image || isMutableSource(image) || !isLoaded(image)) {
        return undefined;
    }
    const sr = bitmap.sourceRect;
    let mask;
    if (sr) {
        mask = maskOf(bitmap, image, sr.x, sr.y, sr.width, sr.height, 0);
    } else {
        // drawImage(image, 0, 0, image.width, image.height)
        mask = maskOf(bitmap, image, 0, 0, image.width, image.height, 0);
    }
    const bl = bitmap.globalToLocal(intersection.x, intersection.y);
    const rotation = (cumulated(bitmap, 'rotation', false) * Math.PI) / 181;
    const scaleX = cumulated(bitmap, 'scaleX', true);
    const scaleY = cumulated(bitmap, 'scaleY', true);
    if (!scaleX || !scaleY) {
        return undefined;
    }
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    // canvas: p = R(rotation) · S(scale) · (q + t), t = (-bl.x - regX, -bl.y - regY)
    // → q = S⁻¹ · R(-rotation) · p - t
    return makeSampler(
        mask,
        cos / scaleX,
        sin / scaleX,
        bl.x + rect.regX,
        -sin / scaleY,
        cos / scaleY,
        bl.y + rect.regY
    );
}

/** ndgmr.checkPixelCollision(createjs) 와 같은 결과. 지원하지 않으면 undefined */
function checkCreatejs(bitmap1, bitmap2, alphaThreshold) {
    if (!createjsPrecheck(bitmap1, bitmap2)) {
        return false;
    }
    const intersection = ndgmr.checkRectCollision(bitmap1, bitmap2);
    if (!intersection) {
        return false;
    }
    if (bitmap1 instanceof createjs.Container || bitmap2 instanceof createjs.Container) {
        return intersection;
    }
    const iw = intersection.width;
    const ih = intersection.height;
    if (iw === 0 || ih === 0) {
        return false;
    }
    if (iw < 1 || ih < 1) {
        return false;
    }
    const s1 = createjsSampler(bitmap1, intersection, intersection.rect1);
    const s2 = s1 && createjsSampler(bitmap2, intersection, intersection.rect2);
    if (!s1 || !s2) {
        return undefined;
    }
    const threshold = Math.min(0.99999, alphaThreshold || 0);
    // 캔버스 크기는 정수로 잘린다. 비교 반복은 소수 폭·높이로 돌아서, 픽셀을 앞에서부터
    // 차례로 (W*H - 1) 개 보는 것과 같다(마지막 픽셀은 길이 검사에 걸려 0 으로 본다).
    const hit = scan(s1, s2, Math.trunc(iw), Math.trunc(ih), (a) => a / 255 > threshold);
    if (hit === undefined) {
        return undefined;
    }
    if (hit === null) {
        return false;
    }
    const loopWidth = Math.ceil(iw);
    return {
        x: (hit.k % loopWidth) + intersection.x,
        y: Math.floor(hit.k / loopWidth) + intersection.y,
        width: 1,
        height: 1,
    };
}

// ---- PIXI (PIXI-ndgmr.Collision.js) ----

let pixiRect1 = null;
let pixiRect2 = null;
let pixiPoint = null;

function pixiTemp(bitmap) {
    if (!pixiRect1) {
        const Rectangle = bitmap.getBounds().constructor;
        pixiRect1 = new Rectangle();
        pixiRect2 = new Rectangle();
        pixiPoint = bitmap.toLocal({ x: 0, y: 0 });
    }
}

function isPixiContainer(obj) {
    return typeof obj.internal_getOriginalTex !== 'function';
}

/** PIXI 판 CollisionCanvas.render 가 그리는 것과 같은 변환의 sampler. 그리지 않으면 null */
function pixiSampler(obj, intersection) {
    const tex = obj.internal_getOriginalTex();
    if (!tex) {
        return null;
    }
    const fr = tex.frame;
    if (!fr || fr.width === 0 || fr.height === 0 || !tex.baseTexture) {
        return null;
    }
    const base = tex.baseTexture;
    const { source } = base.resource || {};
    if (!source) {
        return null;
    }
    if (!isLoaded(source)) {
        return undefined;
    }
    const mask = maskOf(
        obj,
        source,
        fr.x,
        fr.y,
        fr.width,
        fr.height,
        `${base.dirtyId}:${source.width}x${source.height}`
    );
    const local = obj.toLocal(intersection, null, pixiPoint);
    const { a, b, c, d } = obj.worldTransform;
    const det = a * d - b * c;
    if (!det) {
        return undefined;
    }
    // canvas: p = M · (q - LP), M = [[a, c], [b, d]] → q = M⁻¹ · p + LP
    return makeSampler(mask, d / det, -c / det, local.x, -b / det, a / det, local.y);
}

/** PIXI 판 checkPixelCollision 과 같은 결과. 지원하지 않으면 undefined */
function checkPixi(bitmap1, bitmap2, alphaThreshold) {
    pixiTemp(bitmap1);
    const r1 = bitmap1.getBounds(false, pixiRect1);
    const r2 = bitmap2.getBounds(false, pixiRect2);
    if (
        !(
            Math.abs(r2.x - r1.x) < (r1.x < r2.x ? r1.width : r2.width) &&
            Math.abs(r2.y - r1.y) < (r1.y < r2.y ? r1.height : r2.height)
        )
    ) {
        return false;
    }
    const intersection = ndgmr.calculateIntersection(r1, r2);
    if (!intersection) {
        return false;
    }
    if (isPixiContainer(bitmap1) || isPixiContainer(bitmap2)) {
        return intersection;
    }
    const iw = intersection.width;
    const ih = intersection.height;
    if (iw === 0 || ih === 0 || iw < 1 || ih < 1) {
        return false;
    }
    const s1 = pixiSampler(bitmap1, intersection);
    if (s1 === undefined) {
        return undefined;
    }
    const s2 = s1 && pixiSampler(bitmap2, intersection);
    if (s2 === undefined) {
        return undefined;
    }
    if (!s1 || !s2) {
        return false;
    }
    const threshold = Math.round(Math.min(0.99999, alphaThreshold || 0) * 255) | 0;
    const hit = scan(s1, s2, iw | 0, ih | 0, (a) => a > threshold);
    if (hit === undefined) {
        return undefined;
    }
    if (hit === null) {
        return false;
    }
    return { x: hit.i + intersection.x, y: hit.j + intersection.y, width: 1, height: 1 };
}

// 내용이 바뀔 수 있는 소스(createjs 에서 캔버스·비디오)는 마스크를 캐시하지 않고 원래 방식으로 판정한다.
// 리사이즈 캔버스(AtlasImageLoadingInfo)는 만든 뒤 다시 그리지 않으므로 캐시한다.
function isMutableSource(image) {
    if (typeof HTMLVideoElement !== 'undefined' && image instanceof HTMLVideoElement) {
        return true;
    }
    if (typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement) {
        return !image.__entryImmutable;
    }
    return false;
}

const unsupported = new WeakSet();

/**
 * 픽셀을 다 읽을 수 있는 이미지인지. 로드 중인 이미지로 마스크를 만들면 비거나 덜 그려진 마스크가
 * 캐시에 남아, 로드가 끝난 뒤에도 계속 그 마스크로 판정한다. 이때는 원래 방식으로 판정한다.
 */
export function isLoaded(image) {
    if (typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement) {
        return image.complete && image.naturalWidth > 0;
    }
    return true;
}

/** 마스크를 읽다 실패하면(교차 출처 이미지 등) 그 이미지의 주인만 빠른 경로에서 뺀다 */
function maskOf(owner, source, sx, sy, width, height, version) {
    try {
        return getMask(source, sx, sy, width, height, version);
    } catch (e) {
        unsupported.add(owner);
        throw e;
    }
}

/**
 * ndgmr.checkPixelCollision 과 같은 인자. 빠른 경로로 판정할 수 없으면 undefined.
 * getRect 가 true 인 호출은 다루지 않는다(엔트리에서는 쓰지 않는다).
 */
function check(bitmap1, bitmap2, alphaThreshold, getRect) {
    if (getRect || !bitmap1 || !bitmap2) {
        return undefined;
    }
    if (unsupported.has(bitmap1) || unsupported.has(bitmap2)) {
        return undefined;
    }
    try {
        if (typeof createjs !== 'undefined' && bitmap1 instanceof createjs.DisplayObject) {
            return checkCreatejs(bitmap1, bitmap2, alphaThreshold);
        }
        if (typeof bitmap1.toLocal === 'function' && typeof bitmap2.toLocal === 'function') {
            return checkPixi(bitmap1, bitmap2, alphaThreshold);
        }
    } catch (e) {
        // 픽셀을 못 읽은 쪽은 maskOf 가 이미 표시했다. 원인을 모르는 예외일 때만 둘 다 원래 방식으로 판정한다.
        if (!unsupported.has(bitmap1) && !unsupported.has(bitmap2)) {
            unsupported.add(bitmap1);
            unsupported.add(bitmap2);
        }
    }
    return undefined;
}

export default {
    check,
    _getMask: getMask,
    _alphaRange(mask, u, v, r) {
        alphaRange(mask, u, v, r);
        return [rangeMin, rangeMax];
    },
};
