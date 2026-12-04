/**
 * 모델 계층(core/model, observer, event, db, collection 과 model/*)
 *
 * 이 파일들은 DOM 과 다른 싱글턴 없이 동작한다. 하드웨어 블록과 기존 코드가 Entry.X 로 찾으므로
 * export 와 함께 Entry 에도 같은 객체를 붙여 두어야 한다.
 */

global.Entry = {};
global._ = require('lodash');

const STATIC = require('../../src/util/static').default;
const Model = require('../../src/core/model').default;
const Observer = require('../../src/core/observer').default;
const Event = require('../../src/core/event').default;
const DB = require('../../src/core/db').default;
const Collection = require('../../src/core/collection').default;
const BlockRenderModel = require('../../src/model/block_render_model').default;
const BoxModel = require('../../src/model/box_model').default;
const DragInstance = require('../../src/model/drag_instance').default;
const ThreadModel = require('../../src/model/thread_model').default;

describe('Entry 전역 호환', () => {
    test('export 한 객체가 Entry 에도 그대로 붙어 있다', () => {
        expect(Entry.STATIC).toBe(STATIC);
        expect(Entry.Model).toBe(Model);
        expect(Entry.Observer).toBe(Observer);
        expect(Entry.Event).toBe(Event);
        expect(Entry.db).toBe(DB);
        expect(Entry.Collection).toBe(Collection);
        expect(Entry.BlockRenderModel).toBe(BlockRenderModel);
        expect(Entry.BoxModel).toBe(BoxModel);
        expect(Entry.DragInstance).toBe(DragInstance);
        expect(Entry.ThreadModel).toBe(ThreadModel);
    });
});

describe('Model', () => {
    const create = (isSeal) => Model({ schema: { x: 0, list: [] } }, isSeal);

    test('schema 를 복사해 data 에 두고 읽기 전용 속성으로 연다', () => {
        const schema = { x: 1 };
        const obj = Model({ schema });
        expect(obj.data).toEqual({ x: 1 });
        expect(obj.x).toBe(1);
        obj.set({ x: 2 });
        expect(obj.x).toBe(2);
        expect(schema.x).toBe(1);
        expect(obj._toJSON()).toEqual({ x: 2 });
    });

    test('기본으로 객체를 봉인하고, isSeal 이 false 면 봉인하지 않는다', () => {
        expect(Object.isSealed(create())).toBe(true);
        expect(Object.isSealed(create(false))).toBe(false);
    });

    test('set 은 배열을 복사해서 넣는다', () => {
        const obj = create();
        const list = [1];
        obj.set({ list });
        expect(obj.list).toEqual([1]);
        expect(obj.list).not.toBe(list);
    });

    test('observe 는 바로 한 번 부르고, 바뀐 속성이 지켜보는 목록에 있을 때만 다시 부른다', () => {
        const obj = Model({ schema: { x: 0, y: 0 } });
        const target = { onChange: jest.fn() };
        const observer = obj.observe(target, 'onChange', ['x']);
        expect(observer).toBeInstanceOf(Observer);
        expect(target.onChange).toHaveBeenCalledTimes(1);

        obj.set({ y: 1 });
        expect(target.onChange).toHaveBeenCalledTimes(1);
        obj.set({ x: 1 });
        expect(target.onChange).toHaveBeenCalledTimes(2);
        obj.set({ x: 1 });
        expect(target.onChange).toHaveBeenCalledTimes(2);
        obj.set({ x: 2 }, true);
        expect(target.onChange).toHaveBeenCalledTimes(2);

        obj.unobserve(observer);
        expect(obj.observers).toEqual([]);
        obj.set({ x: 3 });
        expect(target.onChange).toHaveBeenCalledTimes(2);
    });

    test('notify 는 지켜보는 속성의 변경 내역을 배열로 넘긴다', () => {
        const obj = Model({ schema: { x: 0, y: 0 } });
        const target = { onChange: jest.fn() };
        obj.observe(target, 'onChange', ['x', 'y']);
        expect(target.onChange).toHaveBeenLastCalledWith([]);
        obj.set({ x: 1, y: 2 });
        expect(target.onChange).toHaveBeenLastCalledWith([
            { name: 'x', object: obj, oldValue: 0 },
            { name: 'y', object: obj, oldValue: 0 },
        ]);
    });

    test('observe 의 isNotify 가 false 면 바로 부르지 않는다', () => {
        const obj = create();
        const target = { onChange: jest.fn() };
        obj.observe(target, 'onChange', undefined, false);
        expect(target.onChange).not.toHaveBeenCalled();
    });
});

describe('Event', () => {
    test('notify 는 붙인 순서대로 obj 를 this 로 해서 부르고, 한 리스너의 예외가 다음을 막지 않는다', () => {
        const event = new Event('sender');
        const calls = [];
        const obj = { name: 'a' };
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        event.attach(obj, function (v) {
            calls.push([this.name, v]);
            throw new Error('x');
        });
        event.attach(null, (v) => calls.push(['b', v]));
        event.notify(1);
        expect(calls).toEqual([
            ['a', 1],
            ['b', 1],
        ]);
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    test('detach 와 리스너의 destroy, clear 로 떼어 낸다', () => {
        const event = new Event();
        const fn = jest.fn();
        const a = event.attach(null, fn);
        const b = event.attach(null, fn);
        event.attach(null, fn);
        event.detach(a);
        b.destroy();
        expect(event._listeners).toHaveLength(1);
        event.clear();
        expect(event.hasListeners()).toBe(false);
        event.notify();
        expect(fn).not.toHaveBeenCalled();
    });
});

describe('DB', () => {
    test('id 와 type 으로 함께 색인하고 지울 때 둘 다 지운다', () => {
        const db = new DB();
        db.add({ id: 'a', type: 1 });
        expect(db.has('a')).toBe(true);
        expect(db.get('a')).toEqual({ id: 'a', type: 1 });
        expect(db.typeMap[1]).toHaveProperty('a');
        db.remove('a');
        db.remove('a');
        expect(db.has('a')).toBe(false);
        expect(db.typeMap[1]).toEqual({});
    });
});

describe('model/ 의 모델 클래스', () => {
    test.each([
        [BlockRenderModel, STATIC.BLOCK_RENDER_MODEL],
        [BoxModel, STATIC.BOX_MODEL],
        [ThreadModel, STATIC.THREAD_MODEL],
    ])('%p 는 STATIC 의 type 을 갖고 봉인된다', (Cls, type) => {
        const model = new Cls();
        expect(model.type).toBe(type);
        expect(Object.isSealed(model)).toBe(true);
    });

    test('DragInstance 는 생성자 인자로 값을 채운다', () => {
        const drag = new DragInstance({ startX: 3, isNew: true });
        expect(drag.type).toBe(STATIC.DRAG_INSTANCE);
        expect(drag.startX).toBe(3);
        expect(drag.isNew).toBe(true);
    });
});
