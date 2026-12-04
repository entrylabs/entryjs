// 변수 목록을 모으고, 파이썬 함수 정의를 엔트리 함수로 만드는 메서드.
// pyToBlock.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 PyToBlockParser.prototype 에 붙인다.

import EntryFunc from '../../../../../class/function';

const functions = {
    getVariables(program) {
        const nodes = program.body;

        nodes.map(function (n) {
            n = n.expression;
            let left = n.left;
            const right = n.right;
            let name;
            let type = 'variables_';
            const id = Entry.generateHash();
            let value;
            let array;

            if (n.operator != '=') {
                return;
            }

            if (right.type === 'NewExpression' && right.callee.property.name == 'list') {
                type = 'lists_';
                let temp = right.arguments.map(this.Node, this);

                temp = temp.map((m) => {
                    if (m.constructor === Object && 'params' in m) {
                        return {
                            data:
                                typeof m.params[0] === 'string'
                                    ? m.params[0].replace(/\\"/gi, '"')
                                    : m.params[0],
                        };
                    } else {
                        return { data: m };
                    }
                });

                array = temp;
            } else {
                value = this.getValue(right);
            }

            const functionType = `add${type[0].toUpperCase()}${type.slice(1, type.length - 2)}`;

            if (!Array.isArray(left)) {
                left = [left];
            }

            for (const key in left) {
                let object = false;
                const l = left[key];

                const obj = {
                    variableType: 'variable',
                    name: '',
                    visible: true,
                    object: {},
                    value: '',
                };
                if (array) {
                    obj.array = array;
                }
                if (value) {
                    obj.value = value;
                }

                if ('name' in l) {
                    name = l.name;
                } else {
                    object = this.object;
                    name = l.property.name;
                    object = object.id;
                }

                const existVar = this.variableExist(name, type);

                if (existVar) {
                    if (type == 'lists_') {
                        existVar.array_ = obj.array;
                        return;
                    }
                    existVar.value_ = this.getValue(right);
                    return;
                } else {
                    obj.variableType = type.slice(0, length - 2);
                    obj.name = name;
                    obj.object = object;
                    Entry.variableContainer[functionType](obj);
                }
            }
        }, this);

        return [];
    },

    createFunctionMap() {
        this._funcMap = {};
        const functions = Entry.variableContainer.functions_;
        for (const key in functions) {
            const funcSchema = Entry.block[`func_${key}`];
            const funcName = funcSchema.template.trim().split(' ')[0].trim();
            if (!this._funcMap[funcName]) {
                this._funcMap[funcName] = {};
            }
            this._funcMap[funcName][funcSchema.params.length - 1] = key;
        }
    },

    createFunction(component, funcName, blocks) {
        const params = component.arguments ? component.arguments.map(this.Node, this) : [];
        const functions = Entry.variableContainer.functions_;

        let funcId = Entry.generateHash();
        for (const key in functions) {
            const funcSchema = Entry.block[`func_${key}`];
            if (
                funcSchema.params.length === params.length + 1 &&
                funcSchema.template.trim().split(' ')[0].trim() === funcName
            ) {
                funcId = key;
                break;
            }
        }

        //함수 선언 블록 내 값블록
        let funcParamPointer = {
            type: 'function_field_label',
            params: [funcName],
        };
        //함수 선언 블록
        const funcDeclarationContent = {
            type: 'function_create',
            params: [funcParamPointer],
        };
        const func = {
            id: funcId,
            content: [[funcDeclarationContent]],
        };

        // 함수 선언 블록에 달린 코멘트 처리
        const comment = component.body.body[0].argument.callee.object.body.comment;
        if (comment) {
            funcDeclarationContent.comment = comment;
        }

        if (!this._funcMap[funcName]) {
            this._funcMap[funcName] = {};
        }
        this._funcMap[funcName][params.length] = func.id;

        while (params.length) {
            // generate param
            const param = params.shift();
            let paramId = EntryFunc.requestParamBlock('string');
            const newFuncParam = {
                type: 'function_field_string',
                params: [
                    {
                        type: paramId,
                    },
                ],
            };
            paramId = paramId.split('_')[1];
            this._funcParamMap[param] = paramId;
            funcParamPointer.params.push(newFuncParam);
            funcParamPointer = newFuncParam;
        }

        const definedBlocks = this.setParams(blocks); // function content
        this._funcParamMap = {};

        func.content[0] = func.content[0].concat(definedBlocks);

        func.content = JSON.stringify(func.content);
        if (functions[funcId]) {
            const targetFunc = functions[funcId];
            targetFunc.content = new Entry.Code(func.content);
            targetFunc.generateBlock(true);
            EntryFunc.generateWsBlock(targetFunc);
        } else {
            Entry.variableContainer.setFunctions([func]);
        }
    },
};

export default functions;
