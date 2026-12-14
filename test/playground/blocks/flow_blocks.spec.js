/**
 * 실행 흐름 블록(신호·장면·복제본)의 실행 결과
 *
 * 블록 func 를 직접 부르고, 블록이 엔진·장면·오브젝트에 무엇을 요청하는지 확인한다.
 * 요청을 받은 엔진이 다른 스크립트를 깨워 실행하는 부분(Code·Executor)은 다루지 않는다.
 *
 * 블록 func 의 반환값은 실행기(src/playground/executors.js)가 이렇게 처리한다.
 * - script 자신: 다음 프레임에 같은 블록을 다시 실행한다(기다리는 중).
 * - script.callReturn() 이나 undefined·null: 다음 블록으로 넘어간다.
 * - this.die(): 이 스크립트를 끝낸다.
 * 실행기는 블록에 들어갈 때마다 Scope 를 새로 만들므로, 기다리는 동안의 상태는 script 에 둔다.
 */

// 실제 실행 환경에서는 index.html 의 script 태그가 이 전역들을 채운다.
global.Entry = {};
global._ = require('lodash');

// EntryStatic 과 Lang 은 블록의 색상·표시 문구에만 쓰인다.
const anyValue = new Proxy(function stub() {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => 'stub' : anyValue),
    apply: () => anyValue,
});
global.EntryStatic = anyValue;
global.Lang = anyValue;

jest.mock('../../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../../src/class/DataTable', () => ({}));
jest.mock('../../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../../src/util/utils');

// 블록 정의가 참조하는 파라미터 컨버터. 실제로는 block_entry.js 가 채운다.
Entry.block = { converters: anyValue };

const blocks = {
    ...require('../../../src/playground/blocks/block_start').getBlocks(),
    ...require('../../../src/playground/blocks/block_flow').getBlocks(),
};

const NEXT = 'next';
const DIED = 'died';

/** Entry.Scope 를 대신하는 최소 스텁. fields 는 드롭다운 값이다. */
function createScript(fields = {}) {
    return {
        getField: (key) => fields[key],
        callReturn: () => NEXT,
        die: () => DIED,
    };
}

/** 블록을 한 번 실행한다. 실제 실행기처럼 this 와 두 번째 인자에 같은 script 를 넘긴다. */
function run(type, script, sprite = {}) {
    return blocks[type].func.call(script, sprite, script);
}

/** 실행기(Executor) 스텁. finish() 를 부르면 끝난 것으로 본다. */
function createExecutor() {
    let ended = false;
    return { isEnd: () => ended, finish: () => (ended = true) };
}

beforeEach(() => {
    Entry.variableContainer = { messages_: [{ id: 'm1' }, { id: 'm2' }] };
    Entry.engine = { raiseMessage: jest.fn(() => []), fireEvent: jest.fn() };
});

describe('신호 보내기 (message_cast)', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test('바로 다음 블록으로 넘어가고, 신호는 이번 실행이 끝난 뒤에 보낸다', () => {
        const result = run('message_cast', createScript({ VALUE: 'm1' }));

        // undefined 를 돌려주면 실행기가 다음 블록으로 넘어간다.
        expect(result).toBeUndefined();
        expect(Entry.engine.raiseMessage).not.toHaveBeenCalled();

        jest.runAllTimers();

        expect(Entry.engine.raiseMessage).toHaveBeenCalledTimes(1);
        expect(Entry.engine.raiseMessage).toHaveBeenCalledWith('m1');
    });

    test.each([['null'], ['없는신호']])('신호가 %p 이면 오류를 내고 보내지 않는다', (value) => {
        expect(() => run('message_cast', createScript({ VALUE: value }))).toThrow(
            'value can not be null or undefined'
        );

        jest.runAllTimers();
        expect(Entry.engine.raiseMessage).not.toHaveBeenCalled();
    });
});

describe('신호 보내고 기다리기 (message_cast_wait)', () => {
    test('신호를 바로 보내고, 받은 스크립트가 모두 끝날 때까지 기다린다', () => {
        const first = createExecutor();
        const second = createExecutor();
        // 엔진은 오브젝트(복제본 포함)마다 깨운 실행기 목록을 돌려준다. 받는 스크립트가 없으면 빈 배열이다.
        Entry.engine.raiseMessage.mockReturnValue([[first], [], [second]]);
        const script = createScript({ VALUE: 'm1' });

        expect(run('message_cast_wait', script)).toBe(script);
        expect(Entry.engine.raiseMessage).toHaveBeenCalledWith('m1');

        first.finish();
        expect(run('message_cast_wait', script)).toBe(script);

        second.finish();
        expect(run('message_cast_wait', script)).toBe(NEXT);

        // 기다리는 동안에는 신호를 다시 보내지 않는다.
        expect(Entry.engine.raiseMessage).toHaveBeenCalledTimes(1);
    });

    test('받는 스크립트가 없으면 다음 실행에서 바로 넘어간다', () => {
        Entry.engine.raiseMessage.mockReturnValue([[], []]);
        const script = createScript({ VALUE: 'm2' });

        expect(run('message_cast_wait', script)).toBe(script);
        expect(run('message_cast_wait', script)).toBe(NEXT);
    });

    test('없는 신호는 오류를 내고 보내지 않는다', () => {
        expect(() => run('message_cast_wait', createScript({ VALUE: '없는신호' }))).toThrow(
            'value can not be null or undefined'
        );
        expect(Entry.engine.raiseMessage).not.toHaveBeenCalled();
    });
});

describe('장면', () => {
    const scenes = [{ id: 's1' }, { id: 's2' }, { id: 's3' }];

    beforeEach(() => {
        Entry.scene = {
            selectedScene: scenes[1],
            getScenes: () => scenes,
            getSceneById: (id) => scenes.find((scene) => scene.id === id) || false,
            selectScene: jest.fn(),
        };
    });

    test('장면이 시작되었을 때 블록은 다음 블록으로 넘어간다', () => {
        expect(run('when_scene_start', createScript())).toBe(NEXT);
    });

    test('고른 장면으로 바꾸고 장면 시작 이벤트를 보낸 뒤 이 스크립트를 끝낸다', () => {
        const result = run('start_scene', createScript({ VALUE: 's3' }));

        expect(Entry.scene.selectScene).toHaveBeenCalledWith(scenes[2]);
        expect(Entry.engine.fireEvent).toHaveBeenCalledWith('when_scene_start');
        // 끝 블록이라 다음 블록이 없다. null 을 돌려주면 실행기가 스크립트를 마친다.
        expect(result).toBeNull();
    });

    test('없는 장면이면 아무것도 하지 않는다', () => {
        run('start_scene', createScript({ VALUE: '없는장면' }));

        expect(Entry.scene.selectScene).not.toHaveBeenCalled();
        expect(Entry.engine.fireEvent).not.toHaveBeenCalled();
    });

    test.each([
        ['next', 2],
        ['prev', 0],
    ])('%s 장면으로 바꾼다', (operator, index) => {
        run('start_neighbor_scene', createScript({ OPERATOR: operator }));

        expect(Entry.scene.selectScene).toHaveBeenCalledWith(scenes[index]);
        expect(Entry.engine.fireEvent).toHaveBeenCalledWith('when_scene_start');
    });

    test.each([
        ['next', 2],
        ['prev', 0],
    ])('%s 장면이 없으면 (현재 %i번째 장면) 아무것도 하지 않는다', (operator, index) => {
        Entry.scene.selectedScene = scenes[index];

        run('start_neighbor_scene', createScript({ OPERATOR: operator }));

        expect(Entry.scene.selectScene).not.toHaveBeenCalled();
        expect(Entry.engine.fireEvent).not.toHaveBeenCalled();
    });
});

describe('복제본', () => {
    function createSprite({ isClone = false, clones = [] } = {}) {
        const object = { addCloneEntity: jest.fn(), getClonedEntities: () => clones };
        return { parent: object, isClone, removeClone: jest.fn() };
    }

    test('복제되었을 때 블록은 다음 블록으로 넘어간다', () => {
        expect(run('when_clone_start', createScript())).toBe(NEXT);
    });

    test('자신을 복제하면 지금 모습(이 엔티티)을 본떠 만든다', () => {
        const sprite = createSprite();

        expect(run('create_clone', createScript({ VALUE: 'self' }), sprite)).toBe(NEXT);
        expect(sprite.parent.addCloneEntity).toHaveBeenCalledWith(sprite.parent, sprite, null);
    });

    test('다른 오브젝트를 복제하면 그 오브젝트의 원본 모습을 본떠 만든다', () => {
        const sprite = createSprite();
        const other = { addCloneEntity: jest.fn() };
        Entry.container = { getObject: jest.fn(() => other) };

        expect(run('create_clone', createScript({ VALUE: 'obj2' }), sprite)).toBe(NEXT);
        expect(Entry.container.getObject).toHaveBeenCalledWith('obj2');
        // 엔티티를 넘기지 않으면 addCloneEntity 가 그 오브젝트의 원본 엔티티를 쓴다.
        expect(other.addCloneEntity).toHaveBeenCalledWith(sprite.parent, null, null);
        expect(sprite.parent.addCloneEntity).not.toHaveBeenCalled();
    });

    test('복제본이 이 복제본 삭제하기를 실행하면 지우고 스크립트를 끝낸다', () => {
        const clone = createSprite({ isClone: true });

        expect(run('delete_clone', createScript(), clone)).toBe(DIED);
        expect(clone.removeClone).toHaveBeenCalledTimes(1);
    });

    test('원본이 이 복제본 삭제하기를 실행하면 아무것도 하지 않고 넘어간다', () => {
        const original = createSprite();

        expect(run('delete_clone', createScript(), original)).toBe(NEXT);
        expect(original.removeClone).not.toHaveBeenCalled();
    });

    test('모든 복제본 삭제하기는 이 오브젝트의 복제본을 모두 지우고 넘어간다', () => {
        const clones = [createSprite({ isClone: true }), createSprite({ isClone: true })];
        const sprite = createSprite({ clones });

        expect(run('remove_all_clones', createScript(), sprite)).toBe(NEXT);
        clones.forEach((clone) => expect(clone.removeClone).toHaveBeenCalledTimes(1));
        expect(sprite.removeClone).not.toHaveBeenCalled();
    });
});
