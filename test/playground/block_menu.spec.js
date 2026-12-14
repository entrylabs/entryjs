/**
 * BlockMenu 의 카테고리 목록 화면·카테고리 블록 코드 메서드
 *
 * 이 메서드들은 block_menu/ 의 category_view.ts, category_code.ts 에 나뉘어 있고
 * block_menu.ts 가 prototype 에 붙인다. 클래스 안에 있을 때와 같은 속성으로 붙는지, 붙인 뒤에도
 * 인스턴스에서 this 로 서로를 부르며 동작하는지 확인한다.
 *
 * 생성자는 SVG 와 카테고리 화면을 만들어 jsdom 에서 부를 수 없으므로 prototype 으로 인스턴스를 만든다.
 */

global.Entry = {};
global.EntryStatic = {};
global.$ = require('jquery');

const { default: BlockMenu } = require('../../src/playground/block_menu');

const movedMethods = [
    'setMenu',
    'selectMenu',
    'banCategory',
    'unbanCategory',
    'makeScrollIndicator',
    '_convertSelector',
    '_generateCategoryView',
    '_generateCategoryElement',
    'addCategoryData',
    'banClass',
    'unbanClass',
    'checkBanClass',
    'checkCategory',
    '_generateHwCode',
    'shouldGenerateHwCode',
    'getThreadByBlockKey',
    '_buildCategoryCodes',
    'changeTypeThreadByBlockKey',
    '_generateCategoryCodes',
    '_generateCategoryCode',
    '_isNotVisible',
    '_getSortedBlocks',
    '_registerThreadsMap',
    '_deleteThreadsMap',
    '_createThread',
    '_getCategoryBlocks',
];

function createBlockMenu(props) {
    return Object.assign(Object.create(BlockMenu.prototype), props);
}

function threadOf(type) {
    const block = { type };
    return { getFirstBlock: () => block };
}

describe('메서드를 붙이는 방식', () => {
    test.each(movedMethods)('%s 는 열거되지 않는 prototype 메서드로 붙는다', (name) => {
        const descriptor = Object.getOwnPropertyDescriptor(BlockMenu.prototype, name);
        expect(typeof descriptor.value).toBe('function');
        expect(descriptor).toMatchObject({
            writable: true,
            configurable: true,
            enumerable: false,
        });
    });

    test('prototype 에는 열거되는 속성이 없다', () => {
        expect(Object.keys(BlockMenu.prototype)).toEqual([]);
    });

    test('Entry.BlockMenu 와 export default 는 같은 클래스다', () => {
        expect(Entry.BlockMenu).toBe(BlockMenu);
    });
});

describe('보일 블록 고르기', () => {
    test('isNotFor 의 클래스가 모두 금지되면 감추고, 하나라도 풀리면 보인다', () => {
        const menu = createBlockMenu({ _bannedClass: [], align: jest.fn() });

        menu.banClass('functionEdit');
        menu.banClass('useLocalVariables', true);
        expect(menu.align).toHaveBeenCalledTimes(1);
        expect(menu.checkBanClass({ isNotFor: ['functionEdit', 'useLocalVariables'] })).toBe(true);

        menu.unbanClass('useLocalVariables', true);
        expect(menu.checkBanClass({ isNotFor: ['functionEdit', 'useLocalVariables'] })).toBe(false);
        expect(menu.checkBanClass({})).toBe(false);
    });

    test('고른 카테고리의 블록과 금지되지 않은 블록만 보이는 쪽으로 나눈다', () => {
        Entry.block = {
            move: { isFor: ['category_moving'] },
            say: { isFor: ['category_looks'] },
            hidden: { isFor: ['category_moving'], isNotFor: ['checker'] },
        };
        const threads = ['move', 'say', 'hidden'].map(threadOf);
        const menu = createBlockMenu({
            _bannedClass: ['checker'],
            _categoryData: [],
            _selectDynamic: false,
            lastSelector: 'moving',
            code: { getThreads: () => threads },
        });

        const [visibles, inVisibles] = menu._getSortedBlocks();

        expect(visibles.map(({ type }) => type)).toEqual(['move']);
        expect(inVisibles.map(({ type }) => type)).toEqual(['say', 'hidden']);
    });
});

describe('카테고리 블록 코드', () => {
    test('def 가 있는 블록은 def 로, 없는 블록은 type 만으로 스레드 데이터를 만든다', () => {
        Entry.block = {
            plain: {},
            withDefs: {
                def: { type: 'withDefs' },
                defs: [
                    { type: 'withDefs', params: [1] },
                    { type: 'withDefs', params: [2] },
                ],
            },
        };
        const menu = createBlockMenu({});

        expect(menu._buildCategoryCodes(['plain', 'withDefs'], 'moving')).toEqual([
            [{ type: 'plain', category: 'moving' }],
            [{ type: 'withDefs', params: [1], category: 'moving' }],
            [{ type: 'withDefs', params: [2], category: 'moving' }],
        ]);
    });

    test('만든 스레드를 블록 이름으로 찾을 수 있게 기억한다', () => {
        const thread = threadOf('move');
        const menu = createBlockMenu({
            _threadsMap: {},
            code: { createThread: jest.fn(() => thread) },
        });

        expect(menu._createThread([{ type: 'move' }])).toBe(thread);
        expect(menu.getThreadByBlockKey('move')).toBe(thread);

        menu._deleteThreadsMap(thread);
        expect(menu.getThreadByBlockKey('move')).toBeUndefined();
    });
});

describe('카테고리 목록', () => {
    test('번호로 고르면 숨긴 카테고리를 건너뛰고 센다', () => {
        const elem = (hidden) => ({ hasClass: (name) => hidden && name === 'entryRemove' });
        Entry.Utils = { isNumber: (value) => typeof value === 'number' };
        const menu = createBlockMenu({
            _categories: ['start', 'moving', 'looks'],
            _categoryElems: { start: elem(false), moving: elem(true), looks: elem(false) },
        });

        expect(menu._convertSelector(0)).toBe('start');
        expect(menu._convertSelector(1)).toBe('looks');
        expect(menu._convertSelector('moving')).toBe('moving');
    });

});

describe('Ctrl+숫자 단축키', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        Entry.type = 'workspace';
        // 숫자 키는 키 코드(1 → 49)로 바뀌어 들어온다.
        Entry.Utils = { inputToKeycode: (e) => e.keyCode };
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    function press(keyCode, ctrlKey = true) {
        const menu = createBlockMenu({ _cancelDynamic: jest.fn(), _dSelectMenu: jest.fn() });
        const e = { keyCode, ctrlKey, preventDefault: jest.fn() };
        menu._captureKeyEvent(e);
        jest.runAllTimers();
        return { menu, e };
    }

    // 4.0.24 와 같게 키 코드를 그대로 넘긴다(카테고리 번호가 아니라 바뀌지 않는다).
    test.each([49, 51, 57])('키 코드 %i 는 그대로 넘긴다', (keyCode) => {
        const { menu, e } = press(keyCode);

        expect(e.preventDefault).toHaveBeenCalled();
        expect(menu._cancelDynamic).toHaveBeenCalledWith(true);
        expect(menu._dSelectMenu).toHaveBeenCalledWith(keyCode, true);
    });

    test('Ctrl 없이 누르거나 0 을 누르면 고르지 않는다', () => {
        expect(press(49, false).menu._dSelectMenu).not.toHaveBeenCalled();
        expect(press(48).menu._dSelectMenu).not.toHaveBeenCalled();
    });
});
