/**
 * VariableContainer 의 신호, 함수, 변수·리스트, JSON 만들기, 기본 변수 메서드
 *
 * 이 메서드들은 variable_container/ 의 messages.js, functions.js, variables.js, serialize.js,
 * builtins.js 에 나뉘어 있고 variable_container.js 가 prototype 에 붙인다. 클래스 안에 있을 때와
 * 같은 속성으로 붙는지, 붙인 뒤에도 파일을 넘나들며 this 로 서로를 부르는지 확인한다.
 */

jest.mock('simplebar', () => jest.fn(), { virtual: true });
jest.mock('../../src/extensions/CloudVariable', () => ({ getInstance: () => ({}) }));
jest.mock('../../src/class/function', () => ({ isEdit: false }));

global._ = require('lodash');
global.Entry = { addEventListener: jest.fn() };
require('../../src/class/variable_container');

const movedMethods = {
    messages: [
        'getMessage',
        'setMessages',
        'appendMessages',
        'addMessage',
        'removeMessage',
        'changeMessageName',
    ],
    functions: [
        'isUsedFunction',
        'setFunctions',
        'appendFunctions',
        'changeFunctionName',
        'getFunctionParamName',
        'getFunctionParamInfo',
        'getFunction',
        'createFunction',
        'removeBlocksInFunctionByType',
        'removeBlocksInFunctionByType2',
        'removeBlocksInFunctionByTypeAsync',
        'isUsedBlockTypeInFunction',
        'removeFunction',
        'removeNotPythonSupportedFunction',
        'saveFunction',
        'destroyFunction',
        'mapFunc',
        'getFunctionByBlockId',
    ],
    variables: [
        'setVariables',
        'generateVariable',
        'appendVariables',
        'getVariable',
        'getList',
        'checkListPosition',
        'getListById',
        '_getVariableByName',
        'getVariableByName',
        'getListByName',
        'checkAllVariableName',
        '_addVariableOrList',
        'addVariable',
        'removeVariable',
        'changeVariableName',
        'changeListName',
        'changeVariableNameDuplicated',
        'removeList',
        'addList',
        'mapVariable',
        'mapList',
        'setListLength',
        'removeLocalVariables',
        'setVariableSlidable',
    ],
    serialize: [
        'getVariableJSON',
        'getMessageJSON',
        'getFunctionJSON',
        'addCloneLocalVariables',
        'getObjectVariables',
        'getVariableJSONByBlockList',
    ],
    builtins: ['generateTimer', 'generateAnswer', 'generateStt'],
};

const { prototype } = Entry.VariableContainer;

describe('prototype 에 붙는 방식', () => {
    test.each(Object.values(movedMethods).flat())(
        '%s 는 클래스 메서드와 같은 속성으로 붙는다',
        (name) => {
            const descriptor = Object.getOwnPropertyDescriptor(prototype, name);

            expect(typeof descriptor.value).toBe('function');
            expect(descriptor.enumerable).toBe(false);
            expect(descriptor.writable).toBe(true);
            expect(descriptor.configurable).toBe(true);
        }
    );

    test.each(['removeBlocksInFunctionByTypeAsync', 'destroyFunction'])(
        '%s 는 원래처럼 async 함수다',
        (name) => {
            expect(prototype[name].constructor.name).toBe('AsyncFunction');
        }
    );

    test('본체에 남은 메서드와 클래스 필드도 그대로 있다', () => {
        const container = new Entry.VariableContainer();

        expect(typeof prototype.clear).toBe('function');
        expect(typeof prototype.updateViews).toBe('function');
        expect(container._maxNameLength).toBe(10);
        expect(container.hasBlockInFunction('none')).toBe(false);
    });
});

describe('변수·리스트·신호 찾기', () => {
    const createVariable = (name_, object_) => ({ name_, object_, getName: () => name_ });
    const globalVariable = createVariable('점수', null);
    const localVariable = createVariable('점수', 'obj1');
    const list = createVariable('목록', null);

    function createContainer() {
        const container = new Entry.VariableContainer();
        container.variables_ = [localVariable, globalVariable];
        container.lists_ = [list];
        container.messages_ = [
            { id: 'm1', name: '시작', extra: 1 },
            { id: 'm2', name: '끝', extra: 2 },
        ];
        return container;
    }

    beforeEach(() => {
        Entry.playground = { object: { id: 'obj1' } };
    });

    test('이름과 지역 여부로 변수와 리스트를 찾는다', () => {
        const container = createContainer();

        expect(container.getVariableByName('점수', false)).toBe(globalVariable);
        expect(container.getVariableByName('점수', true)).toBe(localVariable);
        expect(container.getListByName('목록')).toBe(list);
        expect(container.checkAllVariableName('목록', 'lists_')).toBe(true);
    });

    test('id 로 신호를 찾고 JSON 에는 id 와 이름만 담는다', () => {
        const container = createContainer();

        expect(container.getMessage('m2').name).toBe('끝');
        expect(container.getMessageJSON()).toEqual([
            { id: 'm1', name: '시작' },
            { id: 'm2', name: '끝' },
        ]);
    });
});

describe('블록 참조가 바뀔 때 목록 다시 그리기', () => {
    let frames;

    function createContainer() {
        const container = new Entry.VariableContainer();
        container.view_ = {};
        container.updateList = jest.fn();
        return container;
    }

    function createBlock() {
        return { getCode: () => ({ object: { id: 'obj1' } }) };
    }

    beforeEach(() => {
        frames = [];
        global.requestAnimationFrame = jest.fn((callback) => frames.push(callback));
        Entry.Workspace = { MODE_BOARD: 0 };
        Entry.getMainWS = () => ({ getMode: () => 0 });
        Entry.playground = { viewMode_: 'code', mainWorkspace: {} };
    });

    afterEach(() => {
        delete global.requestAnimationFrame;
    });

    test('참조를 여러 번 더하고 빼도 다음 프레임에 한 번만 그린다', () => {
        const container = createContainer();
        const blocks = Array.from({ length: 100 }, createBlock);

        blocks.forEach((block) => container.addRef('_variableRefs', block));
        container.removeRef('_variableRefs', blocks[0]);
        container.removeRefs('obj2');

        expect(container._variableRefs).toHaveLength(99);
        expect(container.updateList).not.toHaveBeenCalled();
        expect(frames).toHaveLength(1);

        frames.shift()();
        expect(container.updateList).toHaveBeenCalledTimes(1);

        container.addRef('_variableRefs', createBlock());
        expect(frames).toHaveLength(1);
    });

    test('기본 화면에서는 목록을 그리지 않는다', () => {
        Entry.playground.viewMode_ = 'default';
        const container = createContainer();

        container.addRef('_variableRefs', createBlock());

        expect(frames).toHaveLength(0);
        expect(container.updateList).not.toHaveBeenCalled();
    });
});
