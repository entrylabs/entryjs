'use strict';

import {
    exactArithmetic,
    exactDivide,
    isExactDecimalEnabled,
    refreshExactArithmetic,
} from '../util/exactArithmetic';

/**
 * 블록 파라미터 컴파일러
 *
 * 기본으로 켜져 있다. Entry.useBlockCompiler = false 로 끄면 기존 경로로만 실행한다.
 *
 * 하는 일
 *   Scope.run() 이 블록을 실행할 때 파라미터(값 블록 트리)를 평가하는 부분을, 그 블록의
 *   구조에 맞춘 JS 함수로 바꿔 실행한다. 값 블록마다 new Entry.Scope() 와 범용
 *   getParams() 를 거치던 비용이 빠진다.
 *
 * 동작을 바꾸지 않는 이유
 *   - executor 루프, tick 경계, 반환값 처리는 그대로다. 바뀌는 것은 Scope.run() 내부뿐이다.
 *   - 블록 func 는 원래 것을 그대로 부른다. 계산 로직을 다시 쓰지 않는다.
 *   - 컴파일 대상은 PURE_VALUE_TYPES 의 값 블록 트리뿐이다. 이 블록들은 동기로 끝나고,
 *     script 에 상태를 쓰지 않는다. 그래서 Scope 객체를 다시 써도 새로 만든 것과 결과가 같다.
 *   - get_variable 만은 실시간 변수면 Promise 를 돌려줄 수 있다. 그 위의 블록은 Scope.run() 과
 *     같게 값 배열에 Promise 가 있는지 보고, 있으면 같은 Promise.all 경로(_applyValues)로 간다.
 *   - 그 밖의 파라미터는 getParams() 와 같은 코드(R.param)로 평가하고, 마지막 처리는
 *     Scope.run() 과 같은 메서드(_applyValues)를 쓴다.
 *   - 실행 전에 블록 구조(블록 객체, 타입, 파라미터 수)를 먼저 모두 확인한다. 하나라도
 *     다르면 아무것도 평가하지 않고 MISS 를 돌려 기존 경로로 실행한다. 컴파일 결과를 블록 객체에
 *     캐시하므로, 작품을 멈추고 블록을 고친 뒤 다시 실행하면 이 경우가 된다. 실행 중에는 편집 화면을
 *     막(curtain)이 덮어 블록을 고칠 수 없지만, 코드로 블록을 바꾸는 경우를 대비해 같은 확인을 한다.
 *
 * 보안 (new Function)
 *   - 생성 소스에는 작품 데이터(블록 값, 변수 id, 블록 타입 이름, 문자열)를 넣지 않는다.
 *     고정 토큰과 컴파일러가 만든 정수(인덱스, 길이)만 들어간다.
 *   - 블록 객체는 배열 N, 블록 타입은 R.T 로 넘기고 소스는 인덱스로만 참조한다.
 *   - new Function 에 넘기기 전에 허용 문자와 허용 식별자를 검사한다(assertSafeSource).
 *   - 캐시는 메모리에만 둔다. 저장하거나 서버에서 받은 소스를 실행하지 않는다.
 *   - CSP 등으로 new Function 이 막히면 컴파일러를 끄고 기존 경로로만 실행한다.
 */

// 순수 값 블록. 여기에 넣으려면 func 가 다음을 모두 만족해야 한다.
//  - 동기로 끝나고 Promise 를 돌려주지 않는다 (예외: PROMISE_SOURCE_TYPES)
//  - script(Scope)에 값을 쓰지 않고, getField/getValue 계열로 읽기만 한다
//  - script 객체가 새것인지에 기대지 않는다
const PURE_VALUE_TYPES = Object.freeze([
    'number',
    'text',
    'True',
    'False',
    'get_variable',
    'calc_basic',
    'boolean_basic_operator',
    'boolean_and_or',
    'boolean_not',
    'function_param_string',
    'function_param_boolean',
    'get_func_variable',
    'value_of_index_from_list',
]);
// 순수 값 블록 가운데 Promise 를 돌려줄 수 있는 것 (실시간 변수의 getValue, 함수 매개변수 값).
// 함수 지역변수·리스트 항목은 저장된 값을 그대로 돌려주므로 값이 Promise 일 가능성에 대비해 넣는다.
// 직접 계산이 FALLBACK 을 돌려줄 수 있는 블록
const FALLBACK_TYPES = new Set(['get_func_variable']);
const PROMISE_SOURCE_TYPES = new Set([
    'get_variable',
    'function_param_string',
    'function_param_boolean',
    'get_func_variable',
    'value_of_index_from_list',
]);
const PURE_INDEX = new Map(PURE_VALUE_TYPES.map((type, index) => [type, index]));
// 함수 매개변수 블록. 타입 이름은 함수마다 다르지만(stringParam_해시, booleanParam_해시)
// 스키마가 function_param_string/boolean 을 프로토타입으로 이어받아 func 가 같다(function.js createParamBlock).
// 그래서 타입 이름 대신 func 가 자가 검사한 함수와 같은지로 확인하고, 직접 계산할 수 있을 때만 컴파일한다.
const PARAM_PREFIXES = [
    ['stringParam_', PURE_INDEX.get('function_param_string')],
    ['booleanParam_', PURE_INDEX.get('function_param_boolean')],
];
const PARAM_INDEXES = new Set(PARAM_PREFIXES.map(([, index]) => index));

function pureIndexOf(type) {
    const index = PURE_INDEX.get(type);
    if (index !== undefined || typeof type !== 'string') {
        return index;
    }
    for (const [prefix, paramIndex] of PARAM_PREFIXES) {
        if (type.startsWith(prefix)) {
            return paramIndex;
        }
    }
    return undefined;
}

const MAX_PARAMS = 32;
const MAX_NODES = 64;
const MAX_DEPTH = 16;
const MAX_CACHE = 2000;

const MISS = Object.freeze({ blockCompilerMiss: true });
// 직접 계산이 이 값을 돌려주면 그 블록만 원본 func 로 계산한다 (입력이 흔하지 않은 모양일 때)
const FALLBACK = Object.freeze({ blockCompilerFallback: true });
const COMPILED = Symbol('blockCompiler.compiled');
const VALUE_SCOPE = Symbol('blockCompiler.valueScope');

// 생성 소스에 나올 수 있는 식별자. 이 밖의 식별자가 있으면 실행하지 않는다.
const ALLOWED_IDENTIFIERS = new Set([
    'return',
    'function',
    'var',
    'if',
    'new',
    'instanceof',
    'false',
    'true',
    'Promise',
    's',
    'e',
    'N',
    'R',
    'b',
    'block',
    'h',
    'p',
    'v',
    'g',
    'MISS',
    'T',
    'Block',
    'param',
    'vs',
    'ev',
    'getSchema',
    'isCondition',
    'func',
    'call',
    'params',
    'length',
    'type',
    'filterReservedKeywords',
    '_applyValues',
    'ap',
    'else',
    'I',
    'F',
    'sf',
    'FB',
]);
const GENERATED_IDENTIFIER = /^[qcwrt]\d{1,3}$/;
const SAFE_CHARS = /^[A-Za-z0-9_\s.,;(){}[\]=!<>&|]*$/;

function assertSafeSource(source) {
    if (!SAFE_CHARS.test(source)) {
        throw new Error('blockCompiler: unsafe character in generated source');
    }
    const identifiers = source.match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
    for (const identifier of identifiers) {
        if (!ALLOWED_IDENTIFIERS.has(identifier) && !GENERATED_IDENTIFIER.test(identifier)) {
            throw new Error('blockCompiler: unexpected identifier in generated source');
        }
    }
}

// ---- 값 블록 직접 계산 (intrinsic) ----
//
// 순수 값 블록의 func 를 부르는 대신 같은 계산을 직접 한다. Scope 재사용, 값 배열, func 호출,
// getField/getNumberValue 의 파라미터 이름 조회가 빠진다. 첫 인자는 그 블록의 부모 Scope 이고,
// 나머지는 파라미터 순서의 값이다(직접 입력 칸은 filterReservedKeywords 를 거친 값).
// 블록마다 파라미터 수가 다르므로(get_variable 은 드롭다운과 글자 칸 2개) Scope 를 앞에 둔다.
//
// 원본과 같다는 것은 두 가지로 지킨다.
//  - 런타임을 만들 때 원본 func 와 직접 계산에 같은 표본 입력을 넣어 비교한다(selfTest).
//    paramsKeyMap 이 예상과 다르거나 결과가 하나라도 다르면 그 블록은 직접 계산하지 않는다.
//  - 생성 코드는 실행할 때마다 블록의 func 가 검사한 함수와 같은지 확인한다. 다르면 MISS 로
//    돌아가고 런타임을 다시 만든다(Entry.block 의 블록 정의가 바뀐 경우를 대비한 안전장치).
const INTRINSIC_KEYS = {
    number: { NUM: 0 },
    text: { NAME: 0 },
    True: {},
    False: {},
    get_variable: { VARIABLE: 0 },
    calc_basic: { LEFTHAND: 0, OPERATOR: 1, RIGHTHAND: 2 },
    boolean_basic_operator: { LEFTHAND: 0, OPERATOR: 1, RIGHTHAND: 2 },
    boolean_and_or: { LEFTHAND: 0, OPERATOR: 1, RIGHTHAND: 2 },
    boolean_not: { VALUE: 1 },
    function_param_string: {},
    function_param_boolean: {},
    get_func_variable: { VARIABLE: 0 },
    value_of_index_from_list: { LIST: 1, INDEX: 3 },
};

// Entry 조회를 줄이려고 한 번 읽어 둔다
let cachedIsNumber = null;
const isNumber = (value) => (cachedIsNumber || (cachedIsNumber = Entry.Utils.isNumber))(value);

// block_calc.js calc_basic 과 같다
// parseFloat(value) || 0 과 같다. number 는 parseFloat 가 문자열로 바꿨다가 다시 읽으므로 건너뛴다
// (String(x) 는 x 로 되읽히고, NaN·-0 은 || 0 에서 0 이 된다).
function numberOf(value) {
    return typeof value === 'number' ? value || 0 : parseFloat(value) || 0;
}

function calcBasic(left, operator, right) {
    let leftValue = numberOf(left);
    let rightValue = numberOf(right);
    if (operator === 'PLUS') {
        if (!isNumber(left)) {
            leftValue = left;
        }
        if (!isNumber(right)) {
            rightValue = right;
        }
        if (typeof leftValue === 'number' && typeof rightValue === 'number') {
            const exact = exactArithmetic(leftValue, operator, rightValue);
            if (exact !== undefined) {
                return exact;
            }
            return new BigNumber(leftValue).plus(rightValue).toNumber();
        }
        return leftValue + rightValue;
    }
    if (operator === 'MINUS' || operator === 'MULTI') {
        const exact = exactArithmetic(leftValue, operator, rightValue);
        if (exact !== undefined) {
            return exact;
        }
    }
    if (operator === 'DIVIDE') {
        const exact = exactDivide(leftValue, rightValue);
        if (exact !== undefined) {
            return exact;
        }
    }
    leftValue = new BigNumber(leftValue);
    rightValue = new BigNumber(rightValue);
    if (operator === 'MINUS') {
        return leftValue.minus(rightValue).toNumber();
    } else if (operator === 'MULTI') {
        return leftValue.times(rightValue).toNumber();
    }
    return leftValue.dividedBy(rightValue).toNumber();
}

// block_judgement.js boolean_basic_operator 와 같다
function compareValues(left, operator, right) {
    let leftValue = left;
    let rightValue = right;
    if (typeof leftValue === 'string' && leftValue.length) {
        const leftNumber = Number(leftValue);
        if (!isNaN(leftNumber)) {
            leftValue = leftNumber;
        }
    }
    if (typeof rightValue === 'string' && rightValue.length) {
        const rightNumber = Number(rightValue);
        if (!isNaN(rightNumber)) {
            rightValue = rightNumber;
        }
    }
    switch (operator) {
        case 'EQUAL':
            return leftValue === rightValue;
        case 'NOT_EQUAL':
            return leftValue != rightValue;
        case 'GREATER':
            return leftValue > rightValue;
        case 'LESS':
            return leftValue < rightValue;
        case 'GREATER_OR_EQUAL':
            return leftValue >= rightValue;
        case 'LESS_OR_EQUAL':
            return leftValue <= rightValue;
    }
    return undefined;
}

// Scope.getBooleanValue 와 같다
function booleanValue(value) {
    if (value === undefined) {
        return false;
    }
    const number = Number(value);
    return isNaN(number) ? true : number;
}

const INTRINSICS = {
    number: (parentScope, value) => value,
    text: (parentScope, value) => value,
    True: () => true,
    False: () => false,
    // block_variable.js get_variable 과 같다. R.vs 처럼 부모 Scope 의 executor 의 entity 를 쓴다.
    get_variable: (parentScope, variableId) =>
        Entry.variableContainer.getVariable(variableId, parentScope.executor.entity).getValue(),
    calc_basic: (parentScope, left, operator, right) => calcBasic(left, operator, right),
    boolean_basic_operator: (parentScope, left, operator, right) =>
        compareValues(left, operator, right),
    // block_judgement.js boolean_and_or 와 같다
    boolean_and_or: (parentScope, left, operator, right) => {
        const leftValue = Boolean(left);
        const rightValue = Boolean(right);
        return operator === 'AND' ? leftValue && rightValue : leftValue || rightValue;
    },
    // block_judgement.js boolean_not 과 같다
    boolean_not: (parentScope, unused, value) => !booleanValue(value),
    // block_func.js function_param_string/boolean 과 같다. 두 번째 인자는 매개변수 블록 자신이다.
    // 원본의 this 는 new Entry.Scope(블록, 부모 Scope 의 executor) 이므로 executor 가 같다.
    function_param_string: (parentScope, block) => {
        const register = parentScope.executor.register;
        return register.params[register.paramMap[block.type]];
    },
    function_param_boolean: (parentScope, block) => {
        const register = parentScope.executor.register;
        return register.params[register.paramMap[block.type]];
    },
    // block_func.js get_func_variable 과 같다.
    // 원본에서 에러가 나는 입력(문자열이 아닌 id, getValue 가 없는 함수)은 에러 메시지에 원본 코드의
    // 변수 이름이 들어가므로(빌드에서 이름이 바뀜) 직접 계산하지 않고 원본 func 로 돌린다.
    get_func_variable: (parentScope, variableId) => {
        if (typeof variableId !== 'string') {
            return FALLBACK;
        }
        const [funcId] = variableId.split('_');
        const func = Entry.variableContainer.getFunction(funcId);
        if (!func || typeof func.getValue !== 'function') {
            return FALLBACK;
        }
        return func.getValue(variableId, parentScope.executor.localVariables);
    },
    // block_variable.js value_of_index_from_list 와 같다 (파라미터 1 = LIST, 3 = INDEX)
    value_of_index_from_list: (parentScope, unused0, listId, unused2, indexValue) => {
        let index = indexValue;
        const list = Entry.variableContainer.getList(listId, parentScope.executor.entity);
        index = Entry.getListRealIndex(index, list);
        const array = list.getArray();
        if (
            !array ||
            !Entry.Utils.isNumber(index) ||
            !Number.isInteger(Number(index)) ||
            index < 1 ||
            index > array.length
        ) {
            throw new Error('can not get value from array');
        }
        return array[index - 1].data;
    },
};

// 자가 검사 표본. 숫자·숫자 문자열·지수·16진수·공백·한글·특수 숫자를 섞는다.
const SAMPLE_VALUES = [
    0,
    1,
    -2.5,
    0.1,
    '3',
    '-4.5',
    '1e3',
    '0x1A',
    '',
    ' ',
    'abc',
    '한글',
    NaN,
    Infinity,
    -0,
    true,
    null,
    undefined,
    '1e+21',
    // 전체 정밀도 실수·지수 표기·아주 크거나 작은 수 (BigInt 경로)
    1 / 3,
    -Math.PI,
    0.30000000000000004,
    123456.789,
    1e21,
    -1.5e-7,
    5e-324,
    1.7976931348623157e308,
    2 ** 53 + 2,
];
const SAMPLE_OPERATORS = {
    calc_basic: ['PLUS', 'MINUS', 'MULTI', 'DIVIDE'],
    boolean_basic_operator: [
        'EQUAL',
        'NOT_EQUAL',
        'GREATER',
        'LESS',
        'GREATER_OR_EQUAL',
        'LESS_OR_EQUAL',
        'UNKNOWN',
    ],
    boolean_and_or: ['AND', 'OR'],
};

function sampleArguments(type) {
    const operators = SAMPLE_OPERATORS[type];
    const list = [];
    if (operators) {
        operators.forEach((operator) =>
            SAMPLE_VALUES.forEach((left) =>
                SAMPLE_VALUES.forEach((right) => list.push([left, operator, right]))
            )
        );
    } else if (type === 'boolean_not') {
        SAMPLE_VALUES.forEach((value) => list.push([null, value, null]));
    } else if (type === 'get_variable') {
        list.push(['a', null], ['b', null], ['missing', null], ['a']);
    } else if (type === 'get_func_variable') {
        [
            'f1_a',
            'f1_b',
            'f1_c',
            'f1',
            'f2_a',
            'missing_a',
            '',
            '_a',
            'constructor_a',
            'toString_a',
            'g_a',
            null,
            undefined,
            0,
            1.5,
            true,
            ['f1_a'],
        ].forEach((id) => list.push([id]));
    } else if (type === 'value_of_index_from_list') {
        const indexes = SAMPLE_VALUES.concat(['FIRST', 'LAST', 'RANDOM', 2, 3, 4, '2', 1.5, -1]);
        ['L', 'E', 'U', 'missing'].forEach((listId) =>
            indexes.forEach((index) => list.push([null, listId, null, index, null]))
        );
    } else {
        SAMPLE_VALUES.forEach((value) => list.push([value]));
    }
    return list;
}

function sameOutcome(a, b) {
    if (a.threw || b.threw) {
        return a.threw === b.threw && a.message === b.message;
    }
    return Object.is(a.value, b.value);
}

function outcome(fn) {
    try {
        return { value: fn() };
    } catch (e) {
        return { threw: true, message: e && e.message };
    }
}

// 원본 func 와 직접 계산이 표본에서 모두 같은지 본다
function selfTest(type, schema) {
    const expectedKeys = INTRINSIC_KEYS[type];
    const keyMap = schema.paramsKeyMap || {};
    const keys = Object.keys(expectedKeys);
    if (keys.some((key) => keyMap[key] !== expectedKeys[key])) {
        return false;
    }
    if (PARAM_INDEXES.has(PURE_INDEX.get(type))) {
        return selfTestParam(schema);
    }
    const entity = { selfTest: true };
    const localVariables = [];
    const executor = { entity, localVariables };
    const parentScope = { executor };
    const savedContainer = Entry.variableContainer;
    const savedRandom = Math.random;
    if (type === 'get_variable') {
        const values = { a: 7, b: '문자' };
        Entry.variableContainer = {
            getVariable: (id, sprite) => ({
                getValue: () => (sprite === entity ? values[id] : 'wrong-sprite'),
            }),
        };
    } else if (type === 'get_func_variable') {
        // getValue 가 받은 지역변수 목록이 executor 의 것인지까지 결과에 드러나게 한다
        const values = { f1_a: 7, f1_b: '', f1_c: '문자' };
        const makeFunc = (name) => ({
            getValue: (id, locals) =>
                locals === localVariables ? `${name}:${values[id]}` : 'wrong-locals',
        });
        // g: getValue 가 함수가 아닌 객체 (원본은 "...getValue is not a function")
        const functions = { f1: makeFunc('f1'), f2: makeFunc('f2'), g: { getValue: 1 } };
        Entry.variableContainer = { getFunction: (id) => functions[id] };
    } else if (type === 'value_of_index_from_list') {
        const lists = {
            L: [{ data: 'x' }, { data: 5 }, { data: 0 }],
            E: [],
            U: undefined,
        };
        Entry.variableContainer = {
            getList: (id, sprite) => {
                if (!(id in lists)) {
                    return undefined;
                }
                const array = sprite === entity ? lists[id] : [{ data: 'wrong-sprite' }];
                return { getArray: () => array };
            },
        };
        // RANDOM 인덱스: 두 쪽이 같은 값을 받도록 검사하는 동안만 고정한다
        Math.random = () => 0.5;
    }
    try {
        return sampleArguments(type).every((args) => {
            const block = { type, params: args, data: {}, getSchema: () => schema };
            const scope = new Entry.Scope(block, executor);
            scope.values = args;
            const original = outcome(() => schema.func.call(scope, entity, scope));
            const direct = outcome(() => {
                const value = INTRINSICS[type](parentScope, ...args);
                if (value !== FALLBACK) {
                    return value;
                }
                // 생성 코드의 되돌아가기와 같다: 같은 값으로 원본 func 를 부른다
                const fallbackScope = new Entry.Scope(block, executor);
                fallbackScope.values = args;
                return schema.func.call(fallbackScope, fallbackScope.entity, fallbackScope);
            });
            return sameOutcome(original, direct);
        });
    } catch (e) {
        return false;
    } finally {
        Entry.variableContainer = savedContainer;
        Math.random = savedRandom;
    }
}

// 함수 매개변수: register 가 여러 모양일 때(값 있음, 없는 매개변수, register·params·paramMap 없음) 비교한다
function selfTestParam(schema) {
    const type = 'stringParam_selftest';
    const registers = [
        { params: SAMPLE_VALUES, paramMap: { [type]: 3 } },
        { params: SAMPLE_VALUES, paramMap: { [type]: 0, other: 1 } },
        { params: SAMPLE_VALUES, paramMap: {} },
        { params: [], paramMap: { [type]: 0 } },
        { paramMap: { [type]: 0 } },
        { params: SAMPLE_VALUES },
        undefined,
    ];
    // executor 가 없는 경우는 없다(Scope 생성자가 executor.entity 를 읽는다)
    const executors = registers.map((register) => ({ entity: {}, register }));
    try {
        return executors.every((executor) => {
            const block = { type, params: [], data: {}, getSchema: () => schema };
            const scope = new Entry.Scope(block, executor);
            scope.values = [];
            const original = outcome(() => schema.func.call(scope, scope.entity, scope));
            const direct = outcome(() => INTRINSICS.function_param_string({ executor }, block));
            return sameOutcome(original, direct);
        });
    } catch (e) {
        return false;
    }
}

function buildIntrinsics() {
    const I = [];
    const F = [];
    PURE_VALUE_TYPES.forEach((type, index) => {
        const schema = Entry.block && Entry.block[type];
        if (
            schema &&
            typeof schema.func === 'function' &&
            INTRINSICS[type] &&
            selfTest(type, schema)
        ) {
            I[index] = INTRINSICS[type];
            F[index] = schema.func;
        } else {
            I[index] = null;
            F[index] = null;
        }
    });
    return { I: Object.freeze(I), F: Object.freeze(F) };
}

// 생성 함수가 쓰는 런타임. 처음 컴파일할 때 만들고 동결해서 생성 코드가 바꿀 수 없게 한다.
// Entry.Block 은 이 모듈보다 늦게 정해질 수 있어 그때 한 번 읽는다(매번 getter 를 거치면 느리다).
const createRuntime = () => {
    // 계산 블록의 BigInt 경로가 쓸 BigNumber 설정을 다시 읽는다 (자가 검사도 이 설정으로 한다)
    refreshExactArithmetic();
    const { I, F } = buildIntrinsics();
    return Object.freeze({
        MISS,
        FB: FALLBACK,
        T: PURE_VALUE_TYPES,
        Block: Entry.Block,
        I,
        F,
        // Scope.getParams() 의 원소 하나와 같은 처리
        param(scope, param) {
            if (param instanceof Entry.Block) {
                return new Entry.Scope(param, scope.executor).run(scope.entity, true);
            }
            return scope.filterReservedKeywords(param);
        },
        // 순수 값 블록용 Scope. 블록마다 하나를 만들어 두고 executor 만 바꿔 쓴다.
        vs(block, parentScope) {
            const executor = parentScope.executor;
            let scope = block[VALUE_SCOPE];
            if (!scope) {
                scope = new Entry.Scope(block, executor);
                block[VALUE_SCOPE] = scope;
            } else {
                scope.executor = executor;
                scope.entity = executor.entity;
            }
            return scope;
        },
        // 순수 값 블록에 대한 Scope.run() 의 나머지 부분 (자식 값에 Promise 가 없을 때)
        ev(scope, values) {
            const schema = scope.block.getSchema();
            if (!schema.func) {
                return undefined;
            }
            scope.values = values;
            return schema.func.call(scope, scope.entity, scope);
        },
        // 자식 값에 Promise 가 있을 때. Scope.run() 의 Promise.all 경로와 같다.
        ap(scope, values) {
            return scope._applyValues(scope.entity, scope.block.getSchema(), values, true);
        },
        // 블록 스키마의 func. 스키마가 없으면(지워진 함수의 매개변수 등) null 이라 가드가 MISS 로 간다.
        sf(block) {
            const schema = block.getSchema();
            return schema ? schema.func : null;
        },
    });
};

// 블록 func 가 런타임을 만들 때와 달라졌는지 (MISS 가 났을 때만 확인한다)
function isRuntimeStale() {
    if (!runtime) {
        return false;
    }
    return PURE_VALUE_TYPES.some((type, index) => {
        const recorded = runtime.F[index];
        if (!recorded) {
            return false;
        }
        const schema = Entry.block && Entry.block[type];
        return !schema || schema.func !== recorded;
    });
}

function isPureTree(block, depth, counter) {
    const typeIndex = pureIndexOf(block.type);
    if (depth > MAX_DEPTH || typeIndex === undefined) {
        return false;
    }
    const params = block.params;
    if (!Array.isArray(params) || params.length > MAX_PARAMS) {
        return false;
    }
    if (PARAM_INDEXES.has(typeIndex)) {
        // 매개변수 블록은 직접 계산할 때만, 그리고 자식 블록이 없을 때만 컴파일한다
        if (!getRuntime().I[typeIndex] || params.some((param) => param instanceof Entry.Block)) {
            return false;
        }
    }
    counter.count++;
    if (counter.count > MAX_NODES) {
        return false;
    }
    for (let i = 0; i < params.length; i++) {
        const param = params[i];
        if (param instanceof Entry.Block && !isPureTree(param, depth + 1, counter)) {
            return false;
        }
    }
    return true;
}

// 블록 구조를 숫자로만 된 계획으로 바꾼다. nodes 는 깊이 우선 순서의 블록 객체.
function makePlan(block) {
    if (block.type.startsWith('func_')) {
        // 함수 호출 블록은 컴파일하지 않는다. 재귀 한 단계마다 쌓이는 호출 수를 수정 전과 같게 둔다.
        // 인자 칸의 계산 블록은 getParams 에서 각자 Scope.run 을 거치므로 계속 컴파일된다.
        return null;
    }
    const params = block.params;
    if (!Array.isArray(params) || params.length > MAX_PARAMS) {
        return null;
    }
    const nodes = [];
    const counter = { count: 0 };
    const assign = (node) => {
        const id = nodes.length;
        nodes.push(node);
        const kids = node.params.map((param) =>
            param instanceof Entry.Block ? assign(param) : null
        );
        // 이 노드의 결과가 Promise 일 수 있는지 (블록 타입은 실행 전에 확인하므로 구조로 정해진다)
        const kidMayPromise = kids.some((kid) => kid && kid.mayPromise);
        const typeIndex = pureIndexOf(node.type);
        const mayPromise = kidMayPromise || PROMISE_SOURCE_TYPES.has(PURE_VALUE_TYPES[typeIndex]);
        return { id, typeIndex, kids, kidMayPromise, mayPromise };
    };
    let hasPure = false;
    const slots = params.map((param) => {
        if (param instanceof Entry.Block && isPureTree(param, 1, counter)) {
            hasPure = true;
            return assign(param);
        }
        return null;
    });
    if (!hasPure || counter.count > MAX_NODES) {
        return null;
    }
    return { length: params.length, slots, nodes };
}

function nodeSignature(node) {
    const kids = node.kids.map((kid) => (kid ? nodeSignature(kid) : 'L')).join(',');
    return `${node.typeIndex}(${kids})`;
}

function planSignature(plan) {
    return `${plan.length}|${plan.slots.map((slot) => (slot ? nodeSignature(slot) : 'x')).join(',')}`;
}

function int(value) {
    if (!Number.isInteger(value) || value < 0 || value > 999) {
        throw new Error('blockCompiler: invalid integer');
    }
    return String(value);
}

function emitNodeGuards(node, out, rt) {
    const id = int(node.id);
    const t = int(node.typeIndex);
    out.push(`var q${id} = N[${id}].params;`);
    if (PARAM_INDEXES.has(node.typeIndex)) {
        // 매개변수 블록: 타입 이름이 함수마다 달라 func 로만 확인한다(isPureTree 가 직접 계산을 보장)
        out.push(`if (q${id}.length !== ${int(node.kids.length)}) { return R.MISS; }`);
    } else {
        out.push(
            `if (N[${id}].type !== R.T[${t}] || q${id}.length !== ${int(node.kids.length)}) { return R.MISS; }`
        );
    }
    if (rt.I[node.typeIndex]) {
        // 직접 계산하는 블록: func 가 자가 검사한 함수 그대로인지 확인한다
        out.push(`if (R.sf(N[${id}]) !== R.F[${t}]) { return R.MISS; }`);
    }
    node.kids.forEach((kid, index) => {
        const j = int(index);
        if (kid) {
            out.push(`if (q${id}[${j}] !== N[${int(kid.id)}]) { return R.MISS; }`);
            emitNodeGuards(kid, out, rt);
        } else {
            out.push(`if (q${id}[${j}] instanceof R.Block) { return R.MISS; }`);
        }
    });
}

function emitNodeEval(node, out, rt) {
    const id = int(node.id);
    if (rt.I[node.typeIndex]) {
        emitIntrinsicEval(node, out, rt);
        return;
    }
    out.push(`var c${id} = R.vs(N[${id}], s);`);
    // 자식 값 블록을 먼저 평가하고(왼쪽부터), 값 배열은 리터럴로 만든다(구멍 없는 배열이라 빠르다).
    // 직접 입력 값의 filterReservedKeywords 는 부작용이 없어 순서와 무관하다.
    const items = node.kids.map((kid, index) => {
        if (kid) {
            emitNodeEval(kid, out, rt);
            return `r${int(kid.id)}`;
        }
        return `c${id}.filterReservedKeywords(q${id}[${int(index)}])`;
    });
    out.push(`var w${id} = [${items.join(', ')}];`);
    if (node.kidMayPromise) {
        // Promise 가 될 수 있는 자식 값만 확인한다 (직접 입력 값과 나머지 순수 블록은 Promise 가 아니다)
        const checks = node.kids
            .filter((kid) => kid && kid.mayPromise)
            .map((kid) => `r${int(kid.id)} instanceof Promise`)
            .join(' || ');
        out.push(`var r${id};`);
        out.push(
            `if (${checks}) { r${id} = R.ap(c${id}, w${id}); } else { r${id} = R.ev(c${id}, w${id}); }`
        );
    } else {
        out.push(`var r${id} = R.ev(c${id}, w${id});`);
    }
}

// 직접 계산: Scope·값 배열·func 호출 없이 R.I[t](값..., 부모 Scope) 를 부른다.
// 자식 값이 Promise 면 Scope.run() 과 같은 Promise.all 경로(R.ap)로 간다.
function emitIntrinsicEval(node, out, rt) {
    const id = int(node.id);
    const t = int(node.typeIndex);
    if (PARAM_INDEXES.has(node.typeIndex)) {
        // 자식 블록이 없고(isPureTree) 직접 입력 값은 쓰지 않으므로 블록만 넘긴다
        out.push(`var r${id} = R.I[${t}](s, N[${id}]);`);
        return;
    }
    const items = node.kids.map((kid, index) => {
        if (kid) {
            emitNodeEval(kid, out, rt);
            return `r${int(kid.id)}`;
        }
        return `s.filterReservedKeywords(q${id}[${int(index)}])`;
    });
    const args = ['s'].concat(items).join(', ');
    if (node.kidMayPromise) {
        const checks = node.kids
            .filter((kid) => kid && kid.mayPromise)
            .map((kid) => `r${int(kid.id)} instanceof Promise`)
            .join(' || ');
        out.push(`var r${id};`);
        out.push(
            `if (${checks}) { r${id} = R.ap(R.vs(N[${id}], s), [${items.join(', ')}]); } else { r${id} = R.I[${t}](${args}); }`
        );
    } else {
        out.push(`var r${id} = R.I[${t}](${args});`);
    }
    if (FALLBACK_TYPES.has(PURE_VALUE_TYPES[node.typeIndex])) {
        // 직접 계산을 하지 않은 입력: 같은 값으로 원본 func 를 부른다 (R.ev 는 Scope.run 의 나머지와 같다)
        out.push(
            `if (r${id} === R.FB) { r${id} = R.ev(R.vs(N[${id}], s), [${items.join(', ')}]); }`
        );
    }
}

// 계획(숫자만)으로 소스를 만든다. 작품 데이터는 여기에 들어오지 않는다.
function generateSource(plan, rt = getRuntime()) {
    const out = [];
    const length = int(plan.length);
    out.push('return function (s, e, N) {');
    out.push('var b = s.block;');
    out.push('var h = b.getSchema();');
    out.push('if (s.isCondition) { return h.func.call(s, e, s); }');
    out.push('var p = b.params;');
    out.push(`if (p.length !== ${length}) { return R.MISS; }`);
    // 1단계: 평가 전에 구조를 모두 확인한다
    plan.slots.forEach((slot, index) => {
        if (slot) {
            out.push(`if (p[${int(index)}] !== N[${int(slot.id)}]) { return R.MISS; }`);
            emitNodeGuards(slot, out, rt);
        }
    });
    // 2단계: getParams() 와 같은 순서(왼쪽부터)로 평가한다
    out.push('var g = false;');
    const items = plan.slots.map((slot, index) => {
        const i = int(index);
        if (slot) {
            emitNodeEval(slot, out, rt);
            if (slot.mayPromise) {
                out.push(`if (r${int(slot.id)} instanceof Promise) { g = true; }`);
            }
            return `r${int(slot.id)}`;
        }
        out.push(`var t${i} = R.param(s, p[${i}]);`);
        out.push(`if (t${i} instanceof Promise) { g = true; }`);
        return `t${i}`;
    });
    out.push(`var v = [${items.join(', ')}];`);
    out.push('return s._applyValues(e, h, v, g);');
    out.push('};');
    return out.join('\n');
}

const fnCache = new Map();
let runtime = null;
let available = true;
const stats = { hits: 0, misses: 0 };

function getRuntime() {
    if (!runtime) {
        runtime = createRuntime();
    }
    return runtime;
}

function getRunner(plan) {
    const signature = planSignature(plan);
    let runner = fnCache.get(signature);
    if (!runner) {
        const rt = getRuntime();
        const source = generateSource(plan, rt);
        assertSafeSource(source);
        // eslint-disable-next-line no-new-func
        runner = new Function('R', source)(rt);
        if (fnCache.size >= MAX_CACHE) {
            fnCache.clear();
        }
        fnCache.set(signature, runner);
    }
    return runner;
}

function compile(block) {
    const plan = makePlan(block);
    if (!plan) {
        return null;
    }
    try {
        return { runner: getRunner(plan), nodes: plan.nodes };
    } catch (e) {
        if (e instanceof EvalError || (e && e.name === 'EvalError')) {
            // CSP 가 unsafe-eval 을 막은 경우. 이후로는 컴파일하지 않는다.
            available = false;
        }
        return null;
    }
}

/**
 * Scope.run() 에서 부른다. 컴파일된 경로로 실행했으면 그 결과를, 아니면 MISS 를 돌려준다.
 * MISS 일 때는 아무것도 평가하지 않은 상태라 기존 경로로 처음부터 실행하면 된다.
 * 캐시해 둔 블록 구조와 지금 구조가 다를 때(멈춘 뒤 블록을 고친 경우 등)도 MISS 다.
 */
function run(scope, entity) {
    if (!available) {
        return MISS;
    }
    const block = scope.block;
    let compiled = block[COMPILED];
    if (compiled === undefined) {
        compiled = compile(block);
        block[COMPILED] = compiled;
    }
    if (compiled === null) {
        return MISS;
    }
    const result = compiled.runner(scope, entity, compiled.nodes);
    if (result === MISS) {
        stats.misses++;
        // 블록 구조가 캐시와 다르다. 다음 실행 때 다시 컴파일한다.
        block[COMPILED] = undefined;
        if (isRuntimeStale()) {
            // 블록 func 가 바뀌었다. 자가 검사부터 다시 하고, 만든 함수는 모두 버린다.
            runtime = null;
            fnCache.clear();
        }
    } else {
        stats.hits++;
    }
    return result;
}

export { calcBasic, compareValues, booleanValue, numberOf };

Entry.BlockCompiler = {
    MISS,
    PURE_VALUE_TYPES,
    run,
    // 테스트용
    _generateSource: generateSource,
    _makePlan: makePlan,
    _assertSafeSource: assertSafeSource,
    _cacheSize: () => fnCache.size,
    _stats: stats,
    _clearCache: () => {
        fnCache.clear();
        runtime = null;
    },
    _runtime: getRuntime,
    _intrinsics: INTRINSICS,
    _exactDecimalEnabled: isExactDecimalEnabled,
};
