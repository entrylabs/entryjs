'use strict';

// VariableContainer 의 함수 설정 화면을 만드는 메서드.
// variable_container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import _get from 'lodash/get';
import SimpleBar from 'simplebar';
import EntryFunc from '../function';

export default {
    generateFuncSettingView(func) {
        const createElement = Entry.createElement;

        const element = createElement('div')
            .addClass('attr_inner_box')
            .bindOnClick((e) => e.stopPropagation());

        if (this.funcSettingView) {
            $(this.funcSettingView).remove();
            delete this.funcSettingView;
        }
        this.funcSettingView = element;

        const funcAttr = createElement('div').addClass('func_attr').appendTo(element);
        if (this._isPythonMode()) {
            funcAttr.addClass('hidden');
        }
        const boxSubject = createElement('span').addClass('box_sjt').appendTo(funcAttr);
        boxSubject.textContent = Lang.Workspace.func_property;

        this.generateFuncDefaultView(funcAttr, func);
        this.generateFuncLocalVariableView(funcAttr, func);
        this.generateFuncValuesView(funcAttr, func);
        this.renderFunctionReference(func);

        this.funcSettingView.func = funcAttr;
        func.listElement.appendChild(this.funcSettingView);
    },

    generateFuncDefaultView(element, func) {
        const createElement = Entry.createElement;

        // 슬라이드 입력창
        const checkInputBox = createElement('div').addClass('check_inpt').appendTo(element);

        const resultCheckBox = createElement('div').addClass('chk_box').appendTo(checkInputBox);
        element.resultCheck = createElement('span')
            .addClass('entryFuncAddResultCheckWorkspace')
            .bindOnClick(() => {
                if (this.isUsedFunction(func)) {
                    return Entry.modal.alert(Lang.Msgs.cannot_delete_function);
                }
                Entry.do('funcChangeType', func);
            })
            .appendTo(resultCheckBox);

        const resultCheckText = createElement('span')
            .addClass('chk_text')
            .bindOnClick(() => {
                if (this.isUsedFunction(func)) {
                    return Entry.modal.alert(Lang.Msgs.cannot_delete_function);
                }
                Entry.do('funcChangeType', func);
            })
            .appendTo(resultCheckBox);
        resultCheckText.textContent = Lang.Workspace.check_result_value;
    },

    generateFuncLocalVariableView(element, func) {
        const createElement = Entry.createElement;

        const checkInputBox = createElement('div').addClass('check_inpt').appendTo(element);

        const localVarCheckBox = createElement('div').addClass('chk_box').appendTo(checkInputBox);

        element.localVarCheck = createElement('span')
            .addClass('entryFuncAddLocalVarCheckWorkspace')
            .bindOnClick(() => {
                const isUseBlock = func.content.hasBlockType([
                    'set_func_variable',
                    'get_func_variable',
                ]);
                if (isUseBlock) {
                    Entry.modal
                        .confirm(Lang.Msgs.local_variable_deletion_warning)
                        .then((result) => {
                            if (result) {
                                func.content
                                    .getBlockList(false, ['set_func_variable', 'get_func_variable'])
                                    .map(
                                        Entry.Utils.runAsyncCurry(async (block) => {
                                            Entry.do('destroyBlock', block).isPass(true);
                                        })
                                    );
                                Entry.do('toggleFuncUseLocalVariables', func);
                            }
                        });
                } else {
                    Entry.do('toggleFuncUseLocalVariables', func);
                }
            })
            .appendTo(localVarCheckBox);

        const localVarCheckText = createElement('span')
            .addClass('chk_text')
            .bindOnClick(() => {
                element.localVarCheck.click();
            })
            .appendTo(localVarCheckBox);
        localVarCheckText.textContent = Lang.Workspace.check_local_variable;

        const countInputBox = createElement('div').addClass('cnt_inpt').appendTo(checkInputBox);

        const buttonMinus = createElement('a')
            .addClass('btn_cnt')
            .bindOnClick((e) => {
                const disabled = e?.target?.hasAttribute('disabled');
                if (disabled) {
                    return;
                }
                Entry.do('funcLocalVarChangeLength', func, 'minus');
                Entry.dispatchEvent('changeFuncVariableListSize');
            })
            .appendTo(countInputBox);
        this.funcSettingView.minus = buttonMinus;

        const limitValue = 10;
        const maxlength = 2;

        const countInput = createElement('input').appendTo(countInputBox);
        countInput.setAttribute('autocomplete', 'off');
        countInput.setAttribute('type', 'text');
        countInput.setAttribute('maxlength', maxlength);
        countInput.value = func.localVariables?.length || 0;

        countInput.onblur = (e) => {
            const disabled = e?.target?.hasAttribute('disabled');
            if (disabled) {
                return;
            }
            let value = _get(e, 'target.value', 0);
            if (value >= limitValue) {
                value = limitValue;
            }
            Entry.do('funcLocalVarChangeLength', func, value);
            Entry.dispatchEvent('changeFuncVariableListSize');
        };
        countInput.onkeypress = Entry.Utils.blurWhenEnter;

        const buttonPlus = createElement('a')
            .addClass('btn_cnt')
            .addClass('plus')
            .bindOnClick((e) => {
                const disabled = e?.target?.hasAttribute('disabled');
                if (disabled) {
                    return;
                }
                const variableLength = func.localVariables.length;
                if (variableLength < limitValue) {
                    Entry.do('funcLocalVarChangeLength', func, 'plus');
                    Entry.dispatchEvent('changeFuncVariableListSize');
                }
            })
            .appendTo(countInputBox);
        this.funcSettingView.plus = buttonPlus;

        this.funcSettingView.lengthInput = countInput;
    },

    generateFuncValuesView(element, func) {
        const localVariables = func.getLocalVariables() || [];

        if (localVariables?.length === 0) {
            return;
        }

        const createElement = Entry.createElement;

        const countGroup = createElement('div').addClass('cnt_group').appendTo(element);
        const countLabel = createElement('div').addClass('cnt_label').appendTo(countGroup);
        countLabel.textContent = Lang.Workspace.local_variable;
        const scrollBox = createElement('div')
            .addClass('scroll_box simplebar-content-wrapper')
            .appendTo(countGroup);
        const el = new SimpleBar(scrollBox, { autoHide: false });
        const parent = /* html */ `<ol class="cnt_list">{1}</ol>`;
        this.funcSettingView.countGroup = countGroup;
        this.funcSettingView.scrollBox = scrollBox;
        this.funcSettingView.simpleBar = el;
        const listValues = el.getContentElement();
        this.funcSettingView.listValues = listValues;
        const infinityScroll = new Entry.VirtualScroll(listValues, {
            dataWrapper: parent,
            itemHeight: 24,
            groupSize: 10,
        });
        this.funcSettingView.infinityScroll = infinityScroll;

        const $listValues = $(listValues);
        $listValues.empty();
        $listValues.off();

        const data = localVariables?.map((data, i) => {
            const value = String(data.name).replace(/\$/g, '&#36;');
            return this.createListValueElement(i, value, 1);
        });

        infinityScroll.assignData(data);
        infinityScroll.show();
        $listValues.on(
            'change',
            'input',
            _.debounce((e) => {
                const { target } = e;
                const index = target.getAttribute('data-index');
                func.changeNameLocalVariable(target.value, index);
            })
        );
        $listValues.on('focus', 'input', Entry.Utils.setFocused);
        $listValues.on('keypress', 'input', Entry.Utils.blurWhenEnter);
        $listValues.on('click', 'a', function () {
            const index = this.getAttribute('data-index');
            Entry.do('removeFuncLocalVariableByIndex', func, index);
            Entry.dispatchEvent('changeFuncVariableListSize');
        });
    },

    updateFuncScrollBar(func) {
        const view = this.funcSettingView;
        if (!view) {
            return;
        }

        if (!view.infinityScroll) {
            this.generateFuncValuesView(this.funcSettingView.func, func);
            requestAnimationFrame(() => {
                this.updateFuncScrollBar(func);
            });
            return;
        }

        const localVariables = func.getLocalVariables() || [];
        const { infinityScroll, countGroup, lengthInput, simpleBar, scrollBox } = view;

        lengthInput.value = func.localVariables?.length || 0;

        if (localVariables?.length === 0) {
            countGroup?.addClass('entryRemove');
            return;
        }
        countGroup?.removeClass('entryRemove');

        const data = localVariables?.map((data, i) => {
            const value = String(data.name).replace(/\$/g, '&#36;');
            return this.createListValueElement(i, value, 1);
        });

        infinityScroll.assignData(data);
        infinityScroll.show();

        if (localVariables?.length > 4) {
            scrollBox.addClass('on');
        } else {
            scrollBox.removeClass('on');
        }
        simpleBar.recalculate();
    },

    updateFuncSettingView(func) {
        const view = this.funcSettingView;
        if (!view) {
            return;
        }

        if (func.type === 'value') {
            view.func.resultCheck.addClass('on');
        } else {
            view.func.resultCheck.removeClass('on');
        }

        if (func.useLocalVariables) {
            view.func.localVarCheck.addClass('on');
            this.funcSettingView.minus.removeAttribute('disabled');
            this.funcSettingView.plus.removeAttribute('disabled');
            this.funcSettingView.lengthInput.removeAttribute('disabled');
            this.funcSettingView?.countGroup?.removeAttribute('disabled');
        } else {
            view.func.localVarCheck.removeClass('on');
            this.funcSettingView.minus.setAttribute('disabled', '');
            this.funcSettingView.plus.setAttribute('disabled', '');
            this.funcSettingView.lengthInput.setAttribute('disabled', '');
            this.funcSettingView?.countGroup?.setAttribute('disabled', '');
        }

        this.updateFuncScrollBar(func);
    },

    /**
     * @param {EntryFunc} func
     */
    createFunctionView(func) {
        const createElement = Entry.createElement;

        const view = Entry.createElement('div').addClass('list default_func');

        const that = this;
        const editBoxWrapper = createElement('div')
            .addClass('inpt_box')
            .bindOnClick((e) => {
                e.stopPropagation();
                if (!Entry.isTextMode) {
                    if (EntryFunc.isEdit) {
                        EntryFunc._backupContent = null;
                        EntryFunc.save();
                    }
                    Entry.do('funcEditStart', func.id);
                }

                return this.select(func);
            })
            .appendTo(view);
        const editBoxInputWrapper = createElement('div').addClass('inpt').appendTo(editBoxWrapper);
        const editBoxInput = createElement('span').addClass('input').appendTo(editBoxInputWrapper);
        editBoxInput.textContent = func.description;
        editBoxInput.setAttribute('autocomplete', 'off');

        const ArrowDownButton = createElement('div').addClass('arrowDown').appendTo(editBoxWrapper);

        const delButton = createElement('a')
            .addClass('del')
            .bindOnClick((e) => {
                e.stopPropagation();
                Entry.modal.confirm(Lang.Workspace.will_you_delete_function).then((result) => {
                    if (result === true) {
                        this.destroyFunction(func);
                        this.selected = null;
                    }
                });
            })
            .appendTo(editBoxWrapper);
        delButton.href = '#';
        view.nameField = editBoxInput;
        func.listElement = view;
    },
};
