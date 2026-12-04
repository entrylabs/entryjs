/**
 * EntryFunc 의 함수 편집 화면·블록 메뉴 정적 메서드
 *
 * 이 메서드들은 function/edit_view.js, function/menu_view.js 에 나뉘어 있고 function.js 가
 * EntryFunc 에 붙인다. 클래스 안에 있을 때와 같은 속성으로 붙는지, 붙인 뒤에도 this 로
 * 서로를 부르며 편집 상태를 바꾸는지 확인한다.
 */

global.Entry = {};
global.Lang = {
    Workspace: { func: '함수' },
    template: { function_param_string: '문자/숫자값', function_param_boolean: '판단값' },
    Blocks: {},
};

const { default: EntryFunc } = require('../../src/class/function');

const movedMethods = [
    'changeFunctionName',
    'edit',
    'initEditView',
    'endEdit',
    'save',
    'cancelEdit',
    'bindFuncChangeEvent',
    'unbindFuncChangeEvent',
    'unbindWorkspaceStateChangeEvent',
    'reset',
    '_restoreBoardToVimBoard',
    'initBlock',
    'registerFunction',
    'setupMenuCode',
    'refreshMenuCode',
    'updateMenu',
];

function createBlockMenu() {
    const firstBlock = () => ({ params: [{ changeType() {} }] });
    return {
        banned: [],
        unbanned: [],
        banClass(name) {
            this.banned.push(name);
        },
        unbanClass(name) {
            this.unbanned.push(name);
        },
        deleteRendered() {},
        align() {},
        code: { createThread: () => ({ getFirstBlock: firstBlock }) },
    };
}

function createWorkspace({ setModeResult }) {
    const blockMenu = createBlockMenu();
    return {
        blockMenu,
        getBlockMenu: () => blockMenu,
        setMode: () => setModeResult,
        isVimMode: () => false,
    };
}

beforeEach(() => {
    Object.assign(Entry, {
        Func: EntryFunc,
        generateHash: () => 'hash',
        Event: function () {},
        block: { function_param_string: {}, function_param_boolean: {} },
        Mutator: { mutate() {} },
        Workspace: { MODE_OVERLAYBOARD: 'overlay', MODE_VIMBOARD: 'vim' },
        variableContainer: { updateList: jest.fn(), updateFuncSettingView() {} },
    });
    EntryFunc.isEdit = false;
    delete EntryFunc.targetFunc;
    delete EntryFunc.menuCode;
});

describe('정적 메서드를 붙이는 방식', () => {
    test.each(movedMethods)('%s 는 열거되지 않는 정적 메서드로 붙는다', (name) => {
        const descriptor = Object.getOwnPropertyDescriptor(EntryFunc, name);
        expect(typeof descriptor.value).toBe('function');
        expect(descriptor).toMatchObject({
            writable: true,
            configurable: true,
            enumerable: false,
        });
    });

    test('열거되는 정적 속성은 정적 필드뿐이다', () => {
        expect(Object.keys(EntryFunc)).toEqual(['isEdit', 'threads']);
    });

    test('Entry.Func 와 export default 는 같은 클래스다', () => {
        expect(Entry.Func).toBe(EntryFunc);
    });
});

describe('편집 상태 전환', () => {
    test('보드를 바꾸지 못하면 편집을 취소하고 isEdit 를 되돌린다', () => {
        const workspace = createWorkspace({ setModeResult: false });
        Entry.getMainWS = () => workspace;
        const func = {
            id: 'f1',
            block: {},
            content: { getEventMap: () => [], destroyView: jest.fn() },
        };

        EntryFunc.edit(func);

        expect(EntryFunc.isEdit).toBe(false);
        expect(EntryFunc.targetFunc).toBeUndefined();
        expect(func.content.destroyView).toHaveBeenCalled();
        expect(Entry.variableContainer.updateList).toHaveBeenCalled();
        expect(EntryFunc.menuCode).toBe(workspace.blockMenu.code);
    });

    test('편집 중이 아니면 updateMenu 는 함수 만들기 블록만 보인다', () => {
        const workspace = createWorkspace({ setModeResult: true });
        Entry.getMainWS = () => workspace;

        EntryFunc.updateMenu();

        expect(workspace.blockMenu.unbanned).toEqual(['functionInit']);
        expect(workspace.blockMenu.banned).toEqual(['functionEdit', 'useLocalVariables']);
    });

    test('편집 중이면 updateMenu 는 편집 블록을 보이고 지역 변수 블록은 설정을 따른다', () => {
        const workspace = createWorkspace({ setModeResult: true });
        Entry.getMainWS = () => workspace;
        EntryFunc.menuCode = workspace.blockMenu.code;
        EntryFunc.targetFunc = { useLocalVariables: true };

        EntryFunc.updateMenu();

        expect(workspace.blockMenu.banned).toEqual(['functionInit']);
        expect(workspace.blockMenu.unbanned).toEqual(['functionEdit', 'useLocalVariables']);
    });
});
