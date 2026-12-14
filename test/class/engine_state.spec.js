/**
 * Engine 의 실행 상태 전환(toggleRun, togglePause, toggleStop)
 *
 * 버튼과 엔진 영역을 바꾸는 코드는 _renderRunState, _renderStopState, _renderPauseState,
 * _renderResumeState 로 나뉘어 있다. 그래서 화면(generateView) 없이도 상태가 어떻게 바뀌고
 * 어느 _render* 가 불리는지 확인할 수 있다.
 *
 * 그래픽 엔진(PIXI)은 jsdom 에서 캔버스를 만들 수 없어 불러올 수 없으므로 GEHelper 와 audioUtils 를
 * 대신한다. 다른 싱글턴은 상태 전환이 부르기만 하고 결과를 쓰지 않으므로 아무것도 하지 않는 객체로 채운다.
 */

jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../src/util/audioUtils', () => ({ stopRecord() {} }));

// 어떤 속성을 읽어도, 호출해도 자기 자신을 돌려주는 객체
const anything = new Proxy(function () {}, {
    get: (target, key) => (typeof key === 'symbol' ? undefined : anything),
    apply: () => anything,
});

global.Entry = {};
global._ = require('lodash');
global.$ = require('jquery');
global.createjs = anything;
Object.assign(Entry, {
    addEventListener() {},
    dispatchEvent() {},
    addActivity() {},
    getMainWS: () => null,
    Utils: anything,
    container: anything,
    variableContainer: anything,
    scene: anything,
    stage: { selectObject() {}, hideInputField() {}, inputField: null },
    Func: anything,
    hwLite: { getStatus: () => 'disconnected' },
    soundInstances: anything,
    bgmInstances: anything,
    Workspace: {},
});
require('../../src/core/event');
require('../../src/class/engine');

const RENDERS = ['_renderRunState', '_renderStopState', '_renderPauseState', '_renderResumeState'];

const createEngine = () => {
    const engine = new Entry.Engine();
    Entry.engine = engine;
    engine.projectTimer = {
        takeSnapshot() {},
        loadSnapshot() {},
        setValue() {},
        isPaused: false,
        pausedTime: 0,
    };
    const calls = [];
    RENDERS.forEach((name) => {
        engine[name] = () => calls.push(name);
    });
    return { engine, calls };
};

describe('Engine 상태 전환', () => {
    test('실행 → 일시정지 → 재개 → 정지 순서로 상태가 바뀌고 그때마다 맞는 _render* 를 부른다', async () => {
        const { engine, calls } = createEngine();
        expect(engine.state).toBe('stop');

        engine.toggleRun();
        expect(engine.state).toBe('run');
        engine.togglePause();
        expect(engine.state).toBe('pause');
        expect(engine.engineTimer.isPaused).toBe(true);
        engine.togglePause();
        expect(engine.state).toBe('run');
        expect(engine.engineTimer.isPaused).toBe(false);
        await engine.toggleStop();
        expect(engine.state).toBe('stop');

        expect(calls).toEqual([
            '_renderRunState',
            '_renderPauseState',
            '_renderResumeState',
            '_renderStopState',
        ]);
    });

    test('togglePause({ visible: false }) 는 상태만 바꾸고 버튼은 그대로 둔다', () => {
        const { engine, calls } = createEngine();
        engine.toggleRun();
        engine.togglePause({ visible: false });
        expect(engine.state).toBe('pause');
        engine.togglePause({ visible: false });
        expect(engine.state).toBe('run');
        expect(calls).toEqual(['_renderRunState']);
    });

    test('일시정지 중에 toggleRun 을 부르면 재개한다', () => {
        const { engine, calls } = createEngine();
        engine.toggleRun();
        engine.togglePause();
        engine.toggleRun();
        expect(engine.state).toBe('run');
        expect(calls).toEqual(['_renderRunState', '_renderPauseState', '_renderResumeState']);
    });
});

describe('_render* 는 화면이 없을 때', () => {
    test('실행·일시정지·재개는 버튼이 없으면 아무것도 하지 않는다', () => {
        const engine = new Entry.Engine();
        expect(() => {
            engine._renderRunState();
            engine._renderPauseState();
            engine._renderResumeState();
        }).not.toThrow();
    });

    test('정지도 엔진 영역(view_)이 없으면 아무것도 하지 않는다', () => {
        const engine = new Entry.Engine();
        expect(() => engine._renderStopState()).not.toThrow();
    });

    test('invisible 모드처럼 generateView 를 부르지 않아도 정지가 끝까지 진행된다', async () => {
        // 예전에는 _renderStopState 에서 예외가 나서 state 가 'stopping' 에 머물렀다.
        const engine = new Entry.Engine();
        Entry.engine = engine;
        engine.projectTimer = {
            takeSnapshot() {},
            loadSnapshot() {},
            setValue() {},
            isPaused: false,
            pausedTime: 0,
        };
        engine.toggleRun();
        await engine.toggleStop();
        expect(engine.state).toBe('stop');
    });
});
