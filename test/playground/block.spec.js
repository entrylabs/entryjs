/**
 * Block 의 블록 찾기·명령·인자 메서드
 *
 * 이 메서드들은 block/ 의 navigation.js, commands.js, params.js 에 나뉘어 있고
 * block.js 가 prototype 에 붙인다. 클래스 안에 있을 때와 같은 속성으로 붙는지, 붙인 뒤에도
 * 인스턴스에서 this 로 서로를 부르며 동작하는지 확인한다.
 */

global.Entry = {};
global._ = require('lodash');

const { default: Block } = require('../../src/playground/block');

const movedMethods = [
    'getPrevBlock',
    'getNextBlock',
    'getFirstBlock',
    'getLastBlock',
    'getPrevOutputBlock',
    'getOutputBlock',
    'getTerminateOutputBlock',
    'getOutputBlockCount',
    'getBlockType',
    'indexOfStatements',
    'pointer',
    'targetPointer',
    'getDataByPointer',
    'getBlockList',
    'getFuncId',
    'getRootBlock',
    'doAdd',
    'doMove',
    'doInsert',
    'doDestroy',
    'doDestroyBelow',
    'copy',
    'copyToClipboard',
    'separate',
    'insert',
    'replace',
    'isSameParamWith',
    'paramsBackup',
    'destroyParamsBackup',
    'getDom',
    'getParam',
    'isParamBlockType',
];

function createBlock(props) {
    return Object.assign(Object.create(Block.prototype), props);
}

describe('메서드를 붙이는 방식', () => {
    test.each(movedMethods)('%s 는 열거되지 않는 prototype 메서드로 붙는다', (name) => {
        const descriptor = Object.getOwnPropertyDescriptor(Block.prototype, name);
        expect(typeof descriptor.value).toBe('function');
        expect(descriptor).toMatchObject({
            writable: true,
            configurable: true,
            enumerable: false,
        });
    });

    test('prototype 에는 열거되는 속성이 없다', () => {
        expect(Object.keys(Block.prototype)).toEqual([]);
    });

    test('Entry.Block 과 export default 는 같은 클래스다', () => {
        expect(Entry.Block).toBe(Block);
    });

    test('생성자로 만든 블록의 doSeparate 는 prototype 의 separate 다', () => {
        Entry.block = { move: { skeleton: 'basic', params: [], statements: [] } };
        Entry.getMainWS = () => null;
        const code = { registerBlock: jest.fn() };
        const thread = { getCode: () => code };

        const block = new Block({ type: 'move' }, thread);

        expect(code.registerBlock).toHaveBeenCalledWith(block);
        expect(block.doSeparate).toBe(Block.prototype.separate);
    });
});

describe('블록 찾기', () => {
    test('출력 블록을 끝까지 따라가 마지막 블록과 개수를 구한다', () => {
        const schema = { params: [{ type: 'Output' }] };
        const last = createBlock({ _schema: { params: [] }, params: [] });
        const middle = createBlock({ _schema: schema, params: [last] });
        const first = createBlock({ _schema: schema, params: [middle] });

        expect(first.getOutputBlock()).toBe(middle);
        expect(first.getTerminateOutputBlock()).toBe(last);
        expect(first.getOutputBlockCount()).toBe(2);
    });

    test('포인터로 인자 안쪽 블록의 값을 꺼낸다', () => {
        const inner = createBlock({ params: ['a', 'b'] });
        const outer = createBlock({ params: [10, inner] });

        expect(outer.getDataByPointer([0])).toBe(10);
        expect(outer.getDataByPointer([1, 1])).toBe('b');
        expect(outer.getDataByPointer([0, 1])).toBeNull();
    });

    test('함수 블록 이름에서 함수 id 를 꺼낸다', () => {
        expect(createBlock({ type: 'func_abc' }).getFuncId()).toBe('abc');
        expect(createBlock({ type: 'move' }).getFuncId()).toBeUndefined();
    });
});

describe('블록 명령', () => {
    test('basic 블록은 insert 로, 다른 블록은 replace 로 끼운다', () => {
        const block = createBlock({ insert: jest.fn(), replace: jest.fn() });
        const target = {};

        block.getBlockType = () => 'basic';
        block.doInsert(target);
        block.getBlockType = () => 'output';
        block.doInsert(target);

        expect(block.insert).toHaveBeenCalledWith(target);
        expect(block.replace).toHaveBeenCalledWith(target);
    });

    test('지우면 값 블록을 갱신하고 코드 변경을 알린다', () => {
        const notify = jest.fn();
        const thread = {
            updateValueBlock: jest.fn(),
            getCode: () => ({ changeEvent: { notify } }),
        };
        const block = createBlock({ thread, destroy: jest.fn() });

        expect(block.doDestroy(true)).toBe(block);

        expect(block.destroy).toHaveBeenCalledWith(true);
        expect(thread.updateValueBlock).toHaveBeenCalled();
        expect(notify).toHaveBeenCalled();
    });
});

describe('블록 인자', () => {
    test('바꿔 끼울 수 있는 타입과 같은 값이면 같은 인자로 본다', () => {
        const number = createBlock({ type: 'number', params: [3] });
        const positive = createBlock({ type: 'positive_number', params: ['3'] });
        const text = createBlock({ type: 'text', params: ['3'] });

        expect(positive.isSameParamWith(number)).toBe(true);
        expect(text.isSameParamWith(number)).toBe(false);
    });

    test('블록 메뉴 밖의 블록만 인자를 백업한다', () => {
        const params = [1, 2];
        const inMenu = createBlock({ params, view: { isInBlockMenu: true } });
        const onBoard = createBlock({ params, view: { isInBlockMenu: false } });

        inMenu.paramsBackup();
        onBoard.paramsBackup();

        expect(inMenu._backupParams).toBeUndefined();
        expect(onBoard._backupParams).toEqual(params);
        expect(onBoard._backupParams).not.toBe(params);

        onBoard.destroyParamsBackup();
        expect(onBoard._backupParams).toBeNull();
    });
});
