// VariableContainer 의 변수·신호·함수를 JSON 으로 만들고 복제본의 지역 변수를 만드는 메서드.
// variable_container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import _includes from 'lodash/includes';

const serialize = {
    /**
     * convert this variable's data to JSON.
     * @return {JSON}
     */
    getVariableJSON() {
        return [
            ...this.variables_,
            ...this.lists_,
            _.result(Entry.engine, 'projectTimer'),
            _.result(Entry.container, 'inputValue'),
        ]
            .filter(_.identity)
            .map((v) => (v.toJSON ? v.toJSON() : v));
    },

    /**
     * convert this message's data to JSON.
     * @return {JSON}
     */
    getMessageJSON() {
        return this.messages_.map(_.partial(_.pick, _, 'id', 'name'));
    },

    /**
     * convert this function's data to JSON.
     * @return {JSON}
     */
    getFunctionJSON() {
        return _.reduce(
            this.functions_,
            (acc, { id, content, type = 'normal', useLocalVariables, localVariables }) => [
                ...acc,
                {
                    id,
                    type,
                    localVariables,
                    useLocalVariables,
                    content: content.stringify(),
                },
            ],
            []
        );
    },

    addCloneLocalVariables(param) {
        const that = this;

        //variables
        this.variables_
            .reduce((acc, variable) => {
                const cloned = clone(variable, param, 'variables_');
                cloned && acc.push(cloned);
                return acc;
            }, [])
            .forEach(this.addVariable.bind(this));

        //lists
        this.lists_
            .reduce((acc, list) => {
                const cloned = clone(list, param, 'lists_');
                cloned && acc.push(cloned);
                return acc;
            }, [])
            .forEach(this.addList.bind(this));

        function clone(variable, param, nameSpace) {
            //not a local variable
            const _object = variable.object_;
            if (!_object || _object !== param.objectId) {
                return;
            }

            const cloned = variable.toJSON();
            cloned.originId = cloned.id;
            cloned.id = Entry.generateHash();
            cloned.object = param.newObjectId;
            cloned.name = that.checkAllVariableName(cloned.name, nameSpace)
                ? Entry.getOrderedName(cloned.name, that[nameSpace], 'name_')
                : cloned.name;
            delete cloned.x;
            delete cloned.y;

            const json = param.json;
            json.script = json.script.replace(new RegExp(cloned.originId, 'g'), cloned.id);
            return cloned;
        }
    },

    getObjectVariables(blockList, keys) {
        const findFuncKeys = keys || {};
        let functions = [];
        const jsonData = this.getVariableJSONByBlockList(blockList);
        let variables = jsonData.variables;
        let messages = jsonData.messages;

        blockList.forEach((block) => {
            const type = block.type;
            if (type && type.indexOf('func_') === 0) {
                const id = type.substr(5);
                if (!findFuncKeys[id]) {
                    const func = this.functions_[id];
                    findFuncKeys[id] = true;
                    functions.push({
                        id,
                        content: JSON.stringify(func.content.toJSON()),
                        type: func.type,
                        localVariables: func.localVariables,
                        useLocalVariables: func.useLocalVariables,
                    });

                    const contentBlockList = func.content.getBlockList();
                    const jsonData = this.getObjectVariables(contentBlockList, findFuncKeys);
                    functions = _.unionBy(functions, jsonData.functions, 'id');
                    variables = _.unionBy(variables, jsonData.variables, 'id');
                    messages = _.unionBy(messages, jsonData.messages, 'id');
                }
            }
        });

        return {
            functions,
            variables,
            messages,
        };
    },

    getVariableJSONByBlockList(blockList) {
        const variables = [];
        const messages = [];
        const variableSet = [...this.variables_, ...this.lists_, ...this.messages_].reduce(
            (acc, data) => {
                acc[data.id_ || data.id] = data;
                return acc;
            },
            {}
        );

        blockList.forEach((block) => {
            const data = block.data || {};
            const type = data.type;
            if (!type) {
                return;
            }
            const isMessage = _includes(EntryStatic.messageBlockList, type);
            const isVariable = _includes(EntryStatic.variableBlockList, type);

            if (isMessage || isVariable) {
                block.data.params.forEach((param) => {
                    if (typeof param === 'string' && !!variableSet[param]) {
                        const item = variableSet[param];
                        if (isVariable) {
                            variables.push(item.toJSON());
                        } else {
                            messages.push({
                                id: item.id,
                                name: item.name,
                            });
                        }
                        variableSet[param] = undefined;
                    }
                });
            }
        });

        return {
            variables,
            messages,
        };
    },
};

export default serialize;
