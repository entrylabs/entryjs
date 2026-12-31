/**
 * blockCompiler — 기존 interpreter 와 동작이 같은지, 생성 소스에 작품 데이터가 들어가지 않는지 확인한다.
 *
 * 같은 작품을 Entry.useBlockCompiler = false / 기본값(켜짐) 으로 각각 돌리고, execute() 호출 하나하나마다
 * 변수 값, 실행 로그, 종료·대기 상태, 에러 보고를 기록해 두 기록이 완전히 같은지 비교한다.
 */

global.Entry = {};
// 이 spec 은 블록 파라미터 컴파일러를 본다. TURBO_COMPARE=1 이면 같은 시나리오로 스크립트 컴파일러(실험)를 비교한다.
const TURBO_COMPARE = process.env.TURBO_COMPARE === '1';
// 스크립트 컴파일러 기록 방식(실행한 블록 목록·blockExecute 이벤트를 남기지 않음)으로 기록하는지
let turboTrace = TURBO_COMPARE;
Entry.useTurboCompiler = false;
if (process.env.TURBO_DEBUG) {
    Entry.turboDebug = (e) => process.stdout.write(`[turbo] ${e.message}\n`);
}
global._ = require('lodash');
global.BigNumber = require('../../extern/util/bignumber.min.js');

const anyValue = new Proxy(function stub() {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => 'stub' : anyValue),
    apply: () => anyValue,
});
global.EntryStatic = anyValue;
global.Lang = anyValue;

jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../src/class/DataTable', () => ({}));
jest.mock('../../src/class/entryModuleLoader', () => ({}));
jest.mock('fontfaceonload', () => () => {});

require('../../src/util/utils');
// src/util/static.js:28 과 같은 값 (static.js 는 entry 전체를 불러와서 직접 넣는다)
Entry.STATIC = { CONTINUE: 1, BREAK: 2, PASS: 3 };

Entry.block = { converters: anyValue };
Object.assign(
    Entry.block,
    require('../../src/playground/blocks/block_flow').getBlocks(),
    require('../../src/playground/blocks/block_calc').getBlocks(),
    require('../../src/playground/blocks/block_judgement').getBlocks(),
    require('../../src/playground/blocks/block_variable').getBlocks()
);
// 함수 매개변수 블록. function.js createParamBlock 처럼 원본 스키마를 프로토타입으로 이어받는다.
const funcBlocks = require('../../src/playground/blocks/block_func').getBlocks();
Entry.block.function_param_string = funcBlocks.function_param_string;
Entry.block.function_param_boolean = funcBlocks.function_param_boolean;
Entry.block.get_func_variable = funcBlocks.get_func_variable;
function registerParamSchema(type, prototype) {
    const ParamSchema = function () {};
    ParamSchema.prototype = prototype;
    Entry.block[type] = new ParamSchema();
}
registerParamSchema('stringParam_ab12', Entry.block.function_param_string);
registerParamSchema('stringParam_ef56', Entry.block.function_param_string);
registerParamSchema('booleanParam_cd34', Entry.block.function_param_boolean);
// block_entry.js 의 number·text·True·False 와 같은 func (block_entry.js 는 의존성이 많아 옮겨 적는다)
Object.assign(Entry.block, {
    number: {
        skeleton: 'basic_string_field',
        paramsKeyMap: { NUM: 0 },
        func: (sprite, script) => script.getField('NUM', script),
    },
    text: {
        skeleton: 'basic_text',
        paramsKeyMap: { NAME: 0 },
        func: (sprite, script) => script.getField('NAME', script),
    },
    True: { skeleton: 'basic_boolean_field', func: () => true },
    False: { skeleton: 'basic_boolean_field', func: () => false },
});

// 테스트용 블록
const log = [];
Object.assign(Entry.block, {
    // 값 하나를 기록하는 명령 블록 (컴파일 대상 파라미터를 가진 일반 명령 블록)
    test_log: {
        skeleton: 'basic',
        paramsKeyMap: { VALUE: 0 },
        func(sprite, script) {
            log.push(script.getValue('VALUE', script));
        },
    },
    // 값 두 개를 기록하는 명령 블록 (왼쪽 파라미터를 먼저 평가하는지 확인용)
    test_log_pair: {
        skeleton: 'basic',
        paramsKeyMap: { LEFT: 0, RIGHT: 1 },
        func(sprite, script) {
            log.push([script.getValue('LEFT', script), script.getValue('RIGHT', script)]);
        },
    },
    // N tick 동안 자기 Scope 를 돌려주는 블록 (wait 계열과 같은 방식, script 에 상태 저장)
    test_wait_ticks: {
        skeleton: 'basic',
        paramsKeyMap: { COUNT: 0 },
        func(sprite, script) {
            if (!script.isStart) {
                script.isStart = true;
                script.left = script.getNumberValue('COUNT', script);
            }
            if (script.left > 0) {
                script.left--;
                return script;
            }
            delete script.isStart;
            return script.callReturn();
        },
    },
    // Promise 를 돌려주는 값 블록 (AI·확장 블록처럼)
    test_async_value: {
        skeleton: 'basic_string_field',
        paramsKeyMap: { VALUE: 0 },
        func(sprite, script) {
            const value = script.getValue('VALUE', script);
            return new Promise((resolve) => setTimeout(() => resolve(`async:${value}`), 0));
        },
    },
    // 평가될 때마다 기록을 남기는 값 블록 (평가 횟수·순서 확인용, 순수 블록이 아님)
    test_counter: {
        skeleton: 'basic_string_field',
        paramsKeyMap: {},
        func() {
            log.push('counter');
            return log.length;
        },
    },
});

Entry.skeleton = new Proxy(
    { basic_event: { executable: true } },
    { get: (target, key) => target[key] || { executable: true } }
);
const events = [];
Entry.dispatchEvent = (name) => {
    events.push(name);
};
Entry.engine = { isState: (state) => state === 'run', state: 'run' };
Entry.toast = { alert: () => {} };
const errors = [];
Entry.Utils.stopProjectWithToast = (scope, message, error) => {
    // 에러 메시지까지 기록해 두 모드에서 같은지 비교한다
    errors.push([
        scope.block && scope.block.data.id,
        message,
        error && error.name,
        error && error.message,
    ]);
};
Entry.Utils.generateId = () => 'id';

require('../../src/playground/scope');
require('../../src/playground/blockCompiler');
require('../../src/playground/executors');

// ---- Block·Thread 스텁 ----
// scope·executors 가 './block'·'./thread' 를 직접 import 하므로 모듈 자체를 스텁으로 바꾼다.
jest.mock('../../src/playground/block', () => {
    class Block {
        constructor(type, params = [], statements = []) {
            this.type = type;
            this.params = params;
            this.statements = statements;
            this.data = { id: `b${Block.seq++}` };
            this.view = null;
            this.next = null;
        }
        getSchema() {
            if (!this._schema) {
                this._schema = globalThis.Entry.block[this.type];
            }
            return this._schema;
        }
        getNextBlock() {
            return this.next;
        }
    }
    Block.seq = 0;
    return { __esModule: true, default: Block };
});
jest.mock('../../src/playground/thread', () => {
    class Thread {
        constructor(blocks) {
            for (let i = 0; i < blocks.length - 1; i++) {
                blocks[i].next = blocks[i + 1];
            }
            this.first = blocks[0] || null;
        }
        getFirstBlock() {
            return this.first;
        }
    }
    return { __esModule: true, default: Thread };
});
const Block = require('../../src/playground/block').default;
const Thread = require('../../src/playground/thread').default;
Entry.Block = Block;
Entry.Thread = Thread;

const variables = {};
// 리스트·함수(지역변수)는 테스트마다 채운다
const lists = {};
const functions = {};
Entry.variableContainer = {
    getVariable: (id) => variables[id],
    getList: (id) => lists[id],
    getFunction: (id) => functions[id],
};
function resetVariables(initial) {
    Object.keys(variables).forEach((key) => delete variables[key]);
    Object.entries(initial).forEach(([id, value]) => {
        variables[id] = {
            value,
            isRealTime_: false,
            getValue() {
                return this.value;
            },
            setValue(v) {
                this.value = v;
            },
        };
    });
}

// ---- 블록 만들기 ----
const num = (n) => new Block('number', [n]);
const txt = (t) => new Block('text', [t]);
// 실제 get_variable 처럼 파라미터는 드롭다운과 글자 칸 2개
const getVar = (id) => new Block('get_variable', [id, null]);
const calc = (l, op, r) => new Block('calc_basic', [l, op, r]);
const cmp = (l, op, r) => new Block('boolean_basic_operator', [l, op, r]);
const andOr = (l, op, r) => new Block('boolean_and_or', [l, op, r]);
const not = (v) => new Block('boolean_not', [null, v, null]);
const setVar = (id, value) => new Block('set_variable', [id, value, null]);
const logBlock = (value) => new Block('test_log', [value]);
const hat = () => new Block('when_run_button_click', []);
Entry.block.when_run_button_click = { skeleton: 'basic_event', func: () => {} };

function script(blocks) {
    const all = [hat(), ...blocks];
    new Thread(all);
    return all[0];
}

// ---- 실행·기록 ----
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function describeResult(result) {
    if (result === undefined) {
        return 'undefined';
    }
    const types = (blocks) => blocks.map((block) => block.type);
    if (Array.isArray(result)) {
        return { array: types(result) };
    }
    return { blocks: types(result.blocks), promises: result.promises.length };
}

async function record(
    build,
    {
        initial = {},
        maxTicks = 200,
        onTick,
        runs = 1,
        funcExecutor = false,
        register,
        localVariables,
    } = {}
) {
    log.length = 0;
    errors.length = 0;
    events.length = 0;
    resetVariables(initial);
    const program = build();
    // funcExecutor: block_func.js 의 함수 블록이 만드는 executor 처럼 표시한다
    // runs: executor 가 끝나면 같은 시작 블록으로 새 executor 를 만든다 (함수를 여러 번 부르는 경우)
    const createExecutor = () => {
        const created = new Entry.Executor(program.first, {}, {});
        if (funcExecutor) {
            created.isFuncExecutor = true;
            created.parentScope = { block: { type: 'parent_func_block', data: { id: 'parent' } } };
        }
        // register: 함수 블록이 넣는 params·paramMap (호출마다 새로 만든다)
        if (register) {
            created.register = register();
        }
        // localVariables: 함수 블록이 executor 에 넣는 지역변수 목록 (호출마다 새로 만든다)
        if (localVariables) {
            created.localVariables = localVariables();
        }
        return created;
    };
    let executor = createExecutor();
    let run = 1;
    const trace = [];
    for (let t = 0; t < maxTicks; t++) {
        if (executor.isEnd()) {
            if (run >= runs) {
                break;
            }
            run++;
            executor = createExecutor();
        }
        if (onTick) {
            onTick(t, program, executor);
        }
        // execute 의 반환값(실행한 블록 목록)은 code.tick 이 변수 감시 알림에 쓴다
        let result = null;
        if (!executor.isPause()) {
            result = describeResult(executor.execute(true));
        }
        if (turboTrace) {
            // 스크립트 컴파일러는 실행한 블록 목록과 blockExecute 이벤트를 남기지 않는다(알고 받아들인 차이)
            result = result && result.promises ? result.promises : 0;
        }
        trace.push(
            JSON.stringify({
                t,
                vars: Object.fromEntries(Object.entries(variables).map(([k, v]) => [k, v.value])),
                log: log.slice(),
                errors: errors.slice(),
                end: executor.isEnd(),
                paused: executor.isPause(),
                looped: !!executor.isLooped,
                result,
                events: turboTrace ? 0 : events.length,
            })
        );
        await tick();
    }
    return trace;
}

async function compareModes(build, options = {}) {
    const run = async (useBlock) => {
        // 컴파일러 쪽은 값을 지워 기본 상태(켜짐)로 돌린다
        if (useBlock) {
            delete Entry.useBlockCompiler;
            if (TURBO_COMPARE) {
                Entry.useTurboCompiler = true;
            }
        } else {
            Entry.useBlockCompiler = false;
        }
        Block.seq = 0;
        try {
            return await record(build, options);
        } finally {
            Entry.useBlockCompiler = false;
            Entry.useTurboCompiler = false;
        }
    };
    const interpreted = await run(false);

    const counter = () =>
        TURBO_COMPARE ? Entry.TurboCompiler._stats.steps : Entry.BlockCompiler._stats.hits;
    const hitsBefore = counter();
    const blockCompiled = await run(true);
    // 컴파일 경로를 실제로 탔는지 확인한다 (컴파일 실패로 둘 다 interpreter 가 되는 것을 막음)
    expect(counter()).toBeGreaterThan(hitsBefore);
    expect(blockCompiled).toEqual(interpreted);
    return interpreted;
}

const program = (blocks) => () => ({ first: script(blocks) });

describe('blockCompiler — interpreter 와 tick 단위로 같은 결과', () => {
    test('반복·조건·계산·변수 (벤치마크 작품)', async () => {
        const trace = await compareModes(
            program([
                new Block(
                    'repeat_basic',
                    [num('5'), null],
                    [
                        new Thread([
                            setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
                            new Block(
                                '_if',
                                [cmp(getVar('i'), 'GREATER', num('2')), null],
                                [new Thread([setVar('j', calc(getVar('j'), 'PLUS', num('2')))])]
                            ),
                        ]),
                    ]
                ),
                logBlock(getVar('j')),
            ]),
            { initial: { i: 0, j: 0 } }
        );
        expect(JSON.parse(trace[trace.length - 1]).log).toEqual([6]);
    });

    test('문자열·지수 표기·한글·NaN·예약어 값', async () => {
        await compareModes(
            program([
                logBlock(calc(txt('1e+21'), 'PLUS', txt('1e+21'))),
                logBlock(calc(txt('안녕'), 'PLUS', txt('하세요'))),
                logBlock(calc(txt('abc'), 'MULTI', num('3'))),
                logBlock(calc(num('0.1'), 'PLUS', num('0.2'))),
                logBlock(calc(num('10'), 'DIVIDE', num('0'))),
                logBlock(txt('__proto__')),
                logBlock(calc(txt(['__proto__']), 'PLUS', txt('x'))),
                logBlock(cmp(txt('10'), 'EQUAL', num(10))),
                logBlock(cmp(txt(''), 'EQUAL', num('0'))),
                logBlock(cmp(txt('가'), 'LESS', txt('나'))),
            ])
        );
    });

    test('만약-아니면, 그리고·또는, 아니다, 참·거짓', async () => {
        await compareModes(
            program([
                new Block(
                    'repeat_basic',
                    [num('4'), null],
                    [
                        new Thread([
                            setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
                            new Block(
                                'if_else',
                                [
                                    andOr(
                                        cmp(getVar('i'), 'GREATER', num('1')),
                                        'AND',
                                        not(cmp(getVar('i'), 'EQUAL', num('3')))
                                    ),
                                    null,
                                    null,
                                ],
                                [
                                    new Thread([logBlock(txt('yes'))]),
                                    new Thread([
                                        logBlock(
                                            andOr(new Block('True'), 'OR', new Block('False'))
                                        ),
                                    ]),
                                ]
                            ),
                        ]),
                    ]
                ),
            ]),
            { initial: { i: 0 } }
        );
    });

    test('~가 될 때까지 반복 (repeat_while_true until)', async () => {
        await compareModes(
            program([
                new Block(
                    'repeat_while_true',
                    [cmp(getVar('i'), 'GREATER_OR_EQUAL', num('3')), 'until', null],
                    [new Thread([setVar('i', calc(getVar('i'), 'PLUS', num('1')))])]
                ),
                logBlock(getVar('i')),
            ]),
            { initial: { i: 0 } }
        );
    });

    test('여러 tick 동안 자기 Scope 를 돌려주는 블록 (script 상태 유지)', async () => {
        await compareModes(
            program([
                new Block(
                    'repeat_basic',
                    [num('2'), null],
                    [
                        new Thread([
                            new Block('test_wait_ticks', [calc(num('1'), 'PLUS', num('1'))]),
                            logBlock(txt('after wait')),
                        ]),
                    ]
                ),
            ])
        );
    });

    test('Promise 를 돌려주는 값 블록이 섞인 경우', async () => {
        await compareModes(
            program([
                setVar('i', new Block('test_async_value', [calc(num('1'), 'PLUS', num('2'))])),
                logBlock(getVar('i')),
                logBlock(calc(new Block('test_async_value', [num('5')]), 'PLUS', txt('!'))),
                logBlock(txt('end')),
            ]),
            { initial: { i: 0 } }
        );
    });

    test('실시간 변수(값이 Promise)가 계산·비교 블록 안에 있는 경우', async () => {
        await compareModes(
            program([
                logBlock(calc(calc(getVar('n'), 'PLUS', num('1')), 'MULTI', num('2'))),
                setVar('m', calc(getVar('m'), 'PLUS', getVar('n'))),
                logBlock(andOr(cmp(getVar('n'), 'GREATER', num('1')), 'AND', new Block('True'))),
                logBlock(getVar('m')),
            ]),
            {
                initial: { n: 3, m: 10 },
                onTick(t) {
                    if (t === 0) {
                        const variable = Entry.variableContainer.getVariable('n');
                        variable.getValue = () => Promise.resolve(3);
                    }
                },
            }
        );
    });

    test('순수하지 않은 값 블록은 평가 횟수와 순서가 같다', async () => {
        await compareModes(
            program([
                logBlock(calc(new Block('test_counter'), 'PLUS', calc(num('1'), 'PLUS', num('1')))),
                setVar(
                    'i',
                    calc(calc(num('2'), 'MULTI', num('3')), 'MINUS', new Block('test_counter'))
                ),
                logBlock(getVar('i')),
            ]),
            { initial: { i: 0 } }
        );
    });

    test('런타임 에러: 없는 변수, 음수 반복 — 같은 블록으로 보고하고 다음 블록으로 진행', async () => {
        const trace = await compareModes(
            program([
                logBlock(calc(getVar('missing'), 'PLUS', num('1'))),
                new Block(
                    'repeat_basic',
                    [calc(num('0'), 'MINUS', num('3')), null],
                    [new Thread([])]
                ),
                logBlock(txt('after error')),
            ])
        );
        const last = JSON.parse(trace[trace.length - 1]);
        expect(last.errors.length).toBe(2);
        expect(last.log).toEqual(['after error']);
    });

    test('실행 중 블록 수정: 값 변경, 블록 교체, 블록 추가', async () => {
        const build = () => {
            const counter = num('1');
            const body = setVar('i', calc(getVar('i'), 'PLUS', counter));
            const loop = new Block('repeat_basic', [num('8'), null], [new Thread([body])]);
            return { first: script([loop, logBlock(getVar('i'))]), counter, body };
        };
        await compareModes(build, {
            initial: { i: 0 },
            onTick(t, prog) {
                if (t === 2) {
                    prog.counter.params[0] = '10'; // 숫자 칸 값 수정
                }
                if (t === 4) {
                    prog.body.params[1].params[2] = num('100'); // 블록 교체
                }
                if (t === 6) {
                    prog.body.params[1].params[2] = new Block('test_counter'); // 순수하지 않은 블록으로 교체
                }
            },
        });
    });
});

// 실제 화면에서는 실행 중에 막(curtain)이 편집 화면을 덮어 블록을 고칠 수 없다.
// 아래 '실행 중' 테스트는 코드로 블록을 바꾸는 경우를 대비한 안전장치(MISS 경로)를 확인한다.
describe('blockCompiler — 흐름을 바꾸는 블록과 실행 중 구조 변경', () => {
    test('중첩 반복과 빈 몸통, 빈 조건 몸통', async () => {
        await compareModes(
            program([
                new Block(
                    'repeat_basic',
                    [num('3'), null],
                    [
                        new Thread([
                            new Block(
                                'repeat_basic',
                                [num('2'), null],
                                [new Thread([setVar('i', calc(getVar('i'), 'PLUS', num('1')))])]
                            ),
                            new Block('repeat_basic', [num('2'), null], [new Thread([])]),
                            new Block('_if', [new Block('True'), null], [new Thread([])]),
                            logBlock(getVar('i')),
                        ]),
                    ]
                ),
            ]),
            { initial: { i: 0 } }
        );
    });

    test('계속 반복하기 안에서 이 코드 멈추기', async () => {
        const stop = new Block('stop_object', ['thisThread', null]);
        await compareModes(
            program([
                new Block(
                    'repeat_inf',
                    [null],
                    [
                        new Thread([
                            setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
                            new Block(
                                '_if',
                                [cmp(getVar('i'), 'EQUAL', num('4')), null],
                                [new Thread([stop])]
                            ),
                        ]),
                    ]
                ),
                logBlock(txt('never')),
            ]),
            { initial: { i: 0 } }
        );
    });

    test('반복 중단하기·다음 반복으로', async () => {
        await compareModes(
            program([
                new Block(
                    'repeat_basic',
                    [num('6'), null],
                    [
                        new Thread([
                            setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
                            new Block(
                                '_if',
                                [cmp(getVar('i'), 'EQUAL', num('2')), null],
                                [new Thread([new Block('continue_repeat', [null])])]
                            ),
                            new Block(
                                '_if',
                                [cmp(getVar('i'), 'EQUAL', num('4')), null],
                                [new Thread([new Block('stop_repeat', [null])])]
                            ),
                            logBlock(getVar('i')),
                        ]),
                    ]
                ),
                logBlock(txt('after loop')),
            ]),
            { initial: { i: 0 } }
        );
    });

    test('실행 중 구조 변경: 몸통에 블록 추가, 다음 블록 삭제', async () => {
        const build = () => {
            const first = setVar('i', calc(getVar('i'), 'PLUS', num('1')));
            const body = new Thread([first]);
            const loop = new Block('repeat_basic', [num('6'), null], [body]);
            const tail = logBlock(txt('tail'));
            const last = logBlock(getVar('i'));
            const hatBlock = script([loop, tail, last]);
            return { first: hatBlock, firstInBody: first, loop, tail, last };
        };
        await compareModes(build, {
            initial: { i: 0 },
            onTick(t, prog) {
                if (t === 2) {
                    prog.firstInBody.next = logBlock(txt('inserted')); // 몸통 끝에 블록 추가
                }
                if (t === 4) {
                    prog.loop.next = prog.last; // tail 블록 삭제
                }
            },
        });
    });
});

describe('blockCompiler — 반복·조건 블록', () => {
    test('조건 반복의 숫자 조건값(isLooped 가 숫자), while 과 until', async () => {
        await compareModes(
            program([
                new Block(
                    'repeat_while_true',
                    [getVar('n'), 'while', null],
                    [new Thread([setVar('n', calc(getVar('n'), 'MINUS', num('1')))])]
                ),
                new Block(
                    'repeat_while_true',
                    [calc(getVar('n'), 'MINUS', num('3')), 'until', null],
                    [new Thread([setVar('n', calc(getVar('n'), 'PLUS', num('1')))])]
                ),
                new Block('repeat_while_true', [txt('abc'), 'until', null], [new Thread([])]),
                logBlock(getVar('n')),
            ]),
            { initial: { n: 4 } }
        );
    });

    test('반복 횟수: 소수·문자열·0·Infinity 상한, 반복 중 횟수 값 변경', async () => {
        const build = () => {
            const count = txt('2.9');
            const loops = [
                new Block('repeat_basic', [count, null], [new Thread([logBlock(txt('a'))])]),
                new Block('repeat_basic', [txt('abc'), null], [new Thread([logBlock(txt('x'))])]),
                new Block('repeat_basic', [num('0'), null], [new Thread([logBlock(txt('y'))])]),
                new Block(
                    'repeat_basic',
                    [txt('Infinity'), null],
                    [
                        new Thread([
                            setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
                            new Block(
                                '_if',
                                [cmp(getVar('i'), 'EQUAL', num('5')), null],
                                [new Thread([new Block('stop_object', ['thisThread', null])])]
                            ),
                        ]),
                    ]
                ),
            ];
            return { first: script(loops), count };
        };
        await compareModes(build, {
            initial: { i: 0 },
            onTick(t, prog) {
                if (t === 1) {
                    prog.count.params[0] = '100'; // 이미 시작한 반복은 횟수를 다시 읽지 않는다
                }
            },
        });
    });

    test('만약-아니면: 빈 몸통, 한쪽만 빈 몸통, 조건 안의 반복', async () => {
        await compareModes(
            program([
                new Block(
                    'repeat_basic',
                    [num('4'), null],
                    [
                        new Thread([
                            setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
                            new Block(
                                'if_else',
                                [cmp(getVar('i'), 'GREATER', num('2')), null, null],
                                [new Thread([]), new Thread([logBlock(txt('else'))])]
                            ),
                            new Block(
                                'if_else',
                                [cmp(getVar('i'), 'EQUAL', num('2')), null, null],
                                [
                                    new Thread([
                                        new Block(
                                            'repeat_basic',
                                            [num('2'), null],
                                            [new Thread([logBlock(txt('in'))])]
                                        ),
                                    ]),
                                    new Thread([]),
                                ]
                            ),
                            new Block(
                                'if_else',
                                [new Block('False'), null, null],
                                [new Thread([]), new Thread([])]
                            ),
                            new Block(
                                '_if',
                                [new Block('False'), null],
                                [new Thread([logBlock(txt('no'))])]
                            ),
                        ]),
                    ]
                ),
                logBlock(getVar('i')),
            ]),
            { initial: { i: 0 } }
        );
    });

    test('실행 중 반복 조건을 Promise 블록·순수하지 않은 블록으로 교체', async () => {
        const build = () => {
            const loop = new Block(
                'repeat_while_true',
                [cmp(getVar('i'), 'LESS', num('6')), 'while', null],
                [new Thread([setVar('i', calc(getVar('i'), 'PLUS', num('1')))])]
            );
            return { first: script([loop, logBlock(getVar('i'))]), loop };
        };
        await compareModes(build, {
            initial: { i: 0 },
            onTick(t, prog) {
                if (t === 2) {
                    prog.loop.params[0] = cmp(
                        new Block('test_async_value', [getVar('i')]),
                        'LESS',
                        num('6')
                    );
                }
                if (t === 6) {
                    prog.loop.params[0] = cmp(new Block('test_counter'), 'LESS', num('9'));
                }
            },
        });
    });

    test('변수 값이 Promise 인 경우 (실시간 변수)', async () => {
        await compareModes(
            program([
                new Block(
                    'repeat_basic',
                    [getVar('n'), null],
                    [new Thread([logBlock(txt('loop'))])]
                ),
                new Block('_if', [getVar('n'), null], [new Thread([logBlock(txt('if'))])]),
                logBlock(txt('end')),
            ]),
            {
                initial: { n: 2 },
                onTick(t) {
                    if (t === 0) {
                        const variable = Entry.variableContainer.getVariable('n');
                        variable.getValue = () => Promise.resolve(2);
                    }
                },
            }
        );
    });

    test('반복 블록 자체를 실행 중 교체·삭제', async () => {
        const build = () => {
            const inner = setVar('i', calc(getVar('i'), 'PLUS', num('1')));
            const loop = new Block('repeat_basic', [num('5'), null], [new Thread([inner])]);
            const after = logBlock(getVar('i'));
            const hatBlock = script([loop, after]);
            return { first: hatBlock, loop, inner, after };
        };
        await compareModes(build, {
            initial: { i: 0 },
            onTick(t, prog) {
                if (t === 2) {
                    // 몸통을 다른 스레드로 바꾼다
                    prog.loop.statements[0] = new Thread([logBlock(txt('new body'))]);
                }
            },
        });
    });
});

describe('blockCompiler — 함수 블록의 executor', () => {
    const body = () => [
        setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
        new Block(
            'if_else',
            [cmp(getVar('i'), 'GREATER', num('2')), null, null],
            [new Thread([logBlock(txt('big'))]), new Thread([logBlock(txt('small'))])]
        ),
        new Block(
            'repeat_basic',
            [num('2'), null],
            [new Thread([setVar('j', calc(getVar('j'), 'PLUS', getVar('i')))])]
        ),
        logBlock(getVar('j')),
    ];

    test('함수 executor 에서도 같은 결과 (에러는 부모 Scope 로 보고)', async () => {
        await compareModes(
            program([...body(), logBlock(calc(getVar('missing'), 'PLUS', num('1')))]),
            { initial: { i: 0, j: 0 }, funcExecutor: true }
        );
    });

    test('같은 시작 블록으로 executor 를 여러 번 만든다', async () => {
        await compareModes(program(body()), {
            initial: { i: 0, j: 0 },
            funcExecutor: true,
            runs: 4,
        });
    });

    test('호출 사이에 함수 내용이 바뀐다', async () => {
        const build = () => {
            const blocks = body();
            return { first: script(blocks), blocks };
        };
        await compareModes(build, {
            initial: { i: 0, j: 0 },
            funcExecutor: true,
            runs: 4,
            onTick(t, prog) {
                if (t === 5) {
                    // 두 번째 블록(만약-아니면)을 지운다
                    prog.blocks[0].next = prog.blocks[2];
                }
                if (t === 9) {
                    // 반복 몸통에 블록을 넣는다
                    prog.blocks[2].statements[0].first.next = logBlock(txt('added'));
                }
            },
        });
    });

    test('바깥에서 executor.scope 를 처음 블록으로 되돌린다 (function_value 블록)', async () => {
        const build = () => {
            const blocks = [
                new Block(
                    'repeat_basic',
                    [num('3'), null],
                    [new Thread([setVar('i', calc(getVar('i'), 'PLUS', num('1')))])]
                ),
                logBlock(getVar('i')),
            ];
            return { first: script(blocks), blocks };
        };
        await compareModes(build, {
            initial: { i: 0 },
            funcExecutor: true,
            onTick(t, prog, executor) {
                if (t === 2) {
                    executor.scope = new Entry.Scope(prog.blocks[0], executor);
                }
            },
        });
    });
});

describe('blockCompiler — 함수 매개변수 블록 (stringParam_*, booleanParam_*)', () => {
    const strParam = () => new Block('stringParam_ab12', []);
    const strParam2 = () => new Block('stringParam_ef56', []);
    const boolParam = () => new Block('booleanParam_cd34', []);
    const paramMap = { stringParam_ab12: 0, booleanParam_cd34: 1, stringParam_ef56: 2 };
    const body = () => [
        setVar('i', calc(getVar('i'), 'PLUS', strParam())),
        new Block(
            'if_else',
            [boolParam(), null, null],
            [new Thread([logBlock(calc(strParam(), 'MULTI', num('2')))]), new Thread([])]
        ),
        new Block(
            'repeat_basic',
            [strParam(), null],
            [new Thread([setVar('j', calc(getVar('j'), 'PLUS', strParam2()))])]
        ),
        new Block(
            'repeat_while_true',
            [cmp(getVar('i'), 'GREATER', calc(strParam(), 'MULTI', num('3'))), 'until', null],
            [new Thread([setVar('i', calc(getVar('i'), 'PLUS', num('1')))])]
        ),
        logBlock(andOr(boolParam(), 'AND', cmp(strParam2(), 'EQUAL', txt('abc')))),
    ];

    test('매개변수가 든 계산·조건·반복을 컴파일하고 결과가 같다', async () => {
        const first = body()[0];
        const plan = Entry.BlockCompiler._makePlan(first);
        expect(plan.nodes.map((node) => node.type)).toEqual([
            'calc_basic',
            'get_variable',
            'stringParam_ab12',
        ]);
        for (const params of [
            ['3', true, 'abc'],
            [2.5, false, 'x'],
            ['', 1, 'abc'],
            ['한글', 0, undefined],
        ]) {
            await compareModes(program(body()), {
                initial: { i: 0, j: 0 },
                funcExecutor: true,
                register: () => ({ params, paramMap }),
            });
        }
    });

    test('없는 매개변수(paramMap 에 없음)와 register 가 빈 경우의 에러가 같다', async () => {
        await compareModes(program(body()), {
            initial: { i: 0, j: 0 },
            funcExecutor: true,
            register: () => ({ params: ['1'], paramMap: { stringParam_ab12: 0 } }),
        });
        await compareModes(
            program([logBlock(calc(num('1'), 'PLUS', strParam())), logBlock(num('2'))]),
            { funcExecutor: true, register: () => ({}) }
        );
    });

    test('매개변수 값이 Promise 인 경우', async () => {
        await compareModes(program(body()), {
            initial: { i: 0, j: 0 },
            funcExecutor: true,
            register: () => ({
                params: [Promise.resolve('2'), true, Promise.resolve('abc')],
                paramMap,
            }),
        });
    });

    test('스키마가 없는 매개변수 블록(지워진 함수)은 원래 경로로 같은 에러를 낸다', async () => {
        await compareModes(
            program([
                logBlock(calc(num('1'), 'PLUS', num('2'))),
                logBlock(calc(num('1'), 'PLUS', new Block('stringParam_gone', []))),
                // 왼쪽의 순수하지 않은 값이 먼저 평가된 뒤에 에러가 나야 한다
                new Block('test_log_pair', [
                    new Block('test_counter', []),
                    calc(num('1'), 'PLUS', new Block('stringParam_gone', [])),
                ]),
                logBlock(num('3')),
            ]),
            { funcExecutor: true, register: () => ({ params: ['1'], paramMap }) }
        );
    });

    test('실행 중 매개변수 func 가 바뀌면 바뀐 func 를 따른다', async () => {
        const original = Entry.block.function_param_string.func;
        try {
            await compareModes(program(body()), {
                initial: { i: 0, j: 0 },
                funcExecutor: true,
                register: () => ({ params: ['2', true, 'abc'], paramMap }),
                onTick(t) {
                    Entry.block.function_param_string.func = t >= 3 ? () => '5' : original;
                },
            });
        } finally {
            Entry.block.function_param_string.func = original;
        }
    });
});

describe('blockCompiler — 생성 소스에 작품 데이터가 들어가지 않는다', () => {
    const malicious = [
        '"); alert(1); //',
        "'; fetch('https://evil.example'); '",
        '`${alert(1)}`',
        '\\u0061lert(1)',
        '</script><script>alert(1)</script>',
        '__proto__',
        'constructor',
    ];

    test('블록 값·변수 id 에 악성 문자열이 있어도 소스는 숫자와 고정 토큰뿐이다', () => {
        malicious.forEach((payload) => {
            const block = logBlock(calc(getVar(payload), payload, txt(payload)));
            const plan = Entry.BlockCompiler._makePlan(block);
            const source = Entry.BlockCompiler._generateSource(plan);
            expect(source).not.toContain(payload);
            expect(source).not.toMatch(/["'`\\]/);
            expect(() => Entry.BlockCompiler._assertSafeSource(source)).not.toThrow();
        });
    });

    test('악성 문자열이 값으로 들어가도 실행 결과는 그 문자열 그대로다', async () => {
        await compareModes(
            program(malicious.map((payload) => logBlock(calc(txt(payload), 'PLUS', txt('')))))
        );
    });

    test('허용 목록에 없는 블록 타입은 컴파일 대상이 아니다', () => {
        const block = logBlock(new Block('alert(1)', [txt('x')]));
        expect(Entry.BlockCompiler._makePlan(block)).toBeNull();
    });

    test('검사기는 따옴표·백틱·허용되지 않은 식별자를 막는다', () => {
        const check = Entry.BlockCompiler._assertSafeSource;
        expect(() => check('return function () { return "x"; };')).toThrow();
        expect(() => check('return function () { return `x`; };')).toThrow();
        expect(() => check('return function () { fetch(R); };')).toThrow();
        expect(() => check('return function () { window.x = 1; };')).toThrow();
        expect(() => check('return function (s) { return s.params; };')).not.toThrow();
    });

    test('같은 구조의 블록은 생성 함수 하나를 함께 쓴다 (구조 키 캐시)', () => {
        Entry.BlockCompiler._clearCache();
        Entry.useBlockCompiler = true;
        resetVariables({ a: 1, b: 2 });
        const run = (block) => new Entry.Scope(block, new Entry.Executor(block, {}, null)).run({});
        run(logBlock(calc(getVar('a'), 'PLUS', num('1'))));
        run(logBlock(calc(getVar('b'), 'MINUS', num('99'))));
        expect(Entry.BlockCompiler._cacheSize()).toBe(1);
        run(logBlock(cmp(getVar('a'), 'LESS', num('1'))));
        expect(Entry.BlockCompiler._cacheSize()).toBe(2);
        Entry.useBlockCompiler = false;
    });
});

describe('blockCompiler — 값 블록 직접 계산 (intrinsic)', () => {
    const TYPES = Entry.BlockCompiler.PURE_VALUE_TYPES;

    afterEach(() => {
        Entry.BlockCompiler._clearCache();
    });

    test('순수 값 블록 모두 자가 검사를 통과해 직접 계산한다', () => {
        Entry.BlockCompiler._clearCache();
        const runtime = Entry.BlockCompiler._runtime();
        TYPES.forEach((type, index) => {
            expect([type, typeof runtime.I[index]]).toEqual([type, 'function']);
            expect(runtime.F[index]).toBe(Entry.block[type].func);
        });
    });

    // 시드가 있는 난수 (실패를 재현할 수 있게)
    function random(seed) {
        let state = seed;
        return () => {
            state = (state * 1103515245 + 12345) % 2147483648;
            return state / 2147483648;
        };
    }
    const PIECES = [
        () => 0,
        () => -0,
        (r) => Math.floor(r() * 2000) - 1000,
        (r) => (r() - 0.5) * 1e6,
        (r) => r() * 1e-7,
        (r) => String(Math.floor(r() * 200) - 100),
        (r) => String((r() - 0.5) * 100),
        (r) => `${Math.floor(r() * 9)}e${Math.floor(r() * 40) - 20}`,
        (r) => ` ${Math.floor(r() * 9)} `,
        (r) => `0x${Math.floor(r() * 255).toString(16)}`,
        (r) => `0${Math.floor(r() * 99)}`,
        () => '',
        () => '   ',
        () => 'abc',
        () => '한글',
        () => '1,000',
        () => '.5',
        () => '5.',
        () => '-',
        () => NaN,
        () => Infinity,
        () => -Infinity,
        () => true,
        () => false,
        () => null,
        () => undefined,
        () => 2 ** 53 + 2,
        () => '9007199254740993',
        () => 0.1,
        () => 0.2,
        () => '1e+21',
        () => 1e21,
    ];
    const OPERATORS = {
        calc_basic: ['PLUS', 'MINUS', 'MULTI', 'DIVIDE', 'MOD?'],
        boolean_basic_operator: [
            'EQUAL',
            'NOT_EQUAL',
            'GREATER',
            'LESS',
            'GREATER_OR_EQUAL',
            'LESS_OR_EQUAL',
            'X',
        ],
        boolean_and_or: ['AND', 'OR', 'X'],
    };
    const describeValue = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));

    function runOriginal(type, args) {
        const schema = Entry.block[type];
        const block = { type, params: args, data: {}, getSchema: () => schema };
        const scope = new Entry.Scope(block, { entity: {} });
        scope.values = args;
        try {
            return { value: schema.func.call(scope, scope.entity, scope) };
        } catch (e) {
            return { threw: e.message };
        }
    }
    function runDirect(type, args) {
        try {
            return {
                value: Entry.BlockCompiler._intrinsics[type]({ executor: { entity: {} } }, ...args),
            };
        } catch (e) {
            return { threw: e.message };
        }
    }

    test.each(Object.keys(OPERATORS))(
        '%s: 무작위 입력 3만 개에서 원본 func 와 결과가 같다',
        (type) => {
            const r = random(20261208);
            const pick = () => PIECES[Math.floor(r() * PIECES.length)](r);
            const operators = OPERATORS[type];
            const mismatches = [];
            for (let i = 0; i < 30000 && mismatches.length < 5; i++) {
                const args = [pick(), operators[Math.floor(r() * operators.length)], pick()];
                const original = runOriginal(type, args);
                const direct = runDirect(type, args);
                const same =
                    original.threw !== undefined || direct.threw !== undefined
                        ? original.threw === direct.threw
                        : Object.is(original.value, direct.value);
                if (!same) {
                    mismatches.push(
                        `${args.map(describeValue).join(' ')} → ${describeValue(original.value)} / ${describeValue(direct.value)}`
                    );
                }
            }
            expect(mismatches).toEqual([]);
        }
    );

    test('calc_basic: 운영 설정(BigNumber ERRORS false)에서 전체 정밀도 실수 20만 개도 원본과 같다', async () => {
        const saved = BigNumber.config().ERRORS;
        BigNumber.config({ ERRORS: false });
        Entry.BlockCompiler._clearCache();
        try {
            const runtime = Entry.BlockCompiler._runtime();
            // 표본(전체 정밀도 실수 포함) 자가 검사를 통과했고 BigInt 경로가 켜졌다
            expect(typeof runtime.I[TYPES.indexOf('calc_basic')]).toBe('function');
            expect(Entry.BlockCompiler._exactDecimalEnabled()).toBe(true);
            const r = random(20261209);
            const floats = [
                () => Math.sin(r() * 100) * 300,
                () => r() / 3,
                () => (r() - 0.5) * 1e25,
                () => (r() - 0.5) * 1e-9,
                () => Math.floor(r() * 1000) / 10,
                () => Number((r() * 100).toFixed(Math.floor(r() * 6))),
                () => Math.floor((r() - 0.5) * 2 ** 60),
                () => String(Math.cos(r() * 9)),
                () => (r() < 0.5 ? 5e-324 : 1.7976931348623157e308),
                () => PIECES[Math.floor(r() * PIECES.length)](r),
            ];
            const pick = () => floats[Math.floor(r() * floats.length)]();
            const operators = ['PLUS', 'MINUS', 'MULTI', 'DIVIDE'];
            const mismatches = [];
            for (let i = 0; i < 200000 && mismatches.length < 5; i++) {
                const args = [pick(), operators[i % 4], pick()];
                const original = runOriginal('calc_basic', args);
                const direct = runDirect('calc_basic', args);
                const same =
                    original.threw !== undefined || direct.threw !== undefined
                        ? original.threw === direct.threw
                        : Object.is(original.value, direct.value);
                if (!same) {
                    mismatches.push(
                        `${args.map(describeValue).join(' ')} → ${describeValue(original.value)} / ${describeValue(direct.value)}`
                    );
                }
            }
            expect(mismatches).toEqual([]);

            // 작품 실행에서도 같은 결과 (실수 누적: 사인값 × 0.1 을 더하고 곱하기)
            await compareModes(
                program([
                    new Block(
                        'repeat_basic',
                        [num('40'), null],
                        [
                            new Thread([
                                setVar('i', calc(getVar('i'), 'PLUS', num('0.1'))),
                                setVar('j', calc(getVar('j'), 'MULTI', num('1.0000001'))),
                                setVar('k', calc(getVar('k'), 'MINUS', getVar('i'))),
                                logBlock(calc(getVar('j'), 'MULTI', getVar('k'))),
                            ]),
                        ]
                    ),
                ]),
                { initial: { i: 0, j: 1 / 3, k: Math.PI } }
            );
        } finally {
            BigNumber.config({ ERRORS: saved });
            Entry.BlockCompiler._clearCache();
        }
    });

    test('boolean_not·number·text: 표본 전부에서 원본 func 와 결과가 같다', () => {
        const r = random(7);
        const mismatches = [];
        for (let i = 0; i < 5000; i++) {
            const value = PIECES[i % PIECES.length](r);
            [
                ['boolean_not', [null, value, null]],
                ['number', [value]],
                ['text', [value]],
            ].forEach(([type, args]) => {
                const original = runOriginal(type, args);
                const direct = runDirect(type, args);
                if (!Object.is(original.value, direct.value)) {
                    mismatches.push(`${type} ${describeValue(value)}`);
                }
            });
        }
        expect(mismatches).toEqual([]);
    });

    test('동작이 다른 func 는 자가 검사에서 걸러져 직접 계산하지 않는다', () => {
        const schema = Entry.block.calc_basic;
        const original = schema.func;
        // BigNumber 를 쓰지 않는 덧셈 (0.1 + 0.2 결과가 다르다)
        schema.func = function (sprite, script) {
            const left = script.getNumberValue('LEFTHAND', script);
            const right = script.getNumberValue('RIGHTHAND', script);
            return left + right;
        };
        try {
            Entry.BlockCompiler._clearCache();
            const runtime = Entry.BlockCompiler._runtime();
            expect(runtime.I[TYPES.indexOf('calc_basic')]).toBe(null);
            expect(typeof runtime.I[TYPES.indexOf('boolean_not')]).toBe('function');
        } finally {
            schema.func = original;
        }
    });

    test('실행 중 블록 func 가 바뀌면 바뀐 func 를 따른다 (두 모드 같은 결과)', async () => {
        const schema = Entry.block.calc_basic;
        const original = schema.func;
        try {
            await compareModes(
                program([
                    new Block(
                        'repeat_basic',
                        [num('6'), null],
                        [
                            new Thread([
                                setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
                                logBlock(calc(getVar('i'), 'MULTI', num('10'))),
                            ]),
                        ]
                    ),
                ]),
                {
                    initial: { i: 0 },
                    onTick(t) {
                        if (t === 0) {
                            schema.func = original;
                            Entry.BlockCompiler._clearCache();
                        }
                        if (t === 3) {
                            // 확장 기능 등이 블록 func 를 바꾸는 경우
                            schema.func = function (...args) {
                                return `wrapped:${original.apply(this, args)}`;
                            };
                        }
                    },
                }
            );
        } finally {
            schema.func = original;
        }
    });
});

describe('blockCompiler — 함수 지역변수·리스트 항목 블록', () => {
    // block_func.js 의 Entry.Func.getValue 와 같은 동작 (지역변수 목록에서 id 로 찾고 없거나 거짓이면 0)
    const makeFunc = () => ({
        localVariables: [],
        getValue(variableId, localVariables) {
            const found = _.find(
                localVariables || this.localVariables,
                (localVariable) => localVariable.id === variableId
            );
            return found?.value || 0;
        },
    });
    const funcVar = (id) => new Block('get_func_variable', [id]);
    const item = (listId, index) =>
        new Block('value_of_index_from_list', [null, listId, null, index, null]);
    const makeList = (values) => {
        const array = values.map((data) => ({ data }));
        return { getArray: () => array };
    };
    // Math.random 을 실행마다 같은 순서로 돌려준다 (RANDOM 인덱스 비교용)
    let savedRandom;
    function seedRandom() {
        let state = 7;
        Math.random = () => {
            state = (state * 1103515245 + 12345) % 2147483648;
            return state / 2147483648;
        };
    }
    function setup(listValues) {
        Object.keys(lists).forEach((key) => delete lists[key]);
        Object.entries(listValues).forEach(([id, values]) => {
            lists[id] = values === undefined ? { getArray: () => undefined } : makeList(values);
        });
        Object.keys(functions).forEach((key) => delete functions[key]);
        functions.f1 = makeFunc();
        seedRandom();
    }
    const localVariables = () => [
        { id: 'f1_a', value: 3 },
        { id: 'f1_b', value: '2.5' },
        { id: 'f1_c', value: '' },
    ];
    beforeAll(() => {
        savedRandom = Math.random;
    });
    afterAll(() => {
        Math.random = savedRandom;
    });

    const body = () => [
        new Block(
            'repeat_basic',
            [num('4'), null],
            [
                new Thread([
                    setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
                    // 계산 안의 리스트 항목 (인덱스도 계산)
                    setVar(
                        's',
                        calc(
                            getVar('s'),
                            'PLUS',
                            calc(item('L', getVar('i')), 'MULTI', funcVar('f1_a'))
                        )
                    ),
                    logBlock(calc(funcVar('f1_b'), 'PLUS', item('L', txt('LAST')))),
                    logBlock(item('L', txt('RANDOM'))),
                    logBlock(cmp(funcVar('f1_c'), 'EQUAL', item('L', num('1')))),
                ]),
            ]
        ),
        logBlock(funcVar('f1_missing')),
        logBlock(item('L', txt('FIRST'))),
    ];

    test('계산·비교 안의 지역변수·리스트 항목을 컴파일하고 결과가 같다', async () => {
        setup({ L: [10, '20', 'abc', 0.5, -3] });
        const plan = Entry.BlockCompiler._makePlan(body()[0].statements[0].first.next);
        expect(plan.nodes.map((node) => node.type)).toEqual([
            'calc_basic',
            'get_variable',
            'calc_basic',
            'value_of_index_from_list',
            'get_variable',
            'get_func_variable',
        ]);
        await compareModes(
            () => {
                setup({ L: [10, '20', 'abc', 0.5, -3] });
                return { first: script(body()) };
            },
            { initial: { i: 0, s: 0 }, funcExecutor: true, localVariables }
        );
    });

    test('범위 밖·빈 리스트·없는 리스트·배열이 없는 리스트의 에러가 같다', async () => {
        for (const listValues of [{ L: [1, 2] }, { L: [] }, {}, { L: undefined }]) {
            await compareModes(
                () => {
                    setup(listValues);
                    return {
                        first: script([
                            logBlock(calc(num('1'), 'PLUS', item('L', num('2')))),
                            logBlock(calc(num('1'), 'PLUS', item('L', num('3')))),
                            logBlock(calc(num('1'), 'PLUS', item('L', num('1.5')))),
                            logBlock(calc(num('1'), 'PLUS', item('L', txt('abc')))),
                            logBlock(calc(num('1'), 'PLUS', item('L', txt('LAST')))),
                            logBlock(num('9')),
                        ]),
                    };
                },
                { funcExecutor: true, localVariables }
            );
        }
    });

    test('없는 함수·지역변수 목록이 없는 executor 의 결과와 에러가 같다', async () => {
        await compareModes(
            () => {
                setup({ L: [1] });
                return {
                    first: script([
                        logBlock(calc(funcVar('f1_a'), 'PLUS', num('1'))),
                        logBlock(calc(funcVar('f9_a'), 'PLUS', num('1'))),
                        logBlock(calc(funcVar(''), 'PLUS', num('1'))),
                        logBlock(num('9')),
                    ]),
                };
            },
            // 지역변수 목록이 없으면 함수 자신의 목록을 쓴다
            { funcExecutor: true }
        );
    });

    test('리스트 항목·지역변수 값이 Promise 인 경우', async () => {
        await compareModes(
            () => {
                setup({ L: [Promise.resolve('7'), 2] });
                return {
                    first: script([
                        logBlock(calc(item('L', num('1')), 'PLUS', funcVar('f1_a'))),
                        logBlock(cmp(item('L', num('2')), 'LESS', funcVar('f1_a'))),
                    ]),
                };
            },
            {
                funcExecutor: true,
                localVariables: () => [{ id: 'f1_a', value: Promise.resolve('5') }],
            }
        );
    });

    test('빌드로 변수 이름이 바뀐 func 에서도 직접 계산하고, 비정상 id 는 원본과 같은 에러를 낸다', async () => {
        // 운영 빌드의 get_func_variable 처럼 지역 변수 이름만 다른 func (에러 메시지가 달라진다)
        const schema = Entry.block.get_func_variable;
        const original = schema.func;
        schema.func = function (e, t) {
            const o = t.getField('VARIABLE', t);
            const r = o.split('_');
            const i = Entry.variableContainer.getFunction(r[0]);
            return i.getValue(o, t.executor.localVariables);
        };
        try {
            Entry.BlockCompiler._clearCache();
            const runtime = Entry.BlockCompiler._runtime();
            const index = Entry.BlockCompiler.PURE_VALUE_TYPES.indexOf('get_func_variable');
            expect(typeof runtime.I[index]).toBe('function');
            await compareModes(
                () => {
                    setup({ L: [1] });
                    functions.g = { getValue: 1 };
                    return {
                        first: script([
                            logBlock(calc(funcVar('f1_a'), 'PLUS', num('1'))),
                            logBlock(calc(funcVar(0), 'PLUS', num('1'))),
                            logBlock(calc(funcVar('constructor_a'), 'PLUS', num('1'))),
                            logBlock(calc(funcVar('g_a'), 'PLUS', num('1'))),
                            logBlock(calc(funcVar(['f1_a']), 'PLUS', num('1'))),
                            logBlock(num('9')),
                        ]),
                    };
                },
                { funcExecutor: true, localVariables }
            );
            // 에러 메시지에 원본 func 의 변수 이름이 그대로 나와야 한다 (원본 func 로 계산했다는 뜻)
            expect(errors.map((error) => error[3])).toEqual([
                'o.split is not a function',
                'i.getValue is not a function',
                'i.getValue is not a function',
                'o.split is not a function',
            ]);
        } finally {
            schema.func = original;
            Entry.BlockCompiler._clearCache();
        }
    });

    test('무작위 인덱스 2만 개에서 리스트 항목 직접 계산이 원본 func 와 같다', () => {
        setup({ L: [10, '20', 'abc', 0.5, -3, null, undefined, ''], E: [], U: undefined });
        const r = (() => {
            let state = 20261208;
            return () => {
                state = (state * 1103515245 + 12345) % 2147483648;
                return state / 2147483648;
            };
        })();
        const indexPieces = [
            () => Math.floor(r() * 12) - 2,
            () => String(Math.floor(r() * 12) - 2),
            () => r() * 10,
            () => ` ${Math.floor(r() * 9)} `,
            () => `${Math.floor(r() * 9)}e0`,
            () => `0x${Math.floor(r() * 9)}`,
            () => ['FIRST', 'LAST', 'RANDOM', '', 'abc', '한글'][Math.floor(r() * 6)],
            () => [NaN, Infinity, -0, true, false, null, undefined][Math.floor(r() * 7)],
        ];
        const listIds = ['L', 'E', 'U', 'missing'];
        const schema = Entry.block.value_of_index_from_list;
        const mismatches = [];
        for (let i = 0; i < 20000 && mismatches.length < 5; i++) {
            const index = indexPieces[Math.floor(r() * indexPieces.length)]();
            const args = [null, listIds[Math.floor(r() * listIds.length)], null, index, null];
            const block = {
                type: 'value_of_index_from_list',
                params: args,
                data: {},
                getSchema: () => schema,
            };
            const scope = new Entry.Scope(block, { entity: {} });
            scope.values = args;
            // RANDOM 은 두 쪽이 같은 난수를 받도록 같은 시드로 맞춘다
            const seed = r();
            const run = (fn) => {
                Math.random = () => seed;
                try {
                    return { value: fn() };
                } catch (e) {
                    return { threw: e.message };
                }
            };
            const original = run(() => schema.func.call(scope, scope.entity, scope));
            const direct = run(() =>
                Entry.BlockCompiler._intrinsics.value_of_index_from_list(
                    { executor: { entity: {} } },
                    ...args
                )
            );
            const same =
                original.threw !== undefined || direct.threw !== undefined
                    ? original.threw === direct.threw
                    : Object.is(original.value, direct.value);
            if (!same) {
                mismatches.push(
                    `${args[1]}[${String(index)}] → ${JSON.stringify(original)} / ${JSON.stringify(direct)}`
                );
            }
        }
        expect(mismatches).toEqual([]);
    });
});

// 엔트리는 함수 재귀 깊이에 한도가 없어 JS 호출 스택이 넘쳐야 작품이 멈춘다.
// 그래서 재귀 한 단계마다 쌓이는 호출 수가 늘면 예전에 끝까지 돌던 재귀 작품이 중간에 멈출 수 있다.
describe('blockCompiler — 재귀 한 단계마다 쌓이는 호출 수', () => {
    // function_general 처럼 func 안에서 새 executor 로 자기 자신을 다시 실행하는 함수 호출 블록
    const depths = [];
    Entry.block.func_recursionTest = {
        skeleton: 'basic',
        paramsKeyMap: { VALUE: 0 },
        func(sprite, script) {
            depths.push(new Error().stack.split('\n').length);
            const n = script.getNumberValue('VALUE', script);
            if (n > 0) {
                const next = new Block('func_recursionTest', [
                    new Block('calc_basic', [
                        new Block('number', [n]),
                        'MINUS',
                        new Block('number', [1]),
                    ]),
                ]);
                new Entry.Executor(next, {}, null).execute(true);
            }
        },
    };

    const framesPerLevel = (useBlock) => {
        if (useBlock) {
            delete Entry.useBlockCompiler;
        } else {
            Entry.useBlockCompiler = false;
        }
        const limit = Error.stackTraceLimit;
        Error.stackTraceLimit = Infinity;
        depths.length = 0;
        try {
            const first = new Block('func_recursionTest', [
                new Block('calc_basic', [
                    new Block('number', [4]),
                    'MINUS',
                    new Block('number', [1]),
                ]),
            ]);
            new Entry.Executor(first, {}, null).execute(true);
        } finally {
            Error.stackTraceLimit = limit;
            Entry.useBlockCompiler = false;
        }
        return depths.slice(1).map((depth, i) => depth - depths[i]);
    };

    test('스크립트 컴파일러를 켜도 재귀 1500단계가 원래처럼 끝난다', () => {
        const run = (depth) => {
            depths.length = 0;
            const first = new Block('func_recursionTest', [new Block('number', [depth])]);
            new Entry.Executor(first, {}, null).execute(true);
            return depths.length;
        };
        Entry.useBlockCompiler = false;
        Entry.useTurboCompiler = false;
        expect(run(1500)).toBe(1501);
        Entry.useTurboCompiler = true;
        Entry.TurboCompiler.reset();
        const steps = Entry.TurboCompiler._stats.steps;
        try {
            expect(run(1500)).toBe(1501);
        } finally {
            Entry.useTurboCompiler = false;
        }
        expect(Entry.TurboCompiler._stats.steps).toBeGreaterThan(steps);
    });

    test('컴파일러를 켜도 꺼도 execute → Scope.run → func 세 호출만 쌓인다', () => {
        const hitsBefore = Entry.BlockCompiler._stats.hits;
        const compiled = framesPerLevel(true);
        // 인자 칸의 계산 블록은 계속 컴파일된 경로로 실행된다
        expect(Entry.BlockCompiler._stats.hits).toBeGreaterThan(hitsBefore);
        expect(compiled).toEqual([3, 3, 3]);
        expect(framesPerLevel(false)).toEqual([3, 3, 3]);
    });
});

// ---- 스크립트 컴파일러(turboCompiler): 함수 몸통·지역변수·리스트 블록 ----
// 컴파일러를 끈 기록과 켠 기록을 tick 단위로 비교하고, 켠 쪽이 실제로 컴파일됐는지(compiled·rejected)도 본다.
async function compareTurbo(build, options = {}) {
    const run = async (useTurbo) => {
        Entry.useTurboCompiler = useTurbo;
        Entry.useBlockCompiler = false;
        Entry.TurboCompiler.reset();
        Block.seq = 0;
        turboTrace = true;
        try {
            return await record(build, options);
        } finally {
            turboTrace = TURBO_COMPARE;
            Entry.useTurboCompiler = false;
        }
    };
    const interpreted = await run(false);
    const stats = Entry.TurboCompiler._stats;
    const before = { compiled: stats.compiled, rejected: stats.rejected, steps: stats.steps };
    const compiled = await run(true);
    expect(compiled).toEqual(interpreted);
    return {
        trace: interpreted,
        compiled: stats.compiled - before.compiled,
        rejected: stats.rejected - before.rejected,
        steps: stats.steps - before.steps,
    };
}

describe('turboCompiler — 함수 지역변수·리스트 블록을 직접 컴파일', () => {
    Entry.block.set_func_variable = funcBlocks.set_func_variable;
    const funcVar = (id) => new Block('get_func_variable', [id]);
    const setFuncVar = (id, value) => new Block('set_func_variable', [id, value]);
    const item = (listId, index) =>
        new Block('value_of_index_from_list', [null, listId, null, index, null]);
    const addItem = (value, listId) => new Block('add_value_to_list', [value, listId, null]);
    const replaceItem = (listId, index, data) =>
        new Block('change_value_list_index', [listId, index, data, null]);
    const listLength = (listId) => new Block('length_of_list', [null, listId, null]);
    // 계산될 때 표시를 남기고 값을 그대로 돌려주는 블록 (값 계산 순서 확인용)
    Entry.block.test_tag = {
        skeleton: 'basic_string_field',
        paramsKeyMap: { VALUE: 0 },
        func(sprite, script) {
            const value = script.getValue('VALUE', script);
            log.push(`tag:${value}`);
            return value;
        },
    };
    const tag = (value) => new Block('test_tag', [value]);

    // listVariable.js 의 배열 다루기와 같은 동작만 옮긴 리스트
    function makeList(id, values) {
        return {
            id_: id,
            isRealTime_: false,
            isCloud_: false,
            array_: values.map((data) => ({ data })),
            getArray() {
                return this.array_;
            },
            appendValue(value) {
                this.array_.push({ data: value });
            },
            replaceValue(index, data) {
                this.array_[index - 1].data = data;
            },
        };
    }
    // block_func.js 의 Entry.Func 처럼 정의의 지역변수 목록과 getValue·setValue 를 가진 함수
    function makeFunc(template) {
        const find = (locals, id) => _.find(locals, (local) => local.id === id);
        return {
            localVariables: template,
            getValue(variableId, localVariables) {
                return find(localVariables || this.localVariables, variableId)?.value || 0;
            },
            setValue(value, variableId, localVariables) {
                find(localVariables || this.localVariables, variableId).value = value;
            },
        };
    }
    const template = () => [
        { id: 'f1_a', value: 0 },
        { id: 'f1_b', value: '2.5' },
    ];
    function setup(listValues = {}) {
        Object.keys(lists).forEach((key) => delete lists[key]);
        Object.entries(listValues).forEach(([id, values]) => {
            lists[id] = makeList(id, values);
        });
        // 컴파일러가 컴파일할 때 리스트 종류(클라우드·실시간)를 보는 목록
        Entry.variableContainer.lists_ = Object.values(lists);
        Object.keys(functions).forEach((key) => delete functions[key]);
        functions.f1 = makeFunc(template());
    }
    afterAll(() => {
        delete Entry.variableContainer.lists_;
    });

    test('함수 실행기에서 지역변수 읽기·쓰기를 컴파일하고 결과가 같다', async () => {
        const body = () => [
            new Block(
                'repeat_basic',
                [num('5'), null],
                [
                    new Thread([
                        setFuncVar('f1_a', calc(funcVar('f1_a'), 'PLUS', num('1'))),
                        logBlock(calc(funcVar('f1_a'), 'MULTI', funcVar('f1_b'))),
                    ]),
                ]
            ),
            setFuncVar('f1_b', txt('x')),
            logBlock(funcVar('f1_b')),
            // 정의에 없는 지역변수: 읽으면 0, 쓰면 원래 func 와 같은 에러
            logBlock(funcVar('f1_missing')),
            setFuncVar('f1_missing', num('1')),
        ];
        const result = await compareTurbo(
            () => {
                setup();
                return { first: script(body()) };
            },
            { funcExecutor: true, localVariables: template, runs: 2 }
        );
        expect(result.compiled).toBeGreaterThan(0);
        expect(result.rejected).toBe(0);
    });

    test('지역변수 목록의 자리가 정의와 달라도(앞에 항목이 끼어듦) 같은 결과', async () => {
        const result = await compareTurbo(
            () => {
                setup();
                return {
                    first: script([
                        setFuncVar('f1_b', calc(funcVar('f1_b'), 'PLUS', num('1'))),
                        logBlock(funcVar('f1_b')),
                    ]),
                };
            },
            {
                funcExecutor: true,
                localVariables: () => [{ id: 'other', value: 9 }, ...template()],
            }
        );
        expect(result.compiled).toBeGreaterThan(0);
    });

    test('리스트 추가·항목 바꾸기·길이: 결과·에러·값 계산 순서(파라미터 순서)가 같다', async () => {
        const body = () => [
            new Block(
                'repeat_basic',
                [num('3'), null],
                [
                    new Thread([
                        addItem(calc(listLength('L'), 'PLUS', num('1')), 'L'),
                        // 값 계산 순서: Scope 가 파라미터 순서(INDEX, DATA)로 미리 계산한다
                        replaceItem('L', tag('1'), tag('x')),
                        logBlock(listLength('L')),
                        logBlock(item('L', txt('LAST'))),
                    ]),
                ]
            ),
            logBlock(item('L', num('1'))),
            // 범위 밖 인덱스: 같은 에러 (원래 실행기는 에러 뒤 작품을 멈추므로 마지막에 둔다)
            replaceItem('L', num('99'), txt('z')),
        ];
        const result = await compareTurbo(() => {
            setup({ L: [10, 20] });
            return { first: script(body()) };
        }, {});
        expect(result.compiled).toBeGreaterThan(0);
        expect(result.rejected).toBe(0);
    });

    test('「<다음 반복으로>가 아니다 가 될 때까지 기다리기」는 기다리지 않고 다음 바퀴로 간다', async () => {
        const skip = () =>
            new Block('wait_until_true', [
                new Block('boolean_not', [null, new Block('continue_repeat', []), null]),
            ]);
        const body = () => [
            new Block(
                'repeat_basic',
                [num('6'), null],
                [
                    new Thread([
                        setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
                        new Block(
                            '_if',
                            [cmp(getVar('i'), 'LESS', num('4')), null],
                            [new Thread([skip()])]
                        ),
                        logBlock(getVar('i')),
                    ]),
                ]
            ),
            new Block(
                'repeat_while_true',
                [cmp(getVar('j'), 'LESS', num('5')), 'while'],
                [new Thread([setVar('j', calc(getVar('j'), 'PLUS', num('1'))), skip()])]
            ),
            logBlock(getVar('j')),
        ];
        const result = await compareTurbo(() => ({ first: script(body()) }), {
            initial: { i: 0, j: 0 },
        });
        expect(result.compiled).toBeGreaterThan(0);
        expect(result.rejected).toBe(0);
        // 실제로 프레임을 덜 기다리는지: 바퀴 수(6 + 5)보다 적은 tick 에 끝난다
        expect(result.trace.length).toBeLessThan(11);
    });

    test('수학 연산·몫과 나머지·합치기 블록을 직접 계산하고 결과가 같다', async () => {
        const operation = (value, op) => new Block('calc_operation', [null, value, null, op]);
        const quotient = (l, r, op) => new Block('quotient_and_mod', [null, l, null, r, null, op]);
        const combine = (l, r) => new Block('combine_something', [null, l, null, r, null]);
        const values = ['7.5', '-2.25', '0', 'abc', '1e3', '0.1'];
        const ops = [
            'square',
            'root',
            'sin',
            'cos',
            'tan',
            'abs',
            'floor',
            'ceil',
            'round',
            'unnatural',
            'log',
            'ln',
            'factorial',
            'nope',
        ];
        const body = () => [
            ...values.flatMap((v) => ops.map((op) => logBlock(operation(txt(v), op)))),
            ...values.flatMap((v) => [
                logBlock(quotient(txt(v), num('2'), 'QUOTIENT')),
                logBlock(quotient(txt(v), txt('-0.75'), 'MOD')),
                logBlock(quotient(num('5'), txt(v), 'QUOTIENT')),
                logBlock(combine(txt(v), calc(txt(v), 'PLUS', num('1')))),
            ]),
            logBlock(combine(new Block('True', []), num('3'))),
            logBlock(operation(txt('0.5'), 'asin_radian')),
            logBlock(operation(txt('-1'), 'acos_radian')),
            // 범위 밖 asin: 같은 에러 (마지막에 둔다)
            logBlock(operation(num('2'), 'asin_radian')),
        ];
        const result = await compareTurbo(() => ({ first: script(body()) }), {});
        expect(result.compiled).toBeGreaterThan(0);
        expect(result.rejected).toBe(0);
    });

    test('반복 밖의 같은 블록, 다른 모양으로 값 자리에 든 흐름 블록은 컴파일하지 않고 원래대로 실행한다', async () => {
        const skip = () =>
            new Block('wait_until_true', [
                new Block('boolean_not', [null, new Block('continue_repeat', []), null]),
            ]);
        const outside = await compareTurbo(
            () => ({ first: script([setVar('i', num('1')), skip(), logBlock(getVar('i'))]) }),
            { initial: { i: 0 }, maxTicks: 5 }
        );
        expect(outside.compiled).toBe(0);
        expect(outside.rejected).toBeGreaterThan(0);

        const inValue = await compareTurbo(
            () => ({
                first: script([
                    new Block(
                        'repeat_basic',
                        [num('3'), null],
                        [
                            new Thread([
                                setVar('i', calc(getVar('i'), 'PLUS', num('1'))),
                                logBlock(new Block('stop_repeat', [])),
                                logBlock(getVar('i')),
                            ]),
                        ]
                    ),
                    logBlock(txt('end')),
                ]),
            }),
            { initial: { i: 0 } }
        );
        expect(inValue.compiled).toBe(0);
        expect(inValue.rejected).toBeGreaterThan(0);
    });
});

describe('turboCompiler — 여러 스크립트와 비동기 블록의 실행 순서', () => {
    // n 틱 뒤에 끝나는 Promise. 틱 사이에 setTimeout(0) 을 한 번 기다리므로 setTimeout 을 n 번 이어 건다.
    const afterTicks = (n, value) =>
        new Promise((resolve) => {
            const next = (left) =>
                left <= 0 ? resolve(value) : setTimeout(() => next(left - 1), 0);
            next(n);
        });
    const asyncError = () => {
        const error = new Error('async');
        error.name = 'AsyncError';
        return error;
    };
    const failures = {};
    Object.assign(Entry.block, {
        // 확장 블록처럼 Promise 를 돌려주는 명령 블록: 시작과 끝을 기록한다
        test_async_stmt: {
            skeleton: 'basic',
            paramsKeyMap: { NAME: 0, TICKS: 1 },
            func(sprite, script) {
                const name = script.getValue('NAME', script);
                const ticks = script.getNumberValue('TICKS', script);
                log.push(`start:${name}`);
                return afterTicks(ticks).then(() => log.push(`end:${name}`));
            },
        },
        // 처음 n 번은 AsyncError 를 던지고(서버 응답 전처럼) 그다음 기록한다
        test_async_retry_throw: {
            skeleton: 'basic',
            paramsKeyMap: { NAME: 0, FAILS: 1 },
            func(sprite, script) {
                const name = script.getValue('NAME', script);
                failures[name] = (failures[name] || 0) + 1;
                if (failures[name] <= script.getNumberValue('FAILS', script)) {
                    log.push(`retry:${name}`);
                    throw asyncError();
                }
                log.push(`done:${name}`);
            },
        },
        // 계산될 때마다 기록하고 정해진 값을 돌려주는 값 블록(무작위 수처럼 계산에 부작용이 있는 식)
        test_counted_value: {
            skeleton: 'basic_string_field',
            paramsKeyMap: { NAME: 0, VALUE: 1 },
            func(sprite, script) {
                const name = script.getValue('NAME', script);
                log.push(`calc:${name}`);
                return script.getValue('VALUE', script);
            },
        },
        // 실행하면 오류를 던지는 명령 블록·값 블록
        test_throw_stmt: {
            skeleton: 'basic',
            paramsKeyMap: { NAME: 0 },
            func(sprite, script) {
                const name = script.getValue('NAME', script);
                log.push(`throw:${name}`);
                throw new Error(`boom ${name}`);
            },
        },
        test_throw_value: {
            skeleton: 'basic_string_field',
            paramsKeyMap: { NAME: 0 },
            func(sprite, script) {
                const name = script.getValue('NAME', script);
                log.push(`throwv:${name}`);
                throw new Error(`boomv ${name}`);
            },
        },
        // 처음 n 번은 AsyncError 로 거절되는 Promise 를 돌려준다
        test_async_retry_reject: {
            skeleton: 'basic',
            paramsKeyMap: { NAME: 0, FAILS: 1 },
            func(sprite, script) {
                const name = script.getValue('NAME', script);
                failures[name] = (failures[name] || 0) + 1;
                if (failures[name] <= script.getNumberValue('FAILS', script)) {
                    log.push(`reject:${name}`);
                    return afterTicks(1).then(() => {
                        throw asyncError();
                    });
                }
                log.push(`resolved:${name}`);
                return afterTicks(1);
            },
        },
    });
    const asyncStmt = (name, ticks) =>
        new Block('test_async_stmt', [txt(name), num(String(ticks))]);
    const retryThrow = (name, fails) =>
        new Block('test_async_retry_throw', [txt(name), num(String(fails))]);
    const retryReject = (name, fails) =>
        new Block('test_async_retry_reject', [txt(name), num(String(fails))]);
    const wait = (ticks) => new Block('test_wait_ticks', [num(String(ticks))]);
    const repeat = (count, blocks) =>
        new Block('repeat_basic', [num(String(count)), null], [new Thread(blocks)]);

    // code.js tick 처럼 실행기들을 차례로 돌린다(멈춘 실행기는 건너뛰고, 끝난 실행기는 뺀다)
    async function recordMany(build, { initial = {}, maxTicks = 120, funcExecutor = [] } = {}) {
        log.length = 0;
        errors.length = 0;
        resetVariables(initial);
        Object.keys(failures).forEach((key) => delete failures[key]);
        const starts = build();
        const executors = starts.map((first, i) => {
            const created = new Entry.Executor(first, {}, {});
            created.name = i;
            if (funcExecutor.includes(i)) {
                created.isFuncExecutor = true;
                created.parentScope = {
                    block: { type: 'parent_func_block', data: { id: 'parent' } },
                };
            }
            return created;
        });
        const trace = [];
        for (let t = 0; t < maxTicks && executors.length; t++) {
            const ran = [];
            for (let i = 0; i < executors.length; i++) {
                const executor = executors[i];
                if (executor.isPause()) {
                    continue;
                }
                if (executor.isEnd()) {
                    executors.splice(i--, 1);
                    continue;
                }
                executor.execute(true);
                ran.push(executor.name);
            }
            trace.push(
                JSON.stringify({
                    t,
                    ran,
                    vars: Object.fromEntries(
                        Object.entries(variables).map(([k, v]) => [k, v.value])
                    ),
                    log: log.slice(),
                    errors: errors.slice(),
                })
            );
            await tick();
        }
        return trace;
    }

    async function compareMany(build, options) {
        // BLOCK_ONLY=1 이면 블록 컴파일러(하위 호환 브랜치의 빠른 경로)만 켜고 비교한다
        const blockOnly = !!process.env.BLOCK_ONLY;
        const run = async (useTurbo) => {
            Entry.useTurboCompiler = blockOnly ? false : useTurbo;
            Entry.useBlockCompiler = blockOnly ? useTurbo : false;
            Entry.TurboCompiler.reset();
            Block.seq = 0;
            try {
                return await recordMany(build, options);
            } finally {
                Entry.useTurboCompiler = false;
            }
        };
        const interpreted = await run(false);
        const stats = Entry.TurboCompiler._stats;
        const before = stats.compiled;
        const hits = Entry.BlockCompiler._stats.hits;
        const compiled = await run(true);
        expect(compiled).toEqual(interpreted);
        if (blockOnly) {
            expect(Entry.BlockCompiler._stats.hits).toBeGreaterThan(hits);
        } else {
            expect(stats.compiled - before).toBeGreaterThan(0);
        }
        return interpreted;
    }

    test('Promise 를 돌려주는 명령 블록이 반복 안에서 다른 스크립트와 섞여 돈다', async () => {
        const trace = await compareMany(
            () => [
                script([
                    repeat(3, [
                        asyncStmt('a', 2),
                        setVar('n', calc(getVar('n'), 'PLUS', num('1'))),
                        logBlock(getVar('n')),
                    ]),
                ]),
                script([repeat(6, [logBlock(txt('b')), asyncStmt('b', 1)])]),
                script([wait(3), logBlock(getVar('n')), asyncStmt('c', 0), logBlock(txt('c-end'))]),
            ],
            { initial: { n: 0 } }
        );
        expect(JSON.parse(trace[trace.length - 1]).log).toContain('end:a');
    });

    test('AsyncError 로 다시 시도하는 블록(던지기·거절)이 같은 틱에 같은 횟수로 다시 실행된다', async () => {
        await compareMany(() => [
            script([
                logBlock(txt('x0')),
                retryThrow('x', 3),
                logBlock(txt('x1')),
                retryReject('y', 2),
                logBlock(txt('x2')),
            ]),
            script([repeat(4, [retryThrow('z', 1), logBlock(txt('z')), wait(1)])]),
            script([repeat(8, [logBlock(txt('tick'))])]),
        ]);
    });

    test('반복 횟수 식은 바퀴마다 다시 계산된다(부작용 있는 식은 원래와 같은 횟수·시점)', async () => {
        const counted = (name, value) =>
            new Block('test_counted_value', [txt(name), num(String(value))]);
        const repeatBy = (countBlock, blocks) =>
            new Block('repeat_basic', [countBlock, null], [new Thread(blocks)]);
        const trace = await compareMany(() => [
            script([
                repeatBy(counted('a', 3), [logBlock(txt('a-body'))]),
                logBlock(txt('a-end')),
                repeatBy(counted('z', 0), [logBlock(txt('never'))]),
                repeatBy(calc(counted('b', 1), 'PLUS', num('1')), [
                    repeatBy(counted('c', 2), [logBlock(txt('c-body'))]),
                ]),
                logBlock(txt('end')),
            ]),
            script([repeat(10, [logBlock(txt('tick'))])]),
        ]);
        const last = JSON.parse(trace[trace.length - 1]).log;
        expect(last.filter((x) => x === 'calc:a')).toHaveLength(4);
        expect(last.filter((x) => x === 'calc:c')).toHaveLength(6);
    });

    test('블록에서 오류가 나도 정지되기 전까지 같은 tick 에서 다음 블록을 이어 실행한다', async () => {
        const throwStmt = (name) => new Block('test_throw_stmt', [txt(name)]);
        const throwValue = (name) => new Block('test_throw_value', [txt(name)]);
        const trace = await compareMany(() => [
            script([
                logBlock(txt('a0')),
                throwStmt('s1'),
                logBlock(txt('a1')),
                new Block(
                    'repeat_basic',
                    [throwValue('count'), null],
                    [new Thread([logBlock(txt('never-repeat'))])]
                ),
                logBlock(txt('a2')),
                new Block(
                    '_if',
                    [throwValue('cond'), null],
                    [new Thread([logBlock(txt('never-if'))])]
                ),
                logBlock(txt('a3')),
                repeat(3, [logBlock(txt('b0')), throwStmt('s2'), logBlock(txt('b1'))]),
                new Block(
                    'repeat_while_true',
                    [throwValue('while'), 'until', null],
                    [new Thread([logBlock(txt('never-while'))])]
                ),
                setVar('n', calc(throwValue('set'), 'PLUS', num('1'))),
                logBlock(txt('a4')),
            ]),
            script([repeat(6, [logBlock(txt('tick'))])]),
        ]);
        const last = JSON.parse(trace[trace.length - 1]);
        expect(last.log).toContain('a4');
        expect(last.errors.length).toBeGreaterThan(5);
    });

    test('blockExecute 이벤트를 듣는 쪽이 있으면 컴파일하지 않고 블록마다 원래처럼 이벤트를 보낸다', async () => {
        const build = () => [
            script([
                logBlock(txt('a')),
                repeat(3, [setVar('n', calc(getVar('n'), 'PLUS', num('1')))]),
                logBlock(getVar('n')),
            ]),
            script([repeat(4, [logBlock(txt('b'))])]),
        ];
        const run = async (useTurbo, listener) => {
            Entry.useTurboCompiler = useTurbo;
            Entry.useBlockCompiler = false;
            Entry.TurboCompiler.reset();
            Block.seq = 0;
            events.length = 0;
            // 실행 중인 블록 강조(bindBlockExecuteFocusEvents)처럼 리스너를 단다
            Entry.events_ = listener ? { [listener]: [() => {}] } : {};
            try {
                const trace = await recordMany(build, { initial: { n: 0 } });
                return { trace, events: events.slice() };
            } finally {
                Entry.useTurboCompiler = false;
                delete Entry.events_;
            }
        };
        const stats = Entry.TurboCompiler._stats;
        const interpreted = await run(false, 'blockExecute');
        expect(interpreted.events.filter((e) => e === 'blockExecute').length).toBeGreaterThan(3);
        for (const listener of ['blockExecute', 'blockExecuteEnd']) {
            const steps = stats.steps;
            expect(await run(true, listener)).toEqual(interpreted);
            expect(stats.steps).toBe(steps);
        }
        // 리스너가 없으면 컴파일한 경로로 돈다
        const steps = stats.steps;
        const compiled = await run(true, null);
        expect(stats.steps).toBeGreaterThan(steps);
        expect(compiled.trace).toEqual(interpreted.trace);
    });

    test('하드웨어 값 블록이 응답 전에 던지는 AsyncError 는 다음 tick 에 같은 블록을 다시 실행한다', async () => {
        // block_microbit2.js 의 getResponse 처럼 처음 n 번은 AsyncError 를 동기로 던지는 값 블록.
        // 하드웨어 블록처럼 helper 안에서 던져 func 소스에 비동기를 뜻하는 글자가 없게 한다.
        const notReady = () => asyncError();
        Entry.block.test_async_value = {
            skeleton: 'basic_string_field',
            paramsKeyMap: { NAME: 0, FAILS: 1, VALUE: 2 },
            func(sprite, script) {
                const name = script.getValue('NAME', script);
                failures[name] = (failures[name] || 0) + 1;
                if (failures[name] <= script.getNumberValue('FAILS', script)) {
                    log.push(`wait:${name}`);
                    throw notReady();
                }
                return script.getValue('VALUE', script);
            },
        };
        const pin = (name, fails, value) =>
            new Block('test_async_value', [txt(name), num(String(fails)), num(String(value))]);
        const trace = await compareMany(
            () => [
                script([
                    repeat(3, [
                        new Block(
                            '_if',
                            [cmp(pin('cond', 2, 600), 'GREATER', num('500')), null],
                            [new Thread([logBlock(txt('big'))])]
                        ),
                    ]),
                    setVar('n', pin('set', 1, 7)),
                    logBlock(pin('say', 2, 9)),
                    new Block(
                        'repeat_basic',
                        [pin('count', 1, 2), null],
                        [new Thread([logBlock(txt('body'))])]
                    ),
                    logBlock(getVar('n')),
                ]),
                script([repeat(12, [logBlock(txt('tick'))])]),
            ],
            { initial: { n: 0 } }
        );
        const last = JSON.parse(trace[trace.length - 1]).log;
        expect(last.filter((x) => x === 'big')).toHaveLength(3);
        // 응답을 기다린 블록은 건너뛰지 않고 다음 tick 에 다시 실행해 끝까지 간다
        expect(last.filter((x) => x !== 'tick')).toEqual([
            'wait:cond',
            'wait:cond',
            'big',
            'big',
            'big',
            'wait:set',
            'wait:say',
            'wait:say',
            '9',
            'wait:count',
            'body',
            'body',
            '7',
        ]);
    });

    test('바퀴마다 다시 계산하는 반복 횟수에서 AsyncError 가 나면 횟수 식만 다시 계산하고 이어 간다', async () => {
        // 횟수 식은 바퀴가 끝날 때마다(빠져나갈 때도) 다시 계산한다. 그때 응답을 기다려도 반복을 처음부터
        // 다시 시작하지 않는다. 처음 계산, 두 번째 다시 계산, 빠져나갈 때의 계산에서 한 번씩 기다린다.
        let calls = 0;
        // 하드웨어 블록처럼 helper 안에서 던져 func 소스에 비동기를 뜻하는 글자가 없게 한다
        const busy = () => asyncError();
        Entry.block.test_async_count = {
            skeleton: 'basic_string_field',
            paramsKeyMap: {},
            func() {
                calls++;
                if (calls === 1 || calls === 4 || calls === 6) {
                    log.push(`wait:${calls}`);
                    throw busy();
                }
                return 3;
            },
        };
        const build = () => {
            calls = 0;
            return [
                script([
                    new Block(
                        'repeat_basic',
                        [new Block('test_async_count', []), null],
                        [new Thread([logBlock(txt('body'))])]
                    ),
                    logBlock(txt('end')),
                ]),
                script([repeat(10, [logBlock(txt('tick'))])]),
            ];
        };
        const trace = await compareMany(build);
        const last = JSON.parse(trace[trace.length - 1]).log;
        expect(last.filter((x) => x !== 'tick')).toEqual([
            'wait:1',
            'body',
            'body',
            'wait:4',
            'body',
            'wait:6',
            'end',
        ]);
    });

    describe('실행기의 현재 Scope 에 요청 상태와 응답을 두는 하드웨어 값 블록', () => {
        // block_microbit.js 의 checkValue·asyncFlowControl 처럼 script.executor.scope 에 요청 상태(isStart)와
        // 응답 값(cacheValue)을 둔다. 원래 실행기에서 그 Scope 는 값 블록을 품은 문장 블록의 Scope 다.
        const notReady = () => asyncError();
        beforeAll(() => {
            Entry.block.test_hw_scope_value = {
                skeleton: 'basic_string_field',
                paramsKeyMap: { NAME: 0 },
                func(sprite, script) {
                    const name = script.getValue('NAME', script);
                    const { executor } = script;
                    const { scope } = executor;
                    if (scope.cacheValue && scope.cacheValue[name]) {
                        log.push(`cached:${name}`);
                        return scope.cacheValue[name];
                    }
                    if (!scope.isStart) {
                        scope.isStart = true;
                        log.push(`request:${name}`);
                        throw notReady();
                    }
                    delete scope.isStart;
                    scope.cacheValue = { ...scope.cacheValue, [name]: 1 };
                    return 1;
                },
            };
        });
        const sensor = (name) => new Block('test_hw_scope_value', [txt(name)]);
        const pressed = (name) => cmp(sensor(name), 'EQUAL', num('1'));
        // 변수 바꾸기는 Scope 를 만들지 않고 직접 컴파일된다(실행기의 현재 Scope 가 바뀌지 않는다)
        const addOne = () => setVar('n', calc(getVar('n'), 'PLUS', num('1')));
        const compare = async (build) => {
            const run = async (useTurbo) => {
                Entry.useTurboCompiler = useTurbo;
                Entry.useBlockCompiler = false;
                Entry.TurboCompiler.reset();
                Block.seq = 0;
                try {
                    return await recordMany(build);
                } finally {
                    Entry.useTurboCompiler = false;
                }
            };
            const interpreted = await run(false);
            const stats = Entry.TurboCompiler._stats;
            const before = { compiled: stats.compiled, rejected: stats.rejected };
            const compiled = await run(true);
            expect(compiled).toEqual(interpreted);
            return {
                log: JSON.parse(interpreted[interpreted.length - 1]).log,
                compiled: stats.compiled - before.compiled,
                rejected: stats.rejected - before.rejected,
            };
        };

        test('조건·기다리기·반복 조건에 있으면 블록마다 다시 요청한다(컴파일하지 않는다)', async () => {
            for (const body of [
                // 만약: 실행할 때마다 새 Scope 라서 매번 다시 요청한다
                () => [
                    repeat(3, [new Block('_if', [pressed('A'), null], [new Thread([addOne()])])]),
                ],
                // 앞 조건이 남긴 응답을 다음 기다리기가 쓰면 안 된다
                () => [
                    new Block('_if', [pressed('A'), null], [new Thread([addOne()])]),
                    new Block('wait_until_true', [pressed('A'), null]),
                    addOne(),
                ],
                // 반복 조건: 원래는 같은 반복 Scope 를 다시 써서 두 번째 바퀴부터 응답이 남아 있다
                () => [
                    new Block(
                        'repeat_while_true',
                        [cmp(getVar('n'), 'LESS', sensor('A')), 'while', null],
                        [new Thread([setVar('n', calc(getVar('n'), 'PLUS', num('0.4')))])]
                    ),
                    logBlock(getVar('n')),
                ],
            ]) {
                const result = await compare(() => {
                    resetVariables({ n: 0 });
                    return [script(body())];
                });
                expect(
                    result.log.filter((x) => String(x).startsWith('request:')).length
                ).toBeGreaterThan(0);
                expect(result.rejected).toBeGreaterThan(0);
            }
        });

        test('명령 블록의 인자에 있으면 그 블록의 Scope 를 쓰므로 그대로 컴파일한다', async () => {
            const result = await compare(() => {
                resetVariables({ n: 0 });
                return [
                    script([
                        repeat(3, [
                            logBlock(sensor('B')),
                            setVar('n', calc(getVar('n'), 'PLUS', sensor('B'))),
                        ]),
                        logBlock(getVar('n')),
                    ]),
                ];
            });
            expect(result.log.filter((x) => x === 'request:B')).toHaveLength(6);
            expect(result.log[result.log.length - 1]).toBe(3);
            expect(result.compiled).toBeGreaterThan(0);
        });
    });

    test('터보 모드에서 같은 Code 의 반복 실행기들은 한 바퀴씩 번갈아 돈다(컴파일해도 몰아 돌지 않는다)', () => {
        const Code = require('../../src/playground/code').default;
        const forever = (blocks) => new Block('repeat_inf', [null, null], [new Thread(blocks)]);
        const run = (useTurbo) => {
            Entry.useTurboCompiler = useTurbo;
            Entry.useBlockCompiler = false;
            Entry.TurboCompiler.reset();
            resetVariables({ x: 0, y: 0, viol: 0, rounds: 0 });
            const starts = [
                script([forever([setVar('x', calc(getVar('x'), 'PLUS', num('1')))])]),
                script([
                    forever([
                        new Block(
                            '_if',
                            [
                                new Block('boolean_and_or', [
                                    new Block('boolean_basic_operator', [
                                        getVar('y'),
                                        'GREATER',
                                        num('0'),
                                    ]),
                                    'AND',
                                    new Block('boolean_not', [
                                        null,
                                        new Block('boolean_basic_operator', [
                                            calc(getVar('x'), 'MINUS', getVar('y')),
                                            'EQUAL',
                                            num('1'),
                                        ]),
                                        null,
                                    ]),
                                ]),
                                null,
                            ],
                            [new Thread([setVar('viol', calc(getVar('viol'), 'PLUS', num('1')))])]
                        ),
                        setVar('y', getVar('x')),
                        setVar('rounds', calc(getVar('rounds'), 'PLUS', num('1'))),
                    ]),
                ]),
            ];
            const fake = {
                executors: starts.map((first) => new Entry.Executor(first, {}, {})),
                watchEvent: { hasListeners: () => false, notify() {} },
                executeEndEvent: { notify() {} },
                board: null,
            };
            const savedTurbo = Entry.isTurbo;
            const savedTick = Entry.tickTime;
            const savedEngine = Entry.engine;
            Entry.engine = { ...savedEngine, addPromiseExecutor() {} };
            Entry.isTurbo = true;
            Entry.tickTime = 5;
            try {
                for (let t = 0; t < 4; t++) {
                    Code.prototype.tick.call(fake);
                }
            } finally {
                Entry.isTurbo = savedTurbo;
                Entry.tickTime = savedTick;
                Entry.engine = savedEngine;
                Entry.useTurboCompiler = false;
            }
            return { viol: variables.viol.value, rounds: variables.rounds.value };
        };
        const interpreted = run(false);
        const hits = Entry.TurboCompiler._stats.steps;
        const compiled = run(true);
        expect(Entry.TurboCompiler._stats.steps).toBeGreaterThan(hits);
        expect(interpreted.viol).toBe(0);
        expect(compiled.viol).toBe(0);
        expect(Number(compiled.rounds)).toBeGreaterThan(4);
    });

    test('함수 실행기 안의 비동기 블록·기다리기', async () => {
        await compareMany(
            () => [
                script([
                    logBlock(txt('f0')),
                    asyncStmt('f', 2),
                    wait(2),
                    repeat(2, [asyncStmt('g', 1), logBlock(txt('g'))]),
                    logBlock(txt('f1')),
                ]),
                script([
                    repeat(10, [
                        logBlock(getVar('n')),
                        setVar('n', calc(getVar('n'), 'PLUS', num('1'))),
                    ]),
                ]),
            ],
            { initial: { n: 0 }, funcExecutor: [0] }
        );
    });

    test('Promise 값 블록과 Promise 명령 블록이 조건 안에서 섞인다', async () => {
        await compareMany(
            () => [
                script([
                    repeat(4, [
                        new Block(
                            'if_else',
                            [
                                cmp(
                                    new Block('test_async_value', [getVar('n')]),
                                    'EQUAL',
                                    txt('async:2')
                                ),
                                null,
                            ],
                            [new Thread([asyncStmt('two', 1)]), new Thread([logBlock(getVar('n'))])]
                        ),
                        setVar('n', calc(getVar('n'), 'PLUS', num('1'))),
                    ]),
                ]),
                script([repeat(12, [logBlock(txt('other'))])]),
            ],
            { initial: { n: 0 } }
        );
    });
});

describe('turboCompiler — 리뷰에서 찾은 경우', () => {
    Entry.block.function_create = funcBlocks.function_create;
    const stop = () => new Block('stop_repeat', []);
    const next = () => new Block('continue_repeat', []);
    const ifTrue = (blocks) => new Block('_if', [new Block('True'), null], [new Thread(blocks)]);
    // block_func.js 의 함수 실행기처럼 함수 정의 블록에서 시작한다
    const funcDefinition = (body) => {
        const first = new Block('function_create', [null, null], [new Thread(body)]);
        new Thread([first]);
        return { first };
    };
    const runFunc = (body) =>
        compareTurbo(() => funcDefinition(body()), { funcExecutor: true, runs: 2 });
    const lastLog = (result) => JSON.parse(result.trace[result.trace.length - 1]).log;
    const repeatN = (count, blocks) =>
        new Block('repeat_basic', [num(String(count)), null], [new Thread(blocks)]);

    test('함수 몸통에서 반복 밖의 반복 중단하기·다음 반복으로는 함수를 끝낸다(원래 경로로 실행)', async () => {
        for (const body of [
            () => [logBlock(txt('a')), ifTrue([stop()]), logBlock(txt('b'))],
            () => [logBlock(txt('a')), stop(), logBlock(txt('b'))],
            () => [logBlock(txt('a')), next(), logBlock(txt('b'))],
            () => [logBlock(txt('a')), ifTrue([next()]), logBlock(txt('b'))],
        ]) {
            const result = await runFunc(body);
            expect(lastLog(result)).toEqual(['a', 'a']);
            expect(result.compiled).toBe(0);
        }
    });

    test('함수 몸통의 반복 안에서는 그대로 컴파일하고 결과가 같다', async () => {
        // 반복 몸통 끝까지 간 바퀴가 먼저 있어야 실행기의 isLooped(터보 모드에서만 씀)도 원래와 같다
        const result = await runFunc(() => [
            repeatN(2, [logBlock(txt('in'))]),
            repeatN(3, [logBlock(txt('s')), ifTrue([stop()])]),
            repeatN(2, [logBlock(txt('c')), ifTrue([next()]), logBlock(txt('never'))]),
            logBlock(txt('b')),
        ]);
        const once = ['in', 'in', 's', 'c', 'c', 'b'];
        expect(lastLog(result)).toEqual([...once, ...once]);
        expect(result.compiled).toBeGreaterThan(0);
    });

    test('블록 실행 채점(check_block_execution)이 있는 실행은 컴파일하지 않는다', async () => {
        const build = () => ({
            first: script([repeatN(3, [logBlock(txt('x'))]), logBlock(txt('end'))]),
        });
        Entry.container = {
            objects_: [
                { script: { hasBlockType: () => false } },
                { script: { hasBlockType: (type) => type === 'check_block_execution' } },
            ],
        };
        try {
            const watched = await compareTurbo(build);
            expect(watched.steps).toBe(0);
        } finally {
            delete Entry.container;
        }
        // 채점 블록이 없으면 컴파일한다
        const plain = await compareTurbo(build);
        expect(plain.steps).toBeGreaterThan(0);
    });

    test('실행기 코드의 실행 블록 목록(watchEvent)을 듣는 쪽이 있으면 컴파일하지 않는다', () => {
        const stats = Entry.TurboCompiler._stats;
        const run = (hasListeners) => {
            Entry.useTurboCompiler = true;
            Entry.useBlockCompiler = false;
            Entry.TurboCompiler.reset();
            resetVariables({});
            log.length = 0;
            const code = { watchEvent: { hasListeners: () => hasListeners } };
            const executor = new Entry.Executor(script([logBlock(txt('w'))]), {}, code);
            const steps = stats.steps;
            try {
                executor.execute(true);
            } finally {
                Entry.useTurboCompiler = false;
            }
            expect(log).toEqual(['w']);
            return stats.steps - steps;
        };
        expect(run(true)).toBe(0);
        expect(run(false)).toBeGreaterThan(0);
    });
});

describe('turboCompiler — func 가 없는 블록의 인자와 이벤트 블록의 func', () => {
    let asyncErrors = 0;
    let pressed = false;
    Object.assign(Entry.block, {
        test_no_func: { skeleton: 'basic', paramsKeyMap: { A: 0, B: 1 } },
        // 처음 몇 번은 AsyncError 를 던지는 값 블록 (응답을 기다리는 하드웨어 값 블록처럼)
        test_async_error: {
            skeleton: 'basic_string_field',
            paramsKeyMap: {},
            func() {
                log.push('try');
                if (asyncErrors-- > 0) {
                    const error = new Error('wait');
                    error.name = 'AsyncError';
                    throw error;
                }
                return 1;
            },
        },
        test_throw: {
            skeleton: 'basic_string_field',
            paramsKeyMap: {},
            func() {
                throw new Error('boom');
            },
        },
        // 조건이 맞지 않으면 스크립트를 끝내는 이벤트 블록 (하드웨어 이벤트 블록처럼)
        test_event: {
            skeleton: 'basic_event',
            paramsKeyMap: { VALUE: 0 },
            func(sprite, script) {
                log.push(script.getValue('VALUE', script));
                return pressed ? script.callReturn() : this.die();
            },
        },
    });
    const noFunc = (...params) => new Block('test_no_func', params);
    const counter = () => new Block('test_counter', []);
    const asyncValue = () => new Block('test_async_value', [counter()]);
    const repeat = (blocks) =>
        new Block('repeat_basic', [num('3'), null], [new Thread(blocks)]);
    const lastLog = ({ trace }) => JSON.parse(trace[trace.length - 1]).log;

    test.each([
        ['인자 없음', () => [noFunc()], ['end']],
        ['인자 두 개', () => [noFunc(counter(), counter())], ['counter', 'counter', 'end']],
        ['Promise 값은 기다리지 않는다', () => [noFunc(asyncValue())], ['counter', 'end']],
        [
            'AsyncError 는 다음 tick 에 다시 계산한다',
            () => [noFunc(new Block('test_async_error', []))],
            ['try', 'try', 'try', 'end'],
        ],
        ['값에서 난 오류를 보고한다', () => [noFunc(new Block('test_throw', []))], ['end']],
        [
            '반복 끝의 Promise 값',
            () => [repeat([noFunc(asyncValue())])],
            ['counter', 'counter', 'counter', 'end'],
        ],
    ])('func 가 없는 블록: %s', async (name, body, expected) => {
        const result = await compareTurbo(() => {
            asyncErrors = 2;
            return { first: script([...body(), logBlock(txt('end'))]) };
        });
        expect(lastLog(result)).toEqual(expected);
        expect(result.compiled).toBeGreaterThan(0);
    });

    test.each([
        [false, [3]],
        [true, [3, 'ran']],
    ])('이벤트 블록의 func 가 스크립트를 이어 갈지 정한다 (조건 %s)', async (value, expected) => {
        pressed = value;
        const result = await compareTurbo(() => {
            const first = new Block('test_event', [calc(num('1'), 'PLUS', num('2'))]);
            new Thread([first, logBlock(txt('ran'))]);
            return { first };
        });
        expect(lastLog(result)).toEqual(expected);
        expect(result.compiled).toBeGreaterThan(0);
    });
});
