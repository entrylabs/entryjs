/**
 * createjs 도장 그리기 합치기
 *
 * 도장 찍기는 도장마다 화면 객체(Bitmap)를 하나씩 오브젝트 컨테이너에 넣는다. 도장이 쌓일수록 화면을
 * 그릴 때마다 모두 다시 그려서, 오래 실행한 도장 작품은 그리기 시간이 계속 늘었다.
 *
 * 블록의 화면 순서 계산(앞으로·뒤로 보내기)은 entity.stamps.length 로 자식 개수를 세므로 자식은
 * 그대로 둔다. 대신 같은 오브젝트의 도장이 컨테이너에서 연달아 놓여 있으면, 그 도장들을 스테이지 크기
 * 캔버스 하나에 미리 그려 두고, 구간의 첫 도장(carrier)이 그 캔버스를 한 번에 그린다. 나머지 도장은
 * visible 을 꺼서 createjs 가 건너뛰게 한다.
 *
 * 그릴 때마다 구간이 여전히 연달아 있는지, 컨테이너 변환·캔버스 크기가 합칠 때와 같은지 확인하고,
 * 달라졌으면 합치기를 풀어 원래대로 하나씩 그린다. WebGL(PIXI)은 이미 한 번에 모아 그리므로 쓰지 않는다.
 * Entry.mergeStamps = false 로 끈다.
 */

const MERGE_AT = 32;
// 반투명 도장이 끼어들 때, 앞에 이만큼 모였으면 합친다
const MIN_FLUSH = 8;
// 오브젝트 하나가 가질 수 있는 합친 캔버스 수. 반투명 도장이 끼면 앞 캔버스를 이어 쓰지 못해 스테이지
// 크기 캔버스가 붓 지우기 전까지 계속 쌓이므로, 넘으면 원래처럼 도장을 하나씩 그린다.
const MAX_LAYERS = 4;

function stageCanvas() {
    const stage = Entry.stage && Entry.stage.canvas;
    return stage && stage.canvas;
}

function matrixKey(container) {
    const m = container.getConcatenatedMatrix();
    const canvas = stageCanvas();
    return [m.a, m.b, m.c, m.d, m.tx, m.ty, canvas.width, canvas.height].join(',');
}

/** 컨테이너와 그 위 조상의 alpha 가 모두 1 이고 그림자·합성 방식이 없는지(합친 캔버스를 그대로 그려도 되는지) */
function isPlainChain(container) {
    let node = container;
    while (node) {
        if (node.alpha !== 1 || node.shadow || node.compositeOperation || node.filters) {
            return false;
        }
        node = node.parent;
    }
    return true;
}

/**
 * 도장을 지금 그린 모습으로 굳혀도 되는지. 합친 캔버스는 합친 순간의 그림을 계속 쓰므로, 이미지가 아직
 * 로드 중이거나(원래는 로드된 뒤부터 보인다) 내용이 바뀔 수 있는 소스(비디오, 다시 그리는 캔버스)면 안 된다.
 * 화면에 안 보이는 도장(visible 꺼짐, 투명, 크기 0)은 그리지 않으므로 상관없다.
 */
function isSettled(object) {
    if (!object.visible || object.alpha <= 0 || object.scaleX === 0 || object.scaleY === 0) {
        return true;
    }
    if (object.cacheCanvas) {
        return true;
    }
    const image = object.image;
    if (!image) {
        return false;
    }
    if (typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement) {
        return image.complete && image.naturalWidth > 0;
    }
    if (typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement) {
        return image.__entryImmutable === true;
    }
    return false;
}

function allSettled(members) {
    for (let i = 0; i < members.length; i++) {
        if (!isSettled(members[i].object)) {
            return false;
        }
    }
    return true;
}

function drawMembers(layer, members) {
    const ctx = layer.canvas.getContext('2d');
    const m = layer.container.getConcatenatedMatrix();
    for (let i = 0; i < members.length; i++) {
        const object = members[i].object;
        if (!object.isVisible()) {
            continue;
        }
        ctx.save();
        ctx.setTransform(m.a, m.b, m.c, m.d, m.tx, m.ty);
        object.updateContext(ctx);
        object.draw(ctx);
        ctx.restore();
    }
}

/** 구간의 도장이 컨테이너에서 carrier 부터 차례로 붙어 있는지 */
function isContiguous(layer) {
    const children = layer.container.children;
    const start = children.indexOf(layer.members[0].object);
    if (start < 0) {
        return false;
    }
    const members = layer.members;
    for (let i = 1; i < members.length; i++) {
        if (children[start + i] !== members[i].object) {
            return false;
        }
    }
    return true;
}

function unmerge(layer) {
    if (!layer.merged) {
        return;
    }
    layer.merged = false;
    const members = layer.members;
    for (let i = 0; i < members.length; i++) {
        const object = members[i].object;
        if (i === 0) {
            delete object.draw;
        }
        object.visible = object._stampVisible;
        delete object._stampVisible;
    }
    layer.canvas = null;
    Entry.requestUpdate = true;
}

function carrierDraw(layer) {
    return function (ctx, ignoreCache) {
        if (!layer.merged) {
            return Object.getPrototypeOf(this).draw.call(this, ctx, ignoreCache);
        }
        if (matrixKey(layer.container) !== layer.key || !isContiguous(layer)) {
            unmerge(layer);
            return Object.getPrototypeOf(this).draw.call(this, ctx, ignoreCache);
        }
        // updateContext 가 건 이 도장의 변환·alpha 를 무시하고 캔버스 좌표로 그린다
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.drawImage(layer.canvas, 0, 0);
        return true;
    };
}

/** 같은 오브젝트의 도장 members 를 한 장으로 합친다. 합칠 수 없으면 null */
function merge(entity, members) {
    const first = members[0].object;
    const container = first.parent;
    const canvas = stageCanvas();
    if (
        !container ||
        !canvas ||
        !canvas.width ||
        !isPlainChain(container) ||
        !allSettled(members)
    ) {
        return null;
    }
    const layer = { container, members: members.slice(), merged: false, key: matrixKey(container) };
    if (!isContiguous(layer)) {
        return null;
    }
    layer.canvas = document.createElement('canvas');
    layer.canvas.width = canvas.width;
    layer.canvas.height = canvas.height;
    drawMembers(layer, layer.members);
    layer.merged = true;
    first._stampVisible = first.visible;
    first.visible = true;
    first.draw = carrierDraw(layer);
    for (let i = 1; i < layer.members.length; i++) {
        const object = layer.members[i].object;
        object._stampVisible = object.visible;
        object.visible = false;
    }
    return layer;
}

/** 이미 합친 구간 뒤에 바로 붙은 도장들을 같은 캔버스에 더 그린다. 붙어 있지 않으면 false */
function extend(layer, members) {
    if (!layer.merged || matrixKey(layer.container) !== layer.key || !allSettled(members)) {
        return false;
    }
    const children = layer.container.children;
    const last = layer.members[layer.members.length - 1].object;
    let index = children.indexOf(last);
    if (index < 0) {
        return false;
    }
    for (let i = 0; i < members.length; i++) {
        if (children[++index] !== members[i].object) {
            return false;
        }
    }
    if (!isContiguous(layer)) {
        return false;
    }
    drawMembers(layer, members);
    for (let i = 0; i < members.length; i++) {
        const object = members[i].object;
        object._stampVisible = object.visible;
        object.visible = false;
        layer.members.push(members[i]);
    }
    return true;
}

/** entity.addStamp() 가 도장을 넣은 뒤 부른다 */
export function stampAdded(entity) {
    if (Entry.mergeStamps === false || typeof createjs === 'undefined') {
        return;
    }
    const state =
        entity._stampLayer || (entity._stampLayer = { layer: null, pending: [], layers: 0 });
    const stamp = entity.stamps[entity.stamps.length - 1];
    if (!stamp || !(stamp.object instanceof createjs.DisplayObject)) {
        return;
    }
    if (stamp.object.alpha < 1) {
        // 반투명 도장은 합치지 않는다. 투명한 캔버스에 겹쳐 그린 뒤 다시 그리면 8비트 반올림이 쌓여
        // 색이 조금 달라진다. 앞에 모아 둔 도장만 정리하고, 이 도장은 따로 그린다.
        flush(entity, state, MIN_FLUSH);
        state.layer = null;
        return;
    }
    state.pending.push(stamp);
    if (state.pending.length >= MERGE_AT) {
        flush(entity, state, MERGE_AT);
    }
}

function flush(entity, state, minimum) {
    const pending = state.pending;
    state.pending = [];
    if (pending.length < minimum) {
        return;
    }
    try {
        if (state.layer && extend(state.layer, pending)) {
            return;
        }
        if (state.layers >= MAX_LAYERS) {
            return;
        }
        const layer = merge(entity, pending);
        if (layer) {
            state.layer = layer;
            state.layers++;
        }
    } catch (e) {
        // 합치지 못하면 원래대로 하나씩 그린다
    }
}

/** entity.removeStamps() 가 도장을 지우기 전에 부른다 */
export function stampsRemoved(entity) {
    const state = entity._stampLayer;
    if (state && state.layer) {
        unmerge(state.layer);
    }
    entity._stampLayer = null;
}
