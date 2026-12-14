// 프로그램, 변수 선언, 반복문, 조건문, 함수 정의처럼 문장(statement) 노드를 블록으로 바꾸는 메서드.
// pyToBlock.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 PyToBlockParser.prototype 에 붙인다.

const statements = {
    Program(component) {
        const thread = component.body.map((n) => {
            const result = this.Node(n);
            this.assert(typeof result === 'object', '', n, 'NO_SUPPORT', 'GENERAL');
            return result;
        }, this);
        if (thread[0].constructor === Array) {
            return thread[0];
        } else {
            return thread;
        }
    },

    ExpressionStatement(component) {
        const expression = component.expression;
        const result = this.Node(expression);
        if (expression.comment) {
            result.comment = expression.comment;
        }

        return result;
    },

    VariableDeclaration(component) {
        const results = component.declarations.map(this.Node, this);

        return results;
    },

    VariableDeclarator(component) {
        if (component.init && component.init.arguments) {
            return component.init.arguments.map(this.Node, this);
        } else {
            return [];
        }
    },

    WhileStatement(component) {
        const comment = component.body.comment;
        const blocks = component.body.body;
        const obj = {
            statements: [this.setParams(blocks)],
        };
        const test = component.test;
        if (test.raw === 'True') {
            obj.type = 'repeat_inf';
        } else {
            obj.type = 'repeat_while_true';
            if (test.type === 'UnaryExpression' && test.operator === '!') {
                obj.params = [this.Node(component.test.argument), 'until'];
            } else {
                obj.params = [this.Node(component.test), 'while'];
            }
        }
        if (comment) {
            obj.comment = comment;
        }

        return obj;
    },

    BlockStatement(component) {
        let db = component.body.map(this.Node, this);

        if (db.constructor == Array && db[0].length) {
            if (db.length > 0) {
                db[db.length - 1][0].params.push(db[0][0][0]);
            }

            db = db[db.length - 1][0];
        }

        return db;
    },

    IfStatement(component) {
        let alternate;
        let blocks;

        const tempAlt = component.alternate;
        const isForState =
            tempAlt &&
            tempAlt.body &&
            tempAlt.body[0] &&
            'type' in tempAlt.body[0] &&
            tempAlt.body[0].type === 'ForInStatement';

        if (isForState) {
            alternate = component.alternate.body.map(this.Node, this);
            component.consequent.body[0].body.body.shift();

            blocks = component.consequent.body[0].body.body;
            alternate[0].statements.push(this.setParams(blocks));
        } else if (!('alternate' in component) || !component.alternate) {
            alternate = {
                type: '_if',
                statements: [this.setParams(component.consequent.body)],
                params: [this.Node(component.test)],
            };
        } else {
            const consequent = component.consequent
                ? component.consequent.body
                      .map(this.Node, this)
                      .map((b) => (Array.isArray(b) ? b[0] : b))
                : [];
            const alternates = component.alternate
                ? component.alternate.body
                      .map(this.Node, this)
                      .map((b) => (Array.isArray(b) ? b[0] : b))
                : [];
            alternate = {
                type: 'if_else',
                statements: [consequent, alternates],
                params: [this.Node(component.test)],
            };
        }

        if (component.consequent.comment) {
            alternate.comment = component.consequent.comment;
        }

        return alternate;
    },

    ForStatement(component) {
        const body = component.body.body;
        return this.Node(body[body.length - 1]);
    },

    ForInStatement(component) {
        // let  expression = component.body.body[0] && 'expression' in component.body.body[0] ?
        //                     this.Node(component.body.body[0].expression) : null;
        const result = {
            type: 'repeat_basic',
            params: [],
            statements: [],
        };

        if (component.body.comment) {
            result.comment = component.body.comment;
        }

        return result;
    },

    BreakStatement(component) {
        return {
            type: this.blockSyntax.break.key,
        };
    },

    ContinueStatement(component) {
        return {
            type: this.blockSyntax.continue.key,
        };
    },

    FunctionDeclaration(component) {
        const startBlock = {};

        const funcName = component.id.name;
        this.assert(!this._isInFuncDef, funcName, component, 'NO_ENTRY_EVENT_FUNCTION', 'FUNCTION');

        this._isInFuncDef = true;
        this.assert(component.body.body[0], funcName, component, 'NO_OBJECT', 'OBJECT');

        if (funcName === 'when_press_key') {
            if (!component.arguments || !component.arguments[0]) {
                throw new Error(`keyboard input is empty`);
                // startBlock.params = [null, null];
            } else {
                const value = component.arguments[0].name;
                if (
                    !Entry.KeyboardCode.map[typeof value === 'string' ? value.toLowerCase() : value]
                ) {
                    throw new Error(`${value} is not supported key name`);
                }
                startBlock.params = [
                    null,
                    `${
                        Entry.KeyboardCode.map[
                            typeof value === 'string' ? value.toLowerCase() : value
                        ]
                    }`,
                ];
            }
        }

        if (funcName === 'when_get_signal') {
            if (!component.arguments || !component.arguments[0]) {
                startBlock.params = [null, null];
            } else {
                startBlock.params = [null, this.getMessage(component.arguments[0].name)];
            }
        }

        const blockStatement = component.body.body[0].argument.callee.object.body;
        const comment = blockStatement.comment;
        const blocks = blockStatement.body;
        const blockInfo = this.blockSyntax[`def ${funcName}`];

        if (blockInfo) {
            // event block
            startBlock.type = blockInfo.key;
            if (comment) {
                startBlock.comment = comment;
            }

            const definedBlocks = this.setParams(blocks);
            definedBlocks.unshift(startBlock);

            this._isInFuncDef = false;
            return definedBlocks;
        } else {
            this.createFunction(component, funcName, blocks);
            this._isInFuncDef = false;
            return [];
        }
    },

    FunctionExpression(component) {
        return this.Node(component.body);
    },

    ReturnStatement(component) {
        return component.argument.arguments.map(this.Node, this);
    },

    Comment(component) {
        return {
            type: 'comment',
            value: component.value,
        };
    },

    ClassDeclaration(component) {
        const funcName = this.Node(component.id);
        this.assert(false, funcName, component, 'NO_OBJECT', 'OBJECT');
    },
};

export default statements;
