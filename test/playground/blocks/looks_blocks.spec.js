/**
 * 생김새 블록(block_looks.js)의 실행 결과
 *
 * 블록 func 를 직접 부르고, 오브젝트는 실제 EntityObject 클래스의 메서드를 쓴다.
 * 생성자는 무대 그림을 만들므로 prototype 만 이어 받은 객체에 값을 채워 쓴다.
 * 그림을 다시 그리는 메서드(setImage, applyFilter, resetFilter)와 말풍선(Entry.Dialog)은
 * 스텁으로 두고, 블록이 무엇을 넘기는지만 확인한다.
 * 입력값 변환은 실제 Scope(src/playground/scope.js)와 같게 맞춘다.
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

jest.mock('../../../src/graphicEngine/GEHelper', () => ({
    GEHelper: { rotateWrite: 1, isWebGL: false },
}));
jest.mock('../../../src/graphicEngine/GEDragHelper', () => ({ GEDragHelper: {} }));
jest.mock('../../../src/class/DataTable', () => ({}));
jest.mock('../../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../../src/util/utils');

// 블록 정의가 참조하는 파라미터 컨버터. 실제로는 block_entry.js 가 채운다.
Entry.block = { converters: anyValue };

const blocks = require('../../../src/playground/blocks/block_looks').getBlocks();
const { default: EntityObject } = require('../../../src/class/entity');

const NEXT = 'next';

/** 가로·세로 100 인 오브젝트를 만든다. 크기는 (가로 + 세로) / 2 로 센다. */
function createEntity({ width = 100, height = 100, scaleX = 1, scaleY = 1 } = {}) {
    const entity = Object.create(EntityObject.prototype);
    return Object.assign(entity, {
        type: 'sprite',
        width,
        height,
        scaleX,
        scaleY,
        scaleOriginX: scaleX,
        scaleOriginY: scaleY,
        visible: true,
        object: {},
        isClone: true,
        effect: { hsv: 0, brightness: 0, alpha: 1 },
        parent: { updateCoordinateView() {} },
        updateDialog() {},
        applyFilter: jest.fn(),
        resetFilter: jest.fn(),
        setImage: jest.fn(),
    });
}

/** Entry.Scope 를 대신하는 최소 스텁. values 는 입력칸 값, fields 는 드롭다운 값이다. */
function createScript(values = {}, fields = {}) {
    return {
        getField: (key) => fields[key],
        getStringField: (key) => String(fields[key]),
        getValue: (key) => (key in values ? values[key] : fields[key]),
        getValues: (keys) => keys.map((key) => values[key]),
        getStringValue: (key) => String(values[key]),
        getNumberValue: (key) => parseFloat(values[key]) || 0,
        callReturn: () => NEXT,
    };
}

function run(type, entity, values, fields) {
    const script = createScript(values, fields);
    return blocks[type].func.call(script, entity, script);
}

beforeEach(() => {
    // 실행 중이 아니면 setScaleX 가 원래 크기(scaleOrigin)까지 바꾸므로 실행 중으로 둔다.
    Entry.engine = { isState: (state) => state === 'run' };
});

describe('보이기·숨기기', () => {
    test('모양을 숨기고 다시 보인다', () => {
        const entity = createEntity();

        expect(run('hide', entity)).toBe(NEXT);
        expect(entity.getVisible()).toBe(false);
        expect(entity.object.visible).toBe(false);

        run('show', entity);
        expect(entity.getVisible()).toBe(true);
    });
});

describe('말하기', () => {
    let dialogs;

    beforeEach(() => {
        dialogs = [];
        Entry.Dialog = function (entity, message, mode) {
            dialogs.push({ message, mode });
            entity.dialog = { remove: jest.fn(), object: {} };
        };
    });

    const say = (value, mode = 'speak') =>
        run('dialog', createEntity(), { VALUE: value }, { OPTION: mode }) && dialogs[0];

    test('말풍선에 값을 글자로 띄우고 바로 다음 블록으로 넘어간다', () => {
        expect(say('안녕')).toEqual({ message: '안녕', mode: 'speak' });
        dialogs = [];
        expect(say(10, 'think')).toEqual({ message: '10', mode: 'think' });
    });

    test('빈 글자는 공백 4칸으로, 참·거짓은 True·False 로 띄운다', () => {
        expect(say('').message).toBe('    ');
        dialogs = [];
        expect(say(true).message).toBe('True');
        dialogs = [];
        expect(say(false).message).toBe('False');
    });

    test('소수는 셋째 자리까지 반올림해 띄운다', () => {
        expect(say(1 / 3).message).toBe(0.333);
        dialogs = [];
        expect(say('2.71828').message).toBe(2.718);
    });

    test('정한 시간 동안 말하고, 시간이 지나면 말풍선을 지우고 넘어간다', () => {
        const entity = createEntity();
        let stopDialog;
        let delay;
        Entry.engine.setTimeout = (callback, ms) => {
            stopDialog = callback;
            delay = ms;
            return 1;
        };
        const script = createScript({ SECOND: '2', VALUE: '안녕' }, { OPTION: 'speak' });

        expect(blocks.dialog_time.func(entity, script)).toBe(script);
        expect(dialogs).toEqual([{ message: '안녕', mode: 'speak' }]);
        expect(delay).toBe(2000);
        expect(blocks.dialog_time.func(entity, script)).toBe(script);

        stopDialog();

        expect(blocks.dialog_time.func(entity, script)).toBe(NEXT);
        expect(entity.dialog.remove).toHaveBeenCalledTimes(1);
        expect(dialogs).toHaveLength(1);
    });

    test('시간 동안 말하기도 빈 글자·참거짓·소수를 같은 규칙으로 띄운다', () => {
        Entry.engine.setTimeout = () => 0;
        const sayFor = (value) => {
            const script = createScript({ SECOND: 1, VALUE: value }, { OPTION: 'speak' });
            blocks.dialog_time.func(createEntity(), script);
            return dialogs.pop().message;
        };

        expect(sayFor('')).toBe('    ');
        expect(sayFor(false)).toBe('False');
        expect(sayFor('2.71828')).toBe(2.718);
    });

    test('말하기 지우기는 시간 동안 말하기를 끝내고 말풍선을 지운다', () => {
        const entity = createEntity();
        let stopDialog;
        Entry.engine.setTimeout = (callback) => {
            stopDialog = callback;
            return 0;
        };
        const script = createScript({ SECOND: 10, VALUE: '안녕' }, { OPTION: 'speak' });
        blocks.dialog_time.func(entity, script);
        const dialog = entity.dialog;

        expect(run('remove_dialog', entity)).toBe(NEXT);
        expect(dialog.remove).toHaveBeenCalledTimes(1);
        // 기다리던 말하기 블록도 다음 실행에 넘어간다.
        expect(blocks.dialog_time.func(entity, script)).toBe(NEXT);
        expect(stopDialog).toBeDefined();
    });
});

describe('모양 바꾸기', () => {
    test('고른 모양으로 바꾼다', () => {
        const entity = createEntity();
        const picture = { id: 'p2' };
        entity.parent.getPicture = jest.fn(() => picture);

        expect(run('change_to_some_shape', entity, { VALUE: 'p2' })).toBe(NEXT);
        expect(entity.parent.getPicture).toHaveBeenCalledWith('p2');
        expect(entity.setImage).toHaveBeenCalledWith(picture);
    });

    test.each([
        ['next', 'getNextPicture'],
        ['prev', 'getPrevPicture'],
    ])('%s 모양으로 바꾼다', (direction, method) => {
        const entity = createEntity();
        entity.picture = { id: 'p1' };
        const picture = { id: 'p-other' };
        entity.parent.getNextPicture = jest.fn(() => picture);
        entity.parent.getPrevPicture = jest.fn(() => picture);

        run('change_to_next_shape', entity, {}, { DRIECTION: direction });

        expect(entity.parent[method]).toHaveBeenCalledWith('p1');
        expect(entity.setImage).toHaveBeenCalledWith(picture);
    });
});

describe('효과', () => {
    test('색깔·밝기 효과는 더하거나 정한다', () => {
        const entity = createEntity();

        run('add_effect_amount', entity, { VALUE: 30 }, { EFFECT: 'color' });
        run('add_effect_amount', entity, { VALUE: 30 }, { EFFECT: 'color' });
        expect(entity.effect.hsv).toBe(60);

        run('change_effect_amount', entity, { VALUE: -20 }, { EFFECT: 'brightness' });
        expect(entity.effect.brightness).toBe(-20);
        run('add_effect_amount', entity, { VALUE: '5' }, { EFFECT: 'brightness' });
        expect(entity.effect.brightness).toBe(-15);
    });

    test('투명도는 % 로 받아 불투명도(alpha)로 바꾼다', () => {
        const entity = createEntity();

        run('change_effect_amount', entity, { VALUE: 40 }, { EFFECT: 'transparency' });
        expect(entity.effect.alpha).toBeCloseTo(0.6, 10);

        run('add_effect_amount', entity, { VALUE: 10 }, { EFFECT: 'transparency' });
        expect(entity.effect.alpha).toBeCloseTo(0.5, 10);
    });

    test.each([['add_effect_amount'], ['change_effect_amount']])(
        '%s 는 바꾼 효과만 다시 그리도록 이름을 넘긴다',
        (type) => {
            const entity = createEntity();

            run(type, entity, { VALUE: 1 }, { EFFECT: 'color' });
            run(type, entity, { VALUE: 1 }, { EFFECT: 'brightness' });
            run(type, entity, { VALUE: 1 }, { EFFECT: 'transparency' });

            expect(entity.applyFilter.mock.calls).toEqual([
                [true, ['hsv']],
                [true, ['brightness']],
                [true, ['alpha']],
            ]);
        }
    );

    test('효과 모두 지우기는 효과를 처음으로 되돌린다', () => {
        const entity = createEntity();

        expect(run('erase_all_effects', entity)).toBe(NEXT);
        expect(entity.resetFilter).toHaveBeenCalledTimes(1);
    });
});

describe('크기', () => {
    test('크기를 더하거나 정한다', () => {
        const entity = createEntity();

        run('change_scale_size', entity, { VALUE: 50 });
        expect(entity.getSize()).toBeCloseTo(150, 10);

        run('set_scale_size', entity, { VALUE: '80' });
        expect(entity.getSize()).toBeCloseTo(80, 10);
        expect(entity.getScaleX()).toBeCloseTo(0.8, 10);
        expect(entity.getScaleY()).toBeCloseTo(0.8, 10);
    });

    test('크기는 1보다 작아지지 않는다', () => {
        const entity = createEntity();

        run('set_scale_size', entity, { VALUE: 0 });
        expect(entity.getSize()).toBeCloseTo(1, 10);

        run('change_scale_size', entity, { VALUE: -50 });
        expect(entity.getSize()).toBeCloseTo(1, 10);
    });

    test('가로나 세로만 늘린다', () => {
        const entity = createEntity();

        run('stretch_scale_size', entity, { VALUE: 50 }, { DIMENSION: 'WIDTH' });
        expect(entity.getScaleX()).toBeCloseTo(1.5, 10);
        expect(entity.getScaleY()).toBe(1);

        const other = createEntity();
        run('stretch_scale_size', other, { VALUE: -50 }, { DIMENSION: 'HEIGHT' });
        expect(other.getScaleX()).toBe(1);
        expect(other.getScaleY()).toBeCloseTo(0.5, 10);
    });

    test('크기를 처음으로 되돌린다', () => {
        const entity = createEntity({ scaleX: 2, scaleY: 0.5 });
        entity.setScaleX(3);
        entity.setScaleY(3);

        expect(run('reset_scale_size', entity)).toBe(NEXT);
        expect(entity.getScaleX()).toBe(2);
        expect(entity.getScaleY()).toBe(0.5);
    });
});

describe('뒤집기', () => {
    test('상하 뒤집기는 세로 배율의 부호를, 좌우 뒤집기는 가로 배율의 부호를 바꾼다', () => {
        const entity = createEntity();

        run('flip_x', entity);
        expect([entity.getScaleX(), entity.getScaleY()]).toEqual([1, -1]);

        run('flip_y', entity);
        expect([entity.getScaleX(), entity.getScaleY()]).toEqual([-1, -1]);

        run('flip_x', entity);
        expect([entity.getScaleX(), entity.getScaleY()]).toEqual([-1, 1]);
    });

    test('뒤집어도 크기는 그대로이고, 크기를 바꿔도 뒤집힌 채로 있다', () => {
        const entity = createEntity();

        run('flip_y', entity);
        expect(entity.getSize()).toBeCloseTo(100, 10);

        run('set_scale_size', entity, { VALUE: 200 });
        expect(entity.getScaleX()).toBeCloseTo(-2, 10);
        expect(entity.getScaleY()).toBeCloseTo(2, 10);
    });
});

describe('순서 바꾸기 (change_object_index)', () => {
    /** 무대에 오브젝트 count 개가 쌓여 있고 entity 가 index 번째에 있다. 붓·도장 그림은 없다. */
    function arrange(index, count = 4) {
        const children = Array.from({ length: count }, () => ({ entity: { stamps: [] } }));
        const entity = createEntity();
        Object.assign(entity, { shapes: [], paintShapes: [], stamps: [] });
        children[index] = entity.object;
        entity.object.entity = entity;
        Entry.stage = {
            selectedObjectContainer: {
                children,
                getChildIndex: (object) => children.indexOf(object),
                getChildAt: (i) => children[i],
            },
            setEntityIndex: jest.fn(),
        };
        return entity;
    }

    const moveTo = (index, location) => {
        const entity = arrange(index);
        expect(run('change_object_index', entity, {}, { LOCATION: location })).toBe(NEXT);
        return Entry.stage.setEntityIndex.mock.calls[0][1];
    };

    test('맨 앞·맨 뒤로 보낸다', () => {
        expect(moveTo(1, 'FRONT')).toBe(3);
        expect(moveTo(2, 'BACK')).toBe(0);
    });

    test('한 칸 앞·한 칸 뒤로 보낸다', () => {
        expect(moveTo(1, 'FORWARD')).toBe(2);
        expect(moveTo(2, 'BACKWARD')).toBe(1);
    });

    test('이미 맨 앞이나 맨 뒤면 그 자리에 둔다', () => {
        expect(moveTo(3, 'FORWARD')).toBe(3);
        expect(moveTo(0, 'BACKWARD')).toBe(0);
    });
});
