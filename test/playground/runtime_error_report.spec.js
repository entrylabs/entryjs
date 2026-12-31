/**
 * 실행 중 에러를 언제 사용자에게 알리는가
 *
 * 한 번 실행에서는 첫 에러만 알리고, 정지된 실행에서 늦게 온 에러는 콘솔에만 남긴다.
 * 실제 Engine·Code·Executor 를 쓰고, 토스트와 하이라이트를 띄우는 stopProjectWithToast 만
 * "알린 에러를 적고 엔진을 멈추는" 함수로 바꾼다. 그래픽 엔진을 대신하는 방법은
 * test/class/engine_state.spec.js 와 같다.
 */

jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../src/util/audioUtils', () => ({ stopRecord() {} }));

// 어떤 속성을 읽어도, 호출해도 자기 자신을 돌려주는 객체
const anything = new Proxy(function () {}, {
    get: (target, key) => (typeof key === 'symbol' ? undefined : anything),
    apply: () => anything,
});
// 스크립트 컴파일러는 채점 블록이 든 작품을 컴파일하지 않으므로, 오브젝트와 함수 목록은 비워 둔다
const without = (key, value) =>
    new Proxy({}, { get: (target, name) => (name === key ? value : anything) });

global.Entry = {};
global._ = require('lodash');
global.$ = require('jquery');
global.createjs = anything;
global.Lang = { Workspace: {} };
Object.assign(Entry, {
    addEventListener() {},
    dispatchEvent() {},
    addActivity() {},
    getMainWS: () => null,
    Utils: {
        forceStopSounds() {},
        blur() {},
        setVolume() {},
        pauseSoundInstances() {},
        recoverSoundInstances() {},
        sleep: () => Promise.resolve(),
    },
    container: without('objects_', []),
    variableContainer: without('functions_', {}),
    scene: anything,
    stage: { selectObject() {}, hideInputField() {}, inputField: null },
    hw: { communicationType: 'manual' },
    hwLite: { getStatus: () => 'disconnected' },
    soundInstances: anything,
    bgmInstances: anything,
    Workspace: {},
    Comment: class Comment {},
    skeleton: { basic: { executable: true } },
});
require('../../src/core/event');
require('../../src/class/engine');
const Code = require('../../src/playground/code').default;

/** test_wait 가 돌려준 Promise 를 이름으로 꺼내 원하는 때에 실패시킨다. */
const waiting = {};
Entry.block = {
    test_wait: {
        skeleton: 'basic',
        params: [{ type: 'Text' }],
        paramsKeyMap: { NAME: 0 },
        func(entity, script) {
            return new Promise((resolve, reject) => {
                waiting[script.getField('NAME')] = { resolve, reject };
            });
        },
    },
    test_throw: {
        skeleton: 'basic',
        params: [{ type: 'Text' }],
        paramsKeyMap: { NAME: 0 },
        func(entity, script) {
            throw new Error(script.getField('NAME'));
        },
    },
};

const flush = () => new Promise((resolve) => setTimeout(resolve));
const wait = (name) => [{ type: 'test_wait', params: [name] }];
const fail = (name) => [{ type: 'test_throw', params: [name] }];

const rejectAndFlush = async (name) => {
    waiting[name].reject(new Error(name));
    await flush();
};

describe.each([
    ['스크립트 컴파일러', true],
    ['기존 실행 경로', false],
])('실행 중 에러 보고 - %s', (title, useTurboCompiler) => {
    let engine;
    let reported;
    let logged;
    let code;

    /** 스크립트마다 실행기를 하나씩 만들고 한 tick 을 돌린다. */
    const run = (...scripts) => {
        code = new Code(scripts);
        engine.toggleRun();
        code.getThreads().forEach((thread) => {
            code.addExecutor(new Entry.Executor(thread.getFirstBlock(), {}, code));
        });
        const { steps } = Entry.TurboCompiler._stats;
        code.tick();
        expect(Entry.TurboCompiler._stats.steps > steps).toBe(useTurboCompiler);
    };

    beforeEach(() => {
        Entry.useTurboCompiler = useTurboCompiler;
        engine = new Entry.Engine();
        // 정지가 기다리는 Promise 는 이 테스트의 관심사가 아니다
        engine.addPromiseExecutor = () => {};
        ['_renderRunState', '_renderStopState', '_renderPauseState', '_renderResumeState'].forEach(
            (name) => (engine[name] = () => {})
        );
        engine.projectTimer = { takeSnapshot() {}, loadSnapshot() {}, setValue() {} };
        Entry.engine = engine;

        reported = [];
        Entry.Utils.stopProjectWithToast = (scope, message, error) => {
            reported.push(error.message);
            if (engine.isState('run')) {
                engine.toggleStop();
            }
        };
        logged = [];
        jest.spyOn(console, 'error').mockImplementation((e) => logged.push(e.message));
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('기다리던 블록들이 차례로 실패하면 첫 에러만 알린다', async () => {
        run(wait('A'), wait('B'), wait('C'));
        await rejectAndFlush('A');
        await rejectAndFlush('B');
        await rejectAndFlush('C');

        expect(reported).toEqual(['A']);
        expect(logged).toEqual(['B', 'C']);
        expect(engine.state).toBe('stop');
    });

    test('같은 tick 에서 여러 스크립트가 실패해도 첫 에러만 알린다', async () => {
        run(fail('A'), fail('B'));
        await flush();

        expect(reported).toEqual(['A']);
        expect(logged).toEqual(['B']);
    });

    test('사용자가 정지한 뒤에 온 에러는 알리지 않는다', async () => {
        run(wait('A'));
        await engine.toggleStop();
        await rejectAndFlush('A');

        expect(reported).toEqual([]);
        expect(logged).toEqual(['A']);
    });

    test('이전 실행의 늦은 에러가 새 실행을 멈추지 않고, 새 실행의 에러는 알린다', async () => {
        run(wait('OLD'));
        await engine.toggleStop();
        run(wait('NEW'));
        await rejectAndFlush('OLD');

        expect(reported).toEqual([]);
        expect(engine.state).toBe('run');

        await rejectAndFlush('NEW');
        expect(reported).toEqual(['NEW']);
        expect(engine.state).toBe('stop');
    });

    test('일시정지했다가 재개한 실행의 에러는 그대로 알린다', async () => {
        run(wait('A'));
        engine.togglePause();
        engine.togglePause();
        await rejectAndFlush('A');

        expect(reported).toEqual(['A']);
        expect(engine.state).toBe('stop');
    });

    test('이전 실행의 함수가 새 실행 중에 만든 함수 실행기도 이전 실행으로 본다', async () => {
        run(wait('A'));
        const [oldExecutor] = code.executors;
        await engine.toggleStop();
        run(wait('B'));

        const funcExecutor = new Entry.Executor(code.getThreads()[0].getFirstBlock(), {}, code);
        expect(funcExecutor.isRunStopped()).toBe(false);
        funcExecutor.parentExecutor = oldExecutor;
        expect(funcExecutor.isRunStopped()).toBe(true);
    });
});
