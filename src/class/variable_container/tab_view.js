'use strict';

// VariableContainer 의 변수 패널의 탭과 목록을 만드는 메서드.
// variable_container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import _isFunction from 'lodash/isFunction';

export default {
    /**
     * update list view
     */
    updateList() {
        const listView = this.listView_;
        if (!listView) {
            return;
        }

        const isPythonMode = this._isPythonMode();
        if (isPythonMode) {
            listView.addClass('entryVariableContainerTextMode');
        } else {
            listView.removeClass('entryVariableContainerTextMode');
        }

        this.clearListElement();

        switch (this.viewMode_) {
            case 'all':
                this.updateAllTab();
                break;
            case 'message':
                this.updateMessageTab();
                break;
            case 'variable':
                this.updateVariableTab();
                break;
            case 'list':
                this.updateListTab();
                break;
            case 'func':
                this.updateFuncTab();
                break;
        }
        this.updateSelected();
    },

    updateFuncVariableList() {
        [
            ...(Entry.block?.set_func_variable?.events?.updateFuncVariableList || []),
            ...(Entry.block?.get_func_variable?.events?.updateFuncVariableList || []),
        ].forEach((fn) => {
            if (_isFunction(fn)) {
                fn();
            }
        });
    },

    makeChildVariableViews(arr, viewFunc, parent = this.listView_) {
        return _.each(arr, (data) => {
            !data.listElement && viewFunc(data);
            if (this._isPythonMode()) {
                $(data.listElement)
                    .find('input')
                    .each(function () {
                        $(this).attr('disabled', 'disabled');
                    });
            } else {
                $(data.listElement)
                    .find('input')
                    .each(function () {
                        $(this).removeAttr('disabled');
                    });
            }
            parent.appendChild(data.listElement);
        });
    },

    clearListElement() {
        const clearList = [this.listView_];
        for (const elem of clearList) {
            while (elem && elem.firstChild) {
                elem.removeChild(elem.lastChild);
            }
        }

        const arrItems = [this.messages_, this.variables_, this.lists_, this.functions_];
        arrItems.forEach((items) => {
            Object.values(items).forEach((item) => {
                if (item.listElement) {
                    item.listElement.removeClass('unfold').removeClass('selected').addClass('fold');
                }
            });
        });

        if (this.listSettingView) {
            $(this.listSettingView).remove();
            delete this.listSettingView;
        }
        if (this.variableSettingView) {
            $(this.variableSettingView).remove();
            delete this.variableSettingView;
        }
        if (this.funcSettingView) {
            $(this.funcSettingView).remove();
            delete this.funcSettingView;
        }
    },

    updateAllTab() {
        const createElement = Entry.createElement;
        const listView = this.listView_;
        const listWrapper = createElement('div').addClass(
            'entryVariableSplitterWorkspace unfold all'
        );

        const listBox = createElement('div').addClass('attr_box unfold').appendTo(listWrapper);

        const list = createElement('div').addClass('list').appendTo(listBox);

        this.makeChildVariableViews(this.messages_, this.createMessageView.bind(this), list);
        this.makeChildVariableViews(this.variables_, this.createVariableView.bind(this), list);
        this.makeChildVariableViews(this.lists_, this.createListView.bind(this), list);
        this.makeChildVariableViews(this.functions_, this.createFunctionView.bind(this), list);
        listView.appendChild(listWrapper);
    },

    updateMessageTab() {
        const createElement = Entry.createElement;
        const listView = this.listView_;

        if (Entry.isTextMode) {
            this.messageAddButton_.unBindOnClick().addClass('disabled');
        } else {
            this.messageAddButton_
                .unBindOnClick()
                .bindOnClick(() => Entry.do('variableContainerClickMessageAddButton'))
                .removeClass('disabled');
        }
        listView.appendChild(this.messageAddButton_);
        listView.appendChild(this.messageAddPanel.view);

        const messageList = createElement('div').addClass(
            'entryVariableSplitterWorkspace message unfold'
        );

        const messageListBox = createElement('div').addClass('attr_box').appendTo(messageList);

        const list = createElement('div').addClass('list').appendTo(messageListBox);

        this.makeChildVariableViews(this.messages_, this.createMessageView.bind(this), list);
        listView.appendChild(messageList);
    },

    updateVariableTab() {
        const createElement = Entry.createElement;
        const listView = this.listView_;
        const info = this.variableAddPanel.info;
        if (info.object && !Entry.playground.object) {
            info.object = null;
        }

        if (Entry.isTextMode) {
            this.variableAddButton_.unBindOnClick().addClass('disabled');
        } else {
            this.variableAddButton_
                .unBindOnClick()
                .bindOnClick(() => Entry.do('variableContainerClickVariableAddButton'))
                .removeClass('disabled');
        }

        listView.appendChild(this.variableAddButton_);
        listView.appendChild(this.variableAddPanel.view);

        //global list container
        const globalList = createElement('div').addClass(
            'entryVariableSplitterWorkspace variable global'
        );
        let isGlobalFolded = false;

        const globalListTitle = Entry.createElement('a')
            .addClass('attr_link')
            .bindOnClick(() => {
                isGlobalFolded = !isGlobalFolded;
                this.foldTab(globalList, isGlobalFolded, gLength);
            })
            .appendTo(globalList);

        const globalListBox = createElement('div').addClass('attr_box').appendTo(globalList);

        //local list container
        const localList = createElement('div').addClass(
            'entryVariableSplitterWorkspace variable local'
        );
        let isLocalFolded = false;

        const localListTitle = Entry.createElement('a')
            .addClass('attr_link')
            .bindOnClick(() => {
                isLocalFolded = !isLocalFolded;
                this.foldTab(localList, isLocalFolded, lLength);
            })
            .appendTo(localList);

        const localListBox = createElement('div').addClass('attr_box').appendTo(localList);

        const { globalV, localV } = _.groupBy(this.variables_, ({ object_ }) =>
            object_ ? 'localV' : 'globalV'
        );

        const gLength = (globalV || []).length;
        const lLength = (localV || []).length;
        globalListTitle.textContent = `${Lang.Workspace.Variable_used_at_all_objects} (${gLength})`;
        localListTitle.textContent = `${Lang.Workspace.Variable_used_at_special_object} (${lLength})`;
        this.foldTab(globalList, isGlobalFolded, gLength);
        this.foldTab(localList, isLocalFolded, lLength);

        listView.appendChild(globalList);
        this.makeChildVariableViews(globalV, this.createVariableView.bind(this), globalListBox);
        listView.appendChild(localList);
        this.makeChildVariableViews(localV, this.createVariableView.bind(this), localListBox);
        this.updateVariableAddView('variable');
    },

    foldTab(tab, isFold, count = 0) {
        if (!count) {
            return;
        }
        if (isFold) {
            tab.removeClass('unfold');
            tab.addClass('fold');
        } else {
            tab.addClass('unfold');
            tab.removeClass('fold');
        }
    },

    updateListTab() {
        const createElement = Entry.createElement;
        const listView = this.listView_;
        const info = this.listAddPanel.info;
        if (info.object && !Entry.playground.object) {
            info.object = null;
        }

        if (Entry.isTextMode) {
            this.listAddButton_.unBindOnClick().addClass('disabled');
        } else {
            this.listAddButton_
                .unBindOnClick()
                .bindOnClick(() => Entry.do('variableContainerClickListAddButton'))
                .removeClass('disabled');
        }
        listView.appendChild(this.listAddButton_);
        listView.appendChild(this.listAddPanel.view);

        //global list container
        const globalList = createElement('div').addClass(
            'entryVariableSplitterWorkspace list global'
        );
        let isGlobalFolded = false;

        const globalListTitle = Entry.createElement('a')
            .addClass('attr_link')
            .bindOnClick(() => {
                isGlobalFolded = !isGlobalFolded;
                this.foldTab(globalList, isGlobalFolded, gLength);
            })
            .appendTo(globalList);

        const globalListBox = createElement('div').addClass('attr_box').appendTo(globalList);

        //local list container
        const localList = createElement('div').addClass(
            'entryVariableSplitterWorkspace list local'
        );
        let isLocalFolded = false;

        const localListTitle = Entry.createElement('a')
            .addClass('attr_link')
            .bindOnClick(() => {
                isLocalFolded = !isLocalFolded;
                this.foldTab(localList, isLocalFolded, lLength);
            })
            .appendTo(localList);

        const localListBox = createElement('div').addClass('attr_box').appendTo(localList);

        const { localV, globalV } = _.groupBy(this.lists_, ({ object_ }) =>
            object_ ? 'localV' : 'globalV'
        );

        const gLength = (globalV || []).length;
        const lLength = (localV || []).length;
        globalListTitle.textContent = `${Lang.Workspace.List_used_all_objects} (${gLength})`;
        localListTitle.textContent = `${Lang.Workspace.list_used_specific_objects} (${lLength})`;
        this.foldTab(globalList, isGlobalFolded, gLength);
        this.foldTab(localList, isLocalFolded, lLength);

        listView.appendChild(globalList);
        this.makeChildVariableViews(globalV, this.createListView.bind(this), globalListBox);
        listView.appendChild(localList);
        this.makeChildVariableViews(localV, this.createListView.bind(this), localListBox);
        this.updateVariableAddView('variable');
    },

    updateFuncTab() {
        const createElement = Entry.createElement;
        const listView = this.listView_;

        if (Entry.isTextMode) {
            this.functionAddButton_.unBindOnClick().addClass('disabled');
        } else {
            this.functionAddButton_
                .unBindOnClick()
                .bindOnClick(() => Entry.do('funcEditStart', Entry.generateHash()))
                .removeClass('disabled');
        }
        listView.appendChild(this.functionAddButton_);

        const funcList = createElement('div').addClass(
            'entryVariableSplitterWorkspace func unfold'
        );

        const funcListBox = createElement('div').addClass('attr_box').appendTo(funcList);

        this.makeChildVariableViews(
            this.functions_,
            this.createFunctionView.bind(this),
            funcListBox
        );
        listView.appendChild(funcList);
    },
};
