/**
 * Board 의 자석 계산·우클릭 메뉴·오브젝트 이름 표시 메서드
 *
 * 이 메서드들은 board/ 의 magnet.js, context_menu.js, object_title.js 에 나뉘어 있고
 * board.js 가 prototype 에 붙인다. 클래스 안에 있을 때와 같은 속성으로 붙는지, 붙인 뒤에도
 * 인스턴스에서 this 로 동작하는지 확인한다.
 *
 * 생성자는 SVG 화면과 스크롤러를 만들어 jsdom 에서 부를 수 없으므로 prototype 으로 인스턴스를 만든다.
 */

global.Entry = {};
require('../../src/playground/board');

const movedMethods = [
    'generateCodeMagnetMap',
    '_getCodeBlocks',
    '_getNextMagnets',
    '_getPreviousMagnets',
    '_getFieldMagnets',
    '_getFieldBlockMetaData',
    '_getOutputMagnets',
    '_getOutputMetaData',
    'getNearestMagnet',
    '_initContextOptions',
    'activateContextOption',
    'deActivateContextOption',
    '_rightClick',
    'handleVisibleComment',
    'updateObjectTitle',
    'clearObjectTitle',
    'clearObjectBlockCount',
];

function createBoard(props) {
    return Object.assign(Object.create(Entry.Board.prototype), props);
}

function blockAt(absX, width, zIndex) {
    return { view: { absX, width, zIndex } };
}

describe('메서드를 붙이는 방식', () => {
    test.each(movedMethods)('%s 는 열거되지 않는 prototype 메서드로 붙는다', (name) => {
        const descriptor = Object.getOwnPropertyDescriptor(Entry.Board.prototype, name);
        expect(typeof descriptor.value).toBe('function');
        expect(descriptor).toMatchObject({
            writable: true,
            configurable: true,
            enumerable: false,
        });
    });

    test('prototype 에는 열거되는 속성이 없다', () => {
        expect(Object.keys(Entry.Board.prototype)).toEqual([]);
    });
});

describe('getNearestMagnet', () => {
    test('높이 구간 안에서 x 가 걸치는 블록 중 zIndex 가 가장 큰 블록을 고른다', () => {
        const back = blockAt(0, 100, 1);
        const front = blockAt(10, 100, 5);
        const far = blockAt(500, 100, 9);
        const board = createBoard({
            scale: 1,
            _magnetMap: {
                next: [
                    { point: 0, endPoint: 10, blocks: [] },
                    { point: 20, endPoint: 40, blocks: [back, front, far] },
                ],
            },
        });

        expect(board.getNearestMagnet(50, 30, 'next')).toBe(front);
        expect(board.getNearestMagnet(50, 100, 'next')).toBeNull();
        expect(board.getNearestMagnet(50, 30, 'previous')).toBeUndefined();
    });
});

describe('우클릭 메뉴', () => {
    test('끈 항목은 빼고 켠 항목만 메뉴로 띄운다', () => {
        const show = jest.fn();
        Object.assign(Entry, {
            clipboard: null,
            Utils: { convertMouseEvent: (e) => e },
            ContextMenu: { show },
        });
        global.Lang = { Blocks: { hide_all_comment: '숨기기', show_all_comment: '보이기' } };
        const option = (text) => ({ activated: true, option: { text } });
        const board = createBoard({
            visible: true,
            isVisibleComment: true,
            code: { getThreads: () => [] },
            _contextOptions: [
                '붙여넣기',
                '정렬',
                '지우기',
                '내려받기',
                '메모 추가',
                '메모 숨기기',
            ].map(option),
        });

        board.deActivateContextOption(Entry.Board.OPTION_ALIGN);
        board._rightClick({ clientX: 1, clientY: 2 });

        const [options, , position] = show.mock.calls[0];
        expect(options.map(({ text }) => text)).toEqual([
            '붙여넣기',
            '지우기',
            '내려받기',
            '메모 추가',
            '숨기기',
        ]);
        expect(options[0].enable).toBe(false);
        expect(options[2].enable).toBe(false);
        expect(position).toEqual({ x: 1, y: 2 });
    });
});
