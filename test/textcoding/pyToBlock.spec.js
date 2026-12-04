/**
 * PyToBlockParser 의 문장·식 노드 변환, 블록 인자 변환, 변수·함수 만들기 메서드
 *
 * 이 메서드들은 pyToBlock/ 의 statements.js, expressions.js, params.js, functions.js 에 나뉘어 있고
 * pyToBlock.js 가 prototype 에 붙인다. 클래스 안에 있을 때와 같은 속성으로 붙는지, 붙인 뒤에도
 * Node 가 노드 종류 이름으로 이 메서드들을 찾아 부를 수 있는지 확인한다.
 * Python 코드 전체를 블록으로 바꾸는 동작은 test/browser 의 텍스트코딩 테스트가 확인한다.
 */

global.Entry = {};
require('../../src/textcoding/parser/core/text/pyToBlock');

const movedMethods = [
    'Program',
    'ExpressionStatement',
    'CallExpression',
    'Identifier',
    'VariableDeclaration',
    'VariableDeclarator',
    'AssignmentExpression',
    'Literal',
    'MemberExpression',
    'WhileStatement',
    'BlockStatement',
    'IfStatement',
    'ForStatement',
    'ForInStatement',
    'BreakStatement',
    'ContinueStatement',
    'UnaryExpression',
    'LogicalExpression',
    'BinaryExpression',
    'FunctionDeclaration',
    'FunctionExpression',
    'ReturnStatement',
    'NewExpression',
    'SubscriptIndex',
    'Comment',
    'Arguments',
    'getValue',
    'getMessage',
    'DropdownDynamic',
    'setParams',
    'getVariables',
    'createFunctionMap',
    'createFunction',
    'ClassDeclaration',
];

function createParser() {
    return new Entry.PyToBlockParser({
        '#dic': {},
        break: { key: 'stop_repeat' },
        continue: { key: 'continue_repeat' },
    });
}

describe('메서드를 붙이는 방식', () => {
    test.each(movedMethods)('%s 는 열거되지 않는 prototype 메서드로 붙는다', (name) => {
        const descriptor = Object.getOwnPropertyDescriptor(Entry.PyToBlockParser.prototype, name);
        expect(typeof descriptor.value).toBe('function');
        expect(descriptor).toMatchObject({
            writable: true,
            configurable: true,
            enumerable: false,
        });
    });

    test('prototype 에는 열거되는 속성이 없다', () => {
        expect(Object.keys(Entry.PyToBlockParser.prototype)).toEqual([]);
    });
});

describe('노드 변환', () => {
    test('Node 는 노드 종류 이름으로 옮긴 메서드를 찾아 부른다', () => {
        const parser = createParser();

        expect(parser.Node({ type: 'BreakStatement' })).toEqual({ type: 'stop_repeat' });
        expect(parser.Node({ type: 'ContinueStatement' })).toEqual({ type: 'continue_repeat' });
        expect(parser.Node({ type: 'Comment', value: '메모' })).toEqual({
            type: 'comment',
            value: '메모',
        });
    });

    test('논리 연산은 양쪽 노드를 Node 로 바꾸고 연산자 이름을 넣는다', () => {
        const parser = createParser();
        const side = { type: 'BreakStatement' };

        expect(
            parser.Node({ type: 'LogicalExpression', operator: '&&', left: side, right: side })
        ).toEqual({
            type: 'boolean_and_or',
            params: [{ type: 'stop_repeat' }, 'AND', { type: 'stop_repeat' }],
        });
    });

    test('지원하지 않는 노드 종류는 오류를 낸다', () => {
        expect(() => createParser().Node({ type: 'WithStatement' })).toThrow(
            'WithStatement is not supported'
        );
    });
});

describe('정의되지 않은 명령어', () => {
    beforeEach(() => {
        global.Lang = {
            TextCoding: {
                title_converting: '변환오류',
                message_conv_undefined_function: '정의되지 않은 명령어 입니다.',
            },
        };
        Entry.TextCodingError = { TITLE_CONVERTING: 'title_converting' };
        Entry.variableContainer = {
            getVariableByName: () => undefined,
            getListByName: () => undefined,
        };
    });

    test('Entry 에 없는 함수를 부르면 다른 변환 오류처럼 "변환오류" 제목을 붙여 던진다', () => {
        const loc = { start: { line: 2, column: 4 }, end: { line: 2, column: 14 } };
        const node = {
            type: 'CallExpression',
            callee: {
                type: 'MemberExpression',
                object: { type: 'Identifier', name: 'Entry' },
                property: { type: 'Identifier', name: 'turn' },
                loc,
            },
            arguments: [],
        };

        expect(() => createParser().Node(node)).toThrow(
            expect.objectContaining({
                title: '변환오류',
                message: '정의되지 않은 명령어 입니다.',
                line: loc,
            })
        );
    });
});
