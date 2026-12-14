/**
 * Comment 의 화면·마우스 조작 메서드
 *
 * 이 메서드들은 comment/ 의 render.js, drag.js, text_area.js, connect.js 에 나뉘어 있고
 * comment.js 가 prototype 에 붙인다. 클래스 안에 있을 때와 같은 속성으로 붙는지, 붙인 뒤에도
 * 인스턴스에서 this 로 서로를 부르며 동작하는지 확인한다.
 *
 * 블록에 붙지 않고 board 도 없이 만들면 생성자가 SVG 를 그리지 않으므로 jsdom 에서도 만들 수 있다.
 */

global.Entry = {};
global._ = require('lodash');
require('../../src/util/static');
require('../../src/core/model');

Object.assign(Entry, {
    Block: function Block() {},
    Utils: { generateId: () => 'comment-id' },
});
Entry.Block.DELETABLE_TRUE = 1;

require('../../src/playground/comment');

const movedMethods = [
    'startRender',
    'setFrame',
    'setPosition',
    'updateOpacity',
    'toggleContent',
    'setValue',
    'setDragInstance',
    'bindDomEvent',
    'removeDomEvent',
    'getMouseMoveDiff',
    'mouseDown',
    'rightClick',
    'mouseMove',
    'mouseUp',
    'removeMoveSetting',
    'addControl',
    'removeControl',
    'resizeMouseDown',
    'resizeMouseMove',
    'resizeMouseUp',
    'toggleMouseDown',
    'toggleMouseUp',
    'renderTextArea',
    'bindDomEventTextArea',
    'destroyTextArea',
    'getBlocksInThreads',
    'generateCommentableBlocks',
    'checkConnectableBlock',
    'removeSelected',
    'isOnConnectableBlock',
];

/** 끌어 놓을 자리에 있는 블록. 실제 Entry.Block 인스턴스라 instanceof 검사를 통과한다. */
function createBlock(id, coordinate) {
    const block = new Entry.Block();
    Object.assign(block, {
        id,
        comment: null,
        statements: null,
        isCommentable: () => true,
        view: {
            width: 100,
            height: 30,
            getAbsoluteCoordinate: () => coordinate,
            removeSelected: jest.fn(),
        },
    });
    return block;
}

describe('메서드를 붙이는 방식', () => {
    test.each(movedMethods)('%s 는 열거되지 않는 prototype 메서드로 붙는다', (name) => {
        const descriptor = Object.getOwnPropertyDescriptor(Entry.Comment.prototype, name);
        expect(typeof descriptor.value).toBe('function');
        expect(descriptor).toMatchObject({
            writable: true,
            configurable: true,
            enumerable: false,
        });
    });

    test('prototype 에는 열거되는 속성이 없다', () => {
        expect(Object.keys(Entry.Comment.prototype)).toEqual([]);
    });
});

describe('붙일 블록 찾기', () => {
    test('끌고 있는 위치 아래의 블록을 고르고, 벗어나면 고른 것을 푼다', () => {
        const block = createBlock('b1', { scaleX: 0, scaleY: 0 });
        const thread = { getBlocks: () => [block] };
        const board = { setSelectedBlock: jest.fn() };
        const comment = new Entry.Comment({ x: 0, y: 0 });
        Object.defineProperty(comment, 'code', {
            value: { getThreads: () => [thread], findById: () => block },
        });
        Object.defineProperty(comment, 'board', { value: board });

        comment.generateCommentableBlocks();
        expect(comment.connectableBlocks).toEqual([{ id: 'b1', x1: 0, y1: 0, x2: 100, y2: 30 }]);

        comment.set({ moveX: 10, moveY: 10 });
        comment.checkConnectableBlock();
        expect(comment.connectableBlockView).toBe(block.view);
        expect(board.setSelectedBlock).toHaveBeenCalledWith(block.view);

        comment.set({ moveX: 200, moveY: 200 });
        comment.checkConnectableBlock();
        expect(comment.connectableBlockView).toBeNull();
        expect(block.view.removeSelected).toHaveBeenCalled();
    });
});

describe('이벤트 붙이기와 떼기', () => {
    const targets = ['_contentGroup', '_title', '_titleGroup', '_resizeArea', '_toggleArea'];

    function createControlledComment() {
        const comment = new Entry.Comment({});
        targets.forEach((name) => {
            comment[name] = document.createElement('div');
        });
        comment.mouseDown = jest.fn();
        comment.resizeMouseDown = jest.fn();
        comment.toggleMouseDown = jest.fn();
        return comment;
    }

    function pressAll(comment, type) {
        targets.forEach((name) => comment[name].dispatchEvent(new Event(type)));
    }

    function handlerCalls(comment) {
        return (
            comment.mouseDown.mock.calls.length +
            comment.resizeMouseDown.mock.calls.length +
            comment.toggleMouseDown.mock.calls.length
        );
    }

    test.each(['mousedown', 'touchstart'])(
        'addControl 이 붙인 %s 리스너를 removeControl 이 모두 뗀다',
        (type) => {
            const comment = createControlledComment();
            comment.addControl();
            pressAll(comment, type);
            expect(handlerCalls(comment)).toBe(targets.length);

            comment.removeControl();
            pressAll(comment, type);
            expect(handlerCalls(comment)).toBe(targets.length);
        }
    );
});

describe('화면 그리기', () => {
    test('setValue 는 본문과 제목에 같은 글을 쓴다', () => {
        const comment = new Entry.Comment({ value: '메모' });
        comment._textPath = {};
        comment._titleTextPath = {};

        comment.setValue();

        expect(comment._textPath.textContent).toBe('메모');
        expect(comment._titleTextPath.textContent).toBe('메모');
    });
});
