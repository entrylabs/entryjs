/**
 * 소리 블록(block_sound.js)의 실행 결과
 *
 * 블록 func 를 직접 부른다. 소리 재생·음량 함수(src/util/utils/sound.js)와 재생 중인 소리 목록
 * (Entry.soundInstances, src/util/dataSource.ts)은 실제 코드를 쓰고, 맨 아래의 소리 라이브러리
 * createjs.Sound.play 만 재생 기록을 남기는 가짜로 바꾼다.
 * 입력값 변환은 실제 Scope(src/playground/scope.js)와 같게 맞춘다.
 *
 * test.failing 은 지금 코드의 버그를 표시해 둔 것이다. 고치면 일반 test 로 바꾼다.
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

const blocks = require('../../../src/playground/blocks/block_sound').getBlocks();
const { default: DataSource } = require('../../../src/util/dataSource');

const NEXT = 'next';

/** createjs 의 소리 재생 객체를 흉내 낸다. 'complete' 이벤트를 보낼 수 있다. */
function createInstance(id, options) {
    const listeners = [];
    return {
        id,
        options,
        volume: options.volume,
        sourceNode: { playbackRate: { value: 1 } },
        on: (event, listener) => listeners.push([event, listener]),
        addEventListener: (event, listener) => listeners.push([event, listener]),
        dispatchEvent: (event) =>
            listeners.filter(([name]) => name === event).forEach(([, listener]) => listener()),
        stop: jest.fn(),
    };
}

/** 지금까지 재생한 소리 */
let played;

/** Entry.Scope 를 대신하는 최소 스텁. values 는 입력칸 값, fields 는 드롭다운 값이다. */
function createScript(values = {}, fields = {}) {
    return {
        getField: (key) => fields[key],
        getValues: (keys) => keys.map((key) => values[key]),
        getStringValue: (key) => String(values[key]),
        getNumberValue: (key) => parseFloat(values[key]) || 0,
        callReturn: () => NEXT,
    };
}

function run(type, sprite, values, fields) {
    const script = createScript(values, fields);
    return blocks[type].func.call(script, sprite, script);
}

/** 소리 sounds 를 가진 오브젝트. 소리는 { id, duration(초) } 이다. */
function createSprite(sounds = [{ id: 'beep', duration: 2 }]) {
    return {
        parent: { sounds, getSound: (id) => sounds.find((sound) => sound.id === id) },
    };
}

beforeEach(() => {
    played = [];
    global.createjs = {
        Sound: {
            play: (id, options) => {
                const instance = createInstance(id, options);
                played.push(instance);
                return instance;
            },
        },
    };
    Entry.soundInstances = new DataSource();
    Entry.bgmInstances = new DataSource();
    Entry.playbackRateValue = 1;
    // 엔진이 작품을 멈출 때(src/class/engine.js) 음량을 1로 맞춘 상태와 같게 둔다.
    Entry.Utils.setVolume(1);
});

describe('재생하기', () => {
    test('소리를 지금 음량과 재생 속도로 재생하고 바로 넘어간다', () => {
        const sprite = createSprite();
        Entry.Utils.setVolume(0.5);
        Entry.playbackRateValue = 1.5;

        expect(run('sound_something_with_block', sprite, { VALUE: 'beep' })).toBe(NEXT);

        expect(played).toHaveLength(1);
        expect(played[0].id).toBe('beep');
        expect(played[0].options).toEqual({ volume: 0.5 });
        expect(played[0].sourceNode.playbackRate.value).toBe(1.5);
        expect(Entry.soundInstances.getAll(sprite)).toEqual([played[0]]);
    });

    test('없는 소리는 재생하지 않는다', () => {
        expect(run('sound_something_with_block', createSprite(), { VALUE: '없는소리' })).toBe(NEXT);
        expect(played).toHaveLength(0);
    });

    test('다 재생한 소리는 재생 중인 소리 목록에서 빠진다', () => {
        const sprite = createSprite();
        run('sound_something_with_block', sprite, { VALUE: 'beep' });

        played[0].dispatchEvent('complete');

        expect(Entry.soundInstances.getAll(sprite)).toEqual([]);
    });

    test('N초 재생하기는 처음부터 N초만큼 재생한다', () => {
        run('sound_something_second_with_block', createSprite(), { VALUE: 'beep', SECOND: '1.5' });

        expect(played[0].options).toEqual({ volume: 1, startTime: 0, duration: 1500 });
    });

    test('a초부터 b초까지 재생하기는 두 수의 순서가 바뀌어도 같은 구간을 재생한다', () => {
        run('sound_from_to', createSprite(), { VALUE: 'beep', START: 0.5, END: 2 });
        run('sound_from_to', createSprite(), { VALUE: 'beep', START: 2, END: 0.5 });

        expect(played.map(({ options }) => options)).toEqual([
            { volume: 1, startTime: 500, duration: 1500 },
            { volume: 1, startTime: 500, duration: 1500 },
        ]);
    });
});

describe('재생하고 기다리기', () => {
    /** Entry.engine.setTimeout 을 가로채 기다리는 시간과 끝내는 함수를 받는다. */
    let timer;

    beforeEach(() => {
        timer = null;
        Entry.engine = {
            setTimeout: (callback, ms) => {
                timer = { callback, ms };
            },
        };
    });

    /** 블록을 실행하고, 정한 시간이 지나기 전과 뒤의 반환값을 돌려준다. */
    function playAndWait(type, values, sprite = createSprite()) {
        const script = createScript(values);
        const results = [blocks[type].func(sprite, script), blocks[type].func(sprite, script)];
        timer?.callback();
        results.push(blocks[type].func(sprite, script));
        return { results, script };
    }

    test('소리 재생하고 기다리기는 소리 길이만큼 기다린다', () => {
        const { results, script } = playAndWait('sound_something_wait_with_block', {
            VALUE: 'beep',
        });

        expect(timer.ms).toBe(2000);
        expect(results).toEqual([script, script, NEXT]);
        expect(played).toHaveLength(1);
    });

    test('재생 속도가 빠르면 그만큼 짧게 기다린다', () => {
        Entry.playbackRateValue = 2;

        playAndWait('sound_something_wait_with_block', { VALUE: 'beep' });

        expect(timer.ms).toBe(1000);
    });

    test('N초 재생하고 기다리기는 N초 뒤 소리를 멈추고 넘어간다', () => {
        const { results, script } = playAndWait('sound_something_second_wait_with_block', {
            VALUE: 'beep',
            SECOND: 3,
        });

        expect(timer.ms).toBe(3000);
        expect(results).toEqual([script, script, NEXT]);
        expect(played[0].stop).toHaveBeenCalledTimes(1);
    });

    test('a초부터 b초까지 재생하고 기다리기는 그 구간 길이만큼 기다린다', () => {
        const { results, script } = playAndWait('sound_from_to_and_wait', {
            VALUE: 'beep',
            START: 1.5,
            END: 0.5,
        });

        expect(played[0].options).toEqual({ volume: 1, startTime: 500, duration: 1000 });
        expect(timer.ms).toBe(1000);
        expect(results).toEqual([script, script, NEXT]);
    });

    test.failing(
        'a초부터 b초까지 재생하고 기다리기도 재생 속도가 빠르면 그만큼 짧게 기다린다',
        () => {
            // 소리 재생하고 기다리기는 기다리는 시간을 재생 속도로 나누지만, 이 블록은 나누지 않는다.
            // 그래서 지금은 2배속에서 소리는 0.5초 만에 끝나는데 1초를 기다린다.
            Entry.playbackRateValue = 2;

            playAndWait('sound_from_to_and_wait', { VALUE: 'beep', START: 0.5, END: 1.5 });

            expect(timer.ms).toBe(500);
        }
    );

    test.each([
        ['sound_something_wait_with_block'],
        ['sound_something_second_wait_with_block'],
        ['sound_from_to_and_wait'],
    ])('%s: 없는 소리면 기다리지 않고 다음 실행에 넘어간다', (type) => {
        const sprite = createSprite();
        const script = createScript({ VALUE: '없는소리', SECOND: 1, START: 0, END: 1 });

        expect(blocks[type].func(sprite, script)).toBe(script);
        expect(blocks[type].func(sprite, script)).toBe(NEXT);
        expect(played).toHaveLength(0);
        expect(timer).toBeNull();
    });
});

describe('음량', () => {
    test('음량을 % 로 더하거나 정하고 0~100 으로 맞춘다', () => {
        const sprite = createSprite();

        expect(run('get_sound_volume', sprite)).toBe(100);

        run('sound_volume_change', sprite, { VALUE: -30 });
        expect(run('get_sound_volume', sprite)).toBeCloseTo(70, 10);

        run('sound_volume_change', sprite, { VALUE: 50 });
        expect(run('get_sound_volume', sprite)).toBe(100);

        run('sound_volume_set', sprite, { VALUE: -10 });
        expect(run('get_sound_volume', sprite)).toBe(0);

        run('sound_volume_set', sprite, { VALUE: '25' });
        expect(run('get_sound_volume', sprite)).toBe(25);
    });

    test('재생 중인 소리의 음량도 바로 바꾼다', () => {
        const sprite = createSprite();
        run('sound_something_with_block', sprite, { VALUE: 'beep' });

        run('sound_volume_set', sprite, { VALUE: 40 });

        expect(played[0].volume).toBe(0.4);
    });
});

describe('재생 속도', () => {
    test('재생 속도를 더하거나 정하고 0.5~2 배로 맞춘다', () => {
        const sprite = createSprite();

        expect(run('get_sound_speed', sprite)).toBe(1);

        run('sound_speed_change', sprite, { VALUE: 0.5 });
        expect(run('get_sound_speed', sprite)).toBe(1.5);

        run('sound_speed_change', sprite, { VALUE: 10 });
        expect(run('get_sound_speed', sprite)).toBe(2);

        run('sound_speed_set', sprite, { VALUE: 0.1 });
        expect(run('get_sound_speed', sprite)).toBe(0.5);

        run('sound_speed_set', sprite, { VALUE: '1.25' });
        expect(run('get_sound_speed', sprite)).toBe(1.25);
    });

    test('재생 중인 소리의 속도도 바로 바꾼다', () => {
        const sprite = createSprite();
        run('sound_something_with_block', sprite, { VALUE: 'beep' });

        run('sound_speed_set', sprite, { VALUE: 1.5 });
        expect(played[0].sourceNode.playbackRate.value).toBe(1.5);

        run('sound_speed_change', sprite, { VALUE: -0.5 });
        expect(played[0].sourceNode.playbackRate.value).toBe(1);
    });
});

describe('소리 멈추기 (sound_silent_all)', () => {
    function playOnBoth() {
        const self = createSprite();
        const other = createSprite();
        run('sound_something_with_block', self, { VALUE: 'beep' });
        run('sound_something_with_block', other, { VALUE: 'beep' });
        return { self, other, selfSound: played[0], otherSound: played[1] };
    }

    test('모든 소리를 멈춘다', () => {
        const { self, selfSound, otherSound } = playOnBoth();

        expect(run('sound_silent_all', self, {}, { TARGET: 'all' })).toBe(NEXT);

        expect(selfSound.stop).toHaveBeenCalledTimes(1);
        expect(otherSound.stop).toHaveBeenCalledTimes(1);
        expect(Entry.soundInstances.getAllValues()).toEqual([]);
    });

    test('자신의 소리만 멈춘다', () => {
        const { self, other, selfSound, otherSound } = playOnBoth();

        run('sound_silent_all', self, {}, { TARGET: 'thisOnly' });

        expect(selfSound.stop).toHaveBeenCalledTimes(1);
        expect(otherSound.stop).not.toHaveBeenCalled();
        expect(Entry.soundInstances.getAll(self)).toEqual([]);
        expect(Entry.soundInstances.getAll(other)).toEqual([otherSound]);
    });

    test('다른 오브젝트의 소리만 멈춘다', () => {
        const { self, other, selfSound, otherSound } = playOnBoth();

        run('sound_silent_all', self, {}, { TARGET: 'other_objects' });

        expect(selfSound.stop).not.toHaveBeenCalled();
        expect(otherSound.stop).toHaveBeenCalledTimes(1);
        expect(Entry.soundInstances.getAll(self)).toEqual([selfSound]);
        expect(Entry.soundInstances.getAll(other)).toEqual([]);
    });
});

describe('배경음악', () => {
    test('배경음악은 음량과 상관없이 크게 재생하고, 새로 틀면 앞의 배경음악을 멈춘다', () => {
        const sprite = createSprite([
            { id: 'bgm1', duration: 60 },
            { id: 'bgm2', duration: 60 },
        ]);
        Entry.Utils.setVolume(0.2);

        run('play_bgm', sprite, { VALUE: 'bgm1' });
        run('play_bgm', sprite, { VALUE: 'bgm2' });

        expect(played.map(({ id, options }) => [id, options])).toEqual([
            ['bgm1', { volume: 1 }],
            ['bgm2', { volume: 1 }],
        ]);
        expect(played[0].stop).toHaveBeenCalledTimes(1);
        expect(Entry.bgmInstances.getAllValues()).toEqual([played[1]]);
        // 배경음악은 효과음 목록에 넣지 않는다.
        expect(Entry.soundInstances.getAllValues()).toEqual([]);
    });

    test('배경음악 끄기는 배경음악만 멈춘다', () => {
        const sprite = createSprite([
            { id: 'bgm1', duration: 60 },
            { id: 'beep', duration: 1 },
        ]);
        run('play_bgm', sprite, { VALUE: 'bgm1' });
        run('sound_something_with_block', sprite, { VALUE: 'beep' });

        expect(run('stop_bgm', sprite)).toBe(NEXT);

        expect(played[0].stop).toHaveBeenCalledTimes(1);
        expect(played[1].stop).not.toHaveBeenCalled();
        expect(Entry.bgmInstances.getAllValues()).toEqual([]);
    });
});

describe('소리 길이 (get_sound_duration)', () => {
    test('고른 소리의 길이를 초로 준다', () => {
        const sprite = createSprite([
            { id: 'a', duration: 1.25 },
            { id: 'b', duration: 3 },
        ]);

        expect(run('get_sound_duration', sprite, {}, { VALUE: 'b' })).toBe(3);
    });
});
