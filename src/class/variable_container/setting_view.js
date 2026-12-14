'use strict';

// VariableContainer 의 변수·리스트 속성 화면을 만드는 메서드.
// variable_container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import SimpleBar from 'simplebar';
import xssFilters from 'xss-filters';

export default {
    generateVariableSettingView(variable) {
        const that = this;
        const createElement = Entry.createElement;
        const _setFocused = Entry.Utils.setFocused;
        const _setBlurredTimer = Entry.Utils.setBlurredTimer;

        // 변수 속성 설정
        const element = createElement('div')
            .addClass('attr_inner_box')
            .bindOnClick((e) => e.stopPropagation());
        if (this.variableSettingView) {
            $(this.variableSettingView).remove();
            delete this.variableSettingView;
        }
        this.variableSettingView = element;

        const varAttr = createElement('div').addClass('val_attr').appendTo(element);
        const boxSubject = createElement('span').addClass('box_sjt').appendTo(varAttr);
        boxSubject.textContent = Lang.Workspace.Variable_property;

        const valTypeText = Entry.createElement('span').addClass('val_type_txt').appendTo(varAttr);

        if (variable.isRealTime_) {
            valTypeText.textContent = Lang.Menus.realtime;
        } else if (variable.isCloud_) {
            valTypeText.textContent = Lang.Menus.cloud;
        }

        // 기본 값 입력 창
        const attrInputBox = createElement('div').addClass('attr_inpt').appendTo(varAttr);
        if (this._isPythonMode()) {
            attrInputBox.addClass('hidden');
        }

        const attrInputLabel = createElement('label').appendTo(attrInputBox);
        attrInputLabel.setAttribute('for', 'attr_cnt');
        attrInputLabel.textContent = Lang.Workspace.variable_default_value;

        const attrInputWrapper = createElement('span')
            .appendTo(attrInputBox)
            .addClass('val_inptbox');
        const attrInput = createElement('input').appendTo(attrInputWrapper);
        attrInput.setAttribute('autocomplete', 'off');
        attrInput.setAttribute('type', 'text');
        attrInput.value = 0;
        attrInput.onkeypress = Entry.Utils.blurWhenEnter;
        attrInput.onfocus = _setFocused;
        attrInput.onblur = _setBlurredTimer(function () {
            const v = that.selected;
            if (!v) {
                console.error('error: not selected');
                return;
            }
            Entry.do('variableSetDefaultValue', v.id_, this.value);
        });
        element.initValueInput = attrInput;

        // 슬라이드 입력창
        const slideInputBox = createElement('div').addClass('slide_inpt').appendTo(varAttr);

        const slideCheckBox = createElement('div').addClass('chk_box').appendTo(slideInputBox);
        element.slideCheck = createElement('span')
            .addClass('entryVariableAddSpaceCheckWorkspace')
            .bindOnClick(() => {
                const v = that.selected;
                Entry.do(
                    'variableSetSlidable',
                    v.id_,
                    v.getType() === 'variable' ? 'slide' : 'variable'
                );
            })
            .appendTo(slideCheckBox);
        const slideCheckText = createElement('span').addClass('chk_text').appendTo(slideCheckBox);
        slideCheckText.textContent = Lang.Workspace.slide;

        // 최소 최대 영역
        const slideCountBox = createElement('div').addClass('cnt_box').appendTo(slideInputBox);

        const minValueInput = createElement('input').appendTo(slideCountBox);
        minValueInput.textContent = Lang.Workspace.min_value;
        minValueInput.setAttribute('autocomplete', 'off');
        minValueInput.setAttribute('type', 'text');

        const v = that.selected;
        const vType = _.result(v, 'type');

        if (vType === 'slide') {
            minValueInput.value = v.minValue_;
        } else {
            minValueInput.value = 0;
        }
        minValueInput.onkeypress = Entry.Utils.blurWhenEnter;
        minValueInput.onfocus = _setFocused;
        minValueInput.onblur = _setBlurredTimer(function () {
            const v = that.selected;
            let value = this.value;
            value = Entry.Utils.isNumber(value) ? value : v.getMinValue();
            Entry.do('variableSetMinValue', v.id_, value);
        });
        element.minValueInput = minValueInput;

        createElement('span').addClass('dash').appendTo(slideCountBox).textContent = '~';

        const maxValueInput = createElement('input').appendTo(slideCountBox);
        maxValueInput.textContent = Lang.Workspace.max_value;
        maxValueInput.setAttribute('type', 'text');
        maxValueInput.setAttribute('autocomplete', 'off');

        if (vType === 'slide') {
            maxValueInput.value = v.maxValue_;
        } else {
            maxValueInput.value = 100;
        }

        maxValueInput.onkeypress = Entry.Utils.blurWhenEnter;
        maxValueInput.onfocus = _setFocused;
        maxValueInput.onblur = _setBlurredTimer(function () {
            const v = that.selected;
            let value = this.value;
            value = Entry.Utils.isNumber(value) ? value : v.getMaxValue();
            Entry.do('variableSetMaxValue', v.id_, value);
        });
        element.maxValueInput = maxValueInput;
        this.renderVariableReference(variable);
    },

    /**
     * @param {object|Entry.Variable} object
     */
    updateVariableSettingView(v) {
        const view = this.variableSettingView;
        if (!view) {
            return;
        }
        const {
            initValueInput: initValue,
            slideCheck: slide,
            minValueInput: minValue,
            maxValueInput: maxValue,
        } = view;

        slide.removeClass('on');
        if (v.getType() === 'slide') {
            slide.addClass('on');
            minValue.removeAttribute('disabled');
            maxValue.removeAttribute('disabled');
            minValue.value = v.getMinValue();
            maxValue.value = v.getMaxValue();
        } else {
            minValue.setAttribute('disabled', 'disabled');
            maxValue.setAttribute('disabled', 'disabled');
        }

        initValue.value = v.getValue();
        v.listElement.appendChild(view);
    },

    /**
     * 속성 > 리스트 편집창 표기
     */
    generateListSettingView(list) {
        const createElement = Entry.createElement;

        // 리스트 속성 설정
        const element = createElement('div')
            .addClass('attr_inner_box')
            .bindOnClick((e) => e.stopPropagation());
        if (this.listSettingView) {
            $(this.listSettingView).remove();
            delete this.listSettingView;
        }
        this.listSettingView = element;

        const listAttr = createElement('div').addClass('list_attr').appendTo(element);
        if (this._isPythonMode()) {
            listAttr.addClass('hidden');
        }
        const boxSubject = createElement('span').addClass('box_sjt').appendTo(listAttr);
        boxSubject.textContent = Lang.Workspace.list_property;

        const valTypeText = Entry.createElement('span').addClass('val_type_txt').appendTo(listAttr);

        if (list.isRealTime_) {
            valTypeText.textContent = Lang.Menus.realtime;
        } else if (list.isCloud_) {
            valTypeText.textContent = Lang.Menus.cloud;
        }

        this.generateListImportExportView(listAttr);
        this.generateListCountView(listAttr);
        this.generateListValuesView(listAttr);
        this.renderVariableReference(list);
    },

    generateListImportExportView(element) {
        const that = this;
        const createElement = Entry.createElement;

        const buttonBox = createElement('div').addClass('btn_box').appendTo(element);

        const buttonExport = createElement('a')
            .addClass('btn_list')
            .bindOnClick((e) => {
                e.stopPropagation();
                const { name_ } = that.selected;
                const array_ = that.selected.getArray();
                if (array_.length === 0) {
                    Entry.modal.alert(Lang.Menus.nothing_to_export);
                } else {
                    Entry.dispatchEvent('openExportListModal', array_, name_);
                }
            })
            .appendTo(buttonBox);
        buttonExport.textContent = Lang.Workspace.list_export;

        const buttonImport = createElement('a')
            .addClass('btn_list')
            .bindOnClick((e) => {
                e.stopPropagation();
                Entry.dispatchEvent('openImportListModal');
            })
            .appendTo(buttonBox);
        buttonImport.textContent = Lang.Workspace.list_import;
    },

    generateListCountView(element) {
        const that = this;
        const createElement = Entry.createElement;

        const listCount = createElement('div').addClass('list_cnt').appendTo(element);

        const countSubject = createElement('span').addClass('cnt_sjt').appendTo(listCount);
        countSubject.textContent = Lang.Workspace.number_of_list;

        const countInputBox = createElement('div').addClass('cnt_inpt').appendTo(listCount);

        const buttonMinus = createElement('a')
            .addClass('btn_cnt')
            .bindOnClick(() => {
                const {
                    selected: { id_ },
                } = that;
                Entry.do('listChangeLength', id_, 'minus');
            })
            .appendTo(countInputBox);
        buttonMinus.href = '#';
        buttonMinus.setAttribute('tabindex', '-1');
        this.listSettingView.minus = buttonMinus;

        //List limit setting. [default value:5000, length: 4]
        let limitValue = 5000;
        let maxlength = 4;

        const countInput = createElement('input').appendTo(countInputBox);
        countInput.setAttribute('autocomplete', 'off');
        countInput.setAttribute('type', 'text');
        countInput.setAttribute('maxlength', maxlength);

        countInput.onblur = function () {
            const v = that.selected;
            let value = this.value;
            const array_ = v.getArray();
            value = Entry.Utils.isNumber(value) ? value : array_.length;

            if (value >= limitValue) {
                value = limitValue;
                Entry.toast?.warning(
                    Lang?.Workspace?.list_cant_add_item || 'Warning',
                    Lang?.Workspace?.list_max_length_exceeded ||
                        'You can add up to 5,000 items to a list.'
                );
            }

            Entry.do('listChangeLength', v.id_, Number(value));
        };
        countInput.onkeypress = Entry.Utils.blurWhenEnter;
        this.listSettingView.lengthInput = countInput;

        const array_ = that.selected.getArray();
        if (array_ && array_.length > 0) {
            const currentLeng = array_.length.toString().length;
            // 리스트 카운트가 5000 일떄만 설정
            maxlength = currentLeng > maxlength ? currentLeng : maxlength;
            limitValue = array_.length > limitValue ? array_.length : limitValue;
        }

        const buttonPlus = createElement('a')
            .addClass('btn_cnt plus')
            .bindOnClick(() => {
                const {
                    selected: { id_ },
                } = that;

                const array_ = Entry.variableContainer.selected.getArray();
                const selectedLength = array_.length;

                if (selectedLength >= limitValue) {
                    Entry.toast?.warning(
                        Lang?.Workspace?.list_cant_add_item || 'Warning',
                        Lang?.Workspace?.list_max_length_exceeded ||
                            'You can add up to 5,000 items to a list.'
                    );
                    Entry.do('listChangeLength', id_, '');
                } else {
                    Entry.do('listChangeLength', id_, 'plus');
                }
            })
            .appendTo(countInputBox);
        buttonPlus.href = '#';
        buttonPlus.setAttribute('tabindex', '-1');
        this.listSettingView.plus = buttonPlus;
    },

    generateListValuesView(element) {
        const createElement = Entry.createElement;

        const countGroup = createElement('div').addClass('cnt_group').appendTo(element);
        const countLabel = createElement('div').addClass('cnt_label').appendTo(countGroup);
        countLabel.textContent = Lang.Workspace.list_default_value;
        const scrollBox = createElement('div').addClass('scroll_box').appendTo(countGroup);
        const el = new SimpleBar(scrollBox, { autoHide: false });
        const parent = /* html */ `<ol class="cnt_list">{1}</ol>`;
        this.listSettingView.countGroup = countGroup;
        this.listSettingView.scrollBox = scrollBox;
        this.listSettingView.simpleBar = el;
        this.listSettingView.listValues = el.getContentElement();
        this.listSettingView.infinityScroll = new Entry.VirtualScroll(
            this.listSettingView.listValues,
            {
                dataWrapper: parent,
                itemHeight: 35,
                groupSize: 10,
            }
        );
    },

    createListValueElement(index, value, startIndex = 0) {
        return `
        <li>
            <span class="cnt">${+index + startIndex}</span>
            <input value="${xssFilters.inDoubleQuotedAttr(
                value
            )}" type="text" data-index="${index}"/>
            <a class="del" data-index="${index}"></a>
        </li>`.trim();
    },

    updateListSettingView(list) {
        const view = this.listSettingView;
        const that = this;
        if (!view) {
            return;
        }
        list = list || this.selected;
        const { infinityScroll, countGroup, listValues, lengthInput, simpleBar, scrollBox } = view;
        const arr = list.getArray() || [];
        lengthInput.value = arr.length;

        if (arr.length > 4) {
            scrollBox.addClass('on');
        } else {
            scrollBox.removeClass('on');
        }
        list.listElement.appendChild(view);
        //remove element and event bindings
        const $listValues = $(listValues);
        $listValues.empty();
        $listValues.off();
        const startIndex = Entry.getMainWS().mode === Entry.Workspace.MODE_VIMBOARD ? 0 : 1;

        if (arr?.length === 0) {
            countGroup?.addClass('entryRemove');
            return;
        }
        countGroup?.removeClass('entryRemove');

        if (arr.length) {
            const data = arr.map((data, i) => {
                const item = data?.data || '';
                const value = String(item).replace(/\$/g, '&#36;');
                return this.createListValueElement(i, value, startIndex);
            });
            infinityScroll.assignData(data);
            infinityScroll.show();
            $listValues.on(
                'keyup',
                'input',
                _.debounce((e) => {
                    const { target } = e;
                    const index = target.getAttribute('data-index');
                    data[index] = this.createListValueElement(index, target.value, startIndex);
                    list.getArray()[index] = { data: target.value };
                    list.updateView();
                })
            );
            $listValues.on('focus', 'input', Entry.Utils.setFocused);
            $listValues.on('keypress', 'input', Entry.Utils.blurWhenEnter);
            $listValues.on('click', 'a', function () {
                const index = this.getAttribute('data-index');
                arr.splice(index, 1);
                that.updateListSettingView();
            });
        }
        simpleBar.recalculate();
        list.updateView();
    },
};
