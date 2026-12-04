/**
 * 실행 엔진(Code, Thread, Block, Executor, Scope)
 *
 * 이 다섯 클래스는 서로를 import 로 부르고, 화면 클래스는 board 가 있을 때만 만든다.
 * 그래서 board 없이 블록 JSON 을 불러오고 실행하는 데까지는 DOM 이 필요 없다.
 * 아래 Entry 값은 그 경로가 실제로 읽는 것만 채운 것이다.
 */

global.Entry = {};
global._ = require('lodash');
Entry.getMainWS = () => undefined;
Entry.dispatchEvent = () => {};
Entry.Comment = class Comment {};
Entry.engine = { isState: () => false };
Entry.skeleton = { basic: { executable: true }, basic_string_field: { executable: true } };

const log = [];
Entry.block = {
    test_say: {
        skeleton: 'basic',
        params: [{ type: 'Block' }],
        paramsKeyMap: { VALUE: 0 },
        func(entity, script) {
            log.push(script.getValue('VALUE', script));
        },
    },
    test_repeat: {
        skeleton: 'basic',
        params: [],
        statements: [{}],
        func(entity, script) {
            if (!script.isLooped) {
                script.isLooped = true;
                return script.executor.stepInto(script.block.statements[0]);
            }
            log.push('end');
        },
    },
    test_text: {
        skeleton: 'basic_string_field',
        params: [{ type: 'Text' }],
        paramsKeyMap: { NAME: 0 },
        func(entity, script) {
            return `${script.getField('NAME', script)}!`;
        },
    },
};

const Code = require('../../src/playground/code').default;
const Thread = require('../../src/playground/thread').default;
const Block = require('../../src/playground/block').default;
const Executor = require('../../src/playground/executors').default;
const Scope = require('../../src/playground/scope').default;

const say = (text) => ({
    type: 'test_say',
    params: [{ type: 'test_text', params: [text] }],
});

describe('Entry 전역 호환', () => {
    test('export 한 클래스가 Entry 에도 그대로 붙어 있다', () => {
        expect(Entry.Code).toBe(Code);
        expect(Entry.Thread).toBe(Thread);
        expect(Entry.Block).toBe(Block);
        expect(Entry.Executor).toBe(Executor);
        expect(Entry.Scope).toBe(Scope);
        expect(Block.DELETABLE_TRUE).toBe(1);
    });
});

describe('Code', () => {
    beforeEach(() => {
        log.length = 0;
        // Code.load 는 엔진이 실행 중이면 아무것도 불러오지 않는다. 실행할 때만 'run' 으로 바꾼다.
        Entry.engine.isState = () => false;
    });

    test('블록 JSON 을 Thread 와 Block 으로 불러오고 같은 모양으로 되돌린다', () => {
        const json = [[{ type: 'test_repeat', statements: [[say('a')]] }, say('b')]];
        const code = new Code(json);
        const [thread] = code.getThreads();
        expect(thread).toBeInstanceOf(Thread);

        const first = thread.getFirstBlock();
        expect(first).toBeInstanceOf(Block);
        expect(first.statements[0]).toBeInstanceOf(Thread);
        expect(first.statements[0].getFirstBlock().params[0]).toBeInstanceOf(Block);

        const out = code.toJSON();
        expect(out).toHaveLength(1);
        expect(out[0].map((b) => b.type)).toEqual(['test_repeat', 'test_say']);
        expect(out[0][0].statements[0][0].params[0]).toMatchObject({
            type: 'test_text',
            params: ['a'],
        });
        expect(code.findById(first.id)).toBe(first);
    });

    test('Executor 가 값 블록을 계산하고 반복문 안으로 들어갔다가 다음 블록으로 나온다', () => {
        const code = new Code([[{ type: 'test_repeat', statements: [[say('a')]] }, say('b')]]);
        Entry.engine.isState = (state) => state === 'run';

        const executor = new Executor(code.getThreads()[0].getFirstBlock(), {}, code);
        expect(executor.scope).toBeInstanceOf(Scope);
        while (!executor.isEnd()) {
            executor.execute();
        }
        expect(log).toEqual(['a!', 'end', 'b!']);
    });
});
