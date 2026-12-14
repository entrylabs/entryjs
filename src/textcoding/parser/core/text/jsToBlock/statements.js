// 문장 노드(식 문장, 반복, 조건, 제어 흐름, 선언)를 블록으로 바꾸는 메서드.
// jsToBlock.js 가 Entry.JsToBlockParser.prototype 을 넘겨 불러서 붙인다.

export default function (p) {
    // Statement
    p.ExpressionStatement = function (node) {
        const expression = node.expression;
        return this[expression.type](expression);
    };

    p.ForStatement = function (node) {
        let startVal;
        let endVal;
        const init = node.init;
        const test = node.test;
        const update = node.update;
        let body = node.body;

        const contents = '';

        const blockType = this.syntax.ForStatement;

        if (!blockType) {
            body = this[body.type](body);

            startVal = init.declarations[0].init.value;
            const op = test.operator;
            endVal = test.right.value;
            const updateOp = update.operator;

            let res = 0;
            if (!(updateOp == '++')) {
                const temp = startVal;
                startVal = endVal;
                endVal = temp;
            }

            switch (op) {
                case '<':
                    res = endVal - startVal;
                    break;

                case '<=':
                    res = endVal + 1 - startVal;
                    break;

                case '>':
                    res = startVal - endVal;
                    break;

                case '>=':
                    res = startVal + 1 - endVal;
                    break;
            }

            return this.BasicIteration(node, res, body);
        } else {
            throw {
                message: '지원하지 않는 표현식 입니다.',
                node,
            };
        }
    };

    p.BlockStatement = function (node) {
        const blocks = [];
        const body = node.body;

        for (let i = 0; i < body.length; i++) {
            const bodyData = body[i];
            const block = this[bodyData.type](bodyData);

            if (!Entry.TextCodingUtil.hasBlockInfo(bodyData, this._blockInfo)) {
                this._blockCount++;
            }

            Entry.TextCodingUtil.updateBlockInfo(bodyData, this._blockInfo);

            if (!block) {
                continue;
            } else if (block.type === undefined) {
                throw {
                    title: '블록변환 오류',
                    message: '지원하지 않는 블록입니다.',
                    node: bodyData,
                    blockCount: this._blockCount,
                };
            } else if (Entry.TextCodingUtil.isParamBlock(block)) {
                // 값 블록만 따로 쓴 줄은 블록으로 만들지 않는다.
            } else if (block) {
                blocks.push(block);
            }
        }

        return blocks;
    };

    p.EmptyStatement = function (node) {
        throw {
            message: 'empty는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.DebuggerStatement = function (node) {
        throw {
            message: 'debugger는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.WithStatement = function (node) {
        const object = node.object;
        const body = node.body;

        throw {
            message: 'with는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    //control flow
    p.ReturnStaement = function (node) {
        const args = node.arguments;

        throw {
            message: 'return은 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.LabeledStatement = function (node) {
        const label = node.label;
        const body = node.body;

        throw {
            message: 'label은 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.BreakStatement = function (node) {
        const label = node.label;

        throw {
            message: 'break는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.ContinueStatement = function (node) {
        const label = node.label;

        throw {
            message: 'continue는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.IfStatement = function (node) {
        const test = node.test;
        const consequent = node.consequent;
        const alternate = node.alternate;

        const blockType = this.syntax.BasicIf;
        if (blockType) {
            return this.BasicIf(node);
        } else {
            throw {
                message: 'if는 지원하지 않는 표현식 입니다.',
                node,
            };
        }
    };

    p.SwitchStatement = function (node) {
        const discriminant = node.discriminant;
        const cases = node.cases;

        throw {
            message: 'switch는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.SwitchCase = function (node) {
        const test = node.test;
        const consequent = node.consequent;

        throw {
            message: 'switch ~ case는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    //throwstatement

    p.ThrowStatement = function (node) {
        const args = node.arguments;

        throw {
            message: 'throw는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.TryStatement = function (node) {
        const block = node.block;
        const handler = node.handler;
        const finalizer = node.finalizer;

        throw {
            message: 'try는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.CatchClause = function (node) {
        const param = node.param;
        const body = node.body;

        throw {
            message: 'catch는 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.WhileStatement = function (node) {
        const test = node.test;
        let body = node.body;
        const blockType = this.syntax.WhileStatement;
        body = this[body.type](body);

        if (!blockType) {
            return this.BasicWhile(node, body);
        } else {
            throw {
                message: 'while은 지원하지 않는 표현식 입니다.',
                node,
            };
        }
    };

    p.DoWhileStatement = function (node) {
        const body = node.body;
        const test = node.test;

        throw {
            message: 'do ~ while은 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    p.ForInStatement = function (node) {
        const left = node.left;
        const right = node.right;
        const body = node.body;

        throw {
            message: 'for ~ in은 지원하지 않는 표현식 입니다.',
            node,
        };
    };

    //Declaration

    p.FunctionDeclaration = function (node) {
        const id = node.id;

        const blockType = this.syntax.FunctionDeclaration;

        if (!blockType) {
            return null;
        } else {
            throw {
                message: 'function은 지원하지 않는 표현식 입니다.',
                node,
            };
        }
    };

    p.VariableDeclaration = function (node) {
        const declaration = node.declarations;
        const kind = node.kind;

        throw {
            message: 'var은 지원하지 않는 표현식 입니다.',
            node,
        };
    };
}
