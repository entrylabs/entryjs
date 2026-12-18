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

jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../src/class/DataTable', () => ({}));
jest.mock('../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../src/util/utils');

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
Object.assign(Entry.block, require('../../src/playground/blocks/block_func').getBlocks(), {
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

const Code = require('../../src/playground/code').default;
const Executor = require('../../src/playground/executors').default;
const { default: EntryFunc } = require('../../src/class/function');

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

// ── 함수 호출 벤치마크 ──────────────────────────────────────
// 실행: npx jest --testMatch '**/test/bench/*.bench.js' --runInBand -t 함수
Object.assign(Entry.block, require('../../src/playground/blocks/block_flow').getBlocks());
Entry.skeleton.basic_loop = executable;
Entry.STATIC = require('../../src/util/static').default || Entry.STATIC;

const now = () => Number(process.hrtime.bigint()) / 1e6;
const MODES = {
    interpreter: { useBlockCompiler: false, useTurboCompiler: false },
    blockCompiler: { useBlockCompiler: true, useTurboCompiler: false },
    turbo: { useBlockCompiler: true, useTurboCompiler: true },
};

function timeRun(blocks) {
    running = false;
    const code = new Code([blocks]);
    running = true;
    const executor = new Executor(code.getThreads()[0].getFirstBlock(), {}, code);
    Entry.isTurbo = true;
    const start = now();
    let frames = 0;
    while (!executor.isEnd() && frames < 1e7) {
        executor.execute(true);
        frames++;
    }
    Entry.isTurbo = false;
    return now() - start;
}

describe('함수 호출 벤치마크', () => {
    beforeEach(() => {
        funcs = {};
        Entry.variableContainer = { getFunction: (id) => funcs[id] };
    });

    test('함수 호출 5만 번 (인자 1개, 본문 블록 1개)', () => {
        const rows = [];
        const order = (
            process.env.BENCH_ORDER ||
            'interpreter,blockCompiler,turbo,interpreter,blockCompiler,turbo'
        ).split(',');
        order
            .map((mode) => [mode, MODES[mode]])
            .forEach(([mode, flags]) => {
                Object.assign(Entry, flags);
                let best = Infinity;
                for (let i = 0; i < 3; i++) {
                    running = false;
                    const bodies = {
                        param: [say(param('stringParam_fp0'))],
                        text: [say(text('y'))],
                        empty: [],
                    };
                    defineFunc('f', {
                        params: ['string'],
                        body: bodies[process.env.BENCH_BODY || 'param'],
                    });
                    log.length = 0;
                    const ms = timeRun([
                        {
                            type: 'repeat_basic',
                            params: [text('50000'), null],
                            statements: [[call('f', text('x'))]],
                        },
                    ]);
                    best = Math.min(best, ms);
                }
                rows.push(
                    `  ${mode.padEnd(14)} ${best.toFixed(1).padStart(8)} ms  (log ${log.length})`
                );
            });
        if (process.env.BENCH_COUNT) {
            const counts = {};
            const original = Entry.BlockCompiler.run;
            Entry.BlockCompiler.run = (scope, entity) => {
                const r = original(scope, entity);
                const key = `${scope.block.type}:${r === Entry.BlockCompiler.MISS ? 'MISS' : 'HIT'}`;
                counts[key] = (counts[key] || 0) + 1;
                return r;
            };
            Object.assign(Entry, MODES.blockCompiler);
            running = false;
            defineFunc('f', { params: ['string'], body: [] });
            timeRun([
                {
                    type: 'repeat_basic',
                    params: [text('1000'), null],
                    statements: [[call('f', text('x'))]],
                },
            ]);
            Entry.BlockCompiler.run = original;
            rows.push(JSON.stringify(counts));
        }
        // eslint-disable-next-line no-console
        console.log(`함수 호출 5만 번\n${rows.join('\n')}`);
    });
});
