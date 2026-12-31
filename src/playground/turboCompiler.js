import Scope from './scope';
import Block from './block';
import STATIC from '../util/static';
import { calcBasic, compareValues, booleanValue, numberOf } from './blockCompiler';
import ViewBatch from './viewBatch';

/**
 * 스크립트 컴파일러
 *
 * 블록 실행 순서와 결과는 기존 인터프리터와 같게 두고, 블록마다 Scope 를 만들어 해석하는 비용을 없앤다.
 * Entry.useTurboCompiler = false 로 끄면 기존 인터프리터로만 실행한다.
 *
 * 하는 일
 *   실행기(Executor)가 처음 실행될 때, 그 실행기가 맡은 스크립트(이벤트 블록부터 끝까지)를
 *   generator 함수 하나로 컴파일한다. 이후 tick 마다 generator 를 한 번 next() 한다.
 *   - 반복 블록은 JS 반복문이 되고, 한 바퀴가 끝날 때 yield 로 프레임을 넘긴다(기존과 같은 시점).
 *   - 조건 블록은 JS if 가 된다.
 *   - 자주 쓰는 값 블록(숫자, 글자, 계산, 비교, 변수 값)과 변수 정하기·바꾸기는 JS 식으로 바로 계산한다.
 *   - 나머지 블록은 원래 func 를 Scope 와 함께 부른다. func 가 script 를 돌려주면(기다리기 등)
 *     yield 한 뒤 같은 Scope 로 다시 부르고, Promise 를 돌려주면 끝날 때까지 실행기를 멈춘다.
 *
 * 기존과 다른 점(알고 받아들인 것)
 *   - 블록마다 보내던 blockExecute 이벤트를 보내지 않는다. 이 이벤트를 듣는 쪽이 있으면(실행 중인 블록
 *     강조 등) 실행기를 컴파일하지 않고 원래 경로로 돌려 이벤트를 원래와 같게 보낸다.
 *   - 비어 있는 반복 블록에서도 터보 모드의 isLooped 를 켠다.
 *   - 반복 몸통 끝에 닿기 전에 '반복 중단하기'·'다음 반복으로' 로 빠져나와도 터보 모드의 isLooped 를 켠다.
 *   - 블록 실행 채점(check_block_execution)이 있는 실행과 함수 몸통에서 반복 밖의 '반복 중단하기'·
 *     '다음 반복으로' 는 컴파일하지 않고 원래 경로로 실행한다.
 *   - 요청 상태와 응답을 실행기의 현재 Scope 에 두는 값 블록(일부 하드웨어 블록)이 조건·반복 횟수에
 *     있으면 컴파일하지 않고 원래 경로로 실행한다.
 *   - 함수 호출로 실행기가 64단계 넘게 겹치면 그 안쪽은 원래 경로로 실행한다(재귀할 수 있는 깊이 유지).
 *   - Entry.turboFastMath 를 켜면 계산을 BigNumber 대신 JS 실수 연산으로 한다(소수 오차가 생긴다).
 *
 * 보안 (new Function)
 *   - 생성 소스에는 작품 데이터(블록 값, 변수 id, 블록 타입 이름, 문자열)를 넣지 않는다.
 *     고정 토큰과 컴파일러가 만든 정수(인덱스)만 들어간다. 블록은 N, 상수는 K, func 는 F 배열로 넘긴다.
 *   - new Function 에 넘기기 전에 허용 문자와 허용 식별자를 검사한다(assertSafeSource).
 *   - CSP 등으로 new Function 이 막히면 컴파일러를 끄고 기존 경로로만 실행한다.
 */

const MISS = Object.freeze({ turboMiss: true });
const RETRY = Object.freeze({ turboRetry: true });
const EMPTY_RESULT = Object.freeze({ promises: Object.freeze([]), blocks: Object.freeze([]) });
const CACHE = Symbol('turboCompiler.cache');
const MAX_BLOCKS = 4000;

// 구조로 컴파일하는 흐름 블록
const LOOP_TYPES = new Set(['repeat_basic', 'repeat_inf', 'repeat_while_true']);
// func 안에서 실행기 상태를 직접 바꾸는 블록. 구조로 컴파일하지 못하면 스크립트 전체를 컴파일하지 않는다.
const STRUCTURAL_TYPES = new Set([
    'repeat_basic',
    'repeat_inf',
    'repeat_while_true',
    '_if',
    'if_else',
    'wait_until_true',
    'stop_repeat',
    'continue_repeat',
    'function_create',
    'function_create_value',
]);
const UNSUPPORTED_TYPES = new Set(['switch_scope']);
// executor 를 건드리지만 원래 func 를 그대로 불러도 되는 블록 (die() 는 x.scope.block 으로 확인한다)
const EXECUTOR_SAFE_TYPES = new Set(['stop_object']);
const EXECUTOR_TOUCH = /\bexecutor\b|getStatement|stepInto/;
// 값 자리에 있어도 실행 흐름(실행기의 호출 스택·현재 Scope)을 바꾸는 func.
// 컴파일한 코드에는 호출 스택이 없으므로 이런 블록이 든 값을 원래 경로(R.val)로 계산하면 결과가 달라진다.
const FLOW_TOUCH = /breakLoop|continueLoop|stepInto|getStatement|_callStack|\.scope\s*=[^=]/;
const MAYBE_ASYNC = /Promise|async|await|\.then\(/;

// ---- 생성 소스 검사 ----
const ALLOWED_IDENTIFIERS = new Set([
    '_tb',
    'return',
    'function',
    'var',
    'if',
    'else',
    'for',
    'while',
    'break',
    'continue',
    'yield',
    'new',
    'instanceof',
    'try',
    'catch',
    'throw',
    'true',
    'false',
    'null',
    'undefined',
    'Promise',
    'R',
    'N',
    'K',
    'F',
    'x',
    'e',
    'r',
    'er',
    'name',
    'scope',
    'block',
    'values',
    'call',
    'isLooped',
    'getValue',
    'setValue',
    'Scope',
    'PASS',
    'BREAK',
    'CONT',
    'RETRY',
    'bool',
    'num',
    'rep',
    'gvar',
    'chg',
    'add',
    'sub',
    'mul',
    'div',
    'cmp',
    'and',
    'or',
    'li',
    'val',
    'cv',
    'hp',
    'all',
    'rv',
    'bad',
    'async',
    'fchg',
    'setv',
    'fadd',
    'fsub',
    'fmul',
    'fdiv',
    'q',
    'n',
    'ceq',
    'cne',
    'cgt',
    'clt',
    'cge',
    'cle',
    'tb',
    'fp',
    'result',
    'gfn',
    'glist',
    'fget',
    'fset',
    'llen',
    'ladd',
    'lset',
    'cop',
    'qm',
    'cat',
    'err',
]);
const GENERATED_IDENTIFIER = /^[svcLBul]\d{1,5}$/;
const SAFE_CHARS = /^[A-Za-z0-9_\s.,;:(){}[\]=!<>&|*+-]*$/;

function assertSafeSource(source) {
    if (!SAFE_CHARS.test(source)) {
        throw new Error('turboCompiler: unsafe character in generated source');
    }
    const identifiers = source.match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
    for (const identifier of identifiers) {
        if (!ALLOWED_IDENTIFIERS.has(identifier) && !GENERATED_IDENTIFIER.test(identifier)) {
            throw new Error(`turboCompiler: unexpected identifier in generated source`);
        }
    }
}

// ---- 런타임 helper ----
// Entry 는 속성이 많아 V8 이 사전(dictionary) 객체로 다뤄 조회가 느리다. 자주 부르는 함수는 한 번 읽어 둔다.
let cachedIsNumber = null;
let cachedParseNumber = null;
let cachedGetMaxFloatPoint = null;
const isNumber = (value) => (cachedIsNumber || (cachedIsNumber = Entry.Utils.isNumber))(value);
const parseNumber = (value) =>
    (cachedParseNumber || (cachedParseNumber = Entry.parseNumber))(value);
const getMaxFloatPoint = (numbers) =>
    (cachedGetMaxFloatPoint || (cachedGetMaxFloatPoint = Entry.getMaxFloatPoint))(numbers);

function getNumber(value) {
    return numberOf(value);
}

function fastCalc(left, operator, right) {
    let leftValue = parseFloat(left) || 0;
    let rightValue = parseFloat(right) || 0;
    if (operator === 'PLUS') {
        if (!isNumber(left)) {
            leftValue = left;
        }
        if (!isNumber(right)) {
            rightValue = right;
        }
        return leftValue + rightValue;
    }
    if (operator === 'MINUS') {
        return leftValue - rightValue;
    }
    if (operator === 'MULTI') {
        return leftValue * rightValue;
    }
    return leftValue / rightValue;
}

function calc(left, operator, right) {
    return Entry.turboFastMath ? fastCalc(left, operator, right) : calcBasic(left, operator, right);
}

// block_variable.js change_variable 과 같다(실시간 변수는 컴파일 단계에서 제외한다)
function changeVariable(variable, rawValue) {
    let value = rawValue;
    if (value == false && typeof value === 'boolean') {
        throw new Error('Type is not correct');
    }
    let variableValue = variable.getValue();
    let sumValue;
    if (isNumber(value) && variable.isNumber()) {
        value = parseNumber(value);
        variableValue = parseNumber(variableValue);
        const fixed = getMaxFloatPoint([value, variable.getValue()]);
        const sum = Entry.turboFastMath
            ? Number(value) + Number(variableValue)
            : new BigNumber(value).plus(variableValue).toNumber();
        sumValue = sum.toFixed(fixed);
    } else {
        sumValue = `${variableValue}${value}`;
    }
    setVariable(variable, sumValue);
}

// 기본 Variable 인스턴스인지 (setValue 를 덮어쓴 하위 클래스가 아닌지). Variable 을 import 하면
// 그래픽 엔진까지 불러오므로 프로토타입 깊이로 판단한다.
function isPlainVariable(variable) {
    let plain = variable._turboPlain;
    if (plain === undefined) {
        const proto = Object.getPrototypeOf(variable);
        plain = !!proto && Object.getPrototypeOf(proto) === Object.prototype;
        variable._turboPlain = plain;
    }
    return plain;
}

/**
 * 변수 값을 바꾼다. 화면의 변수 표시는 프레임 끝(flush)에 한 번만 갱신한다.
 * setValue 를 덮어쓴 변수(슬라이드 등)와 실시간 변수는 원래 setValue 를 부른다.
 */
function setVariable(variable, value) {
    if (!isPlainVariable(variable) || variable.isRealTime_) {
        return variable.setValue(value);
    }
    variable.value_ = value;
    variable._valueWidth = null;
    Entry.requestUpdateTwice = true;
    if (variable.view_ && !ViewBatch.defer(variable)) {
        variable.updateView();
    }
}

// ---- fastMath: BigNumber·문자열 변환을 건너뛴다(소수 오차가 생길 수 있다) ----
function fastNumber(value) {
    return typeof value === 'number' && value === value ? value : parseFloat(value) || 0;
}

function fastChangeVariable(variable, value) {
    const current = variable.getValue();
    if (
        typeof value === 'number' &&
        typeof current === 'number' &&
        Number.isInteger(value) &&
        Number.isInteger(current)
    ) {
        setVariable(variable, current + value);
        return;
    }
    if (value == false && typeof value === 'boolean') {
        throw new Error('Type is not correct');
    }
    if (isNumber(value) && variable.isNumber()) {
        const parsedValue = parseNumber(value);
        const parsedCurrent = parseNumber(current);
        const fixed = getMaxFloatPoint([parsedValue, current]);
        const sum = Number(parsedValue) + Number(parsedCurrent);
        setVariable(variable, fixed ? Number(sum.toFixed(fixed)) : sum);
    } else {
        setVariable(variable, `${current}${value}`);
    }
}

// block_variable.js value_of_index_from_list 와 같다. 리스트는 실행기마다 한 번 찾아 둔 것을 받는다.
function listItem(indexValue, list) {
    const index = Entry.getListRealIndex(indexValue, list);
    const array = list.getArray();
    if (!array || !isNumber(index) || index > array.length) {
        throw new Error('can not insert value to array');
    }
    return array[index - 1].data;
}

// 원래 블록이 Promise 로 감싸는 경우(클라우드·실시간 리스트)와 같은 모양의 Promise
function wrapAsync(run) {
    return new Promise((resolve, reject) => {
        try {
            Promise.resolve(run()).then(() => resolve(), reject);
        } catch (e) {
            reject(e);
        }
    });
}

// block_calc.js calc_operation 의 계산 함수. 블록 정의는 EntryStatic 이 준비된 뒤에 읽으므로 처음 쓸 때 불러온다.
let calcOperation = null;
function calcOperationOf(value, operator) {
    if (!calcOperation) {
        calcOperation = require('./blocks/block_calc')._calcOperation;
    }
    return calcOperation(numberOf(value), operator);
}

// block_calc.js quotient_and_mod 와 같다 (OPERATOR 가 QUOTIENT 가 아니면 나머지)
function quotientAndMod(leftValue, rightValue, quotient) {
    const left = numberOf(leftValue);
    const right = numberOf(rightValue);
    if (quotient) {
        return Math.floor(left / right);
    }
    return left - right * Math.floor(left / right);
}

// block_calc.js combine_something 과 같다 (getStringValue 는 String(값))
function combine(left, right) {
    return `${String(left)}${String(right)}`;
}

// block_variable.js length_of_list 와 같다
function listLength(list) {
    return list.getArray().length;
}

// block_variable.js add_value_to_list 와 같다. Promise 가 아니면 undefined.
function listAppend(value, list) {
    if (!list.isCloud_) {
        list.appendValue(value);
        return undefined;
    }
    return wrapAsync(() => list.appendValue(value));
}

// block_variable.js change_value_list_index 와 같다. Scope 가 파라미터를 순서대로(INDEX, DATA) 미리
// 계산하므로 같은 순서로 계산해 넘긴다.
function listReplace(index, data, list) {
    const array = list.getArray();
    if (!array || !isNumber(index) || index > array.length) {
        throw new Error('can not insert value to array');
    }
    if (!list.isRealTime_) {
        list.replaceValue(index, data);
        return undefined;
    }
    return wrapAsync(() => list.replaceValue(index, data));
}

/**
 * VariableContainer.getVariable / getList 와 같은 결과를 오브젝트(entity)마다 기억해 둔다.
 * 함수를 부를 때마다 실행기가 새로 생겨 실행기 안의 기억(slot)이 매번 비기 때문이다.
 * 원래 메서드는 전체 목록에서 id 로 찾고, 복제본이면서 오브젝트 전용이면 복제본의 목록에서 다시 찾는다.
 * 기억한 항목이 아직 그 목록의 같은 자리에 있는지 매번 확인하므로 목록이 바뀌면 다시 찾는다.
 * 목록이 배열이 아니거나 찾지 못하면 원래 메서드를 부른다(없는 변수의 에러도 원래와 같다).
 */
// 실행을 시작할 때마다 늘어난다. 컴파일 결과와 변수 기억을 버리는 기준이다.
let epoch = 0;
const VAR_CACHE = Symbol('turbo.variables');
const LIST_CACHE = Symbol('turbo.lists');

function indexById(collection, id) {
    for (let i = 0; i < collection.length; i++) {
        const item = collection[i];
        if (item != null && item.id_ === id) {
            return i;
        }
    }
    return -1;
}

function lookupSlow(field, id, entity) {
    const container = Entry.variableContainer;
    return field === 'variables_'
        ? container.getVariable(id, entity)
        : container.getList(id, entity);
}

function lookup(key, field, cloneField, id, entity) {
    const container = Entry.variableContainer;
    const root = container[field];
    if (typeof id !== 'string' || !Array.isArray(root) || !entity) {
        return lookupSlow(field, id, entity);
    }
    let cache = entity[key];
    if (!cache || cache.epoch !== epoch) {
        cache = { epoch, map: new Map() };
        entity[key] = cache;
    }
    const hit = cache.map.get(id);
    if (
        hit &&
        hit.root === root &&
        root[hit.rootIndex] === hit.rootItem &&
        (hit.list === root || (hit.list === entity[cloneField] && hit.list[hit.index] === hit.item))
    ) {
        return hit.item;
    }
    const rootIndex = indexById(root, id);
    if (rootIndex < 0) {
        return lookupSlow(field, id, entity);
    }
    const rootItem = root[rootIndex];
    let list = root;
    let index = rootIndex;
    if (entity.isClone && rootItem.object_) {
        list = entity[cloneField];
        index = Array.isArray(list) ? indexById(list, id) : -1;
        if (index < 0) {
            return lookupSlow(field, id, entity);
        }
    }
    const item = list[index];
    cache.map.set(id, { root, rootIndex, rootItem, list, index, item });
    return item;
}

/**
 * block_func.js get_func_variable 과 같다. 지역변수 목록(x.localVariables)은 함수 정의의 목록을 복사한
 * 것이라 같은 자리에 같은 id 가 있다. 컴파일할 때 찾아 둔 자리(index)를 먼저 보고, 다르면 원래대로 찾는다.
 */
function funcGet(func, variableId, index, executor) {
    const locals = executor.localVariables;
    if (func && locals) {
        const local = locals[index];
        if (local && local.id === variableId) {
            return local.value || 0;
        }
    }
    return func.getValue(variableId, locals);
}

// block_func.js set_func_variable 과 같다
function funcSet(func, variableId, index, executor, value) {
    const locals = executor.localVariables;
    if (func && locals) {
        const local = locals[index];
        if (local && local.id === variableId) {
            local.value = value;
            return;
        }
    }
    func.setValue(value, variableId, locals);
}

const R = Object.freeze({
    Scope,
    PASS: STATIC.PASS,
    BREAK: STATIC.BREAK,
    CONT: STATIC.CONTINUE,
    RETRY,
    bool: booleanValue,
    num: getNumber,
    // 문장에서 난 오류: 원래 실행기처럼 정지를 요청하고, 실행기가 끝났는지 돌려준다(끝나지 않았으면 다음 블록으로)
    err(executor, error) {
        if (error && error.name === 'AsyncError') {
            throw error;
        }
        stopWithError(executor, error);
        return executor.isEnd();
    },
    // block_flow.js repeat_basic 의 반복 횟수
    rep(value) {
        const iterNumber = getNumber(value);
        if (iterNumber < 0) {
            throw new Error(Lang.Blocks.FLOW_repeat_basic_errorMsg);
        }
        return Math.floor(iterNumber);
    },
    gvar: (variableId, entity) => lookup(VAR_CACHE, 'variables_', 'variables', variableId, entity),
    glist: (listId, entity) => lookup(LIST_CACHE, 'lists_', 'lists', listId, entity),
    gfn: (funcId) => Entry.variableContainer.getFunction(funcId),
    fget: funcGet,
    fset: funcSet,
    llen: listLength,
    cop: calcOperationOf,
    qm: quotientAndMod,
    cat: combine,
    ladd: listAppend,
    lset: listReplace,
    chg: changeVariable,
    fchg: fastChangeVariable,
    setv: setVariable,
    fadd: (left, right) =>
        typeof left === 'number' && typeof right === 'number'
            ? left + right
            : fastCalc(left, 'PLUS', right),
    fsub: (left, right) => fastNumber(left) - fastNumber(right),
    fmul: (left, right) => fastNumber(left) * fastNumber(right),
    fdiv: (left, right) => fastNumber(left) / fastNumber(right),
    // 비교: 둘 다 숫자면 바로 비교한다. compareValues 는 글자만 숫자로 바꾸므로 결과가 같다.
    ceq: (l, r) =>
        typeof l === 'number' && typeof r === 'number' ? l === r : compareValues(l, 'EQUAL', r),
    cne: (l, r) =>
        typeof l === 'number' && typeof r === 'number' ? l !== r : compareValues(l, 'NOT_EQUAL', r),
    cgt: (l, r) =>
        typeof l === 'number' && typeof r === 'number' ? l > r : compareValues(l, 'GREATER', r),
    clt: (l, r) =>
        typeof l === 'number' && typeof r === 'number' ? l < r : compareValues(l, 'LESS', r),
    cge: (l, r) =>
        typeof l === 'number' && typeof r === 'number'
            ? l >= r
            : compareValues(l, 'GREATER_OR_EQUAL', r),
    cle: (l, r) =>
        typeof l === 'number' && typeof r === 'number'
            ? l <= r
            : compareValues(l, 'LESS_OR_EQUAL', r),
    // 조건 판정: 참·거짓 여부만 쓰므로 boolean 은 그대로 쓴다
    tb: (value) => (typeof value === 'boolean' ? value : booleanValue(value)),
    // 터보 모드에서 반복 몇 바퀴를 yield 없이 돌지 (advance 가 채운다)
    q: { n: 1 },
    add: (left, right) => calc(left, 'PLUS', right),
    sub: (left, right) => calc(left, 'MINUS', right),
    mul: (left, right) => calc(left, 'MULTI', right),
    div: (left, right) => calc(left, 'DIVIDE', right),
    cmp: compareValues,
    and: (left, right) => Boolean(left) && Boolean(right),
    or: (left, right) => Boolean(left) || Boolean(right),
    li: listItem,
    // 컴파일하지 못한 값 블록: 기존 경로(Scope.run)로 계산한다. Promise 를 돌려줄 수 있다.
    val: (block, executor, entity) => new Scope(block, executor).run(entity, true),
    // 파라미터를 미리 계산한 값 블록: 원래 func 를 부른다.
    cv(func, block, executor, entity, values) {
        const scope = new Scope(block, executor);
        scope.values = values;
        return func.call(scope, entity, scope);
    },
    hp(values) {
        for (let i = 0; i < values.length; i++) {
            if (values[i] instanceof Promise) {
                return true;
            }
        }
        return false;
    },
    all: (values) => Promise.all(values),
    rv: (executor) => executor._resetValueCache(),
    bad: () => new Error('turboCompiler: unsupported block result'),
    async: (e) => !!e && e.name === 'AsyncError',
    fp(executor, type) {
        const register = executor.register;
        return register.params[register.paramMap[type]];
    },
});

// ---- 코드 생성 ----
const CALC_OPS = { PLUS: 'add', MINUS: 'sub', MULTI: 'mul', DIVIDE: 'div' };
const COMPARE_OPS = {
    EQUAL: 'ceq',
    NOT_EQUAL: 'cne',
    GREATER: 'cgt',
    LESS: 'clt',
    GREATER_OR_EQUAL: 'cge',
    LESS_OR_EQUAL: 'cle',
};

class Context {
    constructor() {
        this.N = [];
        this.K = [];
        this.F = [];
        this.out = [];
        this.seq = 0;
        this.containers = [];
        // 함수 정의 블록에서 시작한 실행기인지(반복 밖 중단·다음 반복의 동작이 다르다)
        this.inFunction = false;
        this.variableSlots = new Map();
        this.listSlots = new Map();
        this.funcSlots = new Map();
        this.blockCount = 0;
        this.fast = !!Entry.turboFastMath;
    }

    block(block) {
        this.N.push(block);
        return `N[${this.N.length - 1}]`;
    }

    constant(value) {
        this.K.push(value);
        return `K[${this.K.length - 1}]`;
    }

    func(fn) {
        this.F.push(fn);
        return `F[${this.F.length - 1}]`;
    }

    next() {
        return ++this.seq;
    }

    // 변수 객체는 실행기마다(= 엔티티마다) 한 번만 찾는다
    variable(variableId) {
        let entry = this.variableSlots.get(variableId);
        if (!entry) {
            entry = { slot: `v${this.variableSlots.size}`, id: this.constant(variableId) };
            this.variableSlots.set(variableId, entry);
        }
        return `(${entry.slot} || (${entry.slot} = R.gvar(${entry.id}, e)))`;
    }

    // 리스트 객체도 실행기마다 한 번만 찾는다 (getList 는 리스트 목록을 처음부터 훑는다)
    list(listId) {
        let entry = this.listSlots.get(listId);
        if (!entry) {
            entry = { slot: `l${this.listSlots.size}`, id: this.constant(listId) };
            this.listSlots.set(listId, entry);
        }
        return `(${entry.slot} || (${entry.slot} = R.glist(${entry.id}, e)))`;
    }

    // 함수 객체. 없으면(지워진 함수) 매번 다시 찾고, 원래 func 와 같은 TypeError 가 난다.
    funcRef(funcId) {
        let entry = this.funcSlots.get(funcId);
        if (!entry) {
            entry = { slot: `u${this.funcSlots.size}`, id: this.constant(funcId) };
            this.funcSlots.set(funcId, entry);
        }
        return `(${entry.slot} || (${entry.slot} = R.gfn(${entry.id})))`;
    }

    emit(line) {
        this.out.push(line);
    }
}

/**
 * 함수 지역변수 블록의 대상. id 가 글자가 아니면(원래 func 에서 split 이 실패) null 을 돌려
 * 원래 경로로 실행한다. index 는 함수 정의의 지역변수 목록에서 그 id 의 자리(없으면 -1).
 */
function funcVariableTarget(block, schema, ctx, method) {
    const variableId = staticField(block, schema, 'VARIABLE');
    if (typeof variableId !== 'string') {
        return null;
    }
    const [funcId] = variableId.split('_');
    const container = Entry.variableContainer;
    const func = container && container.getFunction(funcId);
    // 함수가 없거나 지역변수 읽기(getValue)·쓰기(setValue)가 없는 값(작품 데이터가 비정상)이면 원래 func 로
    // 실행해 에러 메시지까지 원래와 같게 한다. 실행 중에는 함수를 고칠 수 없으므로 컴파일할 때 한 번 보면 된다.
    if (!func || typeof func[method] !== 'function') {
        return null;
    }
    const locals = Array.isArray(func.localVariables) ? func.localVariables : [];
    let index = -1;
    for (let i = 0; i < locals.length; i++) {
        if (locals[i] && locals[i].id === variableId) {
            index = i;
            break;
        }
    }
    return {
        func: ctx.funcRef(funcId),
        id: ctx.constant(variableId),
        index: ctx.constant(index),
    };
}

// 컴파일할 때 본 리스트(원본). 없거나 클라우드·실시간이면 원래 경로로 실행한다.
function plainListAt(listId) {
    const container = Entry.variableContainer;
    const lists = container && container.lists_;
    if (typeof listId !== 'string' || !Array.isArray(lists)) {
        return null;
    }
    const list = lists[indexById(lists, listId)];
    if (!list || list.isCloud_ || list.isRealTime_ || typeof list.getArray !== 'function') {
        return null;
    }
    return list;
}

class Unsupported extends Error {}

function fail(reason) {
    throw new Unsupported(reason);
}

function isBlock(param) {
    return param instanceof Block;
}

function filterParam(param) {
    return Scope.prototype.filterReservedKeywords(param);
}

function isRealTimeVariable(variableId) {
    const container = Entry.variableContainer;
    const variable = container && container.getVariable(variableId);
    return !!(variable && variable.isRealTime_);
}

function paramIndex(schema, key) {
    const index = schema.paramsKeyMap && schema.paramsKeyMap[key];
    if (index === undefined) {
        fail(`no param ${key}`);
    }
    return index;
}

function staticField(block, schema, key) {
    const param = block.params[paramIndex(schema, key)];
    if (isBlock(param)) {
        fail('field is block');
    }
    return filterParam(param);
}

/**
 * 값 블록을 JS 식으로 바꾼다.
 * 반환: { code, sync } (sync = Promise 를 돌려주지 않는다고 볼 수 있음). 식으로 바꿀 수 없으면 null.
 */
function compileExpr(block, ctx) {
    ctx.blockCount++;
    const schema = block.getSchema();
    if (!schema || !schema.func) {
        return null;
    }
    const type = block.type;
    const params = block.params;
    const child = (key) => {
        const param = params[paramIndex(schema, key)];
        if (!isBlock(param)) {
            return { code: ctx.constant(filterParam(param)), sync: true };
        }
        const result = compileExpr(param, ctx);
        return result && result.sync ? result : null;
    };

    switch (type) {
        case 'number':
        case 'text': {
            const param = params[0];
            if (isBlock(param)) {
                return null;
            }
            let constant = filterParam(param);
            if (ctx.fast && type === 'number' && typeof constant === 'string') {
                // fastMath: '1' 처럼 숫자로 바꿨다가 다시 글자로 바꿔도 같은 값은 숫자로 둔다
                const numeric = Number(constant);
                if (constant !== '' && String(numeric) === constant) {
                    constant = numeric;
                }
            }
            return { code: ctx.constant(constant), sync: true };
        }
        case 'True':
            return { code: 'true', sync: true };
        case 'False':
            return { code: 'false', sync: true };
        case 'get_variable': {
            const variableId = staticField(block, schema, 'VARIABLE');
            if (isRealTimeVariable(variableId)) {
                return null;
            }
            return { code: `${ctx.variable(variableId)}.getValue()`, sync: true };
        }
        case 'calc_basic': {
            const operator = staticField(block, schema, 'OPERATOR');
            const op = CALC_OPS[operator];
            const left = child('LEFTHAND');
            const right = child('RIGHTHAND');
            if (!op || !left || !right) {
                return null;
            }
            const fn = ctx.fast ? `f${op}` : op;
            return { code: `R.${fn}(${left.code}, ${right.code})`, sync: true };
        }
        case 'boolean_basic_operator': {
            const operatorName = staticField(block, schema, 'OPERATOR');
            const left = child('LEFTHAND');
            const right = child('RIGHTHAND');
            if (!left || !right) {
                return null;
            }
            const fn = COMPARE_OPS[operatorName];
            if (fn) {
                return { code: `R.${fn}(${left.code}, ${right.code})`, sync: true };
            }
            const operator = ctx.constant(operatorName);
            return { code: `R.cmp(${left.code}, ${operator}, ${right.code})`, sync: true };
        }
        case 'boolean_and_or': {
            const operator = staticField(block, schema, 'OPERATOR');
            const left = child('LEFTHAND');
            const right = child('RIGHTHAND');
            if (!left || !right) {
                return null;
            }
            const op = operator === 'AND' ? 'and' : 'or';
            return { code: `R.${op}(${left.code}, ${right.code})`, sync: true };
        }
        case 'boolean_not': {
            const value = child('VALUE');
            if (!value) {
                return null;
            }
            return { code: `(!R.tb(${value.code}))`, sync: true };
        }
        case 'value_of_index_from_list': {
            const list = ctx.list(staticField(block, schema, 'LIST'));
            const index = child('INDEX');
            if (!index) {
                return null;
            }
            // 원래 블록처럼 값(INDEX)을 먼저 계산하고 리스트를 찾는다
            return { code: `R.li(${index.code}, ${list})`, sync: true };
        }
        case 'calc_operation': {
            const value = child('LEFTHAND');
            if (!value) {
                return null;
            }
            const operator = ctx.constant(staticField(block, schema, 'VALUE'));
            return { code: `R.cop(${value.code}, ${operator})`, sync: true };
        }
        case 'quotient_and_mod': {
            const left = child('LEFTHAND');
            const right = left && child('RIGHTHAND');
            if (!right) {
                return null;
            }
            const quotient =
                staticField(block, schema, 'OPERATOR') === 'QUOTIENT' ? 'true' : 'false';
            return { code: `R.qm(${left.code}, ${right.code}, ${quotient})`, sync: true };
        }
        case 'combine_something': {
            const left = child('VALUE1');
            const right = left && child('VALUE2');
            if (!right) {
                return null;
            }
            return { code: `R.cat(${left.code}, ${right.code})`, sync: true };
        }
        case 'length_of_list': {
            const listId = staticField(block, schema, 'LIST');
            if (!plainListAt(listId)) {
                break;
            }
            return { code: `R.llen(${ctx.list(listId)})`, sync: true };
        }
        case 'get_func_variable': {
            const target = funcVariableTarget(block, schema, ctx, 'getValue');
            if (!target) {
                return null;
            }
            return {
                code: `R.fget(${target.func}, ${target.id}, ${target.index}, x)`,
                sync: true,
            };
        }
    }

    // 함수 매개변수 블록: block_func.js function_param_string/boolean 과 같다(register 에서 읽는다)
    if (type.startsWith('stringParam_') || type.startsWith('booleanParam_')) {
        const paramSchemas = [
            Entry.block.function_param_string,
            Entry.block.function_param_boolean,
        ];
        if (paramSchemas.some((paramSchema) => paramSchema && paramSchema.func === schema.func)) {
            return { code: `R.fp(x, ${ctx.constant(type)})`, sync: true };
        }
        return null;
    }

    // 그 밖의 값 블록: 파라미터를 식으로 계산한 뒤 원래 func 를 부른다
    if (
        type.startsWith('func_') ||
        type.startsWith('stringParam_') ||
        type.startsWith('booleanParam_')
    ) {
        return null;
    }
    if (UNSUPPORTED_TYPES.has(type) || EXECUTOR_TOUCH.test(String(schema.func))) {
        return null;
    }
    const args = [];
    for (let i = 0; i < params.length; i++) {
        const param = params[i];
        if (isBlock(param)) {
            const result = compileExpr(param, ctx);
            if (!result || !result.sync) {
                return null;
            }
            args.push(result.code);
        } else {
            args.push(ctx.constant(filterParam(param)));
        }
    }
    const sync = !MAYBE_ASYNC.test(String(schema.func));
    return {
        code: `R.cv(${ctx.func(schema.func)}, ${ctx.block(block)}, x, e, [${args.join(', ')}])`,
        sync,
    };
}

/** 문장 블록의 파라미터 값 하나. 식으로 못 바꾸면 기존 경로로 계산한다(Promise 일 수 있음). */
function compileParam(param, ctx) {
    if (!isBlock(param)) {
        return { code: ctx.constant(filterParam(param)), sync: true };
    }
    const result = compileExpr(param, ctx);
    if (result) {
        return result;
    }
    assertNoFlowTouch(param, 0);
    return { code: `R.val(${ctx.block(param)}, x, e)`, sync: false };
}

/** wait_until_true 의 조건이 boolean_not(continue_repeat) 인가 */
function isImmediateContinue(block, schema) {
    const not = block.params[paramIndex(schema, 'BOOL')];
    if (!isBlock(not) || not.type !== 'boolean_not') {
        return false;
    }
    const notSchema = not.getSchema();
    const inner = notSchema && not.params[paramIndex(notSchema, 'VALUE')];
    return isBlock(inner) && inner.type === 'continue_repeat';
}

/** 원래 경로로 계산할 값 안에 흐름을 바꾸는 블록이 있으면 스크립트를 컴파일하지 않는다. */
function assertNoFlowTouch(block, depth) {
    if (depth > 64) {
        fail('value too deep');
    }
    const schema = block.getSchema();
    if (STRUCTURAL_TYPES.has(block.type) || (schema && FLOW_TOUCH.test(String(schema.func)))) {
        fail(`flow block in value: ${block.type}`);
    }
    const params = block.params || [];
    for (let i = 0; i < params.length; i++) {
        if (isBlock(params[i])) {
            assertNoFlowTouch(params[i], depth + 1);
        }
    }
}

// compileExpr 가 직접 JS 식으로 바꾸는 값 블록 (Promise 가 나오는 경우는 따로 검사한다)
const DIRECT_VALUE_TYPES = new Set([
    'number',
    'text',
    'True',
    'False',
    'get_variable',
    'calc_basic',
    'boolean_basic_operator',
    'boolean_and_or',
    'boolean_not',
    'value_of_index_from_list',
    'length_of_list',
    'calc_operation',
    'quotient_and_mod',
    'combine_something',
    'get_func_variable',
]);

// 다시 계산해도 결과·부작용이 같은(오류도 나지 않는) 값 블록. 리스트 항목은 리스트가 바뀌면 오류가 날 수 있어 뺀다.
const PURE_VALUE_TYPES = new Set([
    'number',
    'text',
    'True',
    'False',
    'get_variable',
    'get_func_variable',
    'calc_basic',
    'boolean_basic_operator',
    'boolean_and_or',
    'boolean_not',
    'combine_something',
    'length_of_list',
]);

function isPureValue(param, depth) {
    if (!isBlock(param)) {
        return true;
    }
    if (depth > 20 || !PURE_VALUE_TYPES.has(param.type)) {
        return false;
    }
    if (param.type === 'get_variable' || param.type === 'length_of_list') {
        const id = param.params[0];
        if (typeof id !== 'string' || isRealTimeVariable(id)) {
            return false;
        }
    }
    return (param.params || []).every((p) => isPureValue(p, depth + 1));
}

// 몸통을 한 번에 끝내지 못할 수 있는(프레임을 넘기거나 Promise 를 기다리는) 블록의 func
const MAY_WAIT = /\breturn script\s*;|getStatement|Promise|\.then\(|\basync\b|await|timeFlag/;

/**
 * 값을 계산하다 Promise 가 나올 수 있는가(확장·인공지능 블록, 실시간 변수, 기다리는 값 함수).
 * 원래 실행기는 값이 Promise 이면 실행기를 멈추고 기다리거나(AsyncError) 그 블록을 다시 실행하는데,
 * 컴파일한 코드의 흐름 블록은 그 시점을 똑같이 흉내 내지 못한다.
 */
function mayBeAsync(block, depth, seen) {
    if (depth > 64) {
        return true;
    }
    const schema = block.getSchema();
    if (!schema) {
        return true;
    }
    // 직접 계산하는 블록(변수 값·계산·비교 등)은 컴파일 결과가 동기인지로 판단한다.
    // func 소스에 실시간 변수용 Promise 처리가 들어 있어도 평범한 변수면 Promise 가 나오지 않는다.
    const direct = DIRECT_VALUE_TYPES.has(block.type);
    if (!direct && MAYBE_ASYNC.test(String(schema.func))) {
        return true;
    }
    const type = block.type;
    if (type === 'get_variable') {
        const id = block.params[paramIndex(schema, 'VARIABLE')];
        if (typeof id !== 'string' || isRealTimeVariable(id)) {
            return true;
        }
    }
    if (type === 'value_of_index_from_list' || type === 'length_of_list') {
        const id = block.params[paramIndex(schema, 'LIST')];
        if (typeof id !== 'string' || !plainListAt(id)) {
            return true;
        }
    }
    if (
        typeof type === 'string' &&
        type.startsWith('func_') &&
        funcMayWait(type.slice(5), seen, depth)
    ) {
        return true;
    }
    const params = block.params || [];
    for (let i = 0; i < params.length; i++) {
        if (isBlock(params[i]) && mayBeAsync(params[i], depth + 1, seen)) {
            return true;
        }
    }
    return false;
}

/** 함수 몸통에 반복·기다리기·비동기 블록이 있는가. 찾을 수 없으면 그렇다고 본다. */
function funcMayWait(funcId, seen = new Set(), depth = 0) {
    if (seen.has(funcId)) {
        return false;
    }
    seen.add(funcId);
    const container = Entry.variableContainer;
    const func = container && container.getFunction && container.getFunction(funcId);
    const content = func && func.content;
    if (!content || typeof content.getBlockList !== 'function') {
        return true;
    }
    const blocks = content.getBlockList();
    for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i];
        if (LOOP_TYPES.has(block.type) || block.type === 'wait_until_true') {
            return true;
        }
        const schema = block.getSchema && block.getSchema();
        if (!schema || MAY_WAIT.test(String(schema.func))) {
            return true;
        }
        if (mayBeAsync(block, depth + 1, seen)) {
            return true;
        }
    }
    return false;
}

/**
 * 값 안에 실행기를 읽는 블록이 있는가. 하드웨어 값 블록(block_microbit.js checkValue 등)은 요청 상태와 응답을
 * script.executor.scope 에 두는데, 원래 실행기에서 그 Scope 는 값을 품은 문장 블록의 Scope 다. 구조로
 * 컴파일한 흐름 블록은 자기 Scope 를 만들지 않으므로, 그런 값이 조건·반복 횟수에 있으면 컴파일하지 않는다.
 * (명령 블록의 인자에 있으면 compileGeneric 이 그 블록의 Scope 를 x.scope 에 넣어 원래와 같다.)
 */
function readsExecutor(block, depth) {
    if (depth > 64) {
        return true;
    }
    const schema = block.getSchema();
    if (!schema) {
        return true;
    }
    const type = String(block.type);
    // 직접 계산하는 블록과 함수 호출·매개변수 블록은 실행기에서 지역변수·인자만 읽는다
    const known =
        DIRECT_VALUE_TYPES.has(type) ||
        type.startsWith('func_') ||
        type.startsWith('stringParam_') ||
        type.startsWith('booleanParam_');
    if (!known && EXECUTOR_TOUCH.test(String(schema.func))) {
        return true;
    }
    return (block.params || []).some((param) => isBlock(param) && readsExecutor(param, depth + 1));
}

/**
 * 조건·반복 횟수처럼 흐름 블록이 읽는 값.
 * 값이 Promise 일 수 있으면 원래 실행기는 기다린 뒤 흐름 블록을 실행하는데, 컴파일한 코드는 기다리지 않고
 * 판단해 버리므로 스크립트를 컴파일하지 않는다.
 */
function valueOf(block, schema, key, ctx) {
    const param = block.params[paramIndex(schema, key)];
    const result = compileParam(param, ctx);
    if (!result.sync && isBlock(param) && mayBeAsync(param, 0, new Set())) {
        fail(`async value in ${block.type}`);
    }
    if (isBlock(param) && readsExecutor(param, 0)) {
        fail(`executor value in ${block.type}`);
    }
    return result.code;
}

// 보통은 undefined 를 돌려주고, 클라우드·실시간 리스트로 바뀌어 있으면 Promise 를 기다린다
function emitMaybeAsync(ctx, indent, call) {
    ctx.emit(`${indent}r = ${call};`);
    ctx.emit(`${indent}if (r !== undefined) {`);
    ctx.emit(`${indent}    yield r;`);
    ctx.emit(`${indent}    if (x.scope.block === null) return;`);
    ctx.emit(`${indent}}`);
}

function compileChain(firstBlock, ctx, indent) {
    let block = firstBlock;
    while (block) {
        // 원래 실행기는 블록에서 오류가 나면 작품 정지를 요청하고(정지는 비동기로 일어난다) 같은 tick 안에서
        // 다음 블록을 이어 실행한다. 조건·반복 횟수 계산에서 난 오류면 그 블록을 건너뛴다. 문장마다 잡아서 같게 한다.
        // AsyncError(하드웨어 값 블록이 응답을 받기 전에 던진다)는 원래처럼 이 tick 을 끝내고 다음 tick 에
        // 같은 블록을 다시 실행한다.
        ctx.emit(`${indent}for (;;) {`);
        ctx.emit(`${indent}    try {`);
        compileStatement(block, ctx, `${indent}        `);
        ctx.emit(`${indent}    } catch (er) {`);
        ctx.emit(`${indent}        if (R.async(er)) {`);
        ctx.emit(`${indent}            yield;`);
        ctx.emit(`${indent}            if (x.scope.block === null) return;`);
        ctx.emit(`${indent}            continue;`);
        ctx.emit(`${indent}        }`);
        ctx.emit(`${indent}        if (R.err(x, er)) return;`);
        ctx.emit(`${indent}    }`);
        ctx.emit(`${indent}    break;`);
        ctx.emit(`${indent}}`);
        block = block.getNextBlock();
    }
}

function compileStatements(block, schema, key, ctx, indent) {
    const index = schema.statementsKeyMap && schema.statementsKeyMap[key];
    const thread = block.statements && block.statements[index];
    const first = thread && thread.getFirstBlock();
    if (!first) {
        // 기존 실행기는 빈 문장 칸에 들어가면 그 tick 을 끝낸다
        ctx.emit(`${indent}yield;`);
        return;
    }
    compileChain(first, ctx, indent);
}

function compileLoop(block, schema, ctx, indent, head) {
    const id = ctx.next();
    const loop = `L${id}`;
    const body = `B${id}`;
    if (head.init) {
        ctx.emit(`${indent}${head.init}`);
    }
    ctx.emit(`${indent}${loop}: for (;${head.test || ''};${head.update || ''}) {`);
    if (head.guard) {
        ctx.emit(`${indent}    ${head.guard}`);
    }
    ctx.emit(`${indent}    ${body}: {`);
    ctx.containers.push({ loop: true, label: loop, body });
    const index = schema.statementsKeyMap.DO;
    const first = block.statements[index] && block.statements[index].getFirstBlock();
    if (first) {
        compileChain(first, ctx, `${indent}        `);
        // 반복 몸통의 마지막 블록이 Promise 를 돌려줄 수 있으면 원래 실행기는 Promise 가 끝난 뒤 바퀴 끝에서
        // 프레임을 넘기지 않고 다음 tick 에 바로 다음 바퀴를 돈다(기다린 tick 이 바퀴 끝 프레임을 대신한다).
        // 컴파일한 코드는 바퀴 끝마다 프레임을 넘기므로 같은 시점을 낼 수 없어 컴파일하지 않는다.
        if (ctx.lastAsync) {
            fail('async block at loop end');
        }
    }
    ctx.containers.pop();
    ctx.emit(`${indent}    }`);
    ctx.emit(`${indent}    x.isLooped = true;`);
    // 터보 모드에서는 몇 바퀴를 묶어서 돈 뒤 yield 한다. 일반 모드는 R.q.n 이 1 이라 매 바퀴 yield 한다.
    ctx.emit(`${indent}    if (--R.q.n <= 0) yield;`);
    ctx.emit(`${indent}}`);
}

function compileStatement(block, ctx, indent) {
    if (++ctx.blockCount > MAX_BLOCKS) {
        fail('too many blocks');
    }
    const schema = block.getSchema();
    if (!schema) {
        fail('no schema');
    }
    const skeleton = Entry.skeleton[schema.skeleton];
    if (!skeleton || !skeleton.executable) {
        return;
    }
    if (schema.class === 'ai_learning') {
        fail('ai_learning');
    }
    const type = block.type;
    ctx.lastAsync = false;
    // 에러가 나면 이 블록으로 보고한다 (원래 실행기는 실행 중인 블록의 Scope 로 보고한다)
    const at = ctx.block(block);
    ctx.emit(`${indent}x._tb = ${at};`);

    switch (type) {
        case 'repeat_basic': {
            const id = ctx.next();
            const counter = `c${id}`;
            const countParam = block.params[paramIndex(schema, 'VALUE')];
            // 원래 Scope.run 은 블록을 실행할 때마다 인자를 모두 계산한다. 반복 블록은 바퀴가 끝나고 다시
            // 들어올 때마다(마지막에 빠져나갈 때도) 횟수 식을 다시 계산하고 값은 버린다. 무작위·함수 값처럼
            // 계산에 부작용이 있거나 오류가 날 수 있는 식이면 같은 때에 다시 계산한다.
            const pure = isPureValue(countParam, 0);
            const init = `${counter} = R.rep(${valueOf(block, schema, 'VALUE', ctx)});`;
            if (pure) {
                return compileLoop(block, schema, ctx, indent, {
                    init,
                    test: ` ${counter} > 0`,
                    update: ` ${counter}--`,
                });
            }
            // 다시 계산하다 AsyncError(하드웨어 값 블록이 응답 전에 던진다)가 나면 원래는 같은 반복 Scope 로
            // 다음 tick 에 횟수 식만 다시 계산하고 이어 간다. 반복을 처음부터 다시 시작하지 않도록 여기서 잡는다.
            const entered = `c${ctx.next()}`;
            const value = valueOf(block, schema, 'VALUE', ctx);
            const guard = [
                `if (${entered}) {`,
                `for (;;) {`,
                `try { x._tb = ${at}; ${value}; }`,
                `catch (er) { if (R.async(er)) { yield; if (x.scope.block === null) return; continue; } throw er; }`,
                `break;`,
                `}`,
                `${counter}--;`,
                `}`,
                `${entered} = 1;`,
                `if (!(${counter} > 0)) break;`,
            ].join(' ');
            return compileLoop(block, schema, ctx, indent, {
                init: `${init} ${entered} = 0;`,
                guard,
            });
        }
        case 'repeat_inf':
            return compileLoop(block, schema, ctx, indent, {});
        case 'repeat_while_true': {
            const until = staticField(block, schema, 'OPTION') === 'until';
            const test = `R.tb(${valueOf(block, schema, 'BOOL', ctx)})`;
            // 조건은 바퀴마다 다시 계산하므로 그때마다 이 블록을 적는다
            return compileLoop(block, schema, ctx, indent, {
                guard: `x._tb = ${at}; if (${until ? '' : '!'}${test}) break;`,
            });
        }
        case '_if':
        case 'if_else': {
            const id = ctx.next();
            const label = `L${id}`;
            const test = `R.tb(${valueOf(block, schema, 'BOOL', ctx)})`;
            ctx.emit(`${indent}${label}: if (${test}) {`);
            ctx.containers.push({ loop: false, label });
            compileStatements(
                block,
                schema,
                type === '_if' ? 'STACK' : 'STACK_IF',
                ctx,
                `${indent}    `
            );
            if (type === 'if_else') {
                ctx.emit(`${indent}} else {`);
                compileStatements(block, schema, 'STACK_ELSE', ctx, `${indent}    `);
            }
            ctx.containers.pop();
            ctx.emit(`${indent}}`);
            return;
        }
        case 'wait_until_true': {
            if (isImmediateContinue(block, schema)) {
                // 「<다음 반복으로> 가 아니다 가 될 때까지 기다리기」: 원래 실행기에서는 조건을 계산하다
                // continueLoop() 가 현재 Scope 를 반복 블록으로 바꾸고, 기다리기 블록이 돌려준 자기 Scope 가
                // 현재 Scope 와 달라 execute 가 곧바로 반복 블록을 다시 실행한다. 곧 프레임을 기다리지 않고
                // 다음 바퀴로 간다. 반복 밖에서는 결과가 복잡하므로 컴파일하지 않는다.
                const loop = [...ctx.containers].reverse().find((c) => c.loop);
                if (!loop) {
                    fail('immediate continue outside loop');
                }
                ctx.emit(`${indent}continue ${loop.label};`);
                return;
            }
            const test = `R.tb(${valueOf(block, schema, 'BOOL', ctx)})`;
            ctx.emit(`${indent}while (!${test}) {`);
            ctx.emit(`${indent}    yield;`);
            ctx.emit(`${indent}}`);
            return;
        }
        case 'function_create':
        case 'function_create_value': {
            // 함수 정의 블록: 결괏값 함수는 호출한 쪽이 executor.result(정의 블록의 Scope)로 결괏값을 계산한다
            ctx.emit(`${indent}x.result = x.scope;`);
            ctx.inFunction = true;
            compileStatements(block, schema, 'DO', ctx, indent);
            return;
        }
        case 'stop_repeat': {
            const loop = [...ctx.containers].reverse().find((c) => c.loop);
            if (!loop && ctx.inFunction) {
                // 원래는 반복 블록을 찾지 못하면 함수 정의 블록까지 올라가 함수가 끝난다. 그대로 흉내 내지
                // 않고 원래 경로로 실행한다.
                fail('stop_repeat outside loop in function');
            }
            const target = loop || ctx.containers[0];
            if (target) {
                ctx.emit(`${indent}break ${target.label};`);
            }
            return;
        }
        case 'continue_repeat': {
            const loop = [...ctx.containers].reverse().find((c) => c.loop);
            if (!loop && ctx.inFunction) {
                fail('continue_repeat outside loop in function');
            }
            if (loop) {
                ctx.emit(`${indent}break ${loop.body};`);
            } else if (ctx.containers.length) {
                ctx.emit(`${indent}yield;`);
                ctx.emit(`${indent}break ${ctx.containers[0].label};`);
            }
            return;
        }
        case 'add_value_to_list': {
            const listId = staticField(block, schema, 'LIST');
            const value = compileParam(block.params[paramIndex(schema, 'VALUE')], ctx);
            if (plainListAt(listId) && value.sync) {
                emitMaybeAsync(ctx, indent, `R.ladd(${value.code}, ${ctx.list(listId)})`);
                return;
            }
            break;
        }
        case 'change_value_list_index': {
            const listId = staticField(block, schema, 'LIST');
            const index = compileParam(block.params[paramIndex(schema, 'INDEX')], ctx);
            const data = compileParam(block.params[paramIndex(schema, 'DATA')], ctx);
            if (plainListAt(listId) && data.sync && index.sync) {
                emitMaybeAsync(
                    ctx,
                    indent,
                    `R.lset(${index.code}, ${data.code}, ${ctx.list(listId)})`
                );
                return;
            }
            break;
        }
        case 'set_func_variable': {
            const target = funcVariableTarget(block, schema, ctx, 'setValue');
            const value = compileParam(block.params[paramIndex(schema, 'VALUE')], ctx);
            if (target && value.sync) {
                ctx.emit(
                    `${indent}R.fset(${target.func}, ${target.id}, ${target.index}, x, ${value.code});`
                );
                return;
            }
            break;
        }
        case 'set_variable':
        case 'change_variable': {
            const variableId = staticField(block, schema, 'VARIABLE');
            const value = compileParam(block.params[paramIndex(schema, 'VALUE')], ctx);
            if (value.sync && !isRealTimeVariable(variableId)) {
                const variable = ctx.variable(variableId);
                if (type === 'set_variable') {
                    ctx.emit(`${indent}R.setv(${variable}, ${value.code});`);
                } else {
                    const fn = ctx.fast ? 'fchg' : 'chg';
                    ctx.emit(`${indent}R.${fn}(${variable}, ${value.code});`);
                }
                return;
            }
            break;
        }
    }

    if (STRUCTURAL_TYPES.has(type)) {
        fail(`structural ${type}`);
    }
    if (UNSUPPORTED_TYPES.has(type)) {
        fail(`unsupported ${type}`);
    }
    const hasStatements = (schema.statements || []).length > 0;
    const touches =
        !type.startsWith('func_') &&
        !EXECUTOR_SAFE_TYPES.has(type) &&
        EXECUTOR_TOUCH.test(String(schema.func));
    if (hasStatements || touches) {
        fail(`executor touching ${type}`);
    }
    compileGeneric(block, schema, ctx, indent);
}

/** 원래 func 를 부르는 문장 블록. 반환값 처리는 Executor.execute() 를 따른다. */
// 실시간이 아닌 변수의 정하기·바꾸기. func 에 실시간 변수용 Promise 처리가 있지만 이 경우엔 돌려주지 않는다.
function isPlainVariableStatement(block, schema) {
    if (block.type !== 'set_variable' && block.type !== 'change_variable') {
        return false;
    }
    const id = block.params[paramIndex(schema, 'VARIABLE')];
    return typeof id === 'string' && !isRealTimeVariable(id);
}

function compileGeneric(block, schema, ctx, indent) {
    const id = ctx.next();
    const s = `s${id}`;
    const values = [];
    let sync = true;
    for (let i = 0; i < block.params.length; i++) {
        const param = compileParam(block.params[i], ctx);
        sync = sync && param.sync;
        values.push(param.code);
    }
    const i1 = `${indent}    `;
    const i2 = `${indent}        `;
    ctx.emit(`${indent}${s} = new R.Scope(${ctx.block(block)}, x);`);
    ctx.emit(`${indent}x.scope = ${s};`);
    if (values.length) {
        ctx.emit(`${indent}for (;;) {`);
        // 인자 계산에서 난 AsyncError 도 원래처럼 같은 Scope 로 다음 tick 에 다시 실행한다
        ctx.emit(`${i1}try {`);
        ctx.emit(`${i2}${s}.values = [${values.join(', ')}];`);
        ctx.emit(`${i1}} catch (er) {`);
        ctx.emit(`${i2}if (R.async(er)) {`);
        ctx.emit(`${i2}    yield;`);
        ctx.emit(`${i2}    if (x.scope.block === null) return;`);
        ctx.emit(`${i2}    continue;`);
        ctx.emit(`${i2}}`);
        ctx.emit(`${i2}throw er;`);
        ctx.emit(`${i1}}`);
        // func 가 없는 블록도 원래 Scope.run 처럼 인자는 계산한다. Promise 값은 기다리지 않고 버린다.
        if (!schema.func) {
            ctx.emit(`${i1}break;`);
            ctx.emit(`${indent}}`);
            ctx.emit(`${indent}if (x.scope.block === null) return;`);
            ctx.emit(`${indent}R.rv(x);`);
            return;
        }
        if (!sync) {
            ctx.emit(`${i1}if (R.hp(${s}.values)) {`);
            ctx.emit(`${i2}r = yield R.all(${s}.values);`);
            ctx.emit(`${i2}if (x.scope.block === null) return;`);
            ctx.emit(`${i2}if (r === R.RETRY) continue;`);
            ctx.emit(`${i2}${s}.values = r;`);
            ctx.emit(`${i1}}`);
        }
    } else if (!schema.func) {
        ctx.emit(`${indent}R.rv(x);`);
        return;
    } else {
        ctx.emit(`${indent}for (;;) {`);
    }
    const type = block.type;
    const asyncFunc =
        typeof type === 'string' && type.startsWith('func_')
            ? funcMayWait(type.slice(5))
            : MAYBE_ASYNC.test(String(schema.func)) && !isPlainVariableStatement(block, schema);
    const asyncParam =
        !sync && block.params.some((param) => isBlock(param) && mayBeAsync(param, 0, new Set()));
    if (asyncFunc || asyncParam) {
        ctx.lastAsync = true;
    }
    ctx.emit(`${i1}try {`);
    ctx.emit(`${i2}r = ${ctx.func(schema.func)}.call(${s}, e, ${s});`);
    ctx.emit(`${i1}} catch (er) {`);
    ctx.emit(`${i2}if (R.async(er)) {`);
    ctx.emit(`${i2}    yield;`);
    ctx.emit(`${i2}    continue;`);
    ctx.emit(`${i2}}`);
    ctx.emit(`${i2}throw er;`);
    ctx.emit(`${i1}}`);
    ctx.emit(`${i1}if (r === undefined || r === null || r === R.PASS) break;`);
    ctx.emit(`${i1}if (r === ${s} || r === R.BREAK) {`);
    ctx.emit(`${i2}if (x.scope.block === null) return;`);
    ctx.emit(`${i2}yield;`);
    ctx.emit(`${i2}continue;`);
    ctx.emit(`${i1}}`);
    ctx.emit(`${i1}if (r instanceof Promise) {`);
    ctx.emit(`${i2}r = yield r;`);
    ctx.emit(`${i2}if (x.scope.block === null) return;`);
    ctx.emit(`${i2}if (r === R.RETRY || r === R.CONT || r === ${s}) continue;`);
    ctx.emit(`${i2}break;`);
    ctx.emit(`${i1}}`);
    ctx.emit(`${i1}throw R.bad();`);
    ctx.emit(`${indent}}`);
    ctx.emit(`${indent}if (x.scope.block === null) return;`);
    ctx.emit(`${indent}R.rv(x);`);
}

function generate(startBlock) {
    const ctx = new Context();
    compileChain(startBlock, ctx, '    ');
    const locals = ['r'];
    for (let i = 1; i <= ctx.seq; i++) {
        locals.push(`s${i}`, `c${i}`);
    }
    for (const slots of [ctx.variableSlots, ctx.listSlots, ctx.funcSlots]) {
        for (const { slot } of slots.values()) {
            locals.push(slot);
        }
    }
    const source = [
        'return function* (x, e) {',
        `    var ${locals.join(', ')};`,
        ...ctx.out,
        '};',
    ].join('\n');
    return { source, N: ctx.N, K: ctx.K, F: ctx.F };
}

// ---- 캐시와 실행 ----
let available = true;
const stats = { compiled: 0, rejected: 0, steps: 0 };

function getFactory(startBlock) {
    const cached = startBlock[CACHE];
    if (cached && cached.epoch === epoch) {
        return cached.factory;
    }
    let factory = null;
    try {
        const { source, N, K, F } = generate(startBlock);
        assertSafeSource(source);
        // eslint-disable-next-line no-new-func
        factory = new Function('R', 'N', 'K', 'F', source)(R, N, K, F);
        stats.compiled++;
    } catch (e) {
        if (e instanceof EvalError || (e && e.name === 'EvalError')) {
            available = false;
        }
        if (Entry.turboDebug) {
            Entry.turboDebug(e);
        }
        stats.rejected++;
        factory = null;
    }
    startBlock[CACHE] = { epoch, factory };
    return factory;
}

// Executor.execute() 의 catch 와 같은 순서로 처리한다
// 에러를 보고할 Scope. 직접 컴파일한 블록은 executor.scope 를 바꾸지 않으므로 적어 둔 블록(_tb)으로 만든다.
function errorScope(executor) {
    const block = executor._tb;
    if (!block || (executor.scope && executor.scope.block === block)) {
        return executor.scope;
    }
    return new Scope(block, executor);
}

function stopWithError(executor, e) {
    const scope = errorScope(executor);
    if (e.name === 'IncompatibleError') {
        Entry.Utils.stopProjectWithToast(scope, 'IncompatibleError', e);
    } else if (e.name === 'OfflineError') {
        Entry.Utils.stopProjectWithToast(scope, 'OfflineError', e);
    } else if (executor.isFuncExecutor) {
        Entry.Utils.stopProjectWithToast(executor.parentScope, undefined, e);
    } else if (e.name === 'RangeError') {
        Entry.toast.alert(
            Lang.Workspace.RecursiveCallWarningTitle,
            Lang.Workspace.RecursiveCallWarningContent
        );
        Entry.Utils.stopProjectWithToast(scope, undefined, e);
    } else {
        Entry.Utils.stopProjectWithToast(scope, undefined, e);
    }
}

function waitPromise(executor, promise) {
    executor.paused = true;
    promise.then(
        (value) => {
            executor.paused = false;
            executor._turboSent = value;
            executor._resetValueCache();
        },
        (e) => {
            executor.paused = false;
            if (e && e.name === 'AsyncError') {
                executor._turboSent = RETRY;
            } else {
                stopWithError(executor, e);
            }
        }
    );
}

function finish(executor) {
    executor._turbo = null;
    executor.scope = new Scope(null, executor);
}

/**
 * Executor.execute() 에서 부른다. 컴파일된 스크립트로 한 tick 을 실행했으면 그 결과를,
 * 컴파일할 수 없으면 MISS 를 돌려준다.
 */
function hasBlockExecuteListener() {
    const events = Entry.events_;
    if (!events) {
        return false;
    }
    const start = events.blockExecute;
    const end = events.blockExecuteEnd;
    return !!((start && start.length) || (end && end.length));
}

// 이번 실행에 블록 실행 채점(check_block_execution)이 있는지. 실행을 시작할 때(reset) 정한다.
// 채점 블록은 대상 오브젝트의 code.watchEvent 로 Code.tick() 이 돌려준 실행 블록 목록을 받는데,
// 컴파일한 스크립트는 그 목록을 만들지 않는다. 리스너는 실행 도중에 붙으므로 실행기마다 볼 수도 없다.
let watched = false;

function codeHasBlockType(code, type) {
    return !!(code && typeof code.hasBlockType === 'function' && code.hasBlockType(type));
}

function hasWatcherBlock() {
    const type = 'check_block_execution';
    const container = Entry.container;
    const objects = (container && container.objects_) || [];
    if (objects.some(({ script }) => codeHasBlockType(script, type))) {
        return true;
    }
    const variables = Entry.variableContainer;
    const functions = (variables && variables.functions_) || {};
    return Object.keys(functions).some((id) => {
        const func = functions[id];
        return func && codeHasBlockType(func.content, type);
    });
}

function hasWatchListener(executor) {
    const code = executor.code;
    const event = code && code.watchEvent;
    return !!(event && typeof event.hasListeners === 'function' && event.hasListeners());
}

// 컴파일한 실행기 안에서 다시 컴파일한 실행기를 돌리는 깊이(재귀 함수). 한 단계마다 원래보다 함수 호출이
// 더 쌓여 재귀 가능한 깊이가 줄어들므로, 이 깊이 아래의 실행기는 원래 경로로 돌린다.
let stepDepth = 0;
const MAX_STEP_DEPTH = 64;

function step(executor) {
    let gen = executor._turbo;
    if (gen && executor.scope !== executor._turboScope) {
        // 바깥 코드가 executor.scope 를 바꿨다(함수 블록이 실행기를 처음으로 되돌리는 경우 등).
        // 이 실행기는 이후 기존 경로로 실행한다.
        executor._turbo = gen = null;
    }
    if (gen === undefined) {
        gen = null;
        // 블록마다 blockExecute 이벤트를 듣는 쪽(실행 중인 블록 강조 등)이 있으면 이 실행기는
        // 원래 경로로 돌려 이벤트를 블록마다 원래와 같게 보낸다. 실행기마다 처음 한 번만 정한다
        // (스크립트 중간부터 컴파일할 수는 없으므로, 실행 도중 리스너가 바뀌어도 그대로 둔다).
        // 채점 블록이 있는 실행이거나 이 코드의 실행 블록 목록을 듣는 쪽이 있어도 원래 경로로 돌린다.
        if (
            available &&
            !watched &&
            stepDepth < MAX_STEP_DEPTH &&
            executor.scope.block &&
            !hasBlockExecuteListener() &&
            !hasWatchListener(executor)
        ) {
            const factory = getFactory(executor.scope.block);
            if (factory) {
                gen = factory(executor, executor.entity);
            }
        }
        executor._turbo = gen;
    }
    if (gen === null) {
        return MISS;
    }
    stats.steps++;
    stepDepth++;
    let result;
    try {
        result = advance(executor, gen);
    } finally {
        stepDepth--;
    }
    executor._turboScope = executor.scope;
    return result;
}

const MAX_BATCH = 1 << 14;

/**
 * 터보 모드면 반복을 몇 바퀴 묶어서 돌게 한다. 한 번 실행이 1ms 안에 끝나면 묶음을 두 배로,
 * 4ms 를 넘으면 반으로 줄인다. 함수 블록 안에서 다른 실행기를 돌릴 수 있으므로 값을 되돌린다.
 */
function advance(executor, gen) {
    const q = R.q;
    if (executor.isFuncExecutor && advanceDepth > 0) {
        // 컴파일된 스크립트 안에서 부른 함수: 부른 쪽의 남은 묶음을 함께 쓴다. 함수를 부를 때마다
        // 실행기를 새로 만들어서, 따로 재면 함수 안 반복이 터보 모드에서도 매 바퀴 멈추고
        // 호출마다 시각을 두 번 읽었다.
        return advanceOnce(executor, gen);
    }
    const saved = q.n;
    advanceDepth++;
    try {
        return advanceTimed(executor, gen, q, saved);
    } finally {
        advanceDepth--;
    }
}

// advance 가 몇 겹으로 돌고 있는지(함수 블록이 실행기 안에서 다른 실행기를 돌린다)
let advanceDepth = 0;

function advanceTimed(executor, gen, q, saved) {
    if (!Entry.isTurbo || !executor._turboSolo) {
        q.n = 1;
        try {
            return advanceOnce(executor, gen);
        } finally {
            q.n = saved;
        }
    }
    const batch = executor._turboBatch || 1;
    q.n = batch;
    const start = performance.now();
    try {
        return advanceOnce(executor, gen);
    } finally {
        const elapsed = performance.now() - start;
        if (elapsed < 1) {
            executor._turboBatch = Math.min(batch * 2, MAX_BATCH);
        } else if (elapsed > 4) {
            executor._turboBatch = Math.max(1, batch >> 1);
        }
        q.n = saved;
    }
}

function advanceOnce(executor, gen) {
    const sent = executor._turboSent;
    executor._turboSent = undefined;
    let result;
    try {
        result = gen.next(sent);
    } catch (e) {
        executor._turbo = null;
        if (e.name === 'AsyncError') {
            // generic 블록 밖(조건·값 계산)에서 난 AsyncError. generator 는 이미 끝나서 이어 갈 수 없다.
            if (Entry.turboDebug) {
                Entry.turboDebug(e);
            }
            finish(executor);
            return EMPTY_RESULT;
        }
        stopWithError(executor, e);
        if (!executor.isEnd()) {
            finish(executor);
        }
        return EMPTY_RESULT;
    }
    if (result.done) {
        finish(executor);
        return EMPTY_RESULT;
    }
    const value = result.value;
    if (value instanceof Promise) {
        waitPromise(executor, value);
        return { promises: [value], blocks: [] };
    }
    return EMPTY_RESULT;
}

Entry.TurboCompiler = {
    MISS,
    step,
    reset() {
        epoch++;
        try {
            watched = hasWatcherBlock();
        } catch (e) {
            watched = true;
        }
    },
    flush: ViewBatch.flush,
    _generate: generate,
    _assertSafeSource: assertSafeSource,
    _stats: stats,
};

export default Entry.TurboCompiler;
