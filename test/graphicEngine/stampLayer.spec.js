/**
 * stampLayer.js 의 도장 합치기 검증 (createjs)
 * 합친 캔버스는 스테이지 크기라 오브젝트마다 개수에 상한이 있어야 한다.
 */
class DisplayObject {
    constructor(container, alpha = 1) {
        const image = document.createElement('canvas');
        image.__entryImmutable = true;
        Object.assign(this, {
            image,
            alpha,
            visible: true,
            scaleX: 1,
            scaleY: 1,
            parent: container,
        });
    }
    isVisible() {
        return this.visible && this.alpha > 0;
    }
    updateContext() {}
    draw() {
        return true;
    }
}
global.createjs = { DisplayObject };
global.Entry = { stage: { canvas: { canvas: { width: 640, height: 360 } } } };

const { stampAdded, stampsRemoved } = require('../../src/graphicEngine/stampLayer');

const identity = () => ({ a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 });
const fakeContext = {
    save() {},
    restore() {},
    setTransform() {},
    drawImage() {},
};

beforeEach(() => {
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeContext);
});
afterEach(() => {
    jest.restoreAllMocks();
});

function setup() {
    const container = { children: [], alpha: 1, parent: null, getConcatenatedMatrix: identity };
    const entity = { stamps: [] };
    const stamp = (alpha) => {
        const object = new DisplayObject(container, alpha);
        container.children.push(object);
        entity.stamps.push({ object });
        stampAdded(entity);
        return object;
    };
    // 합친 캔버스를 그리는 도장(carrier)은 draw 를 자기 속성으로 가진다
    const layers = () => entity.stamps.filter(({ object }) => object.hasOwnProperty('draw')).length;
    return { entity, stamp, layers };
}

test('불투명 도장 8개마다 반투명 도장 1개가 끼어도 합친 캔버스는 오브젝트마다 4개까지만 만든다', () => {
    const { entity, stamp, layers } = setup();
    for (let round = 0; round < 20; round++) {
        for (let i = 0; i < 8; i++) {
            stamp(1);
        }
        stamp(0.5);
    }
    expect(layers()).toBe(4);
    // 합치지 않은 도장은 원래대로 하나씩 그린다
    const last = entity.stamps[entity.stamps.length - 2].object;
    expect(last.visible).toBe(true);
    expect(last.hasOwnProperty('draw')).toBe(false);

    // 붓 지우기 뒤에는 다시 0개부터 센다
    stampsRemoved(entity);
    entity.stamps.length = 0;
    for (let i = 0; i < 9; i++) {
        stamp(i === 8 ? 0.5 : 1);
    }
    expect(layers()).toBe(1);
});

test('불투명 도장만 이어지면 앞 캔버스에 이어 그려 캔버스 하나로 합친다', () => {
    const { stamp, layers } = setup();
    for (let i = 0; i < 32 * 10; i++) {
        stamp(1);
    }
    expect(layers()).toBe(1);
});
