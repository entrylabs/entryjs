'use strict';

// 비동기 실행 헬퍼와 오류 타입, 실행 중 오류로 멈추기

import _throttle from 'lodash/throttle';
import EntryFunc from '../../class/function';

Entry.Utils.stopProjectWithToast = _throttle(
    async (scope, message, error) => {
        let block = scope.block;
        message = message || 'Runtime Error';
        const toast = error.toast;
        const engine = Entry.engine;
        const funcExecutor = scope.funcExecutor;
        const funcErrorBlock = funcExecutor && funcExecutor.scope.block;
        const funcErrorBlockId = funcErrorBlock && funcErrorBlock.id;

        if (engine && engine.isState('run')) {
            await engine.toggleStop();
        }
        if (Entry.type === 'workspace') {
            if (scope.block && 'funcBlock' in scope.block) {
                block = scope.block.funcBlock;
            } else if (funcExecutor) {
                const errorBlock = funcErrorBlock;
                const errorBlockId = funcErrorBlockId;
                const funcId = (/(func_)?(.*)/.exec(scope.type) || [])[2];

                // 한 번 실행에서 서로 다른 블록의 런타임 에러가 여러 번 올라올 수 있다.
                // 그때마다 EntryFunc.edit 을 다시 호출하면 cancelEdit → initEditView 로
                // 함수 보드가 재렌더되어 앞서 붙인 하이라이트가 지워진다. 마지막 호출이
                // 하이라이트를 복구하지 못하면 경고만 남고 테두리는 사라진다.
                // 이미 같은 함수를 편집 중이면 다시 열지 않는다.
                const isEditingSameFunc =
                    EntryFunc.isEdit && EntryFunc.targetFunc && EntryFunc.targetFunc.id === funcId;

                if (!isEditingSameFunc) {
                    EntryFunc.edit(scope.type);
                }

                // edit 가 실행된 경우 Block 인스턴스가 교체될 수 있으므로 id 로 다시 찾는다.
                const func = funcId && Entry.variableContainer.getFunction(funcId);
                const reloadedBlock =
                    errorBlockId && func && func.content && func.content.findById(errorBlockId);

                block = reloadedBlock || errorBlock;
            }

            if (block) {
                const code = block.getCode();
                const id = code && code.object && code.object.id;
                if (id) {
                    Entry.container.selectObject(id, true);
                }
                const view = block.view;
                view && view.getBoard().activateBlock(block);
            }
        }

        if (message === 'IncompatibleError' && Entry.toast) {
            Entry.toast.alert(
                Lang.Msgs.warn,
                toast || [Lang.Workspace.check_runtime_error, Lang.Workspace.check_browser_error],
                true
            );
            Entry.engine.hideAllAudioPanel();
        }
        if (message === 'OfflineError' && Entry.toast) {
            Entry.toast.alert(
                Lang.Msgs.warn,
                toast || [
                    Lang.Workspace.check_runtime_error,
                    Lang.Workspace.offline_not_compatible_error,
                ],
                true
            );
        } else if (Entry.toast) {
            Entry.toast.alert(Lang.Msgs.warn, Lang.Workspace.check_runtime_error, true);
        }

        if (error) {
            const newError = new Error(`${message}: ${error.message}`);
            newError.stack = error.stack;
            throw newError;
        }

        throw new Error(message);
    },
    300,
    { trailing: false }
);

Entry.Utils.AsyncError = function (message) {
    this.name = 'AsyncError';
    this.message = message || 'Waiting for callback';
};

Entry.Utils.AsyncError.prototype = new Error();

Entry.Utils.AsyncError.prototype.constructor = Entry.Utils.AsyncError;

Entry.Utils.IncompatibleError = function (message, toast) {
    this.name = 'IncompatibleError';
    this.message = message || 'IncompatibleError';
    this.toast = toast || null;
};

Entry.Utils.IncompatibleError.prototype = new Error();

Entry.Utils.IncompatibleError.prototype.constructor = Entry.Utils.IncompatibleError;

Entry.Utils.OfflineError = function (message, toast) {
    this.name = 'OfflineError';
    this.message = message || 'OfflineError';
    this.toast = toast || null;
};

Entry.Utils.OfflineError.prototype = new Error();

Entry.Utils.OfflineError.prototype.constructor = Entry.Utils.OfflineError;

window.requestAnimFrame = (function () {
    return (
        window.requestAnimationFrame ||
        window.webkitRequestAnimationFrame ||
        window.mozRequestAnimationFrame ||
        function (callback) {
            window.setTimeout(callback, 1000 / 60);
        }
    );
})();

Entry.Utils.sleep = (time = 0) =>
    new Promise((resolve) => {
        setTimeout(resolve, time);
    });

Entry.Utils.runAsync = async (func) => {
    await Entry.Utils.sleep();
    await func();
};

Entry.Utils.runAsyncCurry =
    (func, time = 0) =>
    async (...args) => {
        await Entry.Utils.sleep(time);
        await func(...args);
    };

Entry.Utils.asyncAnimationFrame = (func) => {
    let captureTimeout = false;

    const asyncFunc = () => {
        if (!Entry.engine.isState('run')) {
            return;
        }
        if (func instanceof Promise) {
            func().then(() => {
                captureTimeout = requestAnimationFrame(asyncFunc);
            });
        } else if (func instanceof Function) {
            func();
            captureTimeout = requestAnimationFrame(asyncFunc);
        }
    };

    captureTimeout = requestAnimationFrame(asyncFunc);
    return () => {
        cancelAnimationFrame(captureTimeout);
    };
};
