// 반복·조건·함수 같은 기본 블록을 만드는 메서드.
// jsToBlock.js 가 Entry.JsToBlockParser.prototype 을 넘겨 불러서 붙인다.

export default function (p) {
    p.BasicFunction = function (node, body) {
        return null;
    };

    // custom node parser
    p.BasicIteration = function (node, iterCount, body) {
        if (iterCount > 10) {
            throw {
                message: '반복 숫자값이 10을 넘으면 안됩니다.',
                node: node.test,
            };
        }

        const blockType = this.syntax.BasicIteration;
        if (!blockType) {
            throw {
                message: '지원하지 않는 표현식 입니다.',
                node,
            };
        }
        return {
            params: [iterCount],
            type: blockType,
            statements: [body],
        };
    };

    p.BasicWhile = function (node, body) {
        const raw = node.test.raw;
        if (this.syntax.BasicWhile[raw]) {
            return {
                type: this.syntax.BasicWhile[raw],
                statements: [body],
            };
        } else {
            throw {
                message: '지원하지 않는 표현식 입니다.',
                node: node.test,
            };
        }
    };

    p.BasicIf = function (node) {
        let consequent;
        let alternate;
        let operator;
        let testCondition;
        const result = {};
        result.params = [];
        result.statements = [];
        let type;
        let stmtCons = [];
        let stmtAlt = [];
        const params = [];
        const cons = node.consequent;
        if (cons) {
            consequent = this[cons.type](cons);
        }

        const alt = node.alternate;
        if (alt) {
            alternate = this[alt.type](alt);
        }

        try {
            let test = '';
            if (node.test.operator) {
                operator = node.test.operator === '===' ? '==' : node.test.operator;
            } else {
                operator = null;
            }

            if (node.test.left && node.test.right) {
                testCondition = node.test.left.name + node.test.right.value;
            } else {
                testCondition = null;
            }

            if (testCondition == 'frontwall' && operator == '==') {
                test = "front == 'wall'";
                type = this.syntax.BasicIf[test];
            } else if (testCondition == 'fronthump' && operator == '==') {
                test = "front == 'hump'";
                type = this.syntax.BasicIf[test];
            } else if (testCondition == 'frontstone' && operator == '==') {
                test = "front == 'stone'";
                type = this.syntax.BasicIf[test];
            } else if (testCondition == 'frontbee' && operator == '==') {
                test = "front == 'bee'";
                type = this.syntax.BasicIf[test];
            } else {
                if (node.test.value || (node.test.left && node.test.right)) {
                    type = 'ai_if_else';
                    const callExData = this[node.test.type](node.test, this.syntax.Scope);
                    const value = callExData.params[2];
                    params.push(callExData);
                } else {
                    throw {
                        message: '지원하지 않는 표현식 입니다.',
                        node: node.test,
                    };
                }
            }

            if (type) {
                if (consequent && consequent.length != 0) {
                    stmtCons = consequent;
                    result.statements.push(stmtCons);
                }

                if (alternate && alternate.length != 0) {
                    stmtAlt = alternate;
                    result.statements.push(stmtAlt);
                }

                if (type) {
                    result.type = type;
                }
                if (params && params.length != 0) {
                    result.params = params;
                }

                return result;
            } else {
                if (consequent && consequent.length != 0) {
                    stmtCons = consequent;
                }

                if (alternate && alternate.length != 0) {
                    stmtAlt = alternate;
                }

                if (type) {
                    result.type = type;
                }
                if (params && params.length != 0) {
                    result.params = params;
                }

                result.statements = [stmtCons, stmtAlt];

                return result;
                //throw new Error();
            }
        } catch (e) {
            throw {
                message: '지원하지 않는 표현식 입니다.',
                node: node.test,
            };
        }
    };
}
