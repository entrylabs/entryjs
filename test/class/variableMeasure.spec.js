/**
 * 변수 표시창 크기 계산(getRealWidth/getRealHeight)과 bpReplace 가 예전과 같은 값을 내는지 확인한다.
 *  - createjs Text 는 같은 동기 구간 안에서 입력이 같으면 측정을 한 번만 한다
 *  - 텍스트·글꼴이 바뀌거나 구간이 끝나면(마이크로태스크) 다시 잰다
 *  - createjs Text 가 아니면 예전 코드 그대로(인자 포함) 부른다
 *  - updateView 가 타이머를 걸지 않는다 (예전 throttle(wait 0) 은 동작은 같고 타이머만 걸었다)
 */

global.Entry = {
    assert: () => {},
    generateHash: () => 'hash',
    parseNumber: (v) => v,
    addEventListener: () => {},
};
global.EntryStatic = { colorSet: {} };

jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../src/graphicEngine/GEDragHelper', () => ({ GEDragHelper: { types: {} } }));
jest.mock('../../src/extensions/CloudVariable', () => ({ getInstance: () => ({}) }));

let measureCount = 0;
class FakeCreatejsText {
    constructor(text, font) {
        this.text = text;
        this.font = font;
        this.textAlign = 'left';
        this.textBaseline = 'alphabetic';
        this.lineHeight = 0;
        this.lineWidth = null;
        this.maxHeight = null;
    }
    // createjs Text 처럼 인자를 쓰지 않고 this.text 를 잰다. 글꼴에 따라 폭이 달라진다.
    getMeasuredWidth() {
        measureCount++;
        return String(this.text).length * (this.font === 'bold' ? 8.25 : 7.1);
    }
    getMeasuredHeight() {
        measureCount++;
        return String(this.text).split('\n').length * 13.4;
    }
}
global.createjs = { Text: FakeCreatejsText };

const Variable = require('../../src/class/variable/variable').default;

function makeVariable(textView) {
    const variable = new Variable({ name: '점수', value: 0 });
    variable.textView_ = textView;
    return variable;
}

// 바뀌기 전 코드와 같은 식
const expectedWidth = (variable) =>
    Math.ceil(
        variable.textView_.getMeasuredWidth(variable.name_) +
            variable.textView_.getMeasuredWidth(variable.getValue()) +
            40
    );
const expectedHeight = (variable) => Math.ceil(variable.textView_.getMeasuredHeight() + 12);

test('createjs Text: 예전 식과 같은 값을 내고, 같은 구간에서는 한 번만 잰다', async () => {
    const variable = makeVariable(new FakeCreatejsText('점수', 'normal'));
    for (const [text, font] of [
        ['점수', 'normal'],
        ['오브젝트:점수', 'normal'],
        ['오브젝트:점수', 'bold'],
        ['', 'normal'],
        ['a\nb', 'bold'],
    ]) {
        variable.textView_.text = text;
        variable.textView_.font = font;
        const width = expectedWidth(variable);
        const height = expectedHeight(variable);
        measureCount = 0;
        for (let i = 0; i < 100; i++) {
            expect(variable.getRealWidth()).toBe(width);
            expect(variable.getRealHeight()).toBe(height);
        }
        // 폭 한 번, 높이 한 번
        expect(measureCount).toBe(2);
    }
});

test('정렬·줄 폭이 바뀌거나 구간이 끝나면 다시 잰다', async () => {
    const variable = makeVariable(new FakeCreatejsText('점수', 'normal'));
    variable.getRealWidth();
    measureCount = 0;
    variable.textView_.textAlign = 'center';
    variable.getRealWidth();
    variable.textView_.lineWidth = 50;
    variable.getRealWidth();
    expect(measureCount).toBe(2);

    measureCount = 0;
    variable.getRealWidth();
    expect(measureCount).toBe(0);
    await Promise.resolve();
    variable.getRealWidth();
    expect(measureCount).toBe(1);
});

test('createjs Text 가 아니면 예전 코드 그대로 부른다', () => {
    const calls = [];
    const textView = {
        text: 'x',
        getMeasuredWidth(arg) {
            calls.push(arg);
            return 10;
        },
        getMeasuredHeight() {
            return 5;
        },
    };
    const variable = makeVariable(textView);
    variable.value_ = 42;
    expect(variable.getRealWidth()).toBe(60);
    expect(variable.getRealWidth()).toBe(60);
    expect(variable.getRealHeight()).toBe(17);
    expect(calls).toEqual(['점수', 42, '점수', 42]);
});

test('숨겨진 변수의 updateView 는 타이머를 걸지 않는다', () => {
    const variable = makeVariable(new FakeCreatejsText('점수', 'normal'));
    variable.view_ = {};
    variable.visible_ = false;
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');
    try {
        for (let i = 0; i < 10; i++) {
            variable.setValue(i);
        }
        expect(setTimeoutSpy).not.toHaveBeenCalled();
        expect(clearTimeoutSpy).not.toHaveBeenCalled();
        expect(variable.getValue()).toBe(9);
        expect(Entry.requestUpdate).toBe(true);
    } finally {
        setTimeoutSpy.mockRestore();
        clearTimeoutSpy.mockRestore();
    }
});
