// 블록 인자 자리에 들어갈 값을 인자 종류(드롭다운, 숫자, 블록 등)에 맞게 바꾸는 메서드.
// pyToBlock.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 PyToBlockParser.prototype 에 붙인다.

const params = {
    Arguments(blockType, args, defaultParams) {
        let defParams;
        let sortedArgs;
        const blockSchema = Entry.block[blockType];
        if ((blockType && blockType.substr(0, 5) === 'func_') || !blockSchema) {
            // function block, etc
            sortedArgs = args;
        } else {
            const syntax = this.PySyntax(blockSchema, defaultParams);
            const indexes = syntax.match(/%\d+/g, '');
            if (!indexes) {
                return defaultParams || [];
            }
            sortedArgs = defaultParams || [];

            for (let i = 0; i < indexes.length; i++) {
                const idx = parseInt(indexes[i].substring(1), 10) - 1;
                sortedArgs[idx] = args[i];
            }
            defParams =
                blockSchema.def && blockSchema.def.params ? blockSchema.def.params : undefined;
        }
        let results = sortedArgs.map((arg, index) => {
            if (arg && arg.type) {
                const paramSchema = blockSchema ? blockSchema.params[index] : null;
                let param = this.Node(
                    arg,
                    arg.type === 'Literal' ? paramSchema : undefined,
                    arg.type === 'Literal' && defParams ? defParams[index] : undefined
                );
                this.assert(
                    !(typeof param === 'string' && arg.type === 'Identifier'),
                    param,
                    arg,
                    'NO_VARIABLE',
                    'VARIABLE'
                );

                // 스키마가 아직 없는 블록(정의 중인 함수를 본문에서 재귀 호출하는 경우)은
                // 함수 블록 매개변수(type: 'Block')처럼 값을 그대로 둔다.
                if (!paramSchema) {
                    return param;
                }

                if (paramSchema.type !== 'Block' && param && param.params) {
                    // for list and variable dropdown
                    param = param.params[0];
                } else if (paramSchema.type === 'Block' && paramSchema.isListIndex) {
                    param = this.ListIndex(param);
                }

                return param;
            } else {
                return arg;
            } // default params
        }, this);

        const codeMap = this.CodeMap(blockType);
        if (codeMap) {
            results = results.map((arg, index) => {
                if (codeMap[index] && arg) {
                    return codeMap[index][this.toLowerCase(arg)] || arg;
                } else {
                    return arg;
                }
            }, this);
        }

        return results;
    },

    getValue(component) {
        let value;
        if (component.type === 'Literal') {
            value = component.raw;
            if (value === 'None') {
                return;
            } else if (component.value === undefined) {
                value = 0;
            } else if (!component.value) {
                value = component.value;
            } else if (component.value.constructor === String) {
                if (component.raw.includes('"') || component.raw.includes("'")) {
                    value = component.raw.substr(1, component.raw.length - 2);
                } else {
                    value = component.raw;
                }
            } else if (component.value.constructor === Number) {
                value = component.value;
            }

            return value;
        } else {
            value = this.Node(component);
            return value.params && value.params[0] ? value.params[0] : null;
        }
    },

    getMessage(name) {
        if (!name) {
            return;
        }
        name = name.replace(/_space_/gi, ' ');

        let objects = Entry.variableContainer.messages_.filter((obj) => obj.name === name);

        if (objects.length <= 0) {
            Entry.variableContainer.addMessage({
                name,
            });
            objects = Entry.variableContainer.messages_.filter((obj) => obj.name === name);
        }

        let object;
        if (objects && objects.length > 0) {
            object = objects[0].id;
        } else {
            object = name;
        }

        return object;
    },

    DropdownDynamic(value, paramSchema) {
        if (_.isFunction(paramSchema.menuName)) {
            return value;
        }
        let object;
        let objects;
        switch (paramSchema.menuName) {
            case 'sprites':

            case 'spritesWithMouse':
                objects = Entry.container.objects_.filter((obj) => obj.name === value);

                if (objects && objects.length > 0) {
                    object = objects[0].id;
                } else {
                    object = value;
                }

                return object;

            case 'spritesWithSelf':
                if (!value) {
                    object = 'None';
                } else if (value == 'self') {
                    object = value;
                } else {
                    objects = Entry.container.objects_.filter((obj) => obj.name === value);

                    object = objects[0].id;
                }

                return object;
            case 'collision':
                objects = Entry.container.objects_.filter((obj) => obj.name === value);

                if (objects && objects.length > 0) {
                    object = objects[0].id;
                } else {
                    object = value;
                }

                return object;

            case 'pictures': {
                const picture = this.object.getPicture(value);
                return picture ? picture.id : undefined;
            }
            case 'messages':
                return this.getMessage(value);
            case 'variables': {
                if (!value) {
                    return;
                }
                value = value.split('.');
                let variable;
                if (value.length > 1) {
                    // self variable
                    variable = Entry.variableContainer.getVariableByName(
                        value[1],
                        true,
                        this.object.id
                    );
                } else {
                    variable = Entry.variableContainer.getVariableByName(
                        value[0],
                        false,
                        this.object.id
                    );
                }
                return variable ? variable.id_ : undefined;
            }
            case 'lists': {
                if (!value) {
                    return;
                }
                value = value.split('.');
                let list;
                if (value.length > 1) {
                    // self variable
                    list = Entry.variableContainer.getListByName(value[1], true, this.object.id);
                } else {
                    list = Entry.variableContainer.getListByName(value[0], false, this.object.id);
                }
                return list ? list.id_ : undefined;
            }
            case 'scenes': {
                const scenes = Entry.scene.scenes_.filter((s) => s.name === value);
                return scenes[0] ? scenes[0].id : undefined;
            }
            case 'sounds': {
                if (!value) {
                    return undefined;
                }
                const sound = this.object.getSound(value);
                return sound ? sound.id : undefined;
            }
            case 'clone':
            case 'textBoxWithSelf': {
                // 이 분기만의 object 다. 감싸지 않으면 switch 전체에서 바깥 object 를 가려
                // 앞 분기(sprites 등)의 대입이 TDZ ReferenceError 를 냈다.
                let object;

                if (!value) {
                    object = null;
                } else if (value == 'self') {
                    object = value;
                } else {
                    const objects = Entry.container.objects_.filter((obj) => obj.name === value);

                    object = objects[0] ? objects[0].id : null;
                }

                return object;
            }
            case 'fonts': {
                const font = EntryStatic.fonts.find(({ family }) => family === value);
                return font ? font.family : undefined;
            }
            case 'objectSequence':
            case 'blockCount':
                return value;
        }
    },

    setParams(params) {
        const definedBlocks = params.length
            ? params.map(function (n) {
                  const result = this.Node(n);
                  this.assert(typeof result === 'object', '', n, 'NO_SUPPORT', 'GENERAL');
                  return result;
              }, this)
            : [];

        let results = [];
        for (let i = 0; i < definedBlocks.length; i++) {
            const db = definedBlocks[i];

            if (Array.isArray(db)) {
                results = results.concat(db);
            } else {
                results.push(db);
            }
        }

        return results.filter((b) => b.constructor === Object);
    },
};

export default params;
