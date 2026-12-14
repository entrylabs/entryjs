// 식 노드(연산, 대입, 멤버, 함수 호출 등)를 블록으로 바꾸는 메서드.
// jsToBlock.js 가 Entry.JsToBlockParser.prototype 을 넘겨 불러서 붙인다.

export default function (p) {
    // Expression
    p.ThisExpression = function (node) {
        return this.scope.this;
    };

    p.ArrayExpression = function (node) {
        const elements = node.elements;

        throw {
            message: 'array는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.ObjectExpression = function (node) {
        const property = node.property;

        throw {
            message: 'object는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.Property = function (node) {
        const key = node.key;
        const value = node.value;
        const kind = node.kind;

        throw {
            message: 'init, get, set은 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.FunctionExpression = function (node) {
        throw {
            message: 'function은 지원하지 않는 표현식 입니다.',
            node,
        };
    };
    // unary expression

    p.UnaryExpression = function (node) {
        const operator = node.operator;
        const prefix = node.prefix;
        const args = node.argument;

        throw {
            message: `${operator}은(는) 지원하지 않는 명령어 입니다.`,
            node,
        };
    };

    p.UnaryOperator = function () {
        return ['-', '+', '!', '~', 'typeof', 'void', 'delete'];
    };

    p.updateOperator = function () {
        return ['++', '--'];
    };

    //Binary expression
    p.BinaryOperator = function () {
        return [
            '==',
            '!=',
            '===',
            '!==',
            '<',
            '<=',
            '>',
            '>=',
            '<<',
            '>>',
            '>>>',
            '+',
            '-',
            '*',
            '/',
            '%',
            ',',
            '^',
            '&',
            'in',
            'instanceof',
        ];
    };

    p.AssignmentExpression = function (node) {
        const operator = node.operator;
        const left = node.left;
        const right = node.right;

        throw {
            message: `${operator}은(는) 지원하지 않는 명령어 입니다.`,
            node,
        };
    };

    p.AssignmentOperator = function () {
        return ['=', '+=', '-=', '*=', '/=', '%=', '<<=', '>>=', '>>>=', ',=', '^=', '&='];
    };

    p.BinaryExpression = function (node) {
        let result;
        let type;
        let args;
        let paramsMeta;
        let p;
        let paramType;
        let pendingArg;
        let i;
        let argument;
        let param;
        result = {};
        const structure = {};
        let operator = String(node.operator);
        const nodeLeftName = node.left.name;

        switch (operator) {
            case '==':
                if (
                    nodeLeftName == 'object_up' ||
                    nodeLeftName == 'object_right' ||
                    nodeLeftName == 'object_down'
                ) {
                    type = 'ai_boolean_object';
                } else if (
                    nodeLeftName == 'radar_up' ||
                    nodeLeftName == 'radar_right' ||
                    nodeLeftName == 'radar_down'
                ) {
                    type = 'ai_boolean_distance';
                } else {
                    type = null;
                }
                break;
            case '<':
                type = 'ai_boolean_distance';
                break;
            case '<=':
                type = 'ai_boolean_distance';
                break;
            case '>':
                type = 'ai_boolean_distance';
                break;
            case '>=':
                type = 'ai_boolean_distance';
                break;

            default:
                operator = operator;
        }

        if (type) {
            const params = [];
            const left = node.left;

            if (left.type == 'Literal' || left.type == 'Identifier') {
                args = [];
                args.push(left);
                paramsMeta = Entry.block[type].params;

                for (p in paramsMeta) {
                    paramType = paramsMeta[p].type;
                    if (paramType == 'Indicator') {
                        pendingArg = { raw: null, type: 'Literal', value: null };
                        if (p < args.length) {
                            args.splice(p, 0, pendingArg);
                        }
                    } else if (paramType == 'Text') {
                        pendingArg = { raw: '', type: 'Literal', value: '' };
                        if (p < args.length) {
                            args.splice(p, 0, pendingArg);
                        }
                    }
                }

                for (i in args) {
                    argument = args[i];

                    param = this[argument.type](argument);
                    param = Entry.TextCodingUtil.radarVariableConvertor(param);

                    if (param && param != null) {
                        params.push(param);
                    }
                }
            } else {
                param = this[left.type](left);
                param = Entry.TextCodingUtil.radarVariableConvertor(param);
                if (param) {
                    params.push(param);
                }
            }

            operator = String(node.operator);
            if (operator) {
                operator = Entry.TextCodingUtil.jTobBinaryOperatorConvertor(operator);
                param = operator;
                if (param) {
                    params.push(param);
                }

                structure.operator = operator;
            }

            const right = node.right;

            if (right.type == 'Literal' || right.type == 'Identifier') {
                args = [];
                args.push(right);
                paramsMeta = Entry.block[type].params;

                for (p in paramsMeta) {
                    paramType = paramsMeta[p].type;
                    if (paramType == 'Indicator') {
                        pendingArg = { raw: null, type: 'Literal', value: null };
                        if (p < args.length) {
                            args.splice(p, 0, pendingArg);
                        }
                    } else if (paramType == 'Text') {
                        pendingArg = { raw: '', type: 'Literal', value: '' };
                        if (p < args.length) {
                            args.splice(p, 0, pendingArg);
                        }
                    }
                }

                for (i in args) {
                    argument = args[i];
                    param = this[argument.type](argument);

                    if (typeof param == 'string') {
                        const nameTokens = param.split('_');

                        if (nameTokens[0] == 'radar') {
                            result = {};
                            result.type = 'ai_distance_value';
                            result.params = [];
                            result.params.push(nameTokens[1].toUpperCase());
                            param = result;
                        }
                    }

                    if (param && param != null) {
                        if (type == 'ai_boolean_object') {
                            param = param.params[0];
                            params.splice(1, 1);
                        }

                        param = Entry.TextCodingUtil.tTobDropdownValueConvertor(param);
                        params.push(param);

                        if (
                            params[2] &&
                            params[2].type != 'text' &&
                            params[2].type != 'ai_distance_value'
                        ) {
                            throw {
                                message: '지원하지 않는 표현식 입니다.',
                                node: node.test,
                            };
                        }
                    }
                }
            } else {
                param = this[right.type](right);
                if (type == 'ai_boolean_object') {
                    param = param.params[0];
                    params.splice(1, 1);
                }

                if (param) {
                    params.push(param);
                }
            }

            structure.type = type;
            structure.params = params;
        } else {
            throw {
                message: '지원하지 않는 표현식 입니다.',
                node: node.test,
            };
        }

        result = structure;

        return result;
    };

    p.LogicalExpression = function (node) {
        let type;
        let args;
        let paramsMeta;
        let p;
        let paramType;
        let pendingArg;
        let i;
        let argument;
        let param;
        const structure = {};

        let operator = String(node.operator);

        switch (operator) {
            case '&&':
                type = 'ai_boolean_and';
                break;
            default:
                type = 'ai_boolean_and';
                break;
        }

        const params = [];
        const left = node.left;

        if (left.type == 'Literal' || left.type == 'Identifier') {
            args = [];
            args.push(left);
            paramsMeta = Entry.block[type].params;

            for (p in paramsMeta) {
                paramType = paramsMeta[p].type;
                if (paramType == 'Indicator') {
                    pendingArg = { raw: null, type: 'Literal', value: null };
                    if (p < args.length) {
                        args.splice(p, 0, pendingArg);
                    }
                } else if (paramType == 'Text') {
                    pendingArg = { raw: '', type: 'Literal', value: '' };
                    if (p < args.length) {
                        args.splice(p, 0, pendingArg);
                    }
                }
            }

            for (i in args) {
                argument = args[i];
                param = this[argument.type](argument);
                if (param && param != null) {
                    params.push(param);
                }
            }
        } else {
            param = this[left.type](left);
            if (param) {
                params.push(param);
            }
        }

        operator = String(node.operator);
        if (operator) {
            operator = Entry.TextCodingUtil.logicalExpressionConvert(operator);
            param = operator;
            params.push(param);
        }

        const right = node.right;

        if (right.type == 'Literal' || right.type == 'Identifier') {
            args = [];
            args.push(right);
            paramsMeta = Entry.block[type].params;
            //var paramsDefMeta = Entry.block[type].def.params;

            for (p in paramsMeta) {
                paramType = paramsMeta[p].type;
                if (paramType == 'Indicator') {
                    pendingArg = { raw: null, type: 'Literal', value: null };
                    if (p < args.length) {
                        args.splice(p, 0, pendingArg);
                    }
                } else if (paramType == 'Text') {
                    pendingArg = { raw: '', type: 'Literal', value: '' };
                    if (p < args.length) {
                        args.splice(p, 0, pendingArg);
                    }
                }
            }

            for (i in args) {
                argument = args[i];
                param = this[argument.type](argument);

                if (param && param != null) {
                    params.push(param);
                }
            }

            if (
                params[0].type != 'True' &&
                params[0].type != 'ai_boolean_distance' &&
                params[0].type != 'ai_boolean_object' &&
                params[0].type != 'ai_boolean_and' &&
                params[0].type != 'ai_distance_value'
            ) {
                throw {
                    message: '지원하지 않는 명렁어 입니다.',
                    node,
                };
            }

            if (
                params[2].type != 'True' &&
                params[2].type != 'ai_boolean_distance' &&
                params[2].type != 'ai_boolean_object' &&
                params[2].type != 'ai_boolean_and' &&
                params[2].type != 'ai_distance_value'
            ) {
                throw {
                    message: '지원하지 않는 명렁어 입니다.',
                    node,
                };
            }
        } else {
            param = this[right.type](right);
            if (param) {
                params.push(param);
            }
        }

        structure.type = type;
        structure.params = params;

        const result = structure;
        return result;
    };

    p.LogicalOperator = function () {
        return ['||', '&&'];
    };

    p.MemberExpression = function (node) {
        let object = node.object;
        let property = node.property;
        const computed = node.computed;

        object = this[object.type](object);

        property = this[property.type](property, object);

        if (!(Object(object) === object && Object.getPrototypeOf(object) === Object.prototype)) {
            throw {
                message: `${object}은(는) 잘못된 멤버 변수입니다.`,
                node,
            };
        }

        const blockType = property;
        if (!blockType) {
            throw {
                message: `${property}이(가) 존재하지 않습니다.`,
                node,
            };
        }
        return blockType;
    };

    p.ConditionalExpression = function (node) {
        const test = node.test;
        const alternate = node.alternate;
        const consequent = node.consequent;

        throw {
            message: '지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.UpdateExpression = function (node) {
        const operator = node.operator;
        const args = node.argument;
        const prefix = node.prefix;

        throw {
            message: `${operator}은(는) 지원하지 않는 명렁어 입니다.`,
            node,
        };
    };

    p.CallExpression = function (node) {
        let paramBlock;
        const callee = node.callee;
        const args = node.arguments;
        const params = [];
        const blockType = this[callee.type](callee);

        const type = this.syntax.Scope[blockType];
        const block = Entry.block[type];
        const blockParams = block.params;

        for (let i = 0; i < args.length; i++) {
            const arg = args[i];
            const value = this[arg.type](arg, type);
            const paramType = blockParams[i].type;

            if (paramType == 'Dropdown') {
                params.push(value);
            } else if (paramType === 'Block') {
                if (typeof value == 'string') {
                    paramBlock = { type: 'text', params: [value] };
                } else if (typeof value == 'number') {
                    paramBlock = { type: 'number', params: [value] };
                } else {
                    paramBlock = value;
                }
                params.push(paramBlock);
            } else {
                params.push(value);
            }

            if (value.type !== paramType && this._parentParser) {
                const title = Lang.Msgs.warn;
                //lineNubmer start from 0
                const lineNumber =
                    this._parentParser.getLineNumber(node.start, node.end).from.line + 1;
                let content = Lang.TextCoding.warn_unnecessary_arguments;
                content = content
                    .replace('&(calleeName)', callee.name)
                    .replace('&(lineNumber)', lineNumber);
                Entry.toast.warning(title, content);
            }
        }

        return {
            type,
            params,
        };
    };

    p.NewExpression = function (node) {
        throw {
            message: 'new는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.SequenceExpression = function (node) {
        const expressions = node.expressions;

        throw {
            message: 'SequenceExpression 지원하지 않는 표현식 입니다.',
            node,
        };
    };
}
