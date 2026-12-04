/**
 * JsToBlockParser 의 문장·식 노드 변환, 범위 관리, 기본 블록 만들기 메서드
 *
 * 이 메서드들은 jsToBlock/ 의 statements.js, expressions.js, scope.js, custom.js 에 나뉘어 있고
 * jsToBlock.js 가 원래 자리에서 prototype 에 대입으로 붙인다. 원래처럼 열거되는 속성으로,
 * 원래 순서대로 붙는지, 붙인 뒤에도 메서드끼리 this 로 서로 부를 수 있는지 확인한다.
 */

global.Entry = {};
require('../../src/textcoding/parser/core/text/jsToBlock');

const originalOrder = [
    'Program',
    'Identifier',
    'Literal',
    'ExpressionStatement',
    'ForStatement',
    'BlockStatement',
    'EmptyStatement',
    'DebuggerStatement',
    'WithStatement',
    'ReturnStaement',
    'LabeledStatement',
    'BreakStatement',
    'ContinueStatement',
    'IfStatement',
    'SwitchStatement',
    'SwitchCase',
    'ThrowStatement',
    'TryStatement',
    'CatchClause',
    'WhileStatement',
    'DoWhileStatement',
    'ForInStatement',
    'FunctionDeclaration',
    'VariableDeclaration',
    'ThisExpression',
    'ArrayExpression',
    'ObjectExpression',
    'Property',
    'FunctionExpression',
    'UnaryExpression',
    'UnaryOperator',
    'updateOperator',
    'BinaryOperator',
    'AssignmentExpression',
    'AssignmentOperator',
    'BinaryExpression',
    'LogicalExpression',
    'LogicalOperator',
    'MemberExpression',
    'ConditionalExpression',
    'UpdateExpression',
    'CallExpression',
    'NewExpression',
    'SequenceExpression',
    'initScope',
    'unloadScope',
    'scanDefinition',
    'BasicFunction',
    'BasicIteration',
    'BasicWhile',
    'BasicIf',
    'searchSyntax',
];

function createParser(syntax = {}) {
    return new Entry.JsToBlockParser({ Scope: {}, ...syntax });
}

describe('prototype 에 붙는 방식', () => {
    test('원래처럼 열거되는 속성으로, 원래 순서대로 붙는다', () => {
        expect(Object.keys(Entry.JsToBlockParser.prototype)).toEqual(originalOrder);
    });
});

describe('노드 변환', () => {
    test('식 문장은 안쪽 식의 종류 이름으로 메서드를 찾아 부른다', () => {
        const parser = createParser();
        const node = { type: 'ExpressionStatement', expression: { type: 'Literal', value: 3 } };

        expect(parser.ExpressionStatement(node)).toEqual({ type: 'text', params: [3] });
    });

    test.each([
        ['WithStatement', 'with는 지원하지 않는 표현식 입니다.'],
        ['ReturnStaement', 'return은 지원하지 않는 표현식 입니다.'],
    ])('%s 는 지원하지 않는다는 오류를 던진다', (method, message) => {
        const node = { type: method };

        expect(() => createParser()[method](node)).toThrow(expect.objectContaining({ message }));
    });

    test('if 블록 문법이 없으면 if 는 지원하지 않는다는 오류를 던진다', () => {
        const node = { type: 'IfStatement' };

        expect(() => createParser().IfStatement(node)).toThrow(
            expect.objectContaining({ message: 'if는 지원하지 않는 표현식 입니다.' })
        );
    });
});

describe('기본 블록 만들기', () => {
    test('for 문은 반복 횟수를 세어 반복 블록으로 바꾼다', () => {
        const parser = createParser({ BasicIteration: 'repeat_basic' });
        const node = {
            type: 'ForStatement',
            init: { declarations: [{ init: { value: 0 } }] },
            test: { operator: '<', right: { value: 3 } },
            update: { operator: '++' },
            body: { type: 'Literal', value: 1 },
        };

        expect(parser.ForStatement(node)).toEqual({
            params: [3],
            type: 'repeat_basic',
            statements: [{ type: 'text', params: [1] }],
        });
    });

    test('반복 횟수가 10을 넘으면 오류를 던진다', () => {
        const parser = createParser({ BasicIteration: 'repeat_basic' });

        expect(() => parser.BasicIteration({ test: {} }, 11, [])).toThrow(
            expect.objectContaining({ message: '반복 숫자값이 10을 넘으면 안됩니다.' })
        );
    });
});

describe('범위 관리', () => {
    test('범위를 열고 닫으면 범위 사슬이 늘었다가 줄어든다', () => {
        const parser = createParser();

        parser.initScope({ body: [] });
        parser.initScope({ body: [] });
        expect(parser.scopeChain).toHaveLength(2);

        parser.unloadScope();
        expect(parser.scope).toBe(parser.scopeChain[0]);

        parser.unloadScope();
        expect(parser.scope).toBeNull();
    });
});
