import Block from './block';
import STATIC from '../util/static';
import generateHash from '../util/functions/generateHash';

let blockCompiler = null;

class Scope {
    constructor(block, executor) {
        this.block = block;
        this.type = block ? block.type : null; //legacy
        this.executor = executor;
        this.entity = executor.entity;
    }

    /**
     * 블록을 실행할 때마다 바뀌는 식별값. 내부에서는 쓰지 않지만 외부 모듈이 읽을 수 있어
     * 이름은 유지하고, 해시는 실제로 읽을 때만 만든다.
     */
    get key() {
        if (this._key === undefined) {
            this._key = generateHash();
        }
        return this._key;
    }

    set key(value) {
        this._key = value;
    }

    resetKey() {
        this._key = undefined;
    }

    callReturn() {
        return undefined;
    }

    getParam(index) {
        const param = this.block.params[index];
        if (param instanceof Block) {
            const newScope = new Scope(param, this.executor);
            const result = newScope.run(this.entity, true);
            return result;
        } else {
            return this.filterReservedKeywords(param);
        }
    }

    // 클래스 레벨에서 한 번만 생성
    static _reservedKeywords = new Set(['__proto__']);

    filterReservedKeywords(param) {
        // 배열/객체를 키로 쓸 때 toString 변환(예: ["__proto__"] → "__proto__")으로
        // 예약어를 우회하는 것을 차단한다.
        const normalized = typeof param === 'object' && param !== null ? String(param) : param;
        return Scope._reservedKeywords.has(normalized) ? '' : param;
    }

    getParams() {
        const params = this.block.params;
        const length = params.length;
        // push 로 채워야 구멍 없는 배열이 되어 V8 에서 빠르다 (new Array(length) 는 느림)
        const values = [];
        for (let i = 0; i < length; i++) {
            const param = params[i];
            if (param instanceof Block) {
                const newScope = new Scope(param, this.executor);
                values.push(newScope.run(this.entity, true));
            } else {
                values.push(this.filterReservedKeywords(param));
            }
        }
        return values;
    }

    _setBlockState(fieldBlock, valueState) {
        const newScope = new Scope(fieldBlock, this.executor);
        const result = Entry.block[fieldBlock.type].func.call(newScope, this.entity, newScope);
        const blockId = fieldBlock.data.id;

        if (result instanceof Promise) {
            if (valueState[blockId].state === 'pending') {
                throw new Entry.Utils.AsyncError();
            }
            valueState[blockId].state = 'pending';
            result.then((value) => {
                valueState[blockId].state = 'complete';
                valueState[blockId].value = value;
            });
        } else {
            valueState[blockId].state = 'complete';
            valueState[blockId].value = result;
        }
    }

    _setChildBlockState(fieldBlocks, currentBlockId) {
        const valueState = this.executor.valueState || {};

        let hasPending = false;
        if (valueState[currentBlockId].state === 'wait') {
            fieldBlocks.forEach((fieldBlock) => {
                const blockId = fieldBlock.data.id;
                valueState[blockId] = valueState[blockId] || { state: 'wait' };
                if (valueState[blockId].state === 'wait') {
                    this._setBlockState(fieldBlock, valueState);
                }
                hasPending = hasPending || valueState[blockId].state === 'pending';
            });
        }

        if (hasPending && valueState[currentBlockId].state === 'wait') {
            valueState[currentBlockId].state = 'pending';
            throw new Entry.Utils.AsyncError();
        }
    }

    getValues(keys, scope) {
        return keys.map((key) => this.values[this._getParamIndex(key, scope)]);
    }

    getValue(key, scope) {
        return this.values[this._getParamIndex(key, scope)];
    }

    /**
     * 일반 getValue 값을 가져오기 전,
     * 현 Scope 상태에서의 executor.valueMap 을 세팅한다.
     * 이 로직은 Promise.all[] 과 유사하며, 모든 값이 준비될 때까지 Scope 를 멈춘다.
     * @param{Array} fieldBlocks getValue 에 의한 호출의 경우 1, getValues 의 경우 1 이상
     */
    _setExecutorValueMap(fieldBlocks) {
        const executorValueMap = this.executor.valueMap;

        fieldBlocks.forEach((block) => {
            const blockId = block.data.id;

            if (executorValueMap[blockId] === 'isPending') {
                throw new Entry.Utils.AsyncError();
            } else if (
                executorValueMap[blockId] &&
                executorValueMap[blockId].name === 'IncompatibleError'
            ) {
                throw executorValueMap[blockId];
            } else if (executorValueMap[blockId] !== undefined) {
                return executorValueMap[blockId];
            }

            const newScope = new Scope(block, this.executor);
            const result = Entry.block[block.type].func.call(newScope, this.entity, newScope);

            if (result instanceof Promise) {
                executorValueMap[blockId] = 'isPending';
                result.then((value) => {
                    executorValueMap[blockId] = value;
                });
                throw new Entry.Utils.AsyncError();
            } else {
                executorValueMap[blockId] = result;
            }
        });
    }

    getStringValue(key, scope) {
        return String(this.getValue(key, scope));
    }

    getNumberValue(key, scope) {
        const value = this.getValue(key, scope);
        // parseFloat(value) || 0 과 같다. number 는 문자열로 바꿨다 되읽지 않는다(NaN·-0 은 0).
        return typeof value === 'number' ? value || 0 : parseFloat(value) || 0;
    }

    getBooleanValue(key, scope) {
        let value = this.getValue(key, scope);
        if (value === undefined) {
            return false;
        }
        value = Number(value);
        return isNaN(value) ? true : value; // handle "0" or "0.00"
    }

    getField(key) {
        return this.filterReservedKeywords(this.block.params[this._getParamIndex(key)]);
    }

    getStringField(key) {
        return String(this.getField(key));
    }

    getNumberField(key) {
        return Number(this.getField(key));
    }

    getStatement(key, scope) {
        return this.executor.stepInto(this.block.statements[this._getStatementIndex(key, scope)]);
    }

    _getParamIndex(key) {
        if (!this._schema) {
            this._schema = Entry.block[this.type];
        }
        return this._schema.paramsKeyMap[key];
    }

    _getStatementIndex(key) {
        if (!this._schema) {
            this._schema = Entry.block[this.type];
        }
        return this._schema.statementsKeyMap[key];
    }

    die() {
        this.block = null;
        return STATIC.BREAK;
    }

    run(entity, isValue) {
        if (Entry.useBlockCompiler !== false) {
            // Entry 는 속성이 많아 조회가 느리다. 컴파일러 객체는 한 번 읽어 둔다.
            const compiler = blockCompiler || (blockCompiler = Entry.BlockCompiler);
            if (compiler) {
                const result = compiler.run(this, entity);
                if (result !== compiler.MISS) {
                    return result;
                }
            }
        }
        const schema = this.block.getSchema();
        if (this.isCondition) {
            return schema.func.call(this, entity, this);
        }
        const values = this.getParams();
        let isPromise = false;
        for (let i = 0; i < values.length; i++) {
            if (values[i] instanceof Promise) {
                isPromise = true;
                break;
            }
        }
        if (!schema.func) {
            return;
        }
        if (!isPromise) {
            // 동기 경로는 여기서 바로 부른다. 재귀 한 단계마다 쌓이는 호출 수를 수정 전과 같게 둔다.
            this.values = values;
            return schema.func.call(this, entity, this);
        }
        return this._applyValues(entity, schema, values, isPromise);
    }

    /**
     * 파라미터 평가가 끝난 뒤의 처리. run() 과 blockCompiler 가 함께 쓴다.
     */
    _applyValues(entity, schema, values, isPromise) {
        if (!schema.func) {
            return;
        }

        if (!isPromise) {
            this.values = values;
            return schema.func.call(this, entity, this);
        } else {
            return Promise.all(values).then(async (values) => {
                if (Entry.engine.state !== 'stop' && this.block) {
                    this.values = values;
                    return await schema.func.call(this, entity, this);
                }
            });
        }
    }
}

Entry.Scope = Scope;

export default Scope;
