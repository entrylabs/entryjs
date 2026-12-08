// VariableContainer 의 변수·리스트를 설정·추가·삭제하고 이름을 바꾸거나 찾는 메서드.
// variable_container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

/**
 * _.find(collection, { id_ }) 와 같은 결과를 돌려준다.
 * 블록이 실행될 때마다 불려서, 흔한 경우(배열 + 문자열 id)만 단순 반복문으로 찾는다.
 * lodash matches 는 원시값 하나를 비교할 때 `v != null && v.id_ === id` 로 판단하므로 결과가 같다.
 * 그 밖의 경우(배열이 아님, 문자열이 아닌 id)는 예전처럼 _.find 에 맡긴다.
 */
function findById(collection, id) {
    if (typeof id !== 'string' || !Array.isArray(collection)) {
        return _.find(collection, { id_: id });
    }
    for (let i = 0; i < collection.length; i++) {
        const item = collection[i];
        if (item != null && item.id_ === id) {
            return item;
        }
    }
    return undefined;
}

const variables = {
    /**
     * @param {!Array.<variable model>} variables
     */
    setVariables(variables = [], options) {
        variables.forEach((variable) => {
            variable = Entry.Variable.create(variable);
            switch (variable.getType()) {
                case 'variable':
                case 'slide':
                    variable.generateView(this.variables_.length);
                    this.variables_.push(variable);
                    break;
                case 'list':
                    variable.generateView(this.lists_.length);
                    this.lists_.push(variable);
                    break;
                case 'timer':
                    this.generateTimer(variable);
                    break;
                case 'answer':
                    this.generateAnswer(variable);
                    break;
            }
        });

        if (_.isEmpty(Entry.engine.projectTimer)) {
            this.generateTimer();
        }
        if (_.isEmpty(Entry.container.inputValue)) {
            this.generateAnswer();
        }
        if (_.isEmpty(Entry.container.sttValue)) {
            this.generateStt();
            if (options?.aiUtilizeBlocks?.includes('audio')) {
                Entry.container.sttValue.setVisible(true);
            }
        }

        Entry.playground.reloadPlayground();
    },

    generateVariable(variable, data, key) {
        const name = variable.name_;
        variable.name_ = this.checkAllVariableName(name, key)
            ? Entry.getOrderedName(name, data, 'name_')
            : name;
        variable.generateView(data.length);
    },

    /**
     * @param {!Array.<variable model>} variables
     */
    appendVariables(variables) {
        for (const i in variables) {
            const variable = Entry.Variable.create(variables[i]);
            if (!variable.id_) {
                variable.id_ = Entry.generateHash();
            }
            const type = variable.getType();
            if (type === 'variable' || type === 'slide') {
                if (this.variables_.some((item) => item.id_ === variable.id_)) {
                    continue;
                }
                this.generateVariable(variable, this.variables_, 'variables_');
                this.variables_.push(variable);
            } else if (type === 'list') {
                if (this.lists_.some((item) => item.id_ === variable.id_)) {
                    continue;
                }
                this.generateVariable(variable, this.lists_, 'lists_');
                this.lists_.push(variable);
            }
        }
        if (Entry.isEmpty(Entry.engine.projectTimer)) {
            Entry.variableContainer.generateTimer();
        }
        if (Entry.isEmpty(Entry.container.inputValue)) {
            Entry.variableContainer.generateAnswer();
        }
        if (Entry.isEmpty(Entry.container.sttValue)) {
            Entry.variableContainer.generateStt();
        }
        Entry.playground.reloadPlayground();
    },

    /**
     * get variable on canvas
     * @return {Entry.Variable}
     */
    getVariable(id_, entity = {}) {
        let variable = findById(this.variables_, id_);
        if (entity.isClone && variable.object_) {
            variable = findById(entity.variables, id_);
        }

        return variable;
    },

    /**
     * get variable on canvas
     * @return {Entry.List}
     */
    getList(listId, { isClone, lists } = {}) {
        let list = findById(this.lists_, listId);
        if (isClone && list.object_) {
            list = findById(lists, listId);
        }

        return list;
    },

    checkListPosition(list, mouse) {
        const pos = {
            start_w: list.x_,
            area_w: list.x_ + list.width_,
            start_h: -list.y_,
            area_h: -list.y_ + -list.height_,
        };

        if (mouse.x > pos.start_w && mouse.x < pos.area_w) {
            if (mouse.y < pos.start_h && mouse.y > pos.area_h) {
                return true;
            }
        }
        return false;
    },

    getListById(mouseevt) {
        const lists = this.lists_;
        const returnList = [];
        if (lists.length > 0) {
            for (let i = 0; i < lists.length; i++) {
                if (this.checkListPosition(lists[i], mouseevt)) {
                    returnList.push(lists[i]);
                }
            }
            return returnList;
        }
        return false;
    },

    _getVariableByName(arr, variableName, isSelf, currentObjectId) {
        const object = _.result(Entry.playground, 'object');
        if (!currentObjectId && object) {
            currentObjectId = object.id;
        }

        for (let i = 0; i < arr.length; i++) {
            const v = arr[i];
            if (isSelf === true) {
                if (!v.object_ || v.object_ !== currentObjectId) {
                    continue;
                }
            } else if (isSelf === false) {
                if (v.object_) {
                    continue;
                }
            }

            if (v.getName() === variableName) {
                return v;
            }
        }
    },

    getVariableByName(variableName, isSelf, currentObjectId) {
        return this._getVariableByName(this.variables_, variableName, isSelf, currentObjectId);
    },

    getListByName(name, isSelf, currentObjectId) {
        return this._getVariableByName(this.lists_, name, isSelf, currentObjectId);
    },

    /**
     * Add variable
     * @param {Entry.Variable} variable
     * @return {boolean} return true when success
     */
    checkAllVariableName(name, variable, key = 'name_') {
        return this[variable].some(({ [key]: name_ }) => name_ === name);
    },

    _addVariableOrList(type, data) {
        if (!type) {
            return;
        }
        const panel = this._getAddPanel(type);
        // invisible 모드처럼 변수 패널(createDom)이 없으면 추가 패널 입력란도 없다.
        const name = panel.view ? panel.view.name.value.trim() : '';

        if (Entry.isTextMode) {
            const alertMsg = Entry.TextCodingUtil.validateNameIncludeSpace(name, type);
            if (alertMsg) {
                Entry.modal.alert(alertMsg);
                this.resetVariableAddPanel(type);
                return;
            }
        }

        const target = `${type}s_`;

        data = data || this._makeVariableData(type);

        this.resetVariableAddPanel(type);

        if (!(data instanceof Entry.Variable)) {
            data = Entry.Variable.create(data);
        }

        if (type === 'variable') {
            this.createVariableView(data);
        } else {
            this.createListView(data);
        }

        data.generateView(this[target].length);

        this[target].unshift(data);

        const playground = Entry.playground;

        if (playground) {
            const { blockMenu } = playground;
            if (blockMenu) {
                blockMenu.deleteRendered('variable');
            }
            playground.reloadPlayground();
        }

        this.select(data);
        this.updateList();
    },

    addVariable(variable) {
        this._addVariableOrList.call(this, 'variable', variable);
    },

    /**
     * Remove variable
     * @param {Entry.Variable} variable
     */
    removeVariable(variable) {
        if (!(variable instanceof Entry.Variable)) {
            variable = this.getVariable(variable.id);
        }

        if (this.selected == variable) {
            this.select(null);
        }

        variable.remove();
        const variables = this.variables_;
        variables.splice(variables.indexOf(variable), 1);
        Entry.playground.reloadPlayground();
        this.updateList();
    },

    /**
     * @param {Entry.Variable} variable
     * @param {String} name
     */
    changeVariableName(variable, name) {
        if (variable.name_ == name) {
            return;
        }

        if (Entry.isTextMode) {
            const alertMsg = Entry.TextCodingUtil.validateNameIncludeSpace(name, 'variable');
            if (alertMsg) {
                Entry.modal.alert(alertMsg);
                variable.listElement.nameField.value = variable.name_;
                return;
            }
        }

        if (Entry.isExist(name, 'name_', this.variables_)) {
            return this.changeVariableNameDuplicated(variable, 'variable', name);
        } else if (name.length > 10) {
            variable.listElement.nameField.value = variable.name_;
            return Entry.toast.alert(
                Lang.Workspace.variable_rename_failed,
                Lang.Workspace.variable_too_long
            );
        }
        variable.setName(name);
        variable.listElement.nameField.value = name;
        Entry.playground.reloadPlayground();
        Entry.toast.success(Lang.Workspace.variable_rename, Lang.Workspace.variable_rename_ok);
    },

    /**
     * @param {Entry.Variable} list
     * @param {String} name
     */
    changeListName(list, name) {
        if (list.name_ == name) {
            return;
        }

        if (Entry.isTextMode) {
            const alertMsg = Entry.TextCodingUtil.validateNameIncludeSpace(name, 'list');
            if (alertMsg) {
                Entry.modal.alert(alertMsg);
                list.listElement.nameField.value = list.name_;
                return;
            }
        }

        if (Entry.isExist(name, 'name_', this.lists_)) {
            return this.changeVariableNameDuplicated(list, 'list', name);
        } else if (name.length > 10) {
            Entry.toast.alert(Lang.Workspace.list_rename_failed, Lang.Workspace.list_too_long);
        } else {
            //name successfully changed
            list.name_ = name;
            list.updateView();
            Entry.playground.reloadPlayground();
            Entry.toast.success(Lang.Workspace.list_rename, Lang.Workspace.list_rename_ok);
        }

        list.listElement.nameField.value = list.name_;
    },

    /**
     * @param {Entry.Variable} variable or list
     * @param {string} type [variable, list]
     * @param {string} name
     */
    changeVariableNameDuplicated(variable, type, name) {
        const variables = this[`${type}s_`].filter(({ id_ }) => id_ !== variable.id_);
        const newName = Entry.getOrderedName(
            this._truncName(name, type, this._maxNameLength),
            variables,
            'name_'
        );

        variable.setName(newName);
        variable.listElement.nameField.value = newName;

        Entry.playground.reloadPlayground();
        Entry.toast.warning(Lang.Workspace[`${type}_rename`], Lang.Workspace[`${type}_dup`]);
    },

    /**
     * Remove list
     * @param {Entry.Variable} list
     */
    removeList(list) {
        if (!(list instanceof Entry.Variable)) {
            list = this.getList(list.id);
        }

        if (this.selected == list) {
            this.select(null);
        }
        list.remove();
        const lists = this.lists_;
        lists.splice(lists.indexOf(list), 1);
        Entry.playground.reloadPlayground();
        this.updateList();
    },

    /**
     * Add list for block
     * @param {list model} list
     * @return {boolean} return true when success
     */
    addList(list) {
        this._addVariableOrList.call(this, 'list', list);
    },

    /**
     * Apply map function to variables. But this not replace object with returned one.
     * So giving map function don't have to return object.
     * And this support another arguments.
     * @param {!function} mapFunction
     * @param {} param
     */
    mapVariable(mapFunction, param) {
        this.variables_.forEach(_.partial(mapFunction, _, param));
    },

    /**
     * @param {!function} mapFunction
     * @param {} param
     */
    mapList(mapFunction, param) {
        this.lists_.forEach(_.partial(mapFunction, _, param));
    },

    setListLength(list, value) {
        value = Number(value);
        const arr = this.selected.getArray();
        const times = value - arr.length;
        if (times && Entry.Utils.isNumber(value)) {
            if (times > 0) {
                _.times(times, () => this.selected.appendValue(0));
            } else {
                arr.length = value;
            }
        }
        this.updateListSettingView();
    },

    removeLocalVariables(objectId) {
        if (!objectId) {
            return;
        }

        [...this.variables_].forEach((v) => {
            if (v.object_ == objectId) {
                this.removeVariable(v);
            }
        });
    },

    setVariableSlidable(v, type, value) {
        //no type changed
        //just return
        if (v.getType() === type) {
            return;
        }
        const variables = this.variables_;
        const variableJSON = v.toJSON();
        variableJSON.variableType = type;
        const newVariable = Entry.Variable.create(variableJSON);
        variables.splice(variables.indexOf(v), 0, newVariable);
        if (value !== undefined) {
            variableJSON.value = value;
        }
        if (type === 'slide') {
            if (newVariable.getValue() < 0) {
                newVariable.setValue(0);
            } else if (newVariable.getValue() > 100) {
                newVariable.setValue(100);
            }
        }
        this.createVariableView(newVariable);
        this.removeVariable(v);
        this.updateSelectedVariable(newVariable);
        newVariable.generateView();
    },
};

export default variables;
