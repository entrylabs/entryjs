/*
 *
 */
import Thread from './thread';
import Scope from './scope';
import STATIC from '../util/static';
import generateId from '../util/functions/generateId';

function isEmptyPlainObject(obj) {
    if (!obj || typeof obj !== 'object') {
        return false;
    }
    // eslint-disable-next-line no-unused-vars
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
        this.valueMap = {};
        this.valueState = {};
        this.id = generateId();
    }

    execute(isFromOrigin) {
        if (Entry.isTurbo && !this.isUpdateTime) {
            this.isUpdateTime = performance.now();
        }
        if (this.isEnd()) {
            return;
        }

        const executedBlocks = [];
        const promises = [];
        if (isFromOrigin) {
            Entry.callStackLength = 0;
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
            } else if (
                returnVal === undefined ||
                returnVal === null ||
                returnVal === STATIC.PASS
            ) {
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
