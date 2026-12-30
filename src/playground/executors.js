/*
 *
 */
import Thread from './thread';
import Scope from './scope';
import STATIC from '../util/static';
import generateId from '../util/functions/generateId';
import TurboCompiler from './turboCompiler';

function isEmptyPlainObject(obj) {
    if (!obj || typeof obj !== 'object') {
        return false;
    }
    for (const key in obj) {
        return false;
    }
    return true;
}

function isOfflinePage() {
    return window.location.href.indexOf('file://') === 0;
}

class Executor {
    constructor(block, entity, code) {
        this.scope = new Scope(block, this);
        this.isUpdateTime = 0;
        this.entity = entity;
        this.code = code;
        this._callStack = [];
        this.register = {};
        this.paused = false;
        this.parentExecutor = null;
        this._runId = Entry.engine?.runId;
        this.valueMap = {};
        this.valueState = {};
        // id 는 거의 쓰지 않아서(하드웨어 블록 일부) 처음 읽을 때 만든다. 함수를 부를 때마다
        // 실행기를 새로 만들므로 무작위 id 를 미리 만드는 비용이 쌓였다.
        this._id = undefined;
        // 스크립트 컴파일러(turboCompiler)가 지금 실행 중인 블록을 적어 둔다(에러를 보고할 블록)
        this._tb = null;
    }

    get id() {
        if (this._id === undefined) {
            this._id = generateId();
        }
        return this._id;
    }

    set id(value) {
        this._id = value;
    }

    /**
     * 이 실행기가 속한 실행이 이미 정지됐는지. 정지된 실행의 에러는 사용자에게 알리지 않는다.
     * 기다리던 함수가 다음 실행 중에 깨어나 함수 실행기를 새로 만들 수 있어 부른 쪽까지 확인한다.
     */
    isRunStopped() {
        const runId = Entry.engine?.runId;
        for (let executor = this; executor; executor = executor.parentExecutor) {
            if (executor._runId !== runId) {
                return true;
            }
        }
        return false;
    }

    execute(isFromOrigin) {
        // (예전에는 터보 모드에서 this.isUpdateTime 에 시각을 넣었지만 읽는 곳이 없어 뺐다)
        if (this.isEnd()) {
            return;
        }

        const executedBlocks = [];
        const promises = [];
        if (isFromOrigin) {
            Entry.callStackLength = 0;
        }

        if (Entry.useTurboCompiler !== false) {
            const turboResult = TurboCompiler.step(this);
            if (turboResult !== TurboCompiler.MISS) {
                return turboResult;
            }
        }

        const entity = this.entity;
        while (true) {
            let returnVal = null;
            executedBlocks.push(this.scope.block);
            try {
                const schema = this.scope.block.getSchema();
                if (schema.class === 'ai_learning' && isOfflinePage()) {
                    throw new Entry.Utils.OfflineError();
                }
                if (schema && Entry.skeleton[schema.skeleton].executable) {
                    Entry.dispatchEvent('blockExecute', this.scope.block && this.scope.block.view);
                    returnVal = this.scope.run(entity);
                    this.scope.resetKey();
                }
            } catch (e) {
                if (e.name === 'AsyncError') {
                    returnVal = STATIC.BREAK;
                } else if (this.isRunStopped()) {
                    console.error(e);
                } else if (e.name === 'IncompatibleError') {
                    Entry.Utils.stopProjectWithToast(this.scope, 'IncompatibleError', e);
                } else if (e.name === 'OfflineError') {
                    Entry.Utils.stopProjectWithToast(this.scope, 'OfflineError', e);
                } else if (this.isFuncExecutor) {
                    Entry.Utils.stopProjectWithToast(this.parentScope, undefined, e);
                } else if (e.name === 'RangeError') {
                    Entry.toast.alert(
                        Lang.Workspace.RecursiveCallWarningTitle,
                        Lang.Workspace.RecursiveCallWarningContent
                    );
                    Entry.Utils.stopProjectWithToast(this.scope, undefined, e);
                } else {
                    Entry.Utils.stopProjectWithToast(this.scope, undefined, e);
                }
            }

            //executor can be ended after block function call
            if (this.isEnd()) {
                return executedBlocks;
            }

            if (returnVal instanceof Promise) {
                promises.push(returnVal);
                this.paused = true;
                this._waitPromise(returnVal);
                break;
            } else if (returnVal === undefined || returnVal === null || returnVal === STATIC.PASS) {
                this.scope = new Scope(this.scope.block.getNextBlock(), this);
                this._resetValueCache();
                if (this.scope.block === null) {
                    if (this._callStack.length) {
                        const oldScope = this.scope;
                        this.scope = this._callStack.pop();
                        if (this.scope.isLooped !== oldScope.isLooped) {
                            this.isLooped = true;
                            break;
                        }
                    } else {
                        break;
                    }
                }
            } else if (returnVal === STATIC.CONTINUE) {
                this._resetValueCache();
            } else if (returnVal === this.scope) {
                this._resetValueCache();
                break;
            } else if (returnVal === STATIC.BREAK) {
                break;
            }
        }
        return { promises, blocks: executedBlocks };
    }

    /**
     * 블록이 Promise 를 돌려줬을 때의 처리. execute() 루프 안에 두면 콜백이 루프 변수를 잡아
     * babel(ES5 변환)이 루프 전체를 반복마다 클로저를 만드는 함수로 바꾸므로 메서드로 뺐다.
     */
    _waitPromise(promise) {
        promise
            .then((returnVal) => {
                this._resetValueCache();
                this.paused = false;
                if (returnVal === STATIC.CONTINUE || returnVal === this.scope) {
                    return;
                }
                if (this.scope.block && Entry.engine.isState('run')) {
                    this.scope = new Scope(this.scope.block.getNextBlock(), this);
                }
                if (this.scope.block === null && this._callStack.length) {
                    const oldScope = this.scope;
                    this.scope = this._callStack.pop();
                    if (this.scope.isLooped !== oldScope.isLooped) {
                        this.isLooped = true;
                    }
                }
            })
            .catch((e) => {
                this.paused = false;
                if (e.name === 'AsyncError') {
                    // 원래 코드는 여기서 루프 변수 returnVal 에 BREAK 를 넣었지만,
                    // 루프를 이미 빠져나온 뒤라 쓰이지 않는 값이었다.
                } else if (this.isRunStopped()) {
                    console.error(e);
                } else if (e.name === 'IncompatibleError') {
                    Entry.Utils.stopProjectWithToast(this.scope, 'IncompatibleError', e);
                } else if (this.isFuncExecutor) {
                    //function executor
                    Entry.Utils.stopProjectWithToast(this.parentScope, undefined, e);
                } else if (e.name === 'RangeError') {
                    Entry.toast.alert(
                        Lang.Workspace.RecursiveCallWarningTitle,
                        Lang.Workspace.RecursiveCallWarningContent
                    );
                    Entry.Utils.stopProjectWithToast(this.scope, undefined, e);
                } else {
                    Entry.Utils.stopProjectWithToast(this.scope, undefined, e);
                }
            });
    }

    /**
     * valueMap·valueState 를 비운다. 비어 있으면 새 객체를 만들지 않는다.
     * 이 객체에 값을 쓰는 곳은 scope.js 의 _setExecutorValueMap·_setChildBlockState 뿐이다.
     */
    _resetValueCache() {
        if (!isEmptyPlainObject(this.valueMap)) {
            this.valueMap = {};
        }
        if (!isEmptyPlainObject(this.valueState)) {
            this.valueState = {};
        }
    }

    checkExecutorError(error) {
        if (error.name === 'AsyncError') {
            return STATIC.BREAK;
        } else if (this.isFuncExecutor) {
            throw error;
        } else {
            Entry.Utils.stopProjectWithToast(this.scope, undefined, error);
        }
    }

    checkExecutorResult(returnVal) {
        if (returnVal === undefined || returnVal === null || returnVal === STATIC.PASS) {
            this.scope = new Scope(this.scope.block.getNextBlock(), this);
            this.valueMap = {};
            this.valueState = {};
            if (this.scope.block === null) {
                if (this._callStack.length) {
                    const oldScope = this.scope;
                    this.scope = this._callStack.pop();
                    if (this.scope.isLooped !== oldScope.isLooped) {
                        this.isLooped = true;
                        return true;
                    }
                } else {
                    return true;
                }
            }
        } else if (returnVal === STATIC.CONTINUE) {
            this.valueMap = {};
            this.valueState = {};
        } else if (returnVal === this.scope) {
            this.valueMap = {};
            this.valueState = {};
            return true;
        } else if (returnVal === STATIC.BREAK) {
            return true;
        }
    }

    stepInto(thread) {
        if (!(thread instanceof Thread)) {
            console.error('Must step in to thread');
        }

        const block = thread.getFirstBlock();
        if (!block) {
            return STATIC.BREAK;
        }

        this._callStack.push(this.scope);

        this.scope = new Scope(block, this);
        return STATIC.CONTINUE;
    }

    break() {
        if (this._callStack.length) {
            this.scope = this._callStack.pop();
        }
        return STATIC.PASS;
    }

    breakLoop() {
        if (this._callStack.length) {
            this.scope = this._callStack.pop();
        }
        while (this._callStack.length) {
            const schema = Entry.block[this.scope.block.type];
            if (schema.class === 'repeat') {
                break;
            }
            this.scope = this._callStack.pop();
        }
        return STATIC.PASS;
    }

    continueLoop() {
        if (this._callStack.length) {
            this.scope = this._callStack.pop();
        } else {
            return STATIC.PASS;
        }
        while (this._callStack.length) {
            const schema = Entry.block[this.scope.block.type];
            if (schema.class === 'repeat') {
                break;
            }
            this.scope = this._callStack.pop();
        }
        return STATIC.BREAK;
    }

    end() {
        Entry.dispatchEvent('blockExecuteEnd', this.scope.block && this.scope.block.view);
        this.scope.block = null;
    }

    isPause() {
        return this.paused;
    }

    isEnd() {
        return this.scope.block === null;
    }
}

Entry.Executor = Executor;

export default Executor;
