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

// ── 벤치마크 ──────────────────────────────────────────────
// 실행: npx jest --testMatch '**/test/bench/*.bench.js' --runInBand
// 실제 Engine·Code·Executor·블록 정의로 작품을 돌리고 벽시계 시간을 잰다. 화면 그리기는 없다.

const calc = (left, op, right) => ({ type: 'calc_basic', params: [left, op, right] });
const cmp = (left, op, right) => ({ type: 'boolean_basic_operator', params: [left, op, right] });
const ifThen = (condition, ...body) => ({
    type: '_if',
    params: [condition, null],
    statements: [body],
});
const sqrt = (value) => ({ type: 'calc_operation', params: [null, value, null, 'square_root'] });

const MODES = {
    interpreter: { useBlockCompiler: false, useTurboCompiler: false, turboFastMath: false },
    blockCompiler: { useBlockCompiler: true, useTurboCompiler: false, turboFastMath: false },
    turbo: { useBlockCompiler: true, useTurboCompiler: true, turboFastMath: false },
    turboFastMath: { useBlockCompiler: true, useTurboCompiler: true, turboFastMath: true },
};

const now = () => Number(process.hrtime.bigint()) / 1e6;
const results = [];

function setMode(mode) {
    Object.assign(Entry, MODES[mode]);
}

/** 터보 모드에서 끝날 때까지 돌린 시간 */
function runToEnd(build, mode) {
    setMode(mode);
    build();
    Entry.isTurbo = true;
    Entry.tickTime = 16;
    engine.toggleRun();
    const start = now();
    let frames = 0;
    while (runningScripts() > 0 && frames < 100000) {
        engine.update();
        frames++;
    }
    const ms = now() - start;
    Entry.isTurbo = false;
    return { ms, frames };
}

/** 일반 모드에서 프레임 하나당 시간 */
function msPerFrame(build, mode, frames = 300) {
    setMode(mode);
    build();
    Entry.isTurbo = false;
    engine.toggleRun();
    for (let i = 0; i < 20; i++) {
        engine.update();
    }
    const start = now();
    for (let i = 0; i < frames; i++) {
        engine.update();
    }
    return (now() - start) / frames;
}

function best(fn, times = 5) {
    let min = Infinity;
    let last;
    for (let i = 0; i < times; i++) {
        last = fn();
        const ms = typeof last === 'number' ? last : last.ms;
        min = Math.min(min, ms);
    }
    return { min, last };
}

const N = 200000;
const arithmeticLoop = () =>
    createProject({
        objects: {
            cat: [
                onStart(
                    repeat(
                        N,
                        changeVar('a', num(1)),
                        setVar('b', calc(calc(getVar('a'), 'MULTI', num(2)), 'PLUS', num(3))),
                        ifThen(
                            cmp(getVar('b'), 'GREATER', num(50)),
                            setVar('c', calc(getVar('b'), 'MINUS', getVar('a')))
                        )
                    )
                ),
            ],
        },
        variables: { a: 0, b: 0, c: 0 },
    });

const genericLoop = () =>
    createProject({
        objects: {
            cat: [
                onStart(
                    repeat(
                        N,
                        changeVar('a', num(1)),
                        setVar('b', sqrt(calc(getVar('a'), 'PLUS', num(0.5))))
                    )
                ),
            ],
        },
        variables: { a: 0, b: 0 },
    });

const manyScripts = () => {
    const objectThreads = {};
    for (let i = 0; i < 300; i++) {
        objectThreads[`o${i}`] = [
            onStart(
                forever(
                    changeVar('a', num(1)),
                    setVar('b', calc(getVar('a'), 'MULTI', num(2))),
                    ifThen(cmp(getVar('b'), 'GREATER', num(10)), changeVar('c', num(0.5)))
                )
            ),
        ];
    }
    createProject({ objects: objectThreads, variables: { a: 0, b: 0, c: 0 } });
};

describe('벤치마크', () => {
    afterAll(() => {
        // eslint-disable-next-line no-console
        console.log(results.join('\n'));
    });

    const scenarios = [
        [
            '터보 모드: 계산·변수·조건 반복 20만 번',
            (mode) => best(() => runToEnd(arithmeticLoop, mode)),
        ],
        [
            '터보 모드: 원래 func 를 부르는 블록(제곱근) 반복 20만 번',
            (mode) => best(() => runToEnd(genericLoop, mode)),
        ],
        [
            '일반 모드: 스크립트 300개 계속 반복, 프레임당',
            (mode) => best(() => msPerFrame(manyScripts, mode)),
        ],
    ];

    scenarios.forEach(([name, run]) => {
        test(name, () => {
            const row = [name];
            const values = {};
            const only = process.env.BENCH_MODES && process.env.BENCH_MODES.split(',');
            Object.keys(MODES)
                .filter((mode) => !only || only.includes(mode))
                .forEach((mode) => {
                    const { min, last } = run(mode);
                    values[mode] = { min, a: value('a') };
                    row.push(
                        `  ${mode.padEnd(14)} ${min.toFixed(2).padStart(9)} ms  (a=${value('a')}, b=${value('b')})`
                    );
                });
            results.push(row.join('\n'));
        });
    });
});
