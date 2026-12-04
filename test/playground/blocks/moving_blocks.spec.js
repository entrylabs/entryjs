/**
 * 움직임 블록(block_moving.js)의 실행 결과
 *
 * 블록 func 를 직접 부르고, 오브젝트는 실제 EntityObject 클래스의 메서드를 쓴다.
 * 생성자는 무대 그림을 만들므로 prototype 만 이어 받은 객체에 값을 채워 쓴다.
 * 복제본(isClone)으로 두면 속성 창 갱신을 건너뛴다.
 *
 * 무대 좌표는 오른쪽이 x+, 위쪽이 y+ 이고, 방향은 위쪽이 0도이며 시계 방향으로 늘어난다.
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

jest.mock('../../../src/graphicEngine/GEHelper', () => ({ GEHelper: { rotateWrite: 1 } }));
jest.mock('../../../src/graphicEngine/GEDragHelper', () => ({ GEDragHelper: {} }));
jest.mock('../../../src/class/DataTable', () => ({}));
jest.mock('../../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../../src/util/utils');
// 방향·회전이 쓰는 Number.prototype.mod 를 채운다.
Entry.overridePrototype();

// 블록 정의가 참조하는 파라미터 컨버터. 실제로는 block_entry.js 가 채운다.
Entry.block = { converters: anyValue };

const blocks = require('../../../src/playground/blocks/block_moving').getBlocks();
const { default: EntityObject } = require('../../../src/class/entity');

const NEXT = 'next';
const FPS = 60;

/**
 * 오브젝트를 만든다. rotateMethod 는 회전 방식이다.
 * 'free'(자유 회전), 'vertical'(좌우 뒤집기), 'none'(회전 안 함)
 */
function createEntity({ x = 0, y = 0, direction = 90, rotation = 0, rotateMethod = 'free' } = {}) {
    const entity = Object.create(EntityObject.prototype);
    return Object.assign(entity, {
        id: 'entity',
        x,
        y,
        direction,
        rotation,
        _rndPosX: 0,
        _rndPosY: 0,
        object: {},
        isClone: true,
        parent: { id: 'self-object', getRotateMethod: () => rotateMethod },
        updateDialog() {},
    });
}

/** Entry.Scope 를 대신하는 최소 스텁. values 는 입력칸 값, fields 는 드롭다운 값이다. */
function createScript(values = {}, fields = {}) {
    return {
        getField: (key) => fields[key],
        getValues: (keys) => keys.map((key) => values[key]),
        getNumberValue: (key) => parseFloat(values[key]) || 0,
        callReturn: () => NEXT,
    };
}

/** 블록을 한 번 실행한다. 실제 실행기처럼 this 는 script 이고 script.entity 가 오브젝트다. */
function run(type, entity, values, fields) {
    const script = createScript(values, fields);
    script.entity = entity;
    return blocks[type].func.call(script, entity, script);
}

/**
 * 시간 블록을 끝날 때까지 프레임마다 실행한다. 같은 script 를 계속 넘긴다.
 * 블록이 움직인 프레임 수를 돌려준다. maxFrames 를 넘으면 끝나지 않는 것으로 보고 오류를 낸다.
 */
function runToEnd(type, entity, values, fields, maxFrames = 10000) {
    const script = createScript(values, fields);
    script.entity = entity;
    for (let frame = 0; frame <= maxFrames; frame++) {
        if (blocks[type].func.call(script, entity, script) === NEXT) {
            return frame;
        }
    }
    throw new Error(`${maxFrames} 프레임 안에 끝나지 않음`);
}

const position = (entity) => ({ x: entity.getX(), y: entity.getY() });

beforeEach(() => {
    Entry.FPS = FPS;
    Entry.dispatchEvent = () => {};
    Entry.stage = { mouseCoordinate: { x: 0, y: 0 }, updateObject() {} };
});

describe('이동', () => {
    test('x·y 좌표를 바꾸고, 정한 위치로 옮긴다', () => {
        const entity = createEntity({ x: 10, y: 20 });

        expect(run('move_x', entity, { VALUE: 5 })).toBe(NEXT);
        expect(position(entity)).toEqual({ x: 15, y: 20 });

        run('move_y', entity, { VALUE: '-30' });
        expect(position(entity)).toEqual({ x: 15, y: -10 });

        run('locate_x', entity, { VALUE: 100 });
        run('locate_y', entity, { VALUE: '-50' });
        expect(position(entity)).toEqual({ x: 100, y: -50 });

        run('locate_xy', entity, { VALUE1: '1', VALUE2: 2 });
        expect(position(entity)).toEqual({ x: 1, y: 2 });
    });

    test('숫자가 아닌 값은 0으로 본다', () => {
        const entity = createEntity({ x: 10, y: 20 });

        run('move_x', entity, { VALUE: '사과' });
        expect(entity.getX()).toBe(10);

        run('locate_x', entity, { VALUE: '사과' });
        expect(entity.getX()).toBe(0);
    });

    // locate_x 와 달리 Number() 로 바꿔서 지금은 좌표가 NaN 이 되고 오브젝트가 사라진다.
    test.failing('x·y 위치로 이동하기도 숫자가 아닌 값은 0으로 본다', () => {
        const entity = createEntity({ x: 10, y: 20 });

        run('locate_xy', entity, { VALUE1: '사과', VALUE2: 5 });

        expect(position(entity)).toEqual({ x: 0, y: 5 });
    });

    test.failing('정한 각도로 움직이기도 숫자가 아닌 거리는 0으로 본다', () => {
        const entity = createEntity({ x: 10, y: 20 });

        run('move_to_angle', entity, { VALUE: '사과', ANGLE: 90 });

        expect(position(entity)).toEqual({ x: 10, y: 20 });
    });

    test.each([
        [0, { x: 0, y: 10 }],
        [90, { x: 10, y: 0 }],
        [180, { x: 0, y: -10 }],
        [270, { x: -10, y: 0 }],
    ])('이동 방향 %i도로 10만큼 움직인다', (direction, expected) => {
        const entity = createEntity({ direction });

        run('move_direction', entity, { VALUE: 10 });

        expect(entity.getX()).toBeCloseTo(expected.x, 10);
        expect(entity.getY()).toBeCloseTo(expected.y, 10);
    });

    test('움직일 때는 방향과 회전 각도를 더한 쪽으로 간다', () => {
        const entity = createEntity({ direction: 45, rotation: 45 });

        run('move_direction', entity, { VALUE: 10 });

        expect(entity.getX()).toBeCloseTo(10, 10);
        expect(entity.getY()).toBeCloseTo(0, 10);
    });

    test('정한 각도로 움직이기는 오브젝트 방향과 상관없다', () => {
        const entity = createEntity({ direction: 0, rotation: 30 });

        run('move_to_angle', entity, { VALUE: 10, ANGLE: 180 });

        expect(entity.getX()).toBeCloseTo(0, 10);
        expect(entity.getY()).toBeCloseTo(-10, 10);
    });

    test('붓이 내려져 있으면 옮긴 위치까지 선을 긋는다. 붓 좌표는 y 가 반대다', () => {
        const entity = createEntity();
        entity.brush = { stop: false, lineTo: jest.fn() };
        entity.paint = { stop: true, lineTo: jest.fn() };

        run('locate_xy', entity, { VALUE1: 30, VALUE2: 40 });

        expect(entity.brush.lineTo).toHaveBeenCalledWith(30, -40);
        expect(entity.paint.lineTo).not.toHaveBeenCalled();
    });

    test('마우스 포인터나 다른 오브젝트 위치로 옮긴다', () => {
        const entity = createEntity();
        Entry.stage.mouseCoordinate = { x: 12, y: -34 };
        Entry.container = { getEntity: () => createEntity({ x: -5, y: 6 }) };

        run('locate', entity, {}, { VALUE: 'mouse' });
        expect(position(entity)).toEqual({ x: 12, y: -34 });

        run('locate', entity, {}, { VALUE: 'obj2' });
        expect(position(entity)).toEqual({ x: -5, y: 6 });
    });

    test('마우스 포인터 위치로 옮길 때도 붓으로 선을 긋는다', () => {
        const entity = createEntity();
        entity.brush = { stop: false, lineTo: jest.fn() };
        Entry.stage.mouseCoordinate = { x: 12, y: -34 };

        run('locate', entity, {}, { VALUE: 'mouse' });

        expect(entity.brush.lineTo).toHaveBeenCalledWith(12, 34);
    });
});

describe('시간 동안 이동', () => {
    test('2초 동안 x·y 만큼 프레임마다 나눠 움직이고 끝나면 다음 블록으로 넘어간다', () => {
        const entity = createEntity({ x: 10, y: 10 });

        const frames = runToEnd('move_xy_time', entity, { VALUE1: 2, VALUE2: 120, VALUE3: -60 });

        expect(frames).toBe(2 * FPS);
        expect(entity.getX()).toBeCloseTo(130, 10);
        expect(entity.getY()).toBeCloseTo(-50, 10);
    });

    test('중간에는 지나온 프레임만큼만 움직여 있다', () => {
        const entity = createEntity();
        const script = createScript({ VALUE1: 1, VALUE2: 60, VALUE3: 0 });

        for (let frame = 0; frame < 30; frame++) {
            expect(blocks.move_xy_time.func(entity, script)).toBe(script);
        }

        expect(entity.getX()).toBeCloseTo(30, 10);
    });

    test('0초면 한 번에 움직이고 바로 다음 블록으로 넘어간다', () => {
        const entity = createEntity();

        expect(run('move_xy_time', entity, { VALUE1: 0, VALUE2: 5, VALUE3: 7 })).toBe(NEXT);
        expect(position(entity)).toEqual({ x: 5, y: 7 });
    });

    test('정한 위치로 시간 동안 이동하면 정확히 그 위치에서 끝난다', () => {
        const entity = createEntity({ x: -100, y: 50 });

        const frames = runToEnd('locate_xy_time', entity, { VALUE1: 0.5, VALUE2: 33, VALUE3: -77 });

        expect(frames).toBe(0.5 * FPS);
        expect(entity.getX()).toBeCloseTo(33, 10);
        expect(entity.getY()).toBeCloseTo(-77, 10);
    });

    test('다른 오브젝트 위치로 시간 동안 이동한다', () => {
        const entity = createEntity({ x: 0, y: 0 });
        Entry.container = { getEntity: () => createEntity({ x: 60, y: -120 }) };

        const frames = runToEnd('locate_object_time', entity, { VALUE: 1 }, { TARGET: 'obj2' });

        expect(frames).toBe(FPS);
        expect(entity.getX()).toBeCloseTo(60, 10);
        expect(entity.getY()).toBeCloseTo(-120, 10);
    });

    test('오브젝트 위치로 0초 동안 이동하면 바로 옮긴다', () => {
        const entity = createEntity();
        Entry.stage.mouseCoordinate = { x: 8, y: 9 };

        expect(run('locate_object_time', entity, { VALUE: 0 }, { TARGET: 'mouse' })).toBe(NEXT);
        expect(position(entity)).toEqual({ x: 8, y: 9 });
    });

    test.failing('오브젝트 위치로 음수 시간 동안 이동해도 끝난다', () => {
        // 다른 시간 블록과 달리 프레임 수를 1 이상으로 맞추지 않아서, 지금은 프레임 수가
        // 음수에서 계속 줄어 끝나지 않고 반대 방향으로 끝없이 움직인다.
        const entity = createEntity();
        Entry.stage.mouseCoordinate = { x: 8, y: 9 };

        runToEnd('locate_object_time', entity, { VALUE: -1 }, { TARGET: 'mouse' });
        expect(position(entity)).toEqual({ x: 8, y: 9 });
    });

    test.failing('시간이 숫자가 아니어도 끝난다', () => {
        // Number('사과') 가 NaN 이라 프레임 수도 NaN 이 되어 지금은 끝나지 않고 좌표도 NaN 이 된다.
        const entity = createEntity();

        runToEnd('move_xy_time', entity, { VALUE1: '사과', VALUE2: 5, VALUE3: 7 });
        expect(position(entity)).toEqual({ x: 5, y: 7 });
    });
});

describe('방향과 회전', () => {
    test('회전 각도·이동 방향을 더하거나 정한다. 0~360 으로 맞춘다', () => {
        const entity = createEntity({ direction: 90, rotation: 0 });

        run('rotate_relative', entity, { VALUE: 400 });
        expect(entity.getRotation()).toBe(40);

        run('rotate_absolute', entity, { VALUE: -90 });
        expect(entity.getRotation()).toBe(270);

        run('direction_relative', entity, { VALUE: 300 });
        expect(entity.getDirection()).toBe(30);

        run('direction_absolute', entity, { VALUE: '720' });
        expect(entity.getDirection()).toBe(0);
    });

    test('회전하지 않는 오브젝트는 회전 각도가 늘 0이다', () => {
        const entity = createEntity({ rotateMethod: 'none' });

        run('rotate_absolute', entity, { VALUE: 45 });

        expect(entity.getRotation()).toBe(0);
    });

    test('시간 동안 회전하고 끝나면 정확히 그 각도만큼 돌아 있다', () => {
        const entity = createEntity({ rotation: 10 });

        const frames = runToEnd('rotate_by_time', entity, { VALUE: 1, ANGLE: 90 });

        expect(frames).toBe(FPS);
        expect(entity.getRotation()).toBeCloseTo(100, 10);
    });

    test('시간 동안 이동 방향을 바꾸고 끝나면 정확히 그 각도만큼 바뀌어 있다', () => {
        const entity = createEntity({ direction: 90 });

        const frames = runToEnd('direction_relative_duration', entity, {
            DURATION: 0.5,
            AMOUNT: -45,
        });

        expect(frames).toBe(0.5 * FPS);
        expect(entity.getDirection()).toBeCloseTo(45, 10);
    });
});

describe('바라보기 (see_angle_object)', () => {
    const lookAt = (target, rotateMethod = 'none', entityOptions = {}) => {
        const entity = createEntity({ x: 0, y: 0, rotateMethod, ...entityOptions });
        Entry.stage.mouseCoordinate = target;
        run('see_angle_object', entity, {}, { VALUE: 'mouse' });
        return entity;
    };

    test.each([
        [{ x: 0, y: 10 }, 0],
        [{ x: 10, y: 0 }, 90],
        [{ x: 0, y: -10 }, 180],
        [{ x: -10, y: 0 }, 270],
        [{ x: 10, y: 10 }, 45],
    ])('%p 쪽을 보면 이동 방향이 %i도가 된다', (target, direction) => {
        expect(lookAt(target).getDirection()).toBeCloseTo(direction, 10);
    });

    test('자유 회전 오브젝트는 이동 방향 대신 회전 각도를 바꿔 그쪽을 본다', () => {
        const entity = lookAt({ x: 0, y: -10 }, 'free', { direction: 90, rotation: 0 });

        expect(entity.getDirection()).toBe(90);
        expect(entity.getRotation() + entity.getDirection()).toBeCloseTo(180, 10);
    });

    test('같은 위치를 보면 방향이 바뀌지 않는다', () => {
        expect(lookAt({ x: 0, y: 0 }, 'none', { direction: 123 }).getDirection()).toBe(123);
    });

    test.each([['free'], ['none']])(
        '자기 자신을 고르면 아무것도 하지 않는다 (회전 방식 %s)',
        (rotateMethod) => {
            const entity = createEntity({ direction: 123, rotation: 10, rotateMethod });
            Entry.container = { getEntity: () => createEntity({ x: 50, y: 50 }) };

            expect(run('see_angle_object', entity, {}, { VALUE: 'self-object' })).toBe(NEXT);
            expect(entity.getDirection()).toBe(123);
            expect(entity.getRotation()).toBe(10);
        }
    );
});

describe('벽에 튕기기 (bounce_wall)', () => {
    /** walls 에 적은 벽에만 닿은 것으로 본다. */
    function bounce(entity, walls) {
        Entry.stage.wall = { up: 'up', down: 'down', left: 'left', right: 'right' };
        global.ndgmr = { checkPixelCollision: (wall) => walls.includes(wall) };
        return run('bounce_wall', entity);
    }

    test('위쪽 벽에 닿으면 위아래 방향을 뒤집는다', () => {
        const entity = createEntity({ direction: 30, rotateMethod: 'none' });

        expect(bounce(entity, ['up'])).toBe(NEXT);
        expect(entity.getDirection()).toBe(150);
    });

    test('오른쪽 벽에 닿으면 좌우 방향을 뒤집는다', () => {
        const entity = createEntity({ direction: 60, rotateMethod: 'none' });

        bounce(entity, ['right']);

        expect(entity.getDirection()).toBe(300);
    });

    test('벽에 닿지 않으면 방향이 그대로다', () => {
        const entity = createEntity({ direction: 60, rotateMethod: 'none' });

        bounce(entity, []);

        expect(entity.getDirection()).toBe(60);
    });

    test('방금 튕긴 벽에 아직 닿아 있으면 다시 튕기지 않는다', () => {
        const entity = createEntity({ direction: 30, rotateMethod: 'none' });

        bounce(entity, ['up']);
        // 튕긴 뒤 방향이 150도라 아래쪽을 보지만, 위쪽 벽 기록이 남아 있어 그대로 둔다.
        entity.setDirection(30);
        bounce(entity, ['up']);

        expect(entity.getDirection()).toBe(30);
    });

    test('자유 회전 오브젝트는 회전 각도를 바꿔 튕긴다', () => {
        const entity = createEntity({ direction: 90, rotation: -60, rotateMethod: 'free' });

        bounce(entity, ['up']);

        expect(entity.getDirection()).toBe(90);
        expect((entity.getRotation() + entity.getDirection()) % 360).toBeCloseTo(150, 10);
    });
});
