/*
 *
 */
'use strict';

import statements from './pyToBlock/statements';
import expressions from './pyToBlock/expressions';
import params from './pyToBlock/params';
import functions from './pyToBlock/functions';

Entry.PyToBlockParser = class {
    constructor(blockSyntax) {
        this._type = 'PyToBlockParser';
        this.dic = blockSyntax['#dic'];
        this.blockSyntax = blockSyntax;

        this._funcParamMap = {};
        this._funcMap = {};

        this._isInFuncDef = false;

        this.util = Entry.TextCodingUtil;

        this.binaryOperator = {
            '==': 'EQUAL',
            '!=': 'NOT_EQUAL',
            '>': 'GREATER',
            '<': 'LESS',
            '>=': 'GREATER_OR_EQUAL',
            '<=': 'LESS_OR_EQUAL',
        };

        this.arithmeticOperator = {
            '+': 'PLUS',
            '-': 'MINUS',
            '*': 'MULTI',
            '/': 'DIVIDE',
        };

        this.divideOperator = {
            '//': 'QUOTIENT',
            '%': 'MOD',
        };

        this.logicalOperator = {
            '&&': 'AND',
            '||': 'OR',
        };
    }

    Programs(astArr) {
        try {
            return this.processPrograms(astArr);
        } catch (error) {
            throw error;
        }
    }

    raiseError({ title = '', message = '', line }) {
        throw { title, message, line };
    }

    processPrograms(astArr) {
        this.createFunctionMap();
        this._funcParamMap = {};
        this._isInFuncDef = false;
        const ws = Entry.playground.mainWorkspace;
        if (ws && !ws.board.code) {
            return [];
        }
        this.object = ws ? ws.board.code.object : Entry.playground.object;

        let result;
        if (!astArr[0]) {
            return [];
        }
        const astArrBody = astArr[0].body;
        const hasVariable =
            astArrBody &&
            astArrBody[0] &&
            astArrBody[0].type === 'ExpressionStatement' &&
            astArrBody[0].expression.type === 'AssignmentExpression';

        if (hasVariable) {
            const variableArr = this.getVariables(astArr[0]);
            astArr.splice(0, 1);
            const contentArr = astArr.map(this.Node, this);

            result = variableArr.concat(contentArr);
        } else {
            result = astArr.map(this.Node, this);
        }

        return result.filter((t) => t.length > 0);
    }

    // UpdateExpression(component) {};

    // ThisExpression(component) {};

    /**
     * util Function
     */

    Node(...args) {
        const nodeType = args[0];
        let node = args[1];
        let hasType = false;
        if (typeof nodeType === 'string' && nodeType !== node.type) {
            this.assert(
                false,
                node.name || node.value || node.operator,
                node,
                'NO_SUPPORT',
                'GENERAL'
            );
        } else if (typeof nodeType === 'string') {
            hasType = true;
        }

        if (hasType) {
            args.shift();
        }

        node = args[0];

        if (!this[node.type]) {
            throw new Error(`${node.type} is not supported`);
        }
        return this[node.type](...args);
    }

    PySyntax(blockSchema, defaultParams) {
        if (defaultParams) {
            const syntaxes = blockSchema.syntax.py.filter((s) => {
                if (!s.params) {
                    return false;
                }
                let isSame = true;
                s.params.map((p, index) => {
                    if (p != defaultParams[index]) {
                        isSame = false;
                    }
                });
                return isSame;
            });
            if (syntaxes.length) {
                return syntaxes[0].syntax;
            }
        }
        const syntaxObj = blockSchema.syntax.py[0];
        return syntaxObj.syntax || syntaxObj;
    }

    CodeMap(blockType) {
        for (const objName in Entry.CodeMap) {
            if (Entry.CodeMap[objName] && Entry.CodeMap[objName][blockType]) {
                return Entry.CodeMap[objName][blockType];
            }
        }
    }

    Block(result, blockInfo) {
        result.type = blockInfo.key;

        if (blockInfo.params) {
            result.params = blockInfo.params.concat();
        }
        return result;
    }

    ListIndex(param) {
        if (this.isParamPrimitive(param)) {
            // literal
            param.params = [Number(param.params[0]) + 1];
        } else if (
            param.type === 'calc_basic' && // x - 1
            param.params[1] === 'MINUS' &&
            this.isParamPrimitive(param.params[2]) &&
            `${param.params[2].params[0]}` === '1'
        ) {
            param = param.params[0];
        } else {
            param = {
                type: 'calc_basic',
                params: [
                    param,
                    'PLUS',
                    {
                        type: 'text',
                        params: ['1'],
                    },
                ],
            };
        }
        return param;
    }

    isParamPrimitive(param) {
        return param && (param.type === 'number' || param.type === 'text');
    }

    assert(data, keyword, errorNode, message, subject) {
        if (data) {
            return;
        }
        Entry.TextCodingError.error(
            Entry.TextCodingError.TITLE_CONVERTING,
            Entry.TextCodingError[`MESSAGE_CONV_${message || 'NO_SUPPORT'}`],
            keyword,
            errorNode.loc,
            Entry.TextCodingError[`SUBJECT_CONV_${subject || 'GENERAL'}`]
        );
    }

    variableExist(name, type) {
        let variables_ = Entry.variableContainer[type];
        variables_ = variables_.map((v) => v.name_);

        if (variables_.indexOf(name) > -1) {
            return Entry.variableContainer[type][variables_.indexOf(name)];
        }
        return false;
    }

    /**
     * Special Blocks
     */

    len(component) {
        const param = this.Node(component.arguments[0]);
        this.assert(
            !(typeof param === 'string' && component.arguments[0].type === 'Identifier'),
            param,
            component.arguments[0],
            'NO_VARIABLE',
            'VARIABLE'
        );

        if (param.type === 'get_list') {
            // string len
            return {
                type: 'length_of_list',
                params: [undefined, param.params[0]],
            };
        } else {
            // array len
            return {
                type: 'length_of_string',
                params: [undefined, param],
            };
        }
    }

    ['Hamster.note'](component) {
        let blockInfo;
        if (component.arguments.length > 2) {
            blockInfo = this.blockSyntax.Hamster.note;
        } else {
            blockInfo = this.blockSyntax.Hamster['note#0'];
            component.arguments.shift();
        }
        const obj = this.Block({}, blockInfo);
        obj.params = this.Arguments(blockInfo.key, component.arguments);
        if (component.arguments.length > 2) {
            obj.params[0] =
                Entry.CodeMap.Hamster.hamster_play_note_for[0][this.toLowerCase(obj.params[0])];
        }
        return obj;
    }

    ['Hamster.line_tracer_mode'](component) {
        return this.Special(component, 'Hamster', 'line_tracer_mode');
    }

    ['Hamster.io_mode_a'](component) {
        return this.Special(component, 'Hamster', 'io_mode_a');
    }

    ['Hamster.io_mode_b'](component) {
        return this.Special(component, 'Hamster', 'io_mode_b');
    }

    ['Hamster.io_modes'](component) {
        return this.Special(component, 'Hamster', 'io_modes');
    }

    ['Hamster.leds'](component) {
        return this.Special(component, 'Hamster', 'leds');
    }

    ['Hamster.left_led'](component) {
        return this.Special(component, 'Hamster', 'left_led');
    }

    ['Hamster.right_led'](component) {
        return this.Special(component, 'Hamster', 'right_led');
    }

    ['__pythonRuntime.ops.in'](component) {
        // "10 in list"
        return {
            type: 'is_included_in_list',
            params: this.Arguments('is_included_in_list', component.arguments),
        };
    }

    Special(component, name, key) {
        const result = {};
        let param = this.Node(component.arguments[0]);
        if (this.isParamPrimitive(param)) {
            param = param.params[0];
        }
        const blockInfo = this.blockSyntax[name][`${key}(${param})`];

        this.Block(result, blockInfo);
        return result;
    }

    /**
     * Not Supported
     */

    // RegExp(component) {};

    // Function(component) {};

    // EmptyStatement(component) {};

    // DebuggerStatement(component) {};

    // WithStatement(component) {};

    // LabeledStatement(component) {};

    // SwitchStatement(component) {};

    // SwitchCase(component) {};

    // ThrowStatement(component) {};

    // TryStatement(component) {};

    // CatchClause(component) {};

    // DoWhileStatement(component) {
    //     return component.body.map(this.Node,  this);
    // };

    // ArrayExpression(component) {};

    // ObjectExpression(component) {};

    // Property(component) {};

    // ConditionalExpression(component) {};

    // SequenceExpression(component) {};

    searchSyntax(datum) {
        //legacy
        let schema;
        let appliedParams;
        let doNotCheckParams = false;

        if (datum instanceof Entry.BlockView) {
            schema = datum.block._schema;
            appliedParams = datum.block.data.params;
        } else if (datum instanceof Entry.Block) {
            schema = datum._schema;
            appliedParams = datum.params;
        } else {
            schema = datum;
            doNotCheckParams = true;
        }

        if (schema && schema.syntax) {
            const syntaxes = schema.syntax.py.concat();
            while (syntaxes.length) {
                let isFail = false;
                const syntax = syntaxes.shift();
                if (typeof syntax === 'string') {
                    return { syntax, template: syntax };
                }
                if (syntax.params) {
                    for (let i = 0; i < syntax.params.length; i++) {
                        if (
                            doNotCheckParams !== true &&
                            syntax.params[i] &&
                            syntax.params[i] !== appliedParams[i]
                        ) {
                            isFail = true;
                            break;
                        }
                    }
                }
                if (!syntax.template) {
                    syntax.template = syntax.syntax;
                }
                if (isFail) {
                    continue;
                }
                return syntax;
            }
        }
        return null;
    }

    toLowerCase(data) {
        if (data && data.toLowerCase) {
            return data.toLowerCase();
        } else {
            return data;
        }
    }
};

// 문장·식 노드 변환, 블록 인자 변환, 변수·함수 만들기 메서드는 pyToBlock/ 에 나눠 두었다.
// 클래스 메서드처럼 열거되지 않게 붙인다.
[statements, expressions, params, functions].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(Entry.PyToBlockParser.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});
