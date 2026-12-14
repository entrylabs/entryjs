/**
 * @fileoverview Variable container for variable object
 */
'use strict';

// SimpleBar 를 쓰는 메서드는 variable_container/ 로 옮겼다. 처음 실행되는 시점은 그대로 두려고 여기서 계속 불러온다.
import 'simplebar';
import CloudVariable from '../extensions/CloudVariable';
import _some from 'lodash/some';
import _memoize from 'lodash/memoize';
import referenceView from './variable_container/reference_view';
import functionView from './variable_container/function_view';
import tabView from './variable_container/tab_view';
import itemView from './variable_container/item_view';
import addPanelView from './variable_container/add_panel_view';
import settingView from './variable_container/setting_view';
import panelView from './variable_container/panel_view';
import messages from './variable_container/messages';
import functions from './variable_container/functions';
import variables from './variable_container/variables';
import serialize from './variable_container/serialize';
import builtins from './variable_container/builtins';
import EntryFunc from './function';

/**
 * Block variable constructor
 * @param {variable model} variable
 * @constructor
 */
Entry.VariableContainer = class VariableContainer {
    constructor() {
        this.cloudVariable = CloudVariable.getInstance();
        this.variables_ = [];
        this.messages_ = [];
        this.lists_ = [];
        this.functions_ = {};
        this.viewMode_ = 'all';
        this.selected = null;
        this.variableAddPanel = {
            isOpen: false,
            info: {
                object: null,
                isCloud: false,
                isRealTime: false,
            },
        };
        this.listAddPanel = {
            isOpen: false,
            info: {
                object: null,
                isCloud: false,
                isRealTime: false,
            },
        };
        this.messageAddPanel = {
            isOpen: false,
            info: {
                object: null,
                isCloud: false,
            },
        };
        this.selectedVariable = null;
        this._variableRefs = [];
        this._messageRefs = [];
        this._functionRefs = [];
        this._filterTabs = {};
        this.listView_ = null;

        Entry.addEventListener('workspaceChangeMode', this.updateList.bind(this));
        Entry.addEventListener(
            'changeFuncVariableListSize',
            this.updateFuncVariableList.bind(this)
        );
    }

    updateViews() {
        [...this.variables_, ...this.lists_].forEach((v) => v.updateView());
    }

    removeRefs(objectId) {
        if (!objectId) {
            return;
        }
        ['_variableRefs', '_messageRefs', '_functionRefs'].forEach((type) => {
            this[type] = this[type].filter((ref) => !ref.object || ref.object.id !== objectId);
        });
        this.view_ && this.requestUpdateList();
    }

    /**
     * 블록 참조가 바뀔 때 목록을 다시 그린다.
     * 큰 작품을 열면 블록마다 참조가 추가되어 수천 번 다시 그리게 되므로
     * 같은 프레임 안의 요청은 모아서 다음 프레임에 한 번만 그린다.
     */
    requestUpdateList() {
        if (Entry.playground.viewMode_ === 'default' || this._updateListFrame) {
            return;
        }
        this._updateListFrame = requestAnimationFrame(() => {
            this._updateListFrame = null;
            this.updateList();
        });
    }

    addRef(type, blockData) {
        const wsMode = _.result(Entry.getMainWS(), 'getMode');
        if (!this.view_ || wsMode !== Entry.Workspace.MODE_BOARD) {
            return;
        }

        const datum = {
            object: blockData.getCode().object,
            block: blockData,
        };

        this[type].push(datum);
        this.requestUpdateList();
        return datum;
    }

    removeRef(type, block) {
        if (!Entry.playground.mainWorkspace) {
            return;
        }
        const wsMode = Entry.getMainWS().getMode();
        if (wsMode !== Entry.Workspace.MODE_BOARD) {
            return;
        }

        const arr = this[type];

        for (let i = 0; i < arr.length; i++) {
            if (arr[i].block == block) {
                arr.splice(i, 1);
                break;
            }
        }

        this.requestUpdateList();
    }

    updateSelected() {
        if (this.selected) {
            const selected = this.selected;
            this.selected = null;
            this.select(selected);
        }
    }

    _getBlockMenu() {
        return _.result(Entry.getMainWS(), 'getBlockMenu');
    }

    _truncName(name, type, maxLen) {
        maxLen = maxLen || this._maxNameLength;

        if (name.length <= maxLen) {
            return name;
        }

        Entry.toast.warning(
            Lang.Workspace[`${type}_name_auto_edited_title`],
            Lang.Workspace[`${type}_too_long`]
        );

        return name.substring(0, maxLen);
    }

    _maxNameLength = 10;

    clear() {
        this.select(null);
        const _removeFunc = _.partial(_.result, _, 'remove');
        const { engine = {}, container = {}, playground } = Entry;

        [...this.variables_, ...this.lists_].forEach(_removeFunc);
        _removeFunc(engine.projectTimer);
        _removeFunc(container.inputValue);
        _.each(this.functions_, this.removeFunction.bind(this));

        this.viewMode_ = 'all';
        this.variables_ = [];
        this.lists_ = [];
        this.messages_ = [];
        this.functions_ = {};

        this._variableRefs = [];
        this._messageRefs = [];
        this._functionRefs = [];

        EntryFunc.reset();
        playground.reloadPlayground();
        this.updateList();
    }

    _isPythonMode() {
        return _.result(Entry.getMainWS(), 'isVimMode');
    }

    _makeVariableData(type = 'variable') {
        const {
            view,
            info: { isCloud, object, isRealTime },
        } = this._getAddPanel(type);

        let name = view.name.value.trim();
        if (_.isEmpty(name)) {
            name = Lang.Workspace[type];
        }

        name = this._truncName(name, type, this._maxNameLength);

        const target = `${type}s_`;
        if (this.checkAllVariableName(name, target)) {
            name = Entry.getOrderedName(name, this[target], 'name_');
            Entry.toast.warning(Lang.Workspace[`${type}_rename`], Lang.Workspace[`${type}_dup`]);
        }

        return {
            name,
            isCloud,
            isRealTime,
            object,
            variableType: type,
        };
    }

    hasBlockInFunction = _memoize((blockId) =>
        _some(this.functions_, (func) => Boolean(func.getBlockById(blockId)))
    );

    hasParamBlockInFunction = _memoize((paramId) =>
        _some(this.functions_, (func) => Boolean(func.getBlockByParamId(paramId)))
    );

    hasFuncBlockInFunction = _memoize((funcId) =>
        _some(this.functions_, (func) => Boolean(func.getFuncBlockByFuncId(`func_${funcId}`)))
    );
};

// 화면을 만드는 메서드와 신호, 함수, 변수·리스트, JSON 만들기, 기본 변수 메서드는 variable_container/ 에 나눠 두었다.
// 클래스 메서드처럼 열거되지 않게 붙인다.
[
    referenceView,
    functionView,
    tabView,
    itemView,
    addPanelView,
    settingView,
    panelView,
    messages,
    functions,
    variables,
    serialize,
    builtins,
].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(Entry.VariableContainer.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});
