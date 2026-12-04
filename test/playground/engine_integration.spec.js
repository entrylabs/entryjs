/**
 * 엔진 통합: 작품을 시작해서 프레임을 돌리고 멈출 때까지
 *
 * 실제 Engine(src/class/engine.js)이 작품을 시작·일시정지·정지하고, 프레임마다 오브젝트의
 * Code 를 tick 해서 여러 스크립트를 함께 돌리는 흐름을 확인한다. 블록은 실제 정의
 * (시작·흐름·변수·판단·계산)를 쓰고, 변수는 실제 Variable 클래스, 기다리기는 실제
 * TimeWaitManager, 오브젝트 순회는 실제 Container 메서드(container/scene.js)를 쓴다.
 * 오브젝트는 실제 EntryObject, 장면 전환은 실제 Entry.Scene 의 selectScene 을 쓴다.
 *
 * 대신한 것
 * - 엔티티: 실제 EntityObject 생성자는 그래픽 엔진(PIXI) 객체를 만든다. 그래서 생성자와 그래픽을
 *   건드리는 메서드만 바꾼 TestEntity 를 쓴다. 복제본 삭제(removeClone)·실행기 정리는 실제 메서드다.
 *   위치·모양은 다루지 않는다.
 * - 작업 화면: 장면 목록·오브젝트 목록·블록 조립소를 다시 그리는 메서드는 빈 함수로 바꾼다.
 *
 * 다루지 않는 것: 엔티티의 위치·모양·지역 변수. 그래서 복제본이 자기 복제본을 만들 때
 * 어느 엔티티의 상태를 복사하는지는 여기서 확인하지 않는다.
 * - 프레임: 실제 엔진은 start() 의 setInterval 로 update() 를 부른다. start() 는 그래픽 엔진
 *   Ticker 를 건드리므로, 여기서는 가짜 타이머로 한 틱만큼 시간을 보내고 update() 를 직접 부른다.
 * - 화면: 실행 막대를 바꾸는 _render* 는 test/class/engine_state.spec.js 처럼 빈 함수로 바꾼다.
 */

// 실제 실행 환경에서는 index.html 의 script 태그가 이 전역들을 채운다.
global.Entry = {};
global._ = require('lodash');
global.$ = require('jquery');
global.BigNumber = require('../../extern/util/bignumber.min.js');

// EntryStatic·Lang 은 블록 색상·문구에, createjs 는 소리를 멈출 때만 쓰인다.
const anyValue = new Proxy(function stub() {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => 'stub' : anyValue),
    apply: () => anyValue,
});
global.EntryStatic = anyValue;
global.Lang = anyValue;
global.createjs = anyValue;

jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../src/graphicEngine/GEDragHelper', () => ({ GEDragHelper: {} }));
jest.mock('../../src/util/audioUtils', () => ({ stopRecord() {} }));
jest.mock('../../src/extensions/CloudVariable', () => ({ getInstance: () => ({}) }));
jest.mock('../../src/class/DataTable', () => ({}));
jest.mock('../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});
// 장면·오브젝트 목록 화면의 끌어 놓기에만 쓰인다.
jest.mock('@entrylabs/tool', () => ({ Sortable: jest.fn() }), { virtual: true });

require('../../src/util/utils');
Object.assign(Entry, {
    addEventListener() {},
    dispatchEvent() {},
    addActivity() {},
    getMainWS: () => null,
    Comment: class Comment {},
    // 학습 목표 검사 오브젝트. 장면을 바꿀 때 실행기를 정리하지 않을 대상을 가리는 데만 쓰인다.
    TargetChecker: class TargetChecker {},
    FPS: 60,
    hw: { communicationType: 'manual' },
    hwLite: { getStatus: () => 'disconnected' },
    maxCloneLimit: 360,
    stage: {
        selectObject() {},
        hideInputField() {},
        sortZorder() {},
        selectObjectContainer() {},
        loadEntity() {},
        selectedObjectContainer: { getChildIndex: () => 0 },
        inputField: null,
    },
    playground: {
        getViewMode: () => 'code',
        refreshPlayground() {},
        flushPlayground() {},
        hidePictureCurtain() {},
        showPictureCurtain() {},
    },
    Workspace: {},
});
// 소리와 입력창 포커스는 다루지 않는다.
Entry.Utils.forceStopSounds = () => {};
Entry.Utils.pauseSoundInstances = () => {};
Entry.Utils.recoverSoundInstances = () => {};
Entry.Utils.blur = () => {};
Entry.soundInstances = { clear() {}, getAllValues: () => [] };
Entry.bgmInstances = { clear() {}, getAllValues: () => [] };

// 실행기는 스켈레톤이 executable 인 블록만 실행한다. 실제 스켈레톤 정의를 불러온다.
Entry.skeleton = {};
require('../../src/playground/skeleton/basic/basic');
require('../../src/playground/skeleton/basic/basic_event');
require('../../src/playground/skeleton/basic/basic_loop');

// 블록 정의가 참조하는 파라미터 컨버터. 실제로는 block_entry.js 가 채운다.
Entry.block = { converters: anyValue };
Object.assign(
    Entry.block,
    require('../../src/playground/blocks/block_start').getBlocks(),
    require('../../src/playground/blocks/block_flow').getBlocks(),
    require('../../src/playground/blocks/block_variable').getBlocks(),
    require('../../src/playground/blocks/block_judgement').getBlocks(),
    require('../../src/playground/blocks/block_calc').getBlocks(),
    require('../../src/playground/blocks/block_entry/values_calc').getBlocks(),
    require('../../src/playground/blocks/block_entry/sound_judgement').getBlocks()
);

require('../../src/core/event');
require('../../src/class/time_wait');
const Code = require('../../src/playground/code').default;
require('../../src/class/engine');
const { default: containerScene } = require('../../src/class/container/scene');
const { default: Variable } = require('../../src/class/variable/variable');
const { default: EntityObject } = require('../../src/class/entity');
require('../../src/class/object');
require('../../src/class/scene');

/** 그래픽 엔진을 건드리는 생성자·메서드만 바꾼 엔티티. 나머지 메서드는 EntityObject 의 것이다. */
function TestEntity(parent) {
    Object.assign(this, {
        parent,
        type: parent.objectType,
        id: Entry.generateHash(),
        stamps: [],
        shapes: [],
        paintShapes: [],
        object: {},
    });
}
TestEntity.prototype = Object.create(EntityObject.prototype, {
    constructor: { value: TestEntity },
});
Object.assign(TestEntity.prototype, {
    injectModel() {},
    toJSON: () => ({}),
    applyFilter() {},
    resetFilter() {},
    takeSnapshot() {},
    loadSnapshot() {},
    removeStamps() {},
    reset() {},
    destroy() {
        this.removed = true;
    },
});
// EntryObject.addCloneEntity 는 new Entry.EntityObject(this) 로 복제본을 만든다.
Entry.EntityObject = TestEntity;

// ── 블록 JSON ──────────────────────────────────────────────
const num = (value) => ({ type: 'number', params: [String(value)] });
const getVar = (id) => ({ type: 'get_variable', params: [id] });
const setVar = (id, value) => ({ type: 'set_variable', params: [id, value, null] });
const changeVar = (id, value) => ({ type: 'change_variable', params: [id, value, null] });
const equals = (left, right) => ({
    type: 'boolean_basic_operator',
    params: [left, 'EQUAL', right],
});
const repeat = (count, ...body) => ({
    type: 'repeat_basic',
    params: [num(count), null],
    statements: [body],
});
const forever = (...body) => ({ type: 'repeat_inf', params: [null, null], statements: [body] });
const wait = (second) => ({ type: 'wait_second', params: [num(second), null] });
const waitUntil = (condition) => ({ type: 'wait_until_true', params: [condition, null] });
const cast = (id) => ({ type: 'message_cast', params: [id, null] });
const castAndWait = (id) => ({ type: 'message_cast_wait', params: [id, null] });
const stop = (target) => ({ type: 'stop_object', params: [target, null] });
const createClone = (target) => ({ type: 'create_clone', params: [target, null] });
const deleteClone = () => ({ type: 'delete_clone', params: [null] });
const removeAllClones = () => ({ type: 'remove_all_clones', params: [null] });
const startScene = (id) => ({ type: 'start_scene', params: [id, null] });
const startNeighborScene = (operator) => ({
    type: 'start_neighbor_scene',
    params: [operator, null],
});

/** 시작하기 버튼을 클릭했을 때 */
const onStart = (...blocks) => [{ type: 'when_run_button_click', params: [null] }, ...blocks];
/** 신호를 받았을 때 */
const onMessage = (id, ...blocks) => [{ type: 'when_message_cast', params: [null, id] }, ...blocks];
/** 오브젝트를 클릭했을 때 */
const onClick = (...blocks) => [{ type: 'when_object_click', params: [null] }, ...blocks];
/** 복제되었을 때 */
const onClone = (...blocks) => [{ type: 'when_clone_start', params: [null] }, ...blocks];
/** 장면이 시작되었을 때 */
const onSceneStart = (...blocks) => [{ type: 'when_scene_start', params: [null] }, ...blocks];
/** 키를 눌렀을 때 */
const onKey = (keyCode, ...blocks) => [
    { type: 'when_some_key_pressed', params: [null, String(keyCode)] },
    ...blocks,
];

// ── 작품 ──────────────────────────────────────────────────
const TICK = Math.floor(1000 / Entry.FPS);

let engine;
let variables;
let objects;

function createVariable(id, value) {
    return Object.assign(Object.create(Variable.prototype), {
        id_: id,
        name_: id,
        value_: value,
        visible_: false,
        x_: 0,
        y_: 0,
        type: 'variable',
        isCloud_: false,
        isRealTime_: false,
    });
}

/** 실제 EntryObject. 생성자는 작업 화면을 만들므로 prototype 만 이어 받는다. */
function createObject(id, threads, scene) {
    const object = Object.assign(Object.create(Entry.EntryObject.prototype), {
        id,
        name: id,
        objectType: 'sprite',
        scene,
        clonedEntities: [],
        script: new Code(threads),
    });
    object.entity = new TestEntity(object);
    object.entity.id = id;
    return object;
}

/**
 * 작품을 만든다.
 * @param {object} project
 * @param {Object<string, Array>} [project.objects] 오브젝트 id → 스크립트(블록 JSON 묶음) 목록. 장면은 하나다.
 * @param {Object<string, Object<string, Array>>} [project.scenes] 장면 id → objects. 장면이 여럿일 때 쓴다.
 * @param {Object<string, *>} [project.variables] 변수 id → 초깃값
 * @param {string[]} [project.messages] 신호 id 목록
 */
function createProject({
    objects: objectThreads,
    scenes: sceneObjects = { scene1: objectThreads },
    variables: initialValues = {},
    messages = [],
}) {
    // Code 는 엔진이 실행 중이면 블록을 불러오지 않으므로, 엔진을 먼저 새로 만든다.
    engine = new Entry.Engine();
    Entry.engine = engine;
    engine.projectTimer = {
        takeSnapshot() {},
        loadSnapshot() {},
        setValue() {},
        isPaused: false,
        pausedTime: 0,
    };
    ['_renderRunState', '_renderStopState', '_renderPauseState', '_renderResumeState'].forEach(
        (name) => {
            engine[name] = () => {};
        }
    );

    variables = _.mapValues(initialValues, (value, id) => createVariable(id, value));
    Entry.variableContainer = {
        messages_: messages.map((id) => ({ id, name: id })),
        getMessage: (id) => ({ id }),
        getVariable: (id) => variables[id],
        mapVariable: (mapFunction) => Object.values(variables).map(mapFunction),
        mapList() {},
        mapFunc() {},
        variables_: [],
        lists_: [],
    };

    // 장면 목록 화면(view·updateView)만 대신한다.
    Entry.scene = Object.assign(Object.create(Entry.Scene.prototype), {
        scenes_: Object.keys(sceneObjects).map((id) => ({
            id,
            name: id,
            view: { addClass() {}, removeClass() {} },
        })),
        updateView() {},
    });
    Entry.scene.selectedScene = Entry.scene.getScenes()[0];

    objects = {};
    Object.entries(sceneObjects).forEach(([sceneId, threadsById]) => {
        const scene = Entry.scene.getSceneById(sceneId);
        Object.entries(threadsById).forEach(([id, threads]) => {
            objects[id] = createObject(id, threads, scene);
        });
    });
    // 오브젝트 목록 화면을 다루는 메서드만 대신한다.
    Entry.container = Object.assign(Object.create(containerScene), {
        objects_: Object.values(objects),
        _extensionObjects: [],
        getAllObjects() {
            return this.objects_;
        },
        getObject(id) {
            return this.objects_.find((object) => object.id === id);
        },
        selectObject() {},
        updateListView() {},
        inputValue: { takeSnapshot() {}, loadSnapshot() {} },
    });
}

/** 한 틱만큼 시간을 보내고 엔진 update 를 부른다. */
function frame(count = 1) {
    for (let i = 0; i < count; i++) {
        jest.advanceTimersByTime(TICK);
        engine.update();
    }
}

/** ms 동안 프레임을 돌린다. */
const runFor = (ms) => frame(Math.ceil(ms / TICK));

const value = (id) => variables[id].getValue();
const runningScripts = () =>
    Object.values(objects).reduce((sum, object) => sum + object.script.executors.length, 0);

beforeEach(() => {
    jest.useFakeTimers();
    Entry.timerInstances = [];
});

afterEach(() => {
    jest.useRealTimers();
});

describe('시작과 정지', () => {
    test('시작하기를 누르면 다음 프레임에 모든 오브젝트의 시작 스크립트가 실행된다', () => {
        createProject({
            objects: {
                cat: [onStart(setVar('a', num(1)))],
                dog: [onStart(setVar('b', num(2)))],
            },
            variables: { a: 0, b: 0 },
        });

        engine.toggleRun();
        expect(engine.state).toBe('run');
        expect([value('a'), value('b')]).toEqual([0, 0]);

        frame();
        expect([value('a'), value('b')]).toEqual(['1', '2']);
    });

    test('끝난 스크립트는 다음 프레임에 실행 목록에서 빠진다', () => {
        createProject({
            objects: {
                cat: [onStart(setVar('a', num(1))), onStart(repeat(3, changeVar('b', num(1))))],
            },
            variables: { a: 0, b: 0 },
        });

        engine.toggleRun();
        expect(runningScripts()).toBe(2);
        frame(2);
        expect(runningScripts()).toBe(1);
        frame(3);
        expect(runningScripts()).toBe(0);
    });

    test('정지 상태에서는 프레임이 지나도 아무 스크립트도 실행되지 않는다', () => {
        createProject({ objects: { cat: [onStart(setVar('a', num(1)))] }, variables: { a: 0 } });

        engine.fireEvent('start');
        frame(3);

        expect(value('a')).toBe(0);
        expect(runningScripts()).toBe(0);
    });

    test('정지하면 모든 스크립트가 멈추고 변수가 시작하기 전 값으로 돌아간다', async () => {
        createProject({
            objects: { cat: [onStart(forever(changeVar('a', num(1))))] },
            variables: { a: 5 },
        });

        engine.toggleRun();
        frame(3);
        expect(value('a')).toBe('8');

        await engine.toggleStop();
        expect(engine.state).toBe('stop');
        expect(value('a')).toBe(5);
        expect(runningScripts()).toBe(0);

        frame(3);
        expect(value('a')).toBe(5);
    });

    test('정지한 뒤 다시 시작하면 스크립트를 처음부터 다시 실행한다', async () => {
        createProject({
            objects: { cat: [onStart(repeat(2, changeVar('a', num(1))))] },
            variables: { a: 0 },
        });

        engine.toggleRun();
        frame(5);
        expect(value('a')).toBe('2');
        await engine.toggleStop();

        engine.toggleRun();
        frame();
        expect(value('a')).toBe('1');
        frame(5);
        expect(value('a')).toBe('2');
    });
});

describe('반복과 동시 실행', () => {
    test('반복 블록은 한 프레임에 한 바퀴씩 돌고, 반복이 아닌 블록은 한 프레임에 이어서 실행된다', () => {
        createProject({
            objects: {
                cat: [
                    onStart(
                        setVar('a', num(1)),
                        setVar('a', num(2)),
                        repeat(3, changeVar('a', num(10))),
                        setVar('done', num(1))
                    ),
                ],
            },
            variables: { a: 0, done: 0 },
        });

        engine.toggleRun();
        const history = [];
        for (let i = 0; i < 4; i++) {
            frame();
            history.push([value('a'), value('done')]);
        }

        expect(history).toEqual([
            ['12', 0],
            ['22', 0],
            ['32', 0],
            ['32', '1'],
        ]);
    });

    test('여러 오브젝트의 반복은 프레임마다 한 바퀴씩 함께 돈다', () => {
        createProject({
            objects: {
                cat: [onStart(forever(changeVar('a', num(1))))],
                dog: [onStart(forever(changeVar('a', num(10))))],
            },
            variables: { a: 0 },
        });

        engine.toggleRun();
        frame(3);

        expect(value('a')).toBe('33');
    });

    test('한 오브젝트 안의 여러 시작 스크립트도 프레임마다 함께 돈다', () => {
        createProject({
            objects: {
                cat: [
                    onStart(repeat(3, changeVar('a', num(1)))),
                    onStart(repeat(3, changeVar('b', num(1)))),
                ],
            },
            variables: { a: 0, b: 0 },
        });

        engine.toggleRun();
        frame(2);

        expect([value('a'), value('b')]).toEqual(['2', '2']);
    });
});

describe('기다리기와 일시정지', () => {
    test('N초 기다리기는 그 시간이 지나야 다음 블록으로 넘어간다', () => {
        createProject({
            objects: { cat: [onStart(wait(1), setVar('a', num(1)))] },
            variables: { a: 0 },
        });

        engine.toggleRun();
        runFor(900);
        expect(value('a')).toBe(0);

        runFor(200);
        expect(value('a')).toBe('1');
    });

    test('일시정지하는 동안에는 스크립트가 실행되지 않고, 다시 누르면 이어서 실행된다', () => {
        createProject({
            objects: { cat: [onStart(forever(changeVar('a', num(1))))] },
            variables: { a: 0 },
        });

        engine.toggleRun();
        frame(2);
        engine.togglePause();
        expect(engine.state).toBe('pause');
        frame(5);
        expect(value('a')).toBe('2');

        engine.togglePause();
        expect(engine.state).toBe('run');
        frame(1);
        expect(value('a')).toBe('3');
    });

    test('일시정지한 시간은 기다리는 시간에 들어가지 않는다', () => {
        createProject({
            objects: { cat: [onStart(wait(1), setVar('a', num(1)))] },
            variables: { a: 0 },
        });

        engine.toggleRun();
        runFor(500);
        engine.togglePause();
        runFor(2000);
        engine.togglePause();

        runFor(400);
        expect(value('a')).toBe(0);
        runFor(200);
        expect(value('a')).toBe('1');
    });

    test('조건 기다리기는 다른 오브젝트가 값을 바꿀 때까지 기다린다', () => {
        createProject({
            objects: {
                cat: [onStart(waitUntil(equals(getVar('flag'), num(1))), setVar('a', num(1)))],
                dog: [onStart(wait(0.5), setVar('flag', num(1)))],
            },
            variables: { a: 0, flag: 0 },
        });

        engine.toggleRun();
        runFor(400);
        expect(value('a')).toBe(0);

        runFor(200);
        expect(value('a')).toBe('1');
    });
});

describe('신호', () => {
    test('신호를 보내면 모든 오브젝트의 받는 스크립트가 시작되고, 보낸 스크립트는 기다리지 않고 이어서 실행된다', () => {
        createProject({
            objects: {
                cat: [onStart(cast('go'), setVar('sender', num(1)))],
                dog: [onMessage('go', setVar('b', num(1)))],
                bird: [onMessage('go', setVar('c', num(1)))],
            },
            variables: { sender: 0, b: 0, c: 0 },
            messages: ['go'],
        });

        engine.toggleRun();
        frame();
        expect([value('sender'), value('b'), value('c')]).toEqual(['1', 0, 0]);

        frame();
        expect([value('sender'), value('b'), value('c')]).toEqual(['1', '1', '1']);
    });

    test('다른 신호를 받는 스크립트는 시작되지 않는다', () => {
        createProject({
            objects: {
                cat: [onStart(cast('go'))],
                dog: [onMessage('stop', setVar('b', num(1)))],
            },
            variables: { b: 0 },
            messages: ['go', 'stop'],
        });

        engine.toggleRun();
        frame(3);

        expect(value('b')).toBe(0);
    });

    test('신호 보내고 기다리기는 받는 스크립트가 모두 끝난 뒤에 다음 블록으로 넘어간다', () => {
        createProject({
            objects: {
                cat: [onStart(castAndWait('go'), setVar('sender', num(1)))],
                dog: [onMessage('go', wait(1), setVar('b', num(1)))],
                bird: [onMessage('go', setVar('c', num(1)))],
            },
            variables: { sender: 0, b: 0, c: 0 },
            messages: ['go'],
        });

        engine.toggleRun();
        runFor(500);
        expect([value('sender'), value('b'), value('c')]).toEqual([0, 0, '1']);

        runFor(600);
        expect([value('sender'), value('b'), value('c')]).toEqual(['1', '1', '1']);
    });

    test('받는 스크립트가 없으면 신호 보내고 기다리기는 바로 다음 블록으로 넘어간다', () => {
        createProject({
            objects: { cat: [onStart(castAndWait('go'), setVar('sender', num(1)))] },
            variables: { sender: 0 },
            messages: ['go'],
        });

        engine.toggleRun();
        frame(2);

        expect(value('sender')).toBe('1');
    });
});

describe('멈추기 블록 (stop_object)', () => {
    /**
     * cat 의 첫 스크립트는 2프레임 센 뒤 멈추기 블록을 실행하고, 멈추지 않았다면 이어서 끝없이 센다.
     * cat 의 둘째 스크립트와 dog 의 스크립트는 처음부터 끝없이 센다.
     * 멈추기 블록이 실행된 뒤 세 스크립트가 계속 세는지 돌려준다.
     *
     * 복제본은 만들지 않으므로, 복제본까지 멈추는지에서만 갈리는 '자신의 코드'(thisOnly)와
     * '이 오브젝트의 코드'(thisObject)의 차이는 여기서 확인하지 않는다.
     */
    function runStopBlock(stopTarget) {
        createProject({
            objects: {
                cat: [
                    onStart(
                        repeat(2, changeVar('self', num(1))),
                        stop(stopTarget),
                        forever(changeVar('self', num(1)))
                    ),
                    onStart(forever(changeVar('sibling', num(1)))),
                ],
                dog: [onStart(forever(changeVar('other', num(1))))],
            },
            variables: { self: 0, sibling: 0, other: 0 },
        });
        engine.toggleRun();
        frame(3);
        const before = _.mapValues(variables, (variable) => variable.getValue());
        frame(3);
        return {
            self: value('self') !== before.self,
            sibling: value('sibling') !== before.sibling,
            other: value('other') !== before.other,
        };
    }

    test('모든 코드를 멈추면 모든 오브젝트의 스크립트가 멈춘다', () => {
        expect(runStopBlock('all')).toEqual({
            self: false,
            sibling: false,
            other: false,
        });
        expect(engine.state).toBe('run');
    });

    test('자신의 코드를 멈추면 같은 오브젝트의 스크립트만 멈춘다', () => {
        expect(runStopBlock('thisOnly')).toEqual({
            self: false,
            sibling: false,
            other: true,
        });
    });

    test('이 코드를 멈추면 멈추기 블록이 있는 스크립트만 멈춘다', () => {
        expect(runStopBlock('thisThread')).toEqual({
            self: false,
            sibling: true,
            other: true,
        });
    });

    test('자신의 다른 코드를 멈추면 같은 오브젝트의 다른 스크립트만 멈추고 자기는 이어서 실행된다', () => {
        expect(runStopBlock('otherThread')).toEqual({
            self: true,
            sibling: false,
            other: true,
        });
    });

    test('다른 오브젝트의 코드를 멈추면 다른 오브젝트만 멈추고 자기 오브젝트는 이어서 실행된다', () => {
        expect(runStopBlock('other_objects')).toEqual({
            self: true,
            sibling: true,
            other: false,
        });
    });
});

describe('오브젝트 클릭', () => {
    test('오브젝트를 클릭하면 그 오브젝트의 클릭 스크립트만 시작된다', () => {
        createProject({
            objects: {
                cat: [onClick(setVar('cat', num(1)))],
                dog: [onClick(setVar('dog', num(1)))],
            },
            variables: { cat: 0, dog: 0 },
        });

        engine.toggleRun();
        engine.fireEventOnEntity('when_object_click', objects.cat.entity);
        frame();

        expect([value('cat'), value('dog')]).toEqual(['1', 0]);
    });

    test('복제본을 클릭하면 원본이 아니라 그 복제본의 클릭 스크립트가 시작된다', () => {
        createProject({
            objects: { cat: [onStart(createClone('self')), onClick(changeVar('n', num(1)))] },
            variables: { n: 0 },
        });

        engine.toggleRun();
        frame();
        const [clone] = objects.cat.clonedEntities;
        engine.fireEventOnEntity('when_object_click', clone);
        frame();

        expect(value('n')).toBe('1');
        expect(objects.cat.script.executors.map((executor) => executor.entity)).toEqual([clone]);
    });
});

describe('키 입력', () => {
    test('키를 누르면 그 키를 기다리는 스크립트만 시작된다', () => {
        createProject({
            objects: {
                cat: [onKey(65, setVar('a', num(1))), onKey(66, setVar('b', num(1)))],
            },
            variables: { a: 0, b: 0 },
        });

        engine.toggleRun();
        engine.fireEventWithValue('keyPress', 65);
        frame();

        expect([value('a'), value('b')]).toEqual(['1', 0]);
    });

    test('작품이 실행 중이 아니면 키를 눌러도 시작되지 않는다', () => {
        createProject({
            objects: { cat: [onKey(65, setVar('a', num(1)))] },
            variables: { a: 0 },
        });

        engine.fireEventWithValue('keyPress', 65);
        engine.toggleRun();
        frame();

        expect(value('a')).toBe(0);
    });
});

describe('복제본', () => {
    const clonesOf = (id) => objects[id].clonedEntities;

    test('복제본을 만들면 복제본에서만 복제되었을 때 스크립트가 시작된다', () => {
        createProject({
            objects: {
                cat: [
                    onStart(createClone('self'), createClone('self')),
                    onClone(changeVar('n', num(1))),
                ],
            },
            variables: { n: 0 },
        });

        engine.toggleRun();
        frame(2);

        expect(clonesOf('cat')).toHaveLength(2);
        expect(clonesOf('cat').every((clone) => clone.isClone)).toBe(true);
        expect(value('n')).toBe('2');
    });

    test('다른 오브젝트의 복제본을 만들면 그 오브젝트의 복제되었을 때 스크립트가 시작된다', () => {
        createProject({
            objects: {
                cat: [onStart(createClone('dog')), onClone(setVar('cat', num(1)))],
                dog: [onClone(setVar('dog', num(1)))],
            },
            variables: { cat: 0, dog: 0 },
        });

        engine.toggleRun();
        frame(2);

        expect([clonesOf('cat').length, clonesOf('dog').length]).toEqual([0, 1]);
        expect([value('cat'), value('dog')]).toEqual([0, '1']);
    });

    test('이 복제본 삭제하기는 그 복제본을 없애고 복제본의 다른 스크립트도 멈춘다', () => {
        createProject({
            objects: {
                cat: [
                    onStart(createClone('self'), forever(changeVar('original', num(1)))),
                    onClone(wait(0.1), deleteClone()),
                    onClone(forever(changeVar('clone', num(1)))),
                ],
            },
            variables: { original: 0, clone: 0 },
        });

        engine.toggleRun();
        frame(2);
        const [clone] = clonesOf('cat');
        runFor(200);
        expect(clonesOf('cat')).toHaveLength(0);
        expect(clone.removed).toBe(true);

        const before = [value('original'), value('clone')];
        frame(3);
        expect(value('original')).not.toBe(before[0]);
        expect(value('clone')).toBe(before[1]);
    });

    test('원본에서 이 복제본 삭제하기를 실행하면 아무것도 지우지 않고 다음 블록으로 넘어간다', () => {
        createProject({
            objects: {
                cat: [
                    onStart(createClone('self'), deleteClone()),
                    onStart(wait(0.1), setVar('after', num(1))),
                ],
            },
            variables: { after: 0 },
        });

        engine.toggleRun();
        runFor(200);

        expect(clonesOf('cat')).toHaveLength(1);
        expect(objects.cat.entity.removed).toBeUndefined();
        expect(value('after')).toBe('1');
    });

    test('원본에서 이 복제본 삭제하기는 스크립트를 끝내지 않아서 반복 안에서도 계속 돈다', () => {
        // 이 블록 뒤에는 블록을 붙일 수 없으므로, 반복 안에 넣어야 다음으로 넘어가는지 보인다.
        createProject({
            objects: { cat: [onStart(repeat(3, changeVar('n', num(1)), deleteClone()))] },
            variables: { n: 0 },
        });

        engine.toggleRun();
        frame(4);

        expect(value('n')).toBe('3');
    });

    test('모든 복제본 삭제하기는 복제본을 모두 없애고 원본은 이어서 실행된다', () => {
        createProject({
            objects: {
                cat: [
                    onStart(
                        repeat(3, createClone('self')),
                        removeAllClones(),
                        setVar('after', num(1))
                    ),
                    onClone(forever(changeVar('clone', num(1)))),
                ],
            },
            variables: { after: 0, clone: 0 },
        });

        engine.toggleRun();
        frame(3);
        expect(clonesOf('cat')).toHaveLength(3);

        frame();
        expect(clonesOf('cat')).toHaveLength(0);
        expect(value('after')).toBe('1');
        const before = value('clone');
        frame(3);
        expect(value('clone')).toBe(before);
    });

    test('정지하면 복제본이 모두 사라지고 복제본의 스크립트도 멈춘다', async () => {
        createProject({
            objects: {
                cat: [
                    onStart(createClone('self'), createClone('self')),
                    onClone(forever(changeVar('clone', num(1)))),
                ],
            },
            variables: { clone: 0 },
        });

        engine.toggleRun();
        frame(3);
        const clones = [...clonesOf('cat')];
        expect(clones).toHaveLength(2);

        await engine.toggleStop();

        expect(clonesOf('cat')).toHaveLength(0);
        expect(clones.every((clone) => clone.removed)).toBe(true);
        expect(runningScripts()).toBe(0);
    });

    test('신호는 원본과 복제본이 모두 받는다', () => {
        createProject({
            objects: {
                cat: [
                    onStart(createClone('self'), createClone('self'), cast('go')),
                    onMessage('go', changeVar('n', num(1))),
                ],
            },
            variables: { n: 0 },
            messages: ['go'],
        });

        engine.toggleRun();
        frame(3);

        expect(value('n')).toBe('3');
    });

    /**
     * 원본과 복제본이 끝없이 센다. 복제본 하나가 2프레임 뒤에 멈추기 블록을 실행한다.
     * 멈추기 블록이 실행된 뒤 원본과 복제본이 계속 세는지 돌려준다.
     */
    function runStopBlockInClone(stopTarget) {
        createProject({
            objects: {
                cat: [
                    onStart(createClone('self'), forever(changeVar('original', num(1)))),
                    onClone(repeat(2, changeVar('stopper', num(1))), stop(stopTarget)),
                    onClone(forever(changeVar('clone', num(1)))),
                ],
            },
            variables: { original: 0, stopper: 0, clone: 0 },
        });
        engine.toggleRun();
        frame(4);
        const before = _.mapValues(variables, (variable) => variable.getValue());
        frame(3);
        return {
            original: value('original') !== before.original,
            clone: value('clone') !== before.clone,
        };
    }

    test('복제본에서 자신의 코드를 멈추면 그 복제본의 스크립트만 멈추고 원본은 이어서 실행된다', () => {
        expect(runStopBlockInClone('thisOnly')).toEqual({ original: true, clone: false });
    });

    test('복제본에서 이 오브젝트의 코드를 멈추면 원본과 모든 복제본의 스크립트가 멈춘다', () => {
        expect(runStopBlockInClone('thisObject')).toEqual({ original: false, clone: false });
    });

    test('복제본 수가 제한값을 넘으면 더 만들지 않는다', () => {
        const { maxCloneLimit } = Entry;
        Entry.maxCloneLimit = 2;
        try {
            createProject({ objects: { cat: [onStart(repeat(5, createClone('self')))] } });

            engine.toggleRun();
            frame(6);

            // 지금 코드는 복제본 수가 제한값보다 클 때(length > maxCloneLimit) 멈추므로
            // 제한값보다 하나 더 많이 만든다(src/class/object.js addCloneEntity).
            expect(clonesOf('cat')).toHaveLength(3);
        } finally {
            Entry.maxCloneLimit = maxCloneLimit;
        }
    });
});

describe('장면', () => {
    const selectedSceneId = () => Entry.scene.selectedScene.id;

    test('장면 시작하기는 이전 장면의 스크립트를 멈추고 새 장면의 장면이 시작되었을 때 스크립트를 실행한다', () => {
        createProject({
            scenes: {
                scene1: {
                    cat: [
                        onStart(forever(changeVar('a', num(1)))),
                        onStart(wait(0.1), startScene('scene2')),
                    ],
                },
                scene2: { dog: [onSceneStart(forever(changeVar('b', num(1))))] },
            },
            variables: { a: 0, b: 0 },
        });

        engine.toggleRun();
        runFor(200);
        expect(selectedSceneId()).toBe('scene2');
        expect(objects.cat.script.executors).toHaveLength(0);

        const before = [value('a'), value('b')];
        frame(3);
        expect(value('a')).toBe(before[0]);
        expect(value('b')).not.toBe(before[1]);
    });

    test('시작하기를 누를 때는 첫 장면의 장면이 시작되었을 때 스크립트를 실행하지 않는다', () => {
        // 엔진은 작품을 시작할 때 start 이벤트만 보낸다(src/class/engine.js toggleRun).
        createProject({
            objects: { cat: [onSceneStart(setVar('a', num(1)))] },
            variables: { a: 0 },
        });

        engine.toggleRun();
        frame(3);

        expect(value('a')).toBe(0);
    });

    test('다음 장면 시작하기는 다음 장면으로 넘어가고, 마지막 장면에서는 그대로 있는다', () => {
        createProject({
            scenes: {
                scene1: { cat: [onStart(startNeighborScene('next'))] },
                scene2: { dog: [onSceneStart(changeVar('b', num(1)), startNeighborScene('next'))] },
            },
            variables: { b: 0 },
        });

        engine.toggleRun();
        frame(3);

        expect(selectedSceneId()).toBe('scene2');
        expect(value('b')).toBe('1');
    });

    test('이전 장면 시작하기는 이전 장면으로 넘어가고, 첫 장면에서는 그대로 있는다', () => {
        createProject({
            scenes: {
                scene1: {
                    cat: [
                        onStart(
                            startNeighborScene('prev'),
                            setVar('a', num(1)),
                            startScene('scene2')
                        ),
                        onSceneStart(changeVar('back', num(1))),
                    ],
                },
                scene2: { dog: [onSceneStart(startNeighborScene('prev'))] },
            },
            variables: { a: 0, back: 0 },
        });

        engine.toggleRun();
        frame(3);

        expect(value('a')).toBe('1');
        expect(selectedSceneId()).toBe('scene1');
        expect(value('back')).toBe('1');
    });

    test('신호는 지금 장면의 오브젝트만 받는다', () => {
        createProject({
            scenes: {
                scene1: {
                    cat: [onStart(cast('go'))],
                    bird: [onMessage('go', setVar('here', num(1)))],
                },
                scene2: { dog: [onMessage('go', setVar('there', num(1)))] },
            },
            variables: { here: 0, there: 0 },
            messages: ['go'],
        });

        engine.toggleRun();
        frame(3);

        expect([value('here'), value('there')]).toEqual(['1', 0]);
    });

    test('장면을 바꾸면 이전 장면 오브젝트의 복제본이 사라진다', () => {
        createProject({
            scenes: {
                scene1: { cat: [onStart(createClone('self'), wait(0.1), startScene('scene2'))] },
                scene2: { dog: [] },
            },
        });

        engine.toggleRun();
        frame(2);
        expect(objects.cat.clonedEntities).toHaveLength(1);

        runFor(200);
        expect(selectedSceneId()).toBe('scene2');
        expect(objects.cat.clonedEntities).toHaveLength(0);
    });

    test('정지하면 시작하기를 눌렀던 장면으로 돌아간다', async () => {
        createProject({
            scenes: {
                scene1: { cat: [onStart(startScene('scene2'))] },
                scene2: { dog: [] },
            },
        });

        engine.toggleRun();
        frame(2);
        expect(selectedSceneId()).toBe('scene2');

        await engine.toggleStop();
        expect(selectedSceneId()).toBe('scene1');
    });
});
