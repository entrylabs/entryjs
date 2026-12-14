'use strict';

// VariableContainer 의 변수·메시지·함수를 쓰는 블록 목록(참조) 화면을 만드는 메서드.
// variable_container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import _includes from 'lodash/includes';

export default {
    /**
     * @param {object} message
     */
    renderMessageReference(message) {
        const messageId = message.id;

        const hasInFunction = this.hasParamBlockInFunction(messageId);
        const callers = this._messageRefs.filter(({ block: { params } }) =>
            _includes(params, messageId)
        );

        message.usedView && $(message.usedView).remove();
        const usedWrapper = Entry.createElement('div').addClass('use_block');

        const boxSubject = Entry.createElement('span').addClass('box_sjt').appendTo(usedWrapper);

        if (callers.length) {
            boxSubject.textContent = Entry.Utils.stringFormat(
                Lang.Workspace.use_block_objects1,
                callers.length
            );

            const listView = Entry.createElement('ul').addClass('obj_list').appendTo(usedWrapper);
            const fragment = document.createDocumentFragment();
            callers.forEach((caller) => {
                const element = Entry.createElement('li');
                const object = caller.object;
                if (!object.entity) {
                    return;
                }
                !caller.object.thumbnailView_ && caller.object.generateView();
                const thumb = element.appendChild(caller.object.thumbnailView_.cloneNode());
                thumb.addClass('thmb');
                element.appendChild(thumb);
                Entry.createElement('span').addClass('text').appendTo(element).textContent =
                    `${caller.object.name} : ${Lang.Blocks[`START_${caller.block.type}`]}`;
                element.bindOnClick((e) => {
                    e.stopPropagation();
                    if (Entry.playground.object !== caller.object) {
                        Entry.container.selectObject();
                        Entry.container.selectObject(caller.object.id, true);
                    }
                    const block = caller.block;
                    const board = _.result(block.view, 'getBoard');
                    if (board) {
                        board.setSelectedBlock(block.view);
                    }
                    Entry.playground.toggleOnVariableView();
                    Entry.playground.changeViewMode('variable');
                });
                fragment.appendChild(element);
            });
            listView.appendChild(fragment);
        } else {
            const caution = Entry.createElement('div')
                .addClass('caution_dsc')
                .appendTo(usedWrapper);
            caution.textContent = Lang.Workspace.no_use;

            boxSubject.textContent = Entry.Utils.stringFormat(
                Lang.Workspace.use_block_objects2,
                callers.length
            );
        }

        if (hasInFunction) {
            const usedInFunction = Entry.createElement('div')
                .addClass('used_function_dsc')
                .appendTo(usedWrapper);
            usedInFunction.textContent = Lang.Workspace.use_block_function;
        }

        message.usedView = usedWrapper;
        message.listElement.appendChild(usedWrapper);
    },

    /**
     * @param {object} variable
     */
    renderVariableReference(variable) {
        const variableId = variable.id_;

        const hasInFunction = this.hasParamBlockInFunction(variableId);
        const callers = this._variableRefs.filter(({ block: { params } }) =>
            _includes(params, variableId)
        );

        const usedWrapper = Entry.createElement('div').addClass('use_obj');
        const usedSubject = Entry.createElement('span').addClass('box_sjt').appendTo(usedWrapper);

        const listView = Entry.createElement('ul').addClass('obj_list').appendTo(usedWrapper);

        if (callers.length) {
            usedSubject.textContent = Entry.Utils.stringFormat(
                Lang.Workspace.use_block_objects1,
                callers.length
            );
            const fragment = document.createDocumentFragment();

            callers.forEach((caller) => {
                const element = Entry.createElement('li');
                const object = caller.object;
                if (!object.entity) {
                    return;
                }
                !caller.object.thumbnailView_ && caller.object.generateView();
                const thumb = caller.object.thumbnailView_.cloneNode();
                thumb.addClass('thmb');
                element.appendChild(thumb);
                Entry.createElement('span').addClass('text').appendTo(element).textContent =
                    `${caller.object.name} : ${Lang.Blocks[`VARIABLE_${caller.block.type}`]}`;
                element.variable = variable;
                element.bindOnClick((e) => {
                    e.stopPropagation();
                    if (Entry.playground.object != caller.object) {
                        Entry.container.selectObject();
                        Entry.container.selectObject(caller.object.id, true);
                    }
                    const block = caller.block;
                    const board = _.result(block.view, 'getBoard');
                    if (board) {
                        board.setSelectedBlock(block.view);
                    }
                    Entry.playground.toggleOnVariableView();
                    Entry.playground.changeViewMode('variable');
                });
                fragment.appendChild(element);
            });
            listView.appendChild(fragment);
        } else {
            usedSubject.textContent = Entry.Utils.stringFormat(
                Lang.Workspace.use_block_objects2,
                callers.length
            );
            Entry.createElement('div').addClass('caution_dsc').appendTo(listView).textContent =
                Lang.Workspace.no_use;
        }

        if (hasInFunction) {
            const usedInFunction = Entry.createElement('div')
                .addClass('used_function_dsc')
                .appendTo(listView);
            usedInFunction.textContent = Lang.Workspace.use_block_function;
        }

        this.variableSettingView && this.variableSettingView.appendChild(usedWrapper);
        this.listSettingView && this.listSettingView.appendChild(usedWrapper);
    },

    /**
     * @param {object} variable
     */
    renderFunctionReference(func) {
        const createElement = Entry.createElement;
        const funcId = func.id;
        const hasInFunction = this.hasFuncBlockInFunction(funcId);
        const callers = [...this._functionRefs].filter(
            (item) => item.block.data.type === `func_${funcId}`
        );

        func.usedView && $(func.usedView).remove();
        const wrapper = createElement('div').addClass('use_block');

        const boxSubject = createElement('span').addClass('box_sjt').appendTo(wrapper);

        if (callers.length) {
            boxSubject.textContent = Entry.Utils.stringFormat(
                Lang.Workspace.use_block_objects1,
                callers.length
            );
            const listView = createElement('ul').addClass('obj_list').appendTo(wrapper);
            const fragment = document.createDocumentFragment();
            callers.forEach((caller) => {
                const element = createElement('li');
                const object = caller.object;
                if (!object.entity) {
                    return;
                }
                !caller.object.thumbnailView_ && caller.object.generateView();
                const thumb = element.appendChild(caller.object.thumbnailView_.cloneNode());
                thumb.addClass('thmb');
                element.appendChild(thumb);
                const nameElement = createElement('span').addClass('text');
                nameElement.textContent = caller.object.name;
                element.appendChild(nameElement);
                element.bindOnClick(() => {
                    if (Entry.playground.object != caller.object) {
                        Entry.container.selectObject();
                        Entry.container.selectObject(caller.object.id, true);
                    }
                    Entry.playground.toggleOnVariableView();
                    const block = caller.block;
                    const blockView = block.view;
                    blockView && blockView.getBoard().setSelectedBlock(block.view);
                    Entry.playground.changeViewMode('variable');
                });
                fragment.appendChild(element);
            });
            listView.appendChild(fragment);
        } else {
            const caution = createElement('div').addClass('caution_dsc').appendTo(wrapper);
            caution.textContent = Lang.Workspace.no_use;
            boxSubject.textContent = Lang.Workspace.use_block_objects2;
        }

        if (hasInFunction) {
            const usedInFunction = createElement('div')
                .addClass('used_function_dsc')
                .appendTo(wrapper);
            usedInFunction.textContent = Lang.Workspace.use_block_function;
        }

        func.usedView = wrapper;
        this.funcSettingView && this.funcSettingView.appendChild(wrapper);
    },
};
