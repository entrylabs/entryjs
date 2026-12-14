// 실시간 변수 서버 연결(CloudVariable)의 접속 차단·재접속 제한 테스트.
// socket.io-client 는 가짜 소켓으로 바꿔서 서버 이벤트를 직접 보낸다.

jest.mock('socket.io-client', () => jest.fn());

const BY_SIZE = '용량 초과 문구';
const BLOCKED = '접속 차단 문구';

const createFakeSocket = () => {
    const handlers = {};
    return {
        connected: true,
        on: jest.fn((event, handler) => {
            handlers[event] = handler;
        }),
        emit: jest.fn(),
        close: jest.fn(),
        fire: (event, ...args) => handlers[event](...args),
    };
};

let io;
let cv;
let socket;

// singleInstance 라 테스트마다 모듈을 새로 불러와 새 인스턴스를 쓴다.
const load = () => {
    jest.resetModules();
    io = require('socket.io-client');
    socket = createFakeSocket();
    io.mockReturnValue(socket);
    cv = require('../../src/extensions/CloudVariable').default.getInstance();
    cv.setServerInfo({ url: 'http://cv.test', query: 'q', type: 'project' });
    cv.setDefaultData([]);
};

beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    global.Entry = { toast: { alert: jest.fn() } };
    global.Lang = {
        Msgs: { warn: '경고' },
        Workspace: { real_time_blocked_by_size: BY_SIZE, real_time_blocked: BLOCKED },
    };
    load();
});

afterEach(() => {
    jest.restoreAllMocks();
    delete global.Entry;
    delete global.Lang;
});

describe('서버가 접속을 막았을 때', () => {
    test.each(['items', 'bytes'])(
        'reason 이 %s 면 용량 초과 문구로 알리고 소켓을 닫는다',
        async (reason) => {
            const connecting = cv.connect();
            socket.fire('blocked', { reason });
            socket.fire('disconnect', 'io client disconnect');
            await connecting;

            expect(Entry.toast.alert).toHaveBeenCalledWith('경고', BY_SIZE, true);
            expect(socket.close).toHaveBeenCalled();
            expect(cv.data).toBeTruthy();
        }
    );

    test('그 밖의 reason 이나 reason 이 없으면 차단 문구로 알린다', () => {
        cv.connect();
        socket.fire('blocked', { reason: 'admin' });
        socket.fire('blocked');

        expect(Entry.toast.alert.mock.calls).toEqual([
            ['경고', BLOCKED, true],
            ['경고', BLOCKED, true],
        ]);
    });

    // Lang 전역 자체가 없으면 Lang?. 도 ReferenceError 를 내지만, 화면에서는 Lang 이 항상 먼저 로드된다.
    test('Lang 에 문구가 없으면 영어 기본 문구로 알린다', () => {
        global.Lang = {};
        cv.connect();
        socket.fire('blocked', { reason: 'bytes' });

        const [title, message] = Entry.toast.alert.mock.calls[0];
        expect(title).toBe('Warning');
        expect(message).toMatch(/too much data/);
    });

    test('막힌 뒤에는 변수를 만들어도 서버에 create 를 보내지 않는다', async () => {
        cv.connect();
        socket.fire('blocked', { reason: 'items' });
        socket.emit.mockClear();

        await cv.create({ id_: 'v1', type: 'variable', name: '점수' });

        expect(socket.emit).not.toHaveBeenCalledWith(
            'create',
            expect.anything(),
            expect.anything()
        );
        expect(io).toHaveBeenCalledTimes(1);
    });

    test('막히지 않았으면 변수를 만들 때 서버에 create 를 보낸다', async () => {
        cv.connect();
        socket.fire('welcome', { variables: [] });
        socket.emit.mockImplementation((event, data, callback) => callback?.(false));

        await cv.create({ id_: 'v1', type: 'variable', name: '점수' });

        expect(socket.emit).toHaveBeenCalledWith('create', expect.anything(), expect.any(Function));
    });
});

describe('welcome 없이 끊길 때의 재접속 제한', () => {
    test('welcome 없이 세 번째로 끊기면 소켓을 닫는다', () => {
        cv.connect();
        socket.fire('disconnect', 'transport close');
        socket.fire('disconnect', 'transport close');
        expect(socket.close).not.toHaveBeenCalled();

        socket.fire('disconnect', 'transport close');
        expect(socket.close).toHaveBeenCalledTimes(1);
    });

    test('welcome 을 받은 접속이 끊기면 횟수를 세지 않는다', () => {
        cv.connect();
        socket.fire('connect');
        socket.fire('welcome', { variables: [] });
        socket.fire('disconnect', 'transport close');
        socket.fire('disconnect', 'transport close');
        socket.fire('disconnect', 'transport close');

        expect(socket.close).not.toHaveBeenCalled();
    });

    test('welcome 을 받으면 앞서 센 횟수를 지운다', () => {
        cv.connect();
        socket.fire('disconnect', 'transport close');
        socket.fire('disconnect', 'transport close');
        socket.fire('connect');
        socket.fire('welcome', { variables: [] });
        // 재접속은 됐지만 welcome 을 못 받고 다시 끊기는 경우
        socket.fire('connect');
        socket.fire('disconnect', 'transport close');
        socket.fire('disconnect', 'transport close');
        expect(socket.close).not.toHaveBeenCalled();

        socket.fire('disconnect', 'transport close');
        expect(socket.close).toHaveBeenCalledTimes(1);
    });
});

describe('다른 접속이 만든 항목을 받을 때(create 방송)', () => {
    // 서버가 저장한 문서를 그대로 방송한다.
    const broadcast = (fields) => ({
        _id: '6b15fda0aaaaaaaaaaaaaaaa',
        project: '6b12a3c4bbbbbbbbbbbbbbbb',
        key: 'k1',
        createdAt: '2026-12-07T00:00:00.000Z',
        updatedAt: '2026-12-07T00:00:00.000Z',
        __v: 0,
        ...fields,
    });

    const sentCreates = () => socket.emit.mock.calls.filter(([event]) => event === 'create');

    const connectAndWelcome = () => {
        cv.connect();
        socket.fire('connect');
        socket.fire('welcome', { variables: [] });
        socket.emit.mockClear();
    };

    test('서버에 create 를 다시 보내지 않는다', () => {
        connectAndWelcome();

        socket.fire(
            'create',
            broadcast({ id: 'v1', name: '점수', variableType: 'variable', value: '0' })
        );

        expect(sentCreates()).toEqual([]);
    });

    test('변수·리스트·표를 내 데이터에 더한다', () => {
        connectAndWelcome();

        socket.fire(
            'create',
            broadcast({ id: 'v1', name: '점수', variableType: 'variable', value: '7' })
        );
        socket.fire(
            'create',
            broadcast({ id: 'l1', name: '목록', variableType: 'list', array: null })
        );
        socket.fire(
            'create',
            broadcast({ id: 't1', name: '표', variableType: 'table', array: null })
        );

        expect(cv.get({ id: 'v1', variableType: 'variable' }).get()).toBe('7');
        expect(cv.get({ id: 'l1', variableType: 'list' }).array).toEqual([]);
        expect(cv.get({ id: 't1', variableType: 'table' })).toBeTruthy();
    });

    test('더한 항목에 값을 바꾸면 서버에 action 을 보낸다', async () => {
        connectAndWelcome();
        socket.fire(
            'create',
            broadcast({ id: 'l1', name: '목록', variableType: 'list', array: null })
        );
        socket.emit.mockImplementation((event, data, callback) => callback?.(false));

        await cv.append({ id: 'l1', variableType: 'list' }, 'x1');

        expect(socket.emit).toHaveBeenCalledWith(
            'action',
            expect.objectContaining({ id: 'l1', variableType: 'list', type: 'append', data: 'x1' }),
            expect.any(Function)
        );
    });

    test('id 가 없는 문서는 무시하고 오류를 내지 않는다', () => {
        connectAndWelcome();

        expect(() =>
            socket.fire(
                'create',
                broadcast({ name: '6b15fda0aaaaaaaaaaaaaaaa', variableType: 'variable', value: '' })
            )
        ).not.toThrow();
        expect(socket.emit).not.toHaveBeenCalled();
    });

    test('이미 있는 id 면 덮어쓰지 않는다', () => {
        // welcome 값을 화면 변수에 넣는 부분. 화면에 같은 id 변수가 없는 작품처럼 둔다.
        global.Entry.variableContainer = { getVariable: () => undefined, getList: () => undefined };
        cv.connect();
        socket.fire('connect');
        // welcome 에 새 리스트와 그 뒤 append 가 이미 들어온 뒤 방송이 늦게 온 경우
        socket.fire('welcome', {
            variables: [
                { id: 'l1', variableType: 'list', array: [{ key: 'a1', data: 'x1' }] },
                { id: 'v1', variableType: 'variable', value: '42' },
            ],
        });

        socket.fire(
            'create',
            broadcast({ id: 'l1', name: '목록', variableType: 'list', array: null })
        );
        socket.fire(
            'create',
            broadcast({ id: 'v1', name: '점수', variableType: 'variable', value: '0' })
        );

        expect(cv.get({ id: 'l1', variableType: 'list' }).array).toEqual([
            { key: 'a1', data: 'x1' },
        ]);
        expect(cv.get({ id: 'v1', variableType: 'variable' }).get()).toBe('42');
    });

    test('welcome 을 받기 전에 오면 무시한다', () => {
        cv.connect();
        socket.fire('connect');

        expect(() =>
            socket.fire(
                'create',
                broadcast({ id: 'v1', name: '점수', variableType: 'variable', value: '0' })
            )
        ).not.toThrow();
        expect(sentCreates()).toEqual([]);
    });
});
