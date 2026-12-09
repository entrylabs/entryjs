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
