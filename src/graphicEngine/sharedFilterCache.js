/**
 * createjs 색 행렬 필터를 GPU 로 적용한다
 *
 * createjs 모드에서 색깔·밝기 효과는 ColorMatrixFilter 로 그린다. 오브젝트 캐시를 갱신할 때마다
 * (모양을 바꾸거나 효과 값을 바꿀 때) createjs 는 캐시 캔버스 전체를 getImageData 로 읽어 CPU 에서
 * 행렬을 곱하고 putImageData 로 다시 쓴다. GPU 캔버스에서 읽어 오는 비용이 커서, 효과를 바꾸는
 * 복제본이 많은 작품은 프레임 시간 대부분이 여기에 쓰였다.
 *
 * 같은 행렬을 SVG feColorMatrix 필터로 만들어 캔버스 ctx.filter 로 적용하면 픽셀을 읽지 않고 GPU 에서
 * 계산한다. 계산 방식은 같다(premultiply 를 풀고 RGBA 에 행렬을 곱하고, 필터마다 0~255 로 자른다).
 * 다만 GPU 는 중간값을 8비트로 반올림하지 않아서 채널 값이 1 정도 다를 수 있다.
 *
 * 브라우저가 캔버스의 url() 필터를 지원하지 않으면(처음 한 번 확인) 원래 방식으로 계산한다.
 * Entry.gpuColorFilter = false 로 끄면 원래 방식만 쓴다.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_FILTERS = 64;
const filterIds = new Map(); // 행렬 문자열 → filter 요소 id
let svgDefs = null;
let nextFilterId = 1;
let supported = null;

function matrixValues(matrix) {
    if (!matrix) {
        return null;
    }
    if (typeof matrix.toArray === 'function') {
        return matrix.toArray();
    }
    const values = [];
    for (let i = 0; i < 25; i++) {
        values.push(matrix[i]);
    }
    return values;
}

/**
 * createjs ColorMatrix(5x5, 오프셋은 0~255 단위) → feColorMatrix values(4x5, 오프셋은 0~1 단위)
 */
function feValues(values) {
    const out = [];
    for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 5; col++) {
            const value = values[row * 5 + col];
            out.push(col === 4 ? value / 255 : value);
        }
    }
    return out.join(' ');
}

function ensureDefs() {
    if (svgDefs && svgDefs.isConnected) {
        return svgDefs;
    }
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    svg.style.width = '0';
    svg.style.height = '0';
    svg.style.overflow = 'hidden';
    svgDefs = document.createElementNS(SVG_NS, 'defs');
    svg.appendChild(svgDefs);
    document.body.appendChild(svg);
    filterIds.clear();
    return svgDefs;
}

/** 행렬 목록(차례대로 적용)에 해당하는 SVG filter 요소의 id */
function filterIdFor(matrices) {
    const key = matrices.join('|');
    let id = filterIds.get(key);
    if (id) {
        filterIds.delete(key);
        filterIds.set(key, id);
        return id;
    }
    const defs = ensureDefs();
    id = `entry-cm-${nextFilterId++}`;
    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', id);
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    for (let i = 0; i < matrices.length; i++) {
        const fe = document.createElementNS(SVG_NS, 'feColorMatrix');
        fe.setAttribute('type', 'matrix');
        fe.setAttribute('values', matrices[i]);
        filter.appendChild(fe);
    }
    defs.appendChild(filter);
    filterIds.set(key, id);
    if (filterIds.size > MAX_FILTERS) {
        const [oldKey, oldId] = filterIds.entries().next().value;
        filterIds.delete(oldKey);
        const old = document.getElementById(oldId);
        old && old.parentNode && old.parentNode.removeChild(old);
    }
    return id;
}

/** 캔버스 url() 필터가 실제로 행렬을 적용하는지 한 번 확인한다(빨강 → 초록) */
function isSupported() {
    if (supported !== null) {
        return supported;
    }
    supported = false;
    try {
        const canvas = document.createElement('canvas');
        canvas.width = 2;
        canvas.height = 2;
        const ctx = canvas.getContext('2d');
        if (!ctx || typeof ctx.filter !== 'string') {
            return supported;
        }
        const source = document.createElement('canvas');
        source.width = 2;
        source.height = 2;
        const sctx = source.getContext('2d');
        sctx.fillStyle = '#ff0000';
        sctx.fillRect(0, 0, 2, 2);
        // R 를 G 로 옮기는 행렬
        const swap = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1];
        ctx.filter = `url(#${filterIdFor([feValues(swap)])})`;
        ctx.drawImage(source, 0, 0);
        const data = ctx.getImageData(0, 0, 1, 1).data;
        supported = data[0] < 10 && data[1] > 245 && data[3] > 245;
    } catch (e) {
        supported = false;
    }
    return supported;
}

/** 필터가 모두 ColorMatrixFilter 면 feColorMatrix values 목록, 아니면 null */
function colorMatrices(filters) {
    const out = [];
    for (let i = 0; i < filters.length; i++) {
        const filter = filters[i];
        if (!(filter instanceof createjs.ColorMatrixFilter)) {
            return null;
        }
        const values = matrixValues(filter.matrix);
        if (!values) {
            return null;
        }
        out.push(feValues(values));
    }
    return out;
}

/**
 * object.cache(x, y, width, height) 와 같다. 색 행렬 필터만 있으면 GPU 로 적용한다.
 *
 * easeljs 0.8 의 updateCache 는 캐시 캔버스 크기를 맞추고 → ctx.save() → 변환 설정 → draw() →
 * _applyFilters() → ctx.restore() 순서로 돈다. 그리기 전에 캐시 컨텍스트에 ctx.filter 를 걸어 두면
 * draw() 가 필터를 거쳐 그려지므로, _applyFilters 는 아무것도 하지 않게 한다. 캔버스 크기를 바꾸면
 * 컨텍스트 상태(필터 포함)가 초기화되므로 크기를 미리 맞춰 둔다(색 행렬 필터는 영역을 넓히지 않는다).
 * @param {createjs.DisplayObject} object
 */
export function cacheWithSharedFilters(object, x, y, width, height) {
    const filters = object.filters;
    const matrices =
        Entry.gpuColorFilter !== false &&
        typeof createjs !== 'undefined' &&
        filters &&
        filters.length &&
        typeof object._applyFilters === 'function' &&
        colorMatrices(filters);
    if (!matrices || !isSupported()) {
        object.cache(x, y, width, height);
        return;
    }
    const filterId = filterIdFor(matrices);
    if (!object.cacheCanvas) {
        object.cacheCanvas = document.createElement('canvas');
    }
    const canvas = object.cacheCanvas;
    const cacheWidth = Math.ceil(width);
    const cacheHeight = Math.ceil(height);
    if (canvas.width !== cacheWidth || canvas.height !== cacheHeight) {
        canvas.width = cacheWidth;
        canvas.height = cacheHeight;
    }
    const ctx = canvas.getContext('2d');
    const hadOwn = Object.prototype.hasOwnProperty.call(object, '_applyFilters');
    const original = object._applyFilters;
    object._applyFilters = noop;
    ctx.filter = `url(#${filterId})`;
    try {
        object.cache(x, y, width, height);
    } finally {
        ctx.filter = 'none';
        if (hadOwn) {
            object._applyFilters = original;
        } else {
            delete object._applyFilters;
        }
    }
}

function noop() {}

export const _private = { colorMatrices, isSupported, feValues };
