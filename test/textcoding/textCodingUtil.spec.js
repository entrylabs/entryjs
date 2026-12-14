/**
 * TextCodingUtil 의 검사, 블록 정보 찾기, 값 바꾸기, 코드 조각 만들기 메서드
 *
 * 이 메서드들은 textCodingUtil/ 의 validation.js, blocks.js, converters.js, generators.js 에
 * 나뉘어 있고 textCodingUtil.js 가 prototype 에 붙인다. 클래스 안에 있을 때와 같은 속성으로
 * 붙는지, 붙인 뒤에도 메서드끼리 this 로 서로 부를 수 있는지 확인한다.
 */

global.Entry = {};
global.Lang = {
    Menus: {
        textcoding_numberError_v: '숫자로 시작',
        textcoding_specialCharError_v: '특수문자',
        textcoding_bookedError_1v: '예약어 ',
        textcoding_bookedError_2v: ' 는 못 씀',
    },
    TextCoding: { space_v: '공백' },
    Workspace: { func: '함수' },
};
Entry.TextCodingError = { ALERT_VARIABLE_EMPTY_TEXT_ADD_CHANGE: 'space_v' };
require('../../src/textcoding/util/textCodingUtil');

const util = Entry.TextCodingUtil;
const prototype = Object.getPrototypeOf(util);

const movedMethods = [
    'canUsePythonVariables',
    'canUsePythonFunctions',
    'logicalExpressionConvert',
    'dropdownDynamicIdToNameConvertor',
    'isEventBlock',
    'isEntryEventFuncByFullText',
    'searchFuncDefParam',
    'gatherFuncDefParam',
    'isParamBlock',
    'hasBlockInfo',
    'updateBlockInfo',
    'assembleRepeatWhileTrueBlock',
    'jsAdjustSyntax',
    'bTojBinaryOperatorConvertor',
    'jTobBinaryOperatorConvertor',
    'radarVariableConvertor',
    'tTobDropdownValueConvertor',
    'canConvertTextModeForOverlayMode',
    'hasNotSupportedBlocks',
    'getNotSupportedBlocks',
    'removeNotSupportedBlock',
    'validateVariableAndListToPython',
    'validateVariable',
    'validateList',
    'validateFunctionToPython',
    'getFunctionToPythonErrorMessage',
    'hasFunctionFieldLabel',
    'hasFunctionBooleanField',
    'validateName',
    'validateTargetNotExceedMaxNumber',
    'validateNameIncludeSpace',
    'validateNameNotStartWithNumber',
    'validateNameNotStartWithSpecials',
    'validateNameIsReservedKeyword',
    '_generateErrorObject',
    'generateVariablesDeclaration',
    'generateListsDeclaration',
    'generateForStmtIndex',
    'getFunctionNameFromTemplate',
];

describe('prototype 에 붙는 방식', () => {
    test.each(movedMethods)('%s 는 클래스 메서드와 같은 속성으로 붙는다', (name) => {
        const descriptor = Object.getOwnPropertyDescriptor(prototype, name);

        expect(typeof descriptor.value).toBe('function');
        expect(descriptor.enumerable).toBe(false);
        expect(descriptor.writable).toBe(true);
        expect(descriptor.configurable).toBe(true);
    });

    test('본체에 남은 메서드와 인스턴스 필드도 그대로 있다', () => {
        ['initQueue', 'clearQueue', 'indent', 'isNumeric', 'isBinaryOperator'].forEach((name) => {
            expect(Object.getOwnPropertyDescriptor(prototype, name).enumerable).toBe(false);
        });
        expect(util.returnErrorResult('메시지')).toEqual({ message: '메시지', type: 'error' });
    });
});

describe('이름 검사', () => {
    test('쓸 수 있는 이름이면 아무것도 돌려주지 않는다', () => {
        expect(util.validateName('_score', 'v')).toBeUndefined();
    });

    test.each([
        ['a b', '공백'],
        ['1abc', '숫자로 시작'],
        ['a-b', '특수문자'],
        ['while', '예약어 while 는 못 씀'],
    ])('%s 는 "%s" 오류를 돌려준다', (name, message) => {
        expect(util.validateName(name, 'v')).toEqual({ message, type: 'error' });
    });

    test('파이썬 변수로 쓸 수 있는지 이름 검사로 판단한다', () => {
        expect(
            util.canUsePythonVariables([
                { variableType: 'variable', name: 'ok' },
                { variableType: 'list', name: 'list_ok' },
            ])
        ).toBe(true);
        expect(util.canUsePythonVariables([{ variableType: 'variable', name: 'a b' }])).toBe(
            false
        );
    });
});

describe('값 바꾸기와 코드 조각 만들기', () => {
    test('비교 연산자를 블록 값과 텍스트 사이에서 서로 바꾼다', () => {
        expect(util.bTojBinaryOperatorConvertor("'BIGGER_EQUAL'")).toBe('>=');
        expect(util.jTobBinaryOperatorConvertor('>=')).toBe('BIGGER_EQUAL');
    });

    test('반복 변수 이름은 i, j, k 다음 두 글자로 늘어난다', () => {
        expect([0, 1, 2, 3, 4].map((index) => util.generateForStmtIndex(index))).toEqual([
            'i',
            'j',
            'k',
            'ii',
            'ij',
        ]);
    });

    test('함수 이름 템플릿에서 인자 앞부분을 꺼내고 공백은 __ 로 바꾼다', () => {
        expect(util.getFunctionNameFromTemplate('점수 올리기 %1')).toBe('점수__올리기');
        expect(util.getFunctionNameFromTemplate('%1')).toBe('함수');
        expect(util.getFunctionNameFromTemplate('')).toBe('함수');
    });
});
