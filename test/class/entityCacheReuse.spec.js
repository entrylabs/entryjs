/**
 * createjs 모드에서 엔티티 캐시를 해제했다가 다시 캐시할 때 캐시 캔버스를 다시 쓰는지 확인한다.
 * createjs DisplayObject의 cache/uncache 동작(캔버스가 없을 때만 새로 만들고, uncache는 참조를 지움)을
 * 흉내 낸 가짜 오브젝트로 확인한다.
 */
global.Entry = { requestUpdate: false };
global.EntryStatic = { colorSet: {} };

const mockGEHelper = { isWebGL: false };
jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: mockGEHelper }));
jest.mock('../../src/graphicEngine/GEDragHelper', () => ({ GEDragHelper: { types: {} } }));

require('../../src/class/entity');

let created;

class FakeCreatejsObject {
    constructor() {
        this.cacheCanvas = null;
    }
    cache(x, y, w, h) {
        if (!this.cacheCanvas) {
            this.cacheCanvas = { id: ++created };
        }
        this.cacheArgs = [x, y, w, h];
    }
    uncache() {
        this.cacheCanvas = null;
    }
}

function makeEntity() {
    const entity = Object.create(Entry.EntityObject.prototype);
    entity.object = new FakeCreatejsObject();
    entity.getWidth = () => 960;
    entity.getHeight = () => 540;
    entity.removed = false;
    return entity;
}

describe('엔티티 캐시 캔버스 재사용 (createjs)', () => {
    beforeEach(() => {
        created = 0;
        mockGEHelper.isWebGL = false;
    });

    test('uncache 뒤 cache는 같은 캔버스를 다시 쓴다', () => {
        const entity = makeEntity();
        entity.cache();
        const first = entity.object.cacheCanvas;
        for (let i = 0; i < 10; i++) {
            entity.uncache();
            // 해제한 동안에는 원래처럼 오브젝트에 캐시가 없다.
            expect(entity.object.cacheCanvas).toBeNull();
            entity.cache();
        }
        expect(entity.object.cacheCanvas).toBe(first);
        expect(created).toBe(1);
        expect(entity.object.cacheArgs).toEqual([0, 0, 960, 540]);
    });

    test('캐시가 이미 있으면 그대로 두고 보관한 캔버스는 버린다', () => {
        const entity = makeEntity();
        entity.cache();
        const first = entity.object.cacheCanvas;
        entity.uncache();
        entity.object.cacheCanvas = { id: 'other' };
        entity.cache();
        expect(entity.object.cacheCanvas.id).toBe('other');
        expect(entity._spareCacheCanvas).toBeNull();
        expect(first).not.toBe(entity.object.cacheCanvas);
    });

    test('캐시한 적이 없으면 createjs가 새로 만든다', () => {
        const entity = makeEntity();
        entity.uncache();
        entity.cache();
        expect(created).toBe(1);
    });

    test('제거된 엔티티는 캔버스를 보관하지 않는다', () => {
        const entity = makeEntity();
        entity.cache();
        entity.removed = true;
        entity.uncache();
        expect(entity._spareCacheCanvas).toBeNull();
        expect(entity.object.cacheCanvas).toBeNull();
    });

    test('WebGL 모드에서는 createjs 캐시를 부르지 않는다', () => {
        mockGEHelper.isWebGL = true;
        const entity = makeEntity();
        entity.cache();
        expect(entity.object.cacheCanvas).toBeNull();
        expect(created).toBe(0);
    });
});
