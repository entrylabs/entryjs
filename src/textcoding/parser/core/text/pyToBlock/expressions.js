// 함수 호출, 이름, 대입, 값, 속성 접근, 연산 같은 식(expression) 노드를 블록으로 바꾸는 메서드.
// pyToBlock.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 PyToBlockParser.prototype 에 붙인다.

const expressions = {
    CallExpression(component) {
        const callee = component.callee;
        const args = component.arguments;
        let obj = this.Node(callee);
        if (obj.type && component.callee.type === 'Identifier') {
            // Duplicate name with variable
            obj = callee.name;
        }

        if (typeof obj === 'string' && callee.type === 'MemberExpression') {
            if (this[obj]) {
                return this[obj](component);
            } else {
                this.raiseError({
                    title: Lang.TextCoding[Entry.TextCodingError.TITLE_CONVERTING],
                    message: Lang.TextCoding.message_conv_undefined_function,
                    line: callee.loc,
                });
            }
        }

        if (callee.type === 'Identifier') {
            // global function
            if (this._funcMap[obj]) {
                const funcType = this._funcMap[obj][args.length];
                obj = { type: `func_${funcType}` };
            } else if (this[obj]) {
                // special block like len
                return this[obj](component);
            } else {
                const blockInfo = this.blockSyntax[obj];
                this.assert(blockInfo && blockInfo.key, '', callee, 'NO_FUNCTION', 'GENERAL');
                obj = this.Block({}, blockInfo);
            }
        }

        if (obj.preParams) {
            component.arguments = obj.preParams.concat(component.arguments);
            delete obj.preParams;
        }

        if (component.arguments) {
            obj.params = this.Arguments(obj.type, component.arguments, obj.params);
        }

        if (obj.type === 'is_press_some_key') {
            if (!component.arguments[0]) {
                throw new Error(`keyboard input is empty`);
            }
            const value = component.arguments[0].value;
            if (!Entry.KeyboardCode.map[typeof value === 'string' ? value.toLowerCase() : value]) {
                throw new Error(`${value} is not supported key name`);
            }
            obj.params = [
                `${
                    Entry.KeyboardCode.map[typeof value === 'string' ? value.toLowerCase() : value]
                }`,
            ];
        }

        return obj;
    },

    Identifier(component) {
        const name = component.name;

        if (this._isInFuncDef && this._funcParamMap[name]) {
            return {
                type: `stringParam_${this._funcParamMap[name]}`,
            };
        }

        const variable = Entry.variableContainer.getVariableByName(name);
        if (variable) {
            return {
                type: 'get_variable',
                params: [variable.id_],
            };
        }

        const list = Entry.variableContainer.getListByName(name);
        if (list) {
            return {
                type: 'get_list',
                params: [list.id_],
            };
        }
        return name;
    },

    AssignmentExpression(component) {
        const lefts = Array.isArray(component.left) ? component.left : [component.left];
        const results = [];

        for (const i in lefts) {
            const result = { params: [] };
            const left = lefts[i];
            let leftVar;
            switch (left.type) {
                case 'MemberExpression': {
                    result.type = 'change_value_list_index';
                    const leftName = left.object.name;
                    if (leftName === 'self') {
                        result.type = 'set_variable';
                        leftVar = Entry.variableContainer.getVariableByName(
                            left.property.name,
                            true,
                            this.object.id
                        );
                        if (!leftVar) {
                            Entry.variableContainer.addVariable({
                                variableType: 'variable',
                                name: left.property.name,
                                visible: true,
                                object: this.object.id,
                                value: 0,
                            });

                            leftVar = Entry.variableContainer.getVariableByName(
                                left.property.name,
                                true,
                                this.object.id
                            );
                        }

                        result.params.push(leftVar.id_);
                    } else {
                        leftVar = Entry.variableContainer.getListByName(leftName);
                        this.assert(leftVar, leftName, left.object, 'NO_LIST', 'LIST');
                        result.params.push(leftVar.id_);
                        result.params.push(this.ListIndex(this.Node(left.property.arguments[1])));
                    }
                    break;
                }
                case 'Identifier':
                    result.type = 'set_variable';
                    leftVar = Entry.variableContainer.getVariableByName(left.name, false);
                    if (!leftVar) {
                        Entry.variableContainer.addVariable({
                            variableType: 'variable',
                            name: left.name,
                            visible: true,
                            value: 0,
                        });
                        leftVar = Entry.variableContainer.getVariableByName(left.name, false);
                    }
                    result.params.push(leftVar.id_);
                    break;
                default:
                    this.assert(false, 'error', left, 'NO_SUPPORT', 'GENERAL');
            }

            let rightHand = this.Node(component.right);

            switch (component.operator) {
                case '=':
                    break;
                case '+=':
                    if (result.type === 'set_variable') {
                        result.type = 'change_variable';
                        break;
                    }
                case '-=':
                case '/=':
                case '*=':
                default: {
                    const operator = this.arithmeticOperator[component.operator[0]];
                    if (operator) {
                        let getBlock;
                        if (result.type === 'set_variable') {
                            getBlock = {
                                type: 'get_variable',
                                params: [leftVar.id_],
                            };
                        } else {
                            getBlock = {
                                type: 'value_of_index_from_list',
                                params: [
                                    undefined,
                                    leftVar.id_,
                                    undefined,
                                    this.ListIndex(this.Node(component.left.property.arguments[1])), // do not change this
                                ],
                            };
                        }
                        rightHand = {
                            type: 'calc_basic',
                            params: [getBlock, operator, rightHand],
                        };
                    }
                }
            }
            result.params.push(rightHand);
            results.push(result);
        }

        return results;
    },

    Literal(component, paramSchema, paramDef) {
        const value = component.value;
        switch (typeof value) {
            case 'boolean':
                return { type: value ? 'True' : 'False' };
            default:
        }
        const paramType = paramSchema ? paramSchema.type : 'Block';
        switch (paramType) {
            case 'DropdownDynamic':
                return this.DropdownDynamic(value, paramSchema);
            case 'Block':
                if (paramDef && paramDef.type) {
                    // process primitive block
                    return {
                        type: paramDef.type,
                        params: this.Arguments(paramDef.type, [component]),
                    };
                }
                return {
                    type: 'number',
                    params: [this.getValue(component)],
                };
            default:
                return this.getValue(component);
        }
    },

    MemberExpression(component) {
        let obj;
        const result = {};
        if (component.object.name === 'self') {
            // local variable
            let localVar = Entry.variableContainer.getVariableByName(
                component.property.name,
                true,
                this.object.id
            );
            if (localVar) {
                return {
                    type: 'get_variable',
                    params: [localVar.id_],
                };
            }
            localVar = Entry.variableContainer.getListByName(
                component.property.name,
                true,
                this.object.id
            );
            if (localVar) {
                return {
                    type: 'get_list',
                    params: [localVar.id_],
                };
            }
            this.assert(localVar, 'variable not exist', component);
        } else if (component.object.type === 'Literal') {
            // string member
            obj = '%2';
            result.preParams = [component.object];
        } else {
            obj = this.Node(component.object);
        }

        if (typeof obj === 'object') {
            // list member
            if (obj.type === 'get_list') {
                result.preParams = [obj.params[0]];
            } else {
                result.preParams = [component.object];
            }
            obj = '%2';
        }
        const property = component.property;
        let blockInfo;

        if (property.type === 'CallExpression') {
            return this.SubscriptIndex(component);
        } else if (property.name === '_pySlice') {
            blockInfo = this.blockSyntax['%2[%4:%6]'];
        } else {
            const rawSyntax = `${obj}.${property.name}`;
            // Legacy.Weather.xxx 처럼 세 단계 이상인 이름은 문법 표에
            // blockSyntax.Legacy['Weather.xxx'] 로 들어 있다.
            const [head, ...rest] = String(obj).split('.');
            const nestedKey = rest.length ? `${rest.join('.')}.${property.name}` : '';
            if (this.blockSyntax[obj] && this.blockSyntax[obj][property.name]) {
                if (this[rawSyntax]) {
                    return rawSyntax;
                }
                blockInfo = this.blockSyntax[obj][property.name];
            } else if (nestedKey && this.blockSyntax[head] && this.blockSyntax[head][nestedKey]) {
                blockInfo = this.blockSyntax[head][nestedKey];
            } else {
                return rawSyntax;
            } // block syntax not exist. pass to special
        }

        this.Block(result, blockInfo);

        return result;
    },

    UnaryExpression(component) {
        switch (component.operator) {
            case '!':
                return {
                    type: 'boolean_not',
                    params: [undefined, this.Node(component.argument)],
                };
            case '-':
            case '+': {
                const result = this.Node(component.argument);
                if (result.type === 'number') {
                    result.params = [component.operator + result.params[0]];
                    return result;
                } else {
                    return {
                        type: 'calc_basic',
                        params: [
                            {
                                type: 'number',
                                params: [`${component.operator}1`],
                            },
                            'MULTI',
                            result,
                        ],
                    };
                }
            }
            default:
                throw new Error(`Unary operator ${component.operator} is not supported`);
        }
    },

    LogicalExpression(component) {
        return {
            type: 'boolean_and_or',
            params: [
                this.Node(component.left),
                this.logicalOperator[component.operator],
                this.Node(component.right),
            ],
        };
    },

    BinaryExpression(component) {
        let operator = component.operator;
        let blockType;
        if (this.binaryOperator[operator]) {
            blockType = 'boolean_basic_operator';
            operator = this.binaryOperator[operator];
        } else if (this.arithmeticOperator[operator]) {
            // nt11576 이슈 9429, 파이썬 변환시 Number add 와 String concat parsing 버그 수정
            // 문자열이 섞인 식은 연산자와 상관없이 합치기 블록으로 바꾼다(4.0.24 와 같은 변환 결과).
            if (
                typeof component.left.value === 'string' ||
                typeof component.right.value === 'string'
            ) {
                return {
                    type: 'combine_something',
                    params: [
                        undefined,
                        this.Node(component.left),
                        undefined,
                        this.Node(component.right),
                        undefined,
                    ],
                };
            } else {
                blockType = 'calc_basic';
                operator = this.arithmeticOperator[operator];
            }
        } else if (this.divideOperator[operator]) {
            return {
                type: 'quotient_and_mod',
                params: [
                    undefined,
                    this.Node(component.left),
                    undefined,
                    this.Node(component.right),
                    undefined,
                    this.divideOperator[operator],
                ],
            };
        } else if (operator === '**') {
            this.assert(
                component.right.value === 2,
                component.right.value,
                component,
                'DEFAULT',
                'DEFAULT'
            );
            return {
                type: 'calc_operation',
                params: [undefined, this.Node(component.left), undefined, 'square'],
            };
        } else {
            throw new Error(`Not supported operator ${component.operator}`);
        }
        return {
            type: blockType,
            params: [this.Node(component.left), operator, this.Node(component.right)],
        };
    },

    NewExpression(component) {
        return this.Node(component.callee);
    },

    SubscriptIndex(component) {
        const obj = this.Node(component.object);
        let blockInfo;

        if (obj.type === 'get_list') {
            // string
            blockInfo = this.blockSyntax['%2[%4]'];
        } else {
            // var, list
            blockInfo = this.blockSyntax['%2[%4]#char_at'];
        }
        const result = this.Block({}, blockInfo);
        result.params = this.Arguments(result.type, component.property.arguments);
        return result;
    },
};

export default expressions;
