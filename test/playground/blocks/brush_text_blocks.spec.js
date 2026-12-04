/**
 * 붓 블록(block_brush.js)과 글상자 블록(block_text.js)의 실행 결과
 *
 * 블록 func 를 직접 부른다. 붓은 실제 Entry.setBasicBrush·setBasicPaint 로 만들고,
 * 그 안에서 만드는 그리기 객체만 호출을 기록하는 가짜로 바꾼다.
 * 무대 좌표는 위쪽이 y+ 이고 그리기 좌표는 아래쪽이 y+ 라서 붓에는 y 를 뒤집어 넘긴다.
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

/** 그리기 객체(붓·채우기)의 호출을 [메서드 이름, ...인자] 로 기록한다. */
function mockCreatePen() {
    const pen = { calls: [] };
    [
        'setStrokeStyle',
        'beginStroke',
        'endStroke',
        'beginFill',
        'endFill',
        'moveTo',
        'lineTo',
    ].forEach((name) => {
        pen[name] = (...args) => pen.calls.push([name, ...args]);
    });
    return pen;
}

jest.mock('../../../src/graphicEngine/GEHelper', () => ({
    GEHelper: {
        isWebGL: false,
        brushHelper: {
            newBrush: () => mockCreatePen(),
            newPaint: () => mockCreatePen(),
            newShape: (pen) => ({ pen }),
        },
    },
}));
jest.mock('../../../src/graphicEngine/GEDragHelper', () => ({ GEDragHelper: {} }));
jest.mock('../../../src/class/DataTable', () => ({}));
jest.mock('../../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../../src/util/utils');

// 블록 정의가 참조하는 파라미터 컨버터. 실제로는 block_entry.js 가 채운다.
Entry.block = { converters: anyValue };

const blocks = {
    ...require('../../../src/playground/blocks/block_brush').getBlocks(),
    ...require('../../../src/playground/blocks/block_text').getBlocks(),
};

const NEXT = 'next';

/** Entry.Scope 를 대신하는 최소 스텁. values 는 입력칸 값, fields 는 드롭다운 값이다. */
function createScript(values = {}, fields = {}) {
    return {
        getField: (key) => fields[key],
        getStringValue: (key) => String(values[key]),
        getNumberValue: (key) => parseFloat(values[key]) || 0,
        callReturn: () => NEXT,
    };
}

function run(type, entity, values, fields) {
    const script = createScript(values, fields);
    return blocks[type].func.call(script, entity, script);
}

/** 무대의 (x, y) 에 있는 오브젝트. 붓·채우기는 아직 없다. */
function createSprite(x = 10, y = 20) {
    return {
        x,
        y,
        getX() {
            return this.x;
        },
        getY() {
            return this.y;
        },
        object: {},
        shapes: [],
        paintShapes: [],
    };
}

/** 그리기 객체의 마지막 호출 가운데 name 인 것 */
const lastCall = (pen, name) => pen.calls.filter(([method]) => method === name).pop();

beforeEach(() => {
    Entry.stage = {
        selectedObjectContainer: { addChildAt() {}, getChildIndex: () => 0 },
    };
});

describe('그리기 시작·멈추기', () => {
    test('그리기 시작하기는 기본 붓(빨간색, 굵기 1)을 만들고 지금 위치에서 시작한다', () => {
        const sprite = createSprite(10, 20);

        expect(run('start_drawing', sprite)).toBe(NEXT);

        expect(sprite.brush.stop).toBeFalsy();
        expect(sprite.brush.thickness).toBe(1);
        expect(sprite.brush.rgb).toEqual({ r: 255, g: 0, b: 0 });
        expect(sprite.brush.opacity).toBe(0);
        expect(sprite.shapes).toHaveLength(1);
        expect(lastCall(sprite.brush, 'moveTo')).toEqual(['moveTo', 10, -20]);
    });

    test('그리기 멈추기 뒤에 다시 시작하면 같은 붓으로 이어서 그린다', () => {
        const sprite = createSprite();
        run('start_drawing', sprite);
        const brush = sprite.brush;

        run('stop_drawing', sprite);
        expect(brush.stop).toBe(true);

        sprite.x = 50;
        run('start_drawing', sprite);
        expect(sprite.brush).toBe(brush);
        expect(brush.stop).toBe(false);
        expect(lastCall(brush, 'moveTo')).toEqual(['moveTo', 50, -20]);
    });

    test('붓이 없을 때 그리기 멈추기는 아무것도 하지 않는다', () => {
        const sprite = createSprite();

        expect(run('stop_drawing', sprite)).toBe(NEXT);
        expect(sprite.brush).toBeUndefined();
    });

    test('채우기 시작하기는 기본 채우기를 만들고, 멈추면 채운 모양을 닫는다', () => {
        const sprite = createSprite(-5, 7);

        run('start_fill', sprite);
        const paint = sprite.paint;
        expect(paint.stop).toBeFalsy();
        expect(lastCall(paint, 'moveTo')).toEqual(['moveTo', -5, -7]);

        run('stop_fill', sprite);
        expect(paint.stop).toBe(true);
        expect(lastCall(paint, 'endFill')).toEqual(['endFill']);
    });

    test('채우기를 다시 시작하면 지금 색과 투명도로 채운다', () => {
        const sprite = createSprite();
        run('start_fill', sprite);
        run('set_fill_color', sprite, { VALUE: '#00ff00' });
        run('set_brush_tranparency', sprite, { VALUE: 25 });
        run('stop_fill', sprite);

        run('start_fill', sprite);

        expect(sprite.paint.stop).toBe(false);
        expect(lastCall(sprite.paint, 'beginFill')).toEqual(['beginFill', 'rgba(0,255,0,0.75)']);
    });
});

describe('붓 색·굵기·투명도', () => {
    test('붓 색을 정한다. 붓이 없으면 새로 만들되 그리기는 시작하지 않는다', () => {
        const sprite = createSprite();

        expect(run('set_color', sprite, { VALUE: '#0000ff' })).toBe(NEXT);

        expect(sprite.brush.stop).toBe(true);
        expect(sprite.brush.rgb).toEqual({ r: 0, g: 0, b: 255 });
        expect(lastCall(sprite.brush, 'beginStroke')).toEqual(['beginStroke', 'rgba(0,0,255,1)']);
    });

    test('그리는 중에 색을 바꾸면 같은 붓으로 선을 끊고 새 색으로 이어 그린다', () => {
        const sprite = createSprite(3, 4);
        run('start_drawing', sprite);
        const brush = sprite.brush;

        run('set_color', sprite, { VALUE: '#00ff00' });

        expect(sprite.brush).toBe(brush);
        expect(brush.stop).toBeFalsy();
        expect(brush.calls.slice(-3)).toEqual([
            ['endStroke'],
            ['beginStroke', 'rgba(0,255,0,1)'],
            ['moveTo', 3, -4],
        ]);
    });

    test('채우기 색을 정한다', () => {
        const sprite = createSprite();

        run('set_fill_color', sprite, { VALUE: '#123456' });

        expect(sprite.paint.stop).toBe(true);
        expect(sprite.paint.rgb).toEqual({ r: 0x12, g: 0x34, b: 0x56 });
        expect(lastCall(sprite.paint, 'beginFill')).toEqual(['beginFill', 'rgba(18,52,86,1)']);
    });

    test('무작위 색은 붓과 채우기에 따로 정한다', () => {
        const randoms = [0, 0.5, 0.999, 0.999, 0.5, 0];
        jest.spyOn(Math, 'random').mockImplementation(() => randoms.shift());
        const sprite = createSprite();

        run('set_random_color', sprite);
        jest.restoreAllMocks();

        expect(sprite.brush.rgb).toEqual({ r: 0, g: 128, b: 255 });
        expect(sprite.paint.rgb).toEqual({ r: 255, g: 128, b: 0 });
    });

    test('굵기를 더하거나 정한다. 더해서 1보다 작아지면 1로 맞춘다', () => {
        const sprite = createSprite();

        run('change_thickness', sprite, { VALUE: 4 });
        expect(sprite.brush.thickness).toBe(5);

        run('set_thickness', sprite, { VALUE: '10' });
        expect(sprite.brush.thickness).toBe(10);
        expect(lastCall(sprite.brush, 'setStrokeStyle')).toEqual(['setStrokeStyle', 10]);

        run('change_thickness', sprite, { VALUE: -100 });
        expect(sprite.brush.thickness).toBe(1);

        run('set_thickness', sprite, { VALUE: 3 });
        run('change_thickness', sprite, { VALUE: -3 });
        expect(sprite.brush.thickness).toBe(1);
    });

    test.failing('굵기를 정할 때도 1보다 작아지지 않는다', () => {
        // 굵기 바꾸기와 달리 굵기 정하기는 최솟값을 맞추지 않아 지금은 0 이나 음수가 그대로 들어간다.
        const sprite = createSprite();

        run('set_thickness', sprite, { VALUE: -5 });

        expect(sprite.brush.thickness).toBe(1);
    });

    test('투명도를 더하거나 정한다. 0~100 으로 맞추고 붓과 채우기에 함께 적용한다', () => {
        const sprite = createSprite();

        run('change_brush_transparency', sprite, { VALUE: 30 });
        expect([sprite.brush.opacity, sprite.paint.opacity]).toEqual([30, 30]);
        expect(lastCall(sprite.brush, 'beginStroke')).toEqual(['beginStroke', 'rgba(255,0,0,0.7)']);

        run('change_brush_transparency', sprite, { VALUE: 100 });
        expect([sprite.brush.opacity, sprite.paint.opacity]).toEqual([100, 100]);

        run('set_brush_tranparency', sprite, { VALUE: -20 });
        expect([sprite.brush.opacity, sprite.paint.opacity]).toEqual([0, 0]);
        expect(lastCall(sprite.paint, 'beginFill')).toEqual(['beginFill', 'rgba(255,0,0,1)']);
    });
});

describe('도장·지우기', () => {
    test('도장 찍기는 지금 모양을 무대에 남긴다', () => {
        const sprite = { addStamp: jest.fn() };

        expect(run('brush_stamp', sprite)).toBe(NEXT);
        expect(sprite.addStamp).toHaveBeenCalledTimes(1);
    });

    test('모든 붓 지우기는 붓·채우기·도장을 모두 지운다', () => {
        const sprite = { eraseBrush: jest.fn(), erasePaint: jest.fn(), removeStamps: jest.fn() };

        expect(run('brush_erase_all', sprite)).toBe(NEXT);
        expect(sprite.eraseBrush).toHaveBeenCalledTimes(1);
        expect(sprite.erasePaint).toHaveBeenCalledTimes(1);
        expect(sprite.removeStamps).toHaveBeenCalledTimes(1);
    });
});

describe('글상자', () => {
    function createTextBox(text = '') {
        return {
            type: 'textBox',
            text,
            getText() {
                return this.text;
            },
            setText(value) {
                this.text = value;
            },
            getFontSize: () => 20,
            setTextEffect: jest.fn(),
            setFontWithLog: jest.fn(),
            setColorWithLog: jest.fn(),
            setBGColourWithLog: jest.fn(),
        };
    }

    test('글을 쓰고, 뒤에 덧붙이고, 앞에 덧붙이고, 지운다', () => {
        const textBox = createTextBox('엔트리');

        run('text_append', textBox, { VALUE: '봇' });
        expect(textBox.getText()).toBe('엔트리봇');

        run('text_prepend', textBox, { VALUE: 1 });
        expect(textBox.getText()).toBe('1엔트리봇');

        expect(run('text_write', textBox, { VALUE: '안녕' })).toBe(NEXT);
        expect(textBox.getText()).toBe('안녕');

        run('text_flush', textBox);
        expect(textBox.getText()).toBe('');
    });

    test('글상자의 글을 읽는다. 줄바꿈은 공백으로 바꾼다', () => {
        const textBox = createTextBox('첫 줄\n둘째 줄');

        expect(run('text_read', textBox, {}, { VALUE: 'self' })).toBe('첫 줄 둘째 줄');
    });

    test('다른 글상자의 글도 읽고, 글이 없으면 빈 글자다', () => {
        const other = createTextBox(undefined);
        Entry.container = { getEntity: jest.fn(() => other) };

        expect(run('text_read', createTextBox(), {}, { VALUE: 'text2' })).toBe('');
        expect(Entry.container.getEntity).toHaveBeenCalledWith('text2');
    });

    test('글상자가 아닌 오브젝트가 자신의 글을 읽으면 오류를 낸다', () => {
        expect(() => run('text_read', { type: 'sprite' }, {}, { VALUE: 'self' })).toThrow(
            'textBox가 아닙니다.'
        );
    });

    test('글꼴은 지금 글자 크기를 유지한 채 바꾼다', () => {
        const textBox = createTextBox();

        run('text_change_font', textBox, {}, { FONT: 'Nanum Gothic' });

        expect(textBox.setFontWithLog).toHaveBeenCalledWith('20 Nanum Gothic', false);
    });

    test('글자 효과를 켜고 끈다', () => {
        const textBox = createTextBox();

        run('text_change_effect', textBox, {}, { EFFECT: 'underLine', MODE: 'on' });

        expect(textBox.setTextEffect).toHaveBeenCalledWith('underLine', 'on');
    });

    test('글자색·배경색은 # 이 없으면 붙여서 정한다', () => {
        const textBox = createTextBox();

        run('text_change_font_color', textBox, { VALUE: 'ff0000' });
        run('text_change_bg_color', textBox, { VALUE: '#00ff00' });

        expect(textBox.setColorWithLog).toHaveBeenCalledWith('#ff0000');
        expect(textBox.setBGColourWithLog).toHaveBeenCalledWith('#00ff00');
    });
});
