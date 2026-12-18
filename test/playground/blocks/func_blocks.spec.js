/**
 * 함수 블록(함수 정의·호출, 매개변수, 지역 변수, 결괏값)의 실행 결과
 *
 * 함수 호출 블록은 함수 정의를 담은 Code 에서 실행기(Executor)를 새로 꺼내 돌리므로,
 * 다른 블록 테스트처럼 Scope 를 스텁으로 바꾸면 확인할 것이 남지 않는다.
 * 그래서 실제 Code·Executor·Scope·Block 위에서 블록 JSON 을 불러와 실행한다.
 * 화면 클래스는 board 가 있을 때만 만들므로 DOM 이 없어도 된다(test/playground/engine_core.spec.js).
 *
 * 실제 작품에서는 EntryFunc 생성자가 함수 정의를 읽어 호출 블록 스키마와 paramMap 을 만든다.
 * 생성자는 블록 메뉴·편집 화면까지 건드리므로, 여기서는 defineFunc() 가 그 결과만 같은 모양으로 채운다.
 */

// 실제 실행 환경에서는 index.html 의 script 태그가 이 전역들을 채운다.
global.Entry = {};
global._ = require('lodash');

// EntryStatic 은 블록의 색상에만 쓰인다. Lang 은 호출 블록 문구(template)에 쓰여 빈 객체로 둔다.
const anyValue = new Proxy(function stub() {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => 'stub' : anyValue),
    apply: () => anyValue,
});
global.EntryStatic = anyValue;
global.Lang = { template: {}, Blocks: {}, Workspace: {} };

jest.mock('../../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../../src/class/DataTable', () => ({}));
jest.mock('../../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../../src/util/utils');

Entry.getMainWS = () => undefined;
Entry.dispatchEvent = () => {};
Entry.Comment = class Comment {};

// Code 는 엔진이 실행 중이면 블록 JSON 을 불러오지 않는다. 실행할 때만 running 을 켠다.
let running = false;
Entry.engine = { isState: (state) => running && state === 'run' };

// 실행기는 스켈레톤이 executable 인 블록만 실행한다. 매개변수 자리 블록(basic_param)은 실행하지 않는다.
const executable = { executable: true };
Entry.skeleton = {
    basic: executable,
    basic_create: executable,
    basic_create_value: executable,
    basic_string_field: executable,
    basic_boolean_field: executable,
    basic_param: {},
};

/** test_say 가 받은 값을 차례대로 쌓는다. */
const log = [];

// 블록 정의가 참조하는 파라미터 컨버터. 실제로는 block_entry.js 가 채운다.
Entry.block = { converters: anyValue };
Object.assign(Entry.block, require('../../../src/playground/blocks/block_func').getBlocks(), {
    // 함수 본문에 넣을 최소한의 블록들
    test_say: {
        skeleton: 'basic',
        params: [{ type: 'Block' }],
        paramsKeyMap: { VALUE: 0 },
        func(entity, script) {
            log.push(script.getValue('VALUE', script));
        },
    },
    test_text: {
        skeleton: 'basic_string_field',
        params: [{ type: 'Text' }],
        paramsKeyMap: { NAME: 0 },
        func(entity, script) {
            return script.getField('NAME', script);
        },
    },
    /** 한 프레임 기다렸다가 다음 블록으로 넘어간다. */
    test_wait: {
        skeleton: 'basic',
        params: [],
        func(entity, script) {
            if (!script.waited) {
                script.waited = true;
                return script;
            }
        },
    },
    /** 조건이 참이면 안쪽 블록을 한 번 실행한다. */
    test_if: {
        skeleton: 'basic',
        params: [{ type: 'Block' }],
        statements: [{}],
        paramsKeyMap: { COND: 0 },
        statementsKeyMap: { DO: 0 },
        func(entity, script) {
            if (script.entered) {
                return;
            }
            script.entered = true;
            if (script.getValue('COND', script)) {
                return script.getStatement('DO', script);
            }
        },
    },
    test_positive: {
        skeleton: 'basic_boolean_field',
        params: [{ type: 'Block' }],
        paramsKeyMap: { VALUE: 0 },
        func(entity, script) {
            return Number(script.getValue('VALUE', script)) > 0;
        },
    },
    test_minus_one: {
        skeleton: 'basic_string_field',
        params: [{ type: 'Block' }],
        paramsKeyMap: { VALUE: 0 },
        func(entity, script) {
            return Number(script.getValue('VALUE', script)) - 1;
        },
    },
    test_throw: {
        skeleton: 'basic',
        params: [],
        func() {
            throw new Error('본문 오류');
        },
    },
});

const Code = require('../../../src/playground/code').default;
const Executor = require('../../../src/playground/executors').default;
const { default: EntryFunc } = require('../../../src/class/function');

const text = (value) => ({ type: 'test_text', params: [value] });
const say = (value) => ({ type: 'test_say', params: [value] });
const param = (type) => ({ type });
const minusOne = (value) => ({ type: 'test_minus_one', params: [value] });
const getLocal = (id) => ({ type: 'get_func_variable', params: [id] });
const setLocal = (id, value) => ({ type: 'set_func_variable', params: [id, value, null] });

/** Entry.variableContainer.getFunction() 이 돌려줄 함수들 */
let funcs;

/**
 * 함수를 하나 정의한다. EntryFunc 생성자와 generateWsBlock 이 만드는 것과 같은 모양으로
 * 함수 정의 Code, paramMap, 매개변수 블록 스키마, 호출 블록(func_<id>) 스키마를 채운다.
 * n 번째 매개변수 블록의 type 은 `${종류}Param_${id}p${n}` 이다.
 *
 * @param {string} id 함수 id
 * @param {object} options
 * @param {'normal'|'value'} [options.type] value 이면 결괏값을 돌려주는 함수다.
 * @param {Array<'string'|'boolean'>} [options.params] 매개변수 종류
 * @param {Array<{id: string, value: *}>} [options.localVariables] 지역 변수 초깃값
 * @param {Array} [options.body] 함수 본문 블록 JSON
 * @param {object} [options.value] 결괏값 함수가 돌려줄 값 블록 JSON
 */
function defineFunc(id, { type = 'normal', params = [], localVariables = [], body = [], value }) {
    const paramTypes = params.map((kind, index) => `${kind}Param_${id}p${index}`);

    // 함수 정의 블록의 첫 칸은 이름(function_field_label) 뒤로 매개변수 칸이 꼬리처럼 이어진다.
    let field = null;
    for (let index = params.length - 1; index >= 0; index--) {
        const fieldType =
            params[index] === 'string' ? 'function_field_string' : 'function_field_boolean';
        field = { type: fieldType, params: [param(paramTypes[index]), field] };
    }
    const nameField = { type: 'function_field_label', params: [id, field] };
    const definition =
        type === 'value'
            ? { type: 'function_create_value', params: [nameField, null, null, value] }
            : { type: 'function_create', params: [nameField, null] };
    definition.statements = [body];

    paramTypes.forEach((paramType) => {
        const prototype = paramType.startsWith('string')
            ? Entry.block.function_param_string
            : Entry.block.function_param_boolean;
        EntryFunc.createParamBlock(paramType, prototype, paramType);
    });

    EntryFunc._generateFunctionSchema(id, type, true);
    const callParams = params.map((kind) => ({ type: 'Block', accept: kind }));
    if (type !== 'value') {
        callParams.push({ type: 'Indicator' });
    }
    Entry.block[`func_${id}`].params = callParams;

    const func = Object.create(EntryFunc.prototype);
    Object.assign(func, {
        id,
        type,
        content: new Code([[definition]]),
        paramMap: Object.fromEntries(paramTypes.map((paramType, index) => [paramType, index])),
        localVariables,
    });
    funcs[id] = func;
    return { func, paramTypes };
}

/** 일반 함수 호출 블록 JSON. 마지막 칸은 아이콘(Indicator)이다. */
const call = (id, ...args) => ({ type: `func_${id}`, params: [...args, null] });
/** 결괏값 함수 호출 블록 JSON */
const callValue = (id, ...args) => ({ type: `func_${id}`, params: args });

const MAX_FRAMES = 100;

function createExecutor(blocks) {
    const code = new Code([blocks]);
    running = true;
    return new Executor(code.getThreads()[0].getFirstBlock(), {}, code);
}

/** 블록 묶음 하나를 끝날 때까지 실행한다. */
function runToEnd(blocks) {
    const executor = createExecutor(blocks);
    let frames = 0;
    while (!executor.isEnd()) {
        if (++frames > MAX_FRAMES) {
            throw new Error(`${MAX_FRAMES}프레임 안에 끝나지 않았습니다.`);
        }
        executor.execute();
        if (executor.isPause()) {
            // 이대로 다시 돌리면 블록이 두 번 실행되고, 남은 Promise 가 다음 테스트에서 풀린다.
            throw new Error('실행기가 Promise 를 기다리고 있습니다. runToEndAsync 를 쓰세요.');
        }
    }
}

/**
 * 결괏값 함수가 기다리면 실행기는 Promise 를 받고 멈춘다(paused).
 * Code.tick 처럼 멈춘 동안은 건너뛰고, requestAnimationFrame 이 돌 시간을 준다.
 */
async function runToEndAsync(blocks) {
    const executor = createExecutor(blocks);
    let frames = 0;
    while (!executor.isEnd()) {
        if (++frames > MAX_FRAMES) {
            throw new Error(`${MAX_FRAMES}프레임 안에 끝나지 않았습니다.`);
        }
        if (!executor.isPause()) {
            executor.execute();
        }
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
}

beforeEach(() => {
    log.length = 0;
    running = false;
    funcs = {};
    Entry.variableContainer = { getFunction: (id) => funcs[id] };
    Entry.callStackLength = 0;
});

describe('함수 호출 (function_general · function_create)', () => {
    test('인자를 받아 본문을 실행한 뒤 호출한 곳의 다음 블록으로 넘어간다', () => {
        defineFunc('greet', {
            params: ['string'],
            body: [say(param('stringParam_greetp0')), say(text('본문 끝'))],
        });

        runToEnd([say(text('전')), call('greet', text('안녕')), say(text('후'))]);

        expect(log).toEqual(['전', '안녕', '본문 끝', '후']);
    });

    test('문자·판단 매개변수가 섞여 있어도 각자 자기 순서의 인자를 받는다', () => {
        defineFunc('mix', {
            params: ['string', 'boolean', 'string'],
            body: [
                say(param('stringParam_mixp2')),
                say(param('booleanParam_mixp1')),
                say(param('stringParam_mixp0')),
            ],
        });
        const isPositive = { type: 'test_positive', params: [text('1')] };

        runToEnd([call('mix', text('첫째'), isPositive, text('셋째'))]);

        expect(log).toEqual(['셋째', true, '첫째']);
    });

    test('같은 함수를 여러 번 부르면 부를 때마다 그때의 인자로 실행한다', () => {
        defineFunc('echo', { params: ['string'], body: [say(param('stringParam_echop0'))] });

        runToEnd([call('echo', text('하나')), call('echo', text('둘'))]);

        expect(log).toEqual(['하나', '둘']);
    });

    test('본문이 기다리는 동안 호출한 스크립트도 다음 블록으로 넘어가지 않는다', () => {
        defineFunc('slow', {
            body: [say(text('기다리기 전')), { type: 'test_wait' }, say(text('기다린 뒤'))],
        });
        const executor = createExecutor([call('slow'), say(text('호출 뒤'))]);

        executor.execute();
        expect(log).toEqual(['기다리기 전']);
        expect(executor.isEnd()).toBe(false);

        executor.execute();
        expect(log).toEqual(['기다리기 전', '기다린 뒤', '호출 뒤']);
        expect(executor.isEnd()).toBe(true);
    });

    test('함수 안에서 다른 함수를 부르면 안쪽 함수가 끝난 뒤 바깥 함수의 나머지를 실행한다', () => {
        defineFunc('inner', { params: ['string'], body: [say(param('stringParam_innerp0'))] });
        defineFunc('outer', {
            params: ['string'],
            body: [
                say(text('바깥 시작')),
                call('inner', param('stringParam_outerp0')),
                say(text('바깥 끝')),
            ],
        });

        runToEnd([call('outer', text('전달'))]);

        expect(log).toEqual(['바깥 시작', '전달', '바깥 끝']);
    });

    test('함수가 자기 자신을 부를 수 있고, 호출마다 매개변수 값을 따로 가진다', () => {
        // countdown(n): n 을 말하고, n > 0 이면 countdown(n - 1) 을 부른 뒤 다시 n 을 말한다.
        const n = param('stringParam_countdownp0');
        defineFunc('countdown', {
            params: ['string'],
            body: [
                say(n),
                {
                    type: 'test_if',
                    params: [{ type: 'test_positive', params: [n] }],
                    statements: [[call('countdown', minusOne(n))]],
                },
                say(n),
            ],
        });

        runToEnd([call('countdown', text('2'))]);

        expect(log).toEqual(['2', 1, 0, 0, 1, '2']);
    });

    test('본문이 비어 있는 함수도 끝나고 다음 블록으로 넘어간다', () => {
        defineFunc('empty', { body: [] });

        runToEnd([call('empty'), say(text('후'))]);

        expect(log).toEqual(['후']);
    });

    test('본문에서 오류가 나면 함수를 부른 블록을 가리키며 작품을 멈춘다', () => {
        const stop = jest.spyOn(Entry.Utils, 'stopProjectWithToast').mockImplementation(() => {});
        try {
            defineFunc('broken', { body: [{ type: 'test_throw' }] });
            const executor = createExecutor([say(text('전')), call('broken')]);
            const callBlock = executor.scope.block.getNextBlock();

            executor.execute();

            expect(stop).toHaveBeenCalledTimes(1);
            const [scope, , error] = stop.mock.calls[0];
            expect(scope.block).toBe(callBlock);
            expect(error.message).toBe('본문 오류');
        } finally {
            stop.mockRestore();
        }
    });
});

describe('지역 변수 (set_func_variable · get_func_variable)', () => {
    test('지역 변수의 초깃값을 읽는다', () => {
        defineFunc('f', {
            localVariables: [{ id: 'f_a', value: 5 }],
            body: [say(getLocal('f_a'))],
        });

        runToEnd([call('f')]);

        expect(log).toEqual([5]);
    });

    test('정하기 블록으로 바꾼 값을 같은 호출 안에서 읽는다', () => {
        defineFunc('f', {
            localVariables: [{ id: 'f_a', value: 0 }],
            body: [setLocal('f_a', text('바뀜')), say(getLocal('f_a'))],
        });

        runToEnd([call('f')]);

        expect(log).toEqual(['바뀜']);
    });

    test('지역 변수는 호출할 때마다 초깃값에서 다시 시작하고, 함수에 저장된 초깃값은 바뀌지 않는다', () => {
        const { func } = defineFunc('f', {
            localVariables: [{ id: 'f_a', value: '처음' }],
            body: [say(getLocal('f_a')), setLocal('f_a', text('바뀜'))],
        });

        runToEnd([call('f'), call('f')]);

        expect(log).toEqual(['처음', '처음']);
        expect(func.localVariables).toEqual([{ id: 'f_a', value: '처음' }]);
    });

    test('지역 변수가 여러 개면 id 로 구분한다', () => {
        defineFunc('f', {
            localVariables: [
                { id: 'f_a', value: 'A' },
                { id: 'f_b', value: 'B' },
            ],
            body: [setLocal('f_b', text('B2')), say(getLocal('f_a')), say(getLocal('f_b'))],
        });

        runToEnd([call('f')]);

        expect(log).toEqual(['A', 'B2']);
    });

    test('자기 자신을 부를 때 각 호출이 자기 지역 변수를 따로 가진다', () => {
        // f(n): 지역 변수에 n 을 넣고, n > 0 이면 f(n - 1) 을 부른 뒤 지역 변수를 말한다.
        const n = param('stringParam_fp0');
        defineFunc('f', {
            params: ['string'],
            localVariables: [{ id: 'f_a', value: 0 }],
            body: [
                setLocal('f_a', n),
                {
                    type: 'test_if',
                    params: [{ type: 'test_positive', params: [n] }],
                    statements: [[call('f', minusOne(n))]],
                },
                say(getLocal('f_a')),
            ],
        });

        runToEnd([call('f', text('2'))]);

        expect(log).toEqual([0, 1, '2']);
    });

    test('없는 지역 변수를 읽으면 0 이다', () => {
        defineFunc('f', {
            localVariables: [{ id: 'f_a', value: '글자' }],
            body: [say(getLocal('f_none'))],
        });

        runToEnd([call('f')]);

        expect(log).toEqual([0]);
    });

    // 버그: EntryFunc.getValue 가 `value || 0` 으로 읽어서 빈 글자도 0 이 된다(src/class/function.js).
    test.failing('지역 변수에 빈 글자를 넣으면 빈 글자를 읽는다', () => {
        defineFunc('f', {
            localVariables: [{ id: 'f_a', value: '처음' }],
            body: [setLocal('f_a', text('')), say(getLocal('f_a'))],
        });

        runToEnd([call('f')]);

        expect(log).toEqual(['']);
    });
});

describe('결괏값 함수 (function_value · function_create_value)', () => {
    test('본문을 실행한 뒤 결괏값 칸의 값을 돌려준다', () => {
        defineFunc('dec', {
            type: 'value',
            params: ['string'],
            localVariables: [{ id: 'dec_a', value: 0 }],
            body: [say(text('본문')), setLocal('dec_a', minusOne(param('stringParam_decp0')))],
            value: getLocal('dec_a'),
        });

        runToEnd([say(callValue('dec', text('10'))), say(text('후'))]);

        expect(log).toEqual(['본문', 9, '후']);
    });

    // 본문이 없으면 실행기가 빈 본문으로 들어가지 못하고 한 번 멈춘다. 다음 프레임에 결괏값을 돌려준다.
    test('본문이 없어도 결괏값 칸의 값을 돌려준다', async () => {
        defineFunc('same', {
            type: 'value',
            params: ['string'],
            value: param('stringParam_samep0'),
        });

        await runToEndAsync([say(callValue('same', text('그대로')))]);

        expect(log).toEqual(['그대로']);
    });

    test('결괏값 함수의 결과를 인자로 넣어 다시 부를 수 있다', async () => {
        defineFunc('dec', {
            type: 'value',
            params: ['string'],
            value: minusOne(param('stringParam_decp0')),
        });

        await runToEndAsync([say(callValue('dec', callValue('dec', text('5'))))]);

        expect(log).toEqual([3]);
    });

    test('본문이 기다리면 끝날 때까지 기다렸다가 결괏값을 돌려준다', async () => {
        defineFunc('slow', {
            type: 'value',
            params: ['string'],
            body: [say(text('기다리기 전')), { type: 'test_wait' }, say(text('기다린 뒤'))],
            value: param('stringParam_slowp0'),
        });

        await runToEndAsync([say(callValue('slow', text('결과'))), say(text('후'))]);

        expect(log).toEqual(['기다리기 전', '기다린 뒤', '결과', '후']);
    });

    test('결괏값 함수 안의 지역 변수도 호출마다 초깃값에서 다시 시작한다', () => {
        defineFunc('next', {
            type: 'value',
            localVariables: [{ id: 'next_a', value: 1 }],
            body: [setLocal('next_a', minusOne(getLocal('next_a')))],
            value: getLocal('next_a'),
        });

        runToEnd([say(callValue('next')), say(callValue('next'))]);

        expect(log).toEqual([0, 0]);
    });
});

describe('지역 변수 목록 복사 (함수를 부를 때마다)', () => {
    const {
        _cloneLocalVariables: cloneLocalVariables,
    } = require('../../../src/playground/blocks/block_func');
    const cloneDeep = require('lodash/cloneDeep');

    test('원시값만 든 항목은 얕은 복사로 _.cloneDeep 과 같은 결과를 낸다', () => {
        const source = [
            { id: 'f_a', name: 'a', value: 0 },
            { id: 'f_b', name: 'b', value: '2.5' },
            { id: 'f_c', name: 'c', value: null, extra: undefined },
            { id: 'f_d', name: 'd', value: true },
        ];
        const copy = cloneLocalVariables(source);
        expect(copy).toEqual(cloneDeep(source));
        expect(copy).not.toBe(source);
        copy.forEach((item, i) => expect(item).not.toBe(source[i]));
        // 복사본을 바꿔도 원본은 그대로
        copy[0].value = 99;
        expect(source[0].value).toBe(0);
    });

    test('객체 값·일반 객체가 아닌 항목·빈 칸·배열이 아닌 목록은 _.cloneDeep 으로 복사한다', () => {
        const nested = [{ id: 'f_a', value: { deep: [1, 2] } }];
        const nestedCopy = cloneLocalVariables(nested);
        expect(nestedCopy).toEqual(cloneDeep(nested));
        expect(nestedCopy[0].value).not.toBe(nested[0].value);

        class Local {
            constructor() {
                this.id = 'f_a';
                this.value = 1;
            }
        }
        const custom = [new Local()];
        expect(cloneLocalVariables(custom)).toEqual(cloneDeep(custom));
        expect(Object.getPrototypeOf(cloneLocalVariables(custom)[0])).toBe(Local.prototype);

        // eslint-disable-next-line no-sparse-arrays
        const sparse = [{ id: 'f_a', value: 1 }, , { id: 'f_c', value: 3 }];
        expect(cloneLocalVariables(sparse)).toEqual(cloneDeep(sparse));

        expect(cloneLocalVariables(undefined)).toEqual(cloneDeep(undefined));
        expect(cloneLocalVariables({ a: { id: 'x', value: 1 } })).toEqual(
            cloneDeep({ a: { id: 'x', value: 1 } })
        );
    });
});
