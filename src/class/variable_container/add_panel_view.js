'use strict';

// VariableContainer 의 추가 패널(변수·리스트·메시지 추가 화면, 추가 버튼, 패널 열기·초기화)을 만드는 메서드.
// variable_container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

// 클라우드·종류 선택 버튼 묶음에서 선택 표시(className)를 모두 지운다.
function removeChildrenClass({ children }, className) {
    for (const index in children) {
        const dom = children[index];
        if (dom.removeClass) {
            dom.removeClass(className);
        }
    }
}

export default {
    resetVariableAddPanel(type = 'variable') {
        const panel = this._getAddPanel(type);
        if (!panel.view) {
            return;
        }
        const info = panel.info;
        info.isCloud = false;
        info.isRealTime = false;
        info.object = null;
        panel.view.name.value = '';
        panel.isOpen = false;
        this.updateVariableAddView(type);
    },

    generateMessageAddView() {
        const createElement = Entry.createElement;
        const that = this;

        // 신호 만들기 폼
        const msgAddSpace = createElement('div').addClass('message_inpt off');
        this.messageAddPanel.view = msgAddSpace;
        this.messageAddPanel.isOpen = false;

        const msdAddSpaceWrapper = createElement('div')
            .addClass('msdAddSpaceWrapper')
            .appendTo(msgAddSpace);

        const boxSubject = Entry.createElement('span')
            .addClass('box_sjt')
            .appendTo(msdAddSpaceWrapper);
        boxSubject.textContent = Lang.Workspace.Message_placeholder_name;

        const msgNameInput = createElement('input').appendTo(msdAddSpaceWrapper);
        msgNameInput.setAttribute('autocomplete', 'off');
        msgNameInput.setAttribute('type', 'text');
        msgNameInput.setAttribute('placeholder', Lang.Workspace.message_create_placeholder);
        msgNameInput.onkeydown = Entry.Utils.whenEnter(function () {
            if (this.enterKeyDisabled) {
                this.blur();
            } else {
                const value = msgNameInput.value;
                if (value.length > EntryStatic.messageMaxLength) {
                    return Entry.toast.alert(
                        Lang.Workspace.message_add_fail,
                        Lang.Workspace.message_too_long
                    );
                }
                that.messageAddPanel.isOpen = false;
                msgAddSpace.addClass('off');
                msgNameInput.value = '';
                Entry.do('variableContainerAddMessage', {
                    id: Entry.generateHash(),
                    name: Entry.getOrderedName(
                        value || Lang.Workspace.message,
                        that.messages_,
                        'name'
                    ),
                });
            }
        });
        this.messageAddPanel.view.name = msgNameInput;

        const buttonWrapper = createElement('div')
            .addClass('entryVariableAddSpaceButtonWrapperWorkspace')
            .appendTo(msgAddSpace);

        const msgCancel = createElement('a')
            .addClass('entryVariableAddSpaceCancelWorkspace')
            .addClass('entryVariableAddSpaceButtonWorkspace')
            .bindOnClick(() => {
                msgAddSpace.addClass('off');
                msgNameInput.value = '';
                this.messageAddPanel.isOpen = false;
            })
            .appendTo(buttonWrapper);
        msgCancel.href = '#';
        msgCancel.textContent = Lang.Buttons.cancel;

        const msgConfirm = createElement('a')
            .addClass('entryVariableAddSpaceConfirmWorkspace')
            .addClass('entryVariableAddSpaceButtonWorkspace')
            .bindOnClick(() => {
                const value = msgNameInput.value;
                if (value.length > EntryStatic.messageMaxLength) {
                    return Entry.toast.alert(
                        Lang.Workspace.message_add_fail,
                        Lang.Workspace.message_too_long
                    );
                }
                this.messageAddPanel.isOpen = false;
                msgAddSpace.addClass('off');
                msgNameInput.value = '';
                Entry.do('variableContainerAddMessage', {
                    id: Entry.generateHash(),
                    name: Entry.getOrderedName(
                        value || Lang.Workspace.message,
                        this.messages_,
                        'name'
                    ),
                });
            })
            .appendTo(buttonWrapper);
        msgConfirm.href = '#';
        msgConfirm.textContent = Lang.Buttons.add_message;

        msgAddSpace.nameField = msgNameInput;
    },

    /**
     * 자료형 블록메뉴에서 변수, 리스트 추가 버튼 클릭시 발생하는 함수
     * 패널을 속성탭으로 옮기고 해당 타입의 컨테이너를 오픈한다.
     * @param type {'variable'|'list'|'message'}
     */
    openVariableAddPanel(type = 'variable') {
        Entry.playground.toggleOnVariableView();
        Entry.playground.changeViewMode('variable');
        switch (type) {
            case 'variable':
                this.selectFilter(type);
                this.updateVariableAddView(type);
                this.clickVariableAddButton(true);
                break;
            case 'list':
                this.selectFilter(type);
                this.updateVariableAddView(type);
                this.clickListAddButton(true);
                break;
            case 'message':
                this.selectFilter(type);
                this.clickMessageAddButton(true);
                break;
        }
    },

    updateVariableAddView(type = 'variable') {
        const {
            info: { isCloud, object, isRealTime },
            view,
        } = this._getAddPanel(type);
        const { cloudCheck, globalCheck, localCheck, cloudWrapper } = view;

        removeChildrenClass(cloudCheck, 'on');
        const [normal, cloud, realtime] = cloudCheck.children;
        if (isCloud) {
            cloud.addClass('on');
        } else if (isRealTime) {
            realtime.addClass('on');
        } else {
            normal.addClass('on');
        }

        if (object) {
            globalCheck.removeClass('on');
            localCheck.addClass('on');
            cloudWrapper.addClass('entryVariableAddSpaceUnCheckedWorkspace');
        } else {
            globalCheck.addClass('on');
            localCheck.removeClass('on');
            cloudWrapper.removeClass('entryVariableAddSpaceUnCheckedWorkspace');
        }
    },

    generateVariableAddView() {
        const createElement = Entry.createElement;
        const _whenEnter = Entry.Utils.whenEnter;
        const _setFocused = Entry.Utils.setFocused;
        const _setBlurredTimer = Entry.Utils.setBlurredTimer;

        const that = this;

        // 변수 만들기 폼
        const variableAddSpace = createElement('div').addClass(
            'entryVariableAddSpaceWorkspace off'
        );
        this.variableAddPanel.view = variableAddSpace;
        this.variableAddPanel.isOpen = false;

        const variableAddSpaceDataWrapper = createElement('div')
            .addClass('entryVariableAddSpaceDataWrapperWorkspace')
            .appendTo(variableAddSpace);

        // 입력 폼
        const addSpaceNameWrapper = createElement('div')
            .addClass('entryVariableAddSpaceNameWrapperWorkspace')
            .appendTo(variableAddSpaceDataWrapper);

        const addSpaceInputLabel = createElement('label')
            .addClass('entryVariableAddSpaceInputLabelWorkspace')
            .appendTo(addSpaceNameWrapper);
        addSpaceInputLabel.setAttribute('for', 'entryVariableAddSpaceInputWorkspace');
        addSpaceInputLabel.innerText = Lang.Workspace.Variable_placeholder_name;

        const addSpaceInput = createElement('input')
            .addClass('entryVariableAddSpaceInputWorkspace')
            .appendTo(addSpaceNameWrapper);
        addSpaceInput.setAttribute('autocomplete', 'off');
        addSpaceInput.setAttribute('type', 'text');
        addSpaceInput.id = 'entryVariableAddSpaceInputWorkspace';
        addSpaceInput.setAttribute('placeholder', Lang.Workspace.Variable_placeholder_content);
        addSpaceInput.variableContainer = this;
        addSpaceInput.onkeypress = _whenEnter(function () {
            if (this.enterKeyDisabled) {
                this.blur();
            } else {
                that._addVariable();
            }
        });
        addSpaceInput.onfocus = _setFocused;
        const doBlur = _setBlurredTimer(function () {
            this.isBlurred = false;
            Entry.do('variableAddSetName', this.value);
            this.blurCallback && this.blurCallback();
        });
        addSpaceInput.onblur = () => {
            this.isBlurred = true;
            doBlur.apply(this);
        };
        this.variableAddPanel.view.name = addSpaceInput;

        const addSpaceSelectWrapper = createElement('div')
            .addClass('entryVariableAddSpaceSelectWrapperWorkspace')
            .appendTo(variableAddSpaceDataWrapper);
        const addSpaceGlobalButton = createElement('a')
            .addClass('button entryVariableAddSpaceGlobalButtonrWorkspace on')
            .bindOnClick(() => {
                addSpaceLocalButton.removeClass('on');
                addSpaceGlobalButton.addClass('on');
                variableTypeWrapper.addClass('on');
                return Entry.do('variableAddSetScope', 'global');
            })
            .appendTo(addSpaceSelectWrapper);
        addSpaceGlobalButton.textContent = Lang.Workspace.use_all_objects;
        this.variableAddPanel.view.globalCheck = addSpaceGlobalButton;

        const addSpaceLocalButton = createElement('a')
            .addClass('button entryVariableAddSpaceLocalButtonrWorkspace')
            .bindOnClick(() => {
                addSpaceGlobalButton.removeClass('on');
                addSpaceLocalButton.addClass('on');
                variableTypeWrapper.removeClass('on');
                return Entry.do('variableAddSetScope', 'local');
            })
            .appendTo(addSpaceSelectWrapper);
        addSpaceLocalButton.textContent = Lang.Workspace.Variable_use_this_object;
        this.variableAddPanel.view.localCheck = addSpaceLocalButton;

        const variableTypeWrapper = createElement('div')
            .addClass('entryVariableTypeBoxWrapper on')
            .appendTo(variableAddSpaceDataWrapper);

        ['normal', 'cloud', 'real_time'].forEach((type) => {
            const wrapper = createElement('div')
                .addClass(`entryVariableTypeWrapper`)
                .appendTo(variableTypeWrapper)
                .bindOnClick((e) => {
                    e.stopImmediatePropagation();
                    const { object, isCloud, isRealTime } = this.variableAddPanel.info;
                    !object && Entry.do('variableAddSetCloud', type);
                    removeChildrenClass(variableTypeWrapper, 'on');
                    wrapper.addClass('on');
                });
            if (type === 'normal') {
                wrapper.addClass('on');
            }
            createElement('span')
                .addClass(`entryVariable${type}RadioButton radioButton`)
                .appendTo(wrapper);
            createElement('span')
                .addClass(`entryVariable${type}Text`, 'entryVariableAddSpaceCheckWorkspace')
                .appendTo(wrapper).textContent = Lang.Workspace[`variable_create_${type}`];
        });
        variableAddSpace.cloudWrapper = variableTypeWrapper;
        this.variableAddPanel.view.cloudCheck = variableTypeWrapper;

        // 확인 취소 버튼
        const addSpaceButtonWrapper = createElement('div')
            .addClass('entryVariableAddSpaceButtonWrapperWorkspace')
            .appendTo(variableAddSpace);

        const addSpaceCancelButton = createElement('a')
            .addClass('entryVariableAddSpaceCancelWorkspace')
            .addClass('entryVariableAddSpaceButtonWorkspace')
            .bindOnClick(() => {
                this.variableAddPanel.view.addClass('off');
                this.resetVariableAddPanel('variable');
            })
            .appendTo(addSpaceButtonWrapper);
        addSpaceCancelButton.href = '#';
        addSpaceCancelButton.textContent = Lang.Buttons.cancel;

        const addSpaceConfirmButton = createElement('a')
            .addClass('entryVariableAddSpaceConfirmWorkspace')
            .addClass('entryVariableAddSpaceButtonWorkspace')
            .bindOnClick(() => {
                that._addVariable();
            })
            .appendTo(addSpaceButtonWrapper);
        addSpaceConfirmButton.textContent = Lang.Buttons.add_variable;
        this.variableAddConfirmButton = addSpaceConfirmButton;
    },

    _addVariable() {
        const variableInput = Entry.getDom(['variableContainer', 'variableAddInput']);
        this.variableAddPanel.view.addClass('off');
        const blurCallback = () => {
            delete variableInput.blurCallback;
            Entry.do(
                'variableContainerAddVariable',
                Entry.Variable.create(this._makeVariableData('variable'))
            );
            const [variable] = this.variables_;
            this.updateSelectedVariable(variable);
            const { nameField } = variable.listElement;
            nameField.removeAttribute('disabled');
        };
        if (variableInput.isBlurred) {
            variableInput.blurCallback = blurCallback;
        } else {
            blurCallback();
        }
        this.resetVariableAddPanel('variable');
    },

    _addList() {
        const listInput = Entry.getDom(['variableContainer', 'listAddInput']);
        this.listAddPanel.view.addClass('off');
        const blurCallback = () => {
            Entry.do(
                'variableContainerAddList',
                Entry.Variable.create(this._makeVariableData('list'))
            );
            const [list] = this.lists_;
            this.updateSelectedVariable(list);
            const { nameField } = list.listElement;
            nameField.removeAttribute('disabled');
        };

        if (listInput.isBlurred) {
            listInput.blurCallback = blurCallback;
        } else {
            blurCallback();
        }
        this.resetVariableAddPanel('list');
    },

    generateListAddView() {
        const createElement = Entry.createElement;
        const _setFocused = Entry.Utils.setFocused;
        const _setBlurredTimer = Entry.Utils.setBlurredTimer;

        const that = this;

        // 리스트 만들기 폼
        const listAddSpace = createElement('div').addClass('entryVariableAddSpaceWorkspace off');
        this.listAddPanel.view = listAddSpace;
        this.listAddPanel.isOpen = false;

        const variableAddSpaceDataWrapper = createElement('div')
            .addClass('entryVariableAddSpaceDataWrapperWorkspace')
            .appendTo(listAddSpace);

        // 리스트 만들기
        const addSpaceNameWrapper = createElement('div')
            .addClass('entryVariableAddSpaceNameWrapperWorkspace')
            .appendTo(variableAddSpaceDataWrapper);

        const addSpaceInputLabel = createElement('label')
            .addClass('entryVariableAddSpaceInputLabelWorkspace')
            .appendTo(addSpaceNameWrapper);
        addSpaceInputLabel.innerText = Lang.Workspace.list_name;
        addSpaceInputLabel.setAttribute('for', 'entryVariableAddSpaceInputWorkspace');

        const addSpaceInput = createElement('input')
            .addClass('entryVariableAddSpaceInputWorkspace')
            .appendTo(addSpaceNameWrapper);
        addSpaceInput.setAttribute('autocomplete', 'off');
        addSpaceInput.setAttribute('type', 'text');
        addSpaceInput.id = 'entryVariableAddSpaceInputWorkspace';
        addSpaceInput.setAttribute('placeholder', Lang.Workspace.list_create_placeholder);
        addSpaceInput.onkeypress = Entry.Utils.whenEnter(function () {
            if (this.enterKeyDisabled) {
                this.blur();
            } else {
                that._addList();
            }
        });
        addSpaceInput.onfocus = _setFocused;
        const doBlur = _setBlurredTimer(function () {
            this.isBlurred = false;
            Entry.do('listAddSetName', this.value);
            this.blurCallback && this.blurCallback();
        });
        addSpaceInput.onblur = () => {
            this.isBlurred = true;
            doBlur.apply(this);
        };
        this.listAddPanel.view.name = addSpaceInput;

        const addSpaceSelectWrapper = createElement('div')
            .addClass('entryVariableAddSpaceSelectWrapperWorkspace')
            .appendTo(variableAddSpaceDataWrapper);

        const addSpaceGlobalButton = createElement('a')
            .addClass('button entryVariableAddSpaceGlobalButtonrWorkspace on')
            .bindOnClick(() => {
                addSpaceLocalButton.removeClass('on');
                addSpaceGlobalButton.addClass('on');
                variableTypeWrapper.addClass('on');
                return Entry.do('listAddSetScope', 'global');
            })
            .appendTo(addSpaceSelectWrapper);
        addSpaceGlobalButton.textContent = Lang.Workspace.use_all_objects;
        this.listAddPanel.view.globalCheck = addSpaceGlobalButton;

        const addSpaceLocalButton = createElement('a')
            .addClass('button entryVariableAddSpaceLocalButtonrWorkspace')
            .bindOnClick(() => {
                addSpaceGlobalButton.removeClass('on');
                addSpaceLocalButton.addClass('on');
                variableTypeWrapper.removeClass('on');
                return Entry.do('listAddSetScope', 'local');
            })
            .appendTo(addSpaceSelectWrapper);
        addSpaceLocalButton.textContent = Lang.Workspace.Variable_use_this_object;
        this.listAddPanel.view.localCheck = addSpaceLocalButton;

        const variableTypeWrapper = createElement('div')
            .addClass('entryVariableTypeBoxWrapper on')
            .appendTo(variableAddSpaceDataWrapper);

        ['normal', 'cloud', 'real_time'].forEach((type) => {
            const wrapper = createElement('div')
                .addClass(`entryVariableTypeWrapper`)
                .appendTo(variableTypeWrapper)
                .bindOnClick((e) => {
                    e.stopImmediatePropagation();
                    const { object } = this.listAddPanel.info;
                    !object && Entry.do('listAddSetCloud', type);
                    removeChildrenClass(variableTypeWrapper, 'on');
                    wrapper.addClass('on');
                });
            if (type === 'normal') {
                wrapper.addClass('on');
            }
            createElement('span')
                .addClass(`entryVariable${type}RadioButton radioButton`)
                .appendTo(wrapper);
            createElement('span')
                .addClass(`entryVariable${type}Text`, 'entryVariableAddSpaceCheckWorkspace')
                .appendTo(wrapper).textContent = Lang.Workspace[`list_create_${type}`];
        });
        listAddSpace.cloudWrapper = variableTypeWrapper;
        this.listAddPanel.view.cloudCheck = variableTypeWrapper;

        // 확인 취소 버튼
        const addSpaceButtonWrapper = createElement('div')
            .addClass('entryVariableAddSpaceButtonWrapperWorkspace')
            .appendTo(listAddSpace);

        const addSpaceCancelButton = createElement('a')
            .addClass('entryVariableAddSpaceCancelWorkspace')
            .addClass('entryVariableAddSpaceButtonWorkspace')
            .bindOnClick(() => {
                this.listAddPanel.view.addClass('off');
                this.resetVariableAddPanel('list');
            })
            .appendTo(addSpaceButtonWrapper);
        addSpaceCancelButton.href = '#';
        addSpaceCancelButton.textContent = Lang.Buttons.cancel;

        const addSpaceConfirmButton = createElement('a')
            .addClass('entryVariableAddSpaceConfirmWorkspace')
            .addClass('entryVariableAddSpaceButtonWorkspace')
            .bindOnClick(() => {
                that._addList();
            })
            .appendTo(addSpaceButtonWrapper);
        addSpaceConfirmButton.href = '#';
        addSpaceConfirmButton.textContent = Lang.Buttons.add_list;
        this.listAddConfirmButton = addSpaceConfirmButton;
    },

    _clickAddButton(type, forceOpen, doNotFocus) {
        const panel = this._getAddPanel(type);
        const panelView = panel.view;
        const panelViewName = panelView.name;
        if (panel.isOpen && !forceOpen) {
            panelView.addClass('off');
            panel.isOpen = false;
        } else {
            panelViewName.value = '';
            panelView.removeClass('off');
            !doNotFocus && Entry.Utils.focusIfNotActive(panelViewName);
            panel.isOpen = true;
        }
    },

    clickVariableAddButton(...args) {
        this._clickAddButton.call(this, 'variable', ...args);
        this.variableAddPanel.view.cloudCheck.addClass('on');
    },

    clickListAddButton(...args) {
        this._clickAddButton.call(this, 'list', ...args);
        this.listAddPanel.view.cloudCheck.addClass('on');
    },

    clickMessageAddButton(...args) {
        this._clickAddButton.call(this, 'message', ...args);
    },

    _getAddPanel(type = 'variable') {
        return this[`${type}AddPanel`];
    },
};
