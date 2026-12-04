'use strict';

// EntryFunc 의 함수 편집 화면을 열고 닫고, 저장·취소하는 정적 메서드.
// function.js 가 클래스 정적 메서드와 같은 속성(열거 안 됨)으로 EntryFunc 에 붙인다.

import _truncate from 'lodash/truncate';
import _trim from 'lodash/trim';
import _cloneDeep from 'lodash/cloneDeep';

export default {
    changeFunctionName(name) {
        Entry.Mutator.mutate(
            'function_name',
            {
                template: `${Lang.Workspace.func}: ${_trim(
                    _truncate(name, {
                        length: 20,
                    })
                )}`,
            },
            { type: 'noChange', isRestore: undefined }
        );
    },

    edit(func) {
        let funcElement = func;
        if (typeof func === 'string') {
            funcElement = Entry.variableContainer.getFunction(/(func_)?(.*)/.exec(func)[2]);
        }
        if (!funcElement) {
            console.error('no function');
            return;
        }
        this.unbindFuncChangeEvent();
        this.unbindWorkspaceStateChangeEvent();

        this.cancelEdit();

        this.targetFunc = funcElement;
        this.isEdit = true;
        Entry.getMainWS().blockMenu.deleteRendered('variable');
        if (this.initEditView(funcElement.content) === false) {
            this.isEdit = false;
            return;
        } // edit fail
        this.bindFuncChangeEvent(funcElement);
        this.updateMenu();
        requestAnimationFrame(() => {
            const schema = Entry.block[`func_${funcElement.id}`];
            if (schema && schema.paramsBackupEvent) {
                schema.paramsBackupEvent.notify();
            }

            this._backupContent = funcElement.content.stringify();
            this._backupOption = {
                type: funcElement.type,
                useLocalVariables: funcElement.useLocalVariables,
                localVariables: _cloneDeep(funcElement.localVariables),
            };
            Entry.getMainWS().overlayBoard.reDraw();
        });
    },

    initEditView(content) {
        if (this.targetFunc) {
            const defBlock = this.targetFunc.content.getEventMap('funcDef')[0];

            if (defBlock) {
                let outputBlock = defBlock.params[0];
                let functionNmaeTemplate = '';
                let booleanIndex = 0;
                let stringIndex = 0;

                while (outputBlock) {
                    const value = outputBlock.params[0];
                    const valueType = value.type;
                    switch (outputBlock.type) {
                        case 'function_field_label':
                            functionNmaeTemplate = `${functionNmaeTemplate} ${value}`;
                            break;
                        case 'function_field_boolean':
                            booleanIndex++;
                            functionNmaeTemplate += ` <${Lang.Blocks.FUNCTION_logical_variable} ${booleanIndex}>`;
                            break;
                        case 'function_field_string':
                            stringIndex++;
                            functionNmaeTemplate += ` (${Lang.Blocks.FUNCTION_character_variable} ${stringIndex})`;
                            break;
                    }

                    outputBlock = outputBlock.getOutputBlock();
                }
                this.changeFunctionName(functionNmaeTemplate);
            }
        }
        if (!this.menuCode) {
            this.setupMenuCode();
        }
        const workspace = Entry.getMainWS();
        if (workspace.setMode(Entry.Workspace.MODE_OVERLAYBOARD) === false) {
            this.endEdit('cancelEdit');
            return false;
        }
        workspace.changeOverlayBoardCode(content);

        this._workspaceStateEvent = workspace.changeEvent.attach(this, (message = 'cancelEdit') => {
            this.endEdit(message);
            if (workspace.getMode() === Entry.Workspace.MODE_VIMBOARD) {
                workspace.blockMenu.banClass('functionInit');
            }
        });
        content.board.alignThreads();

        return true;
    },

    endEdit(message) {
        this.unbindFuncChangeEvent();
        this.unbindWorkspaceStateChangeEvent();
        const targetFuncId = this.targetFunc.id;

        if (this.targetFunc && this.targetFunc.content) {
            this.targetFunc.content.destroyView();
        }

        switch (message) {
            case 'save':
                this.save();
                break;
            case 'cancelEdit':
                this.cancelEdit();
                break;
        }

        this._backupContent = null;
        this._backupOption = null;

        delete this.targetFunc;
        this.isEdit = false;

        const workspace = Entry.getMainWS();
        const blockMenu = workspace.getBlockMenu();

        blockMenu.deleteRendered('variable');

        const blockSchema = Entry.block[`func_${targetFuncId}`];
        if (blockSchema && blockSchema.destroyParamsBackupEvent) {
            blockSchema.destroyParamsBackupEvent.notify();
        }
        this.updateMenu();
    },

    save() {
        this.targetFunc.generateBlock(true);
        Entry.variableContainer.saveFunction(this.targetFunc);
        this._restoreBoardToVimBoard();
    },

    cancelEdit() {
        if (!this.targetFunc) {
            return;
        }

        if (!this.targetFunc.block) {
            this._targetFuncBlock.destroy();
            delete Entry.variableContainer.functions_[this.targetFunc.id];
            delete Entry.variableContainer.selected;
        } else {
            if (this._backupContent) {
                this.targetFunc.content.load(this._backupContent);
                this.targetFunc.useLocalVariables = this._backupOption.useLocalVariables;
                this.targetFunc.localVariables = this._backupOption.localVariables;
                this.changeType(this.targetFunc, this._backupOption.type);
                this._generateFunctionSchema(this.targetFunc.id);
                this.generateWsBlock(this.targetFunc);
            }
        }
        Entry.variableContainer.updateList();

        this._restoreBoardToVimBoard();
    },

    bindFuncChangeEvent(targetFunc) {
        const selectedTargetFunc = targetFunc ? targetFunc : this.targetFunc;
        if (!this._funcChangeEvent && selectedTargetFunc.content.getEventMap('funcDef')[0].view) {
            this._funcChangeEvent = selectedTargetFunc.content
                .getEventMap('funcDef')[0]
                .view._contents[1].changeEvent.attach(this, this.generateWsBlock);
        }
    },

    unbindFuncChangeEvent() {
        if (!this._funcChangeEvent) {
            return;
        }
        this._funcChangeEvent.destroy();
        delete this._funcChangeEvent;
    },

    unbindWorkspaceStateChangeEvent() {
        const event = this._workspaceStateEvent;
        if (!event) {
            return;
        }

        event.destroy();
        delete this._workspaceStateEvent;
    },

    reset() {
        if (this.isEdit) {
            this.endEdit();
        }
        this.menuCode = undefined;
    },

    /**
     * 이전 워크스페이스 보드 형태가 VIMBOARD 였던 경우면 VIMBOARD 로 돌린다.
     * @private
     */
    _restoreBoardToVimBoard() {
        const ws = Entry.getMainWS();
        if (ws && ws.overlayModefrom === Entry.Workspace.MODE_VIMBOARD) {
            ws.setMode({
                boardType: Entry.Workspace.MODE_VIMBOARD,
                textType: Entry.Vim.TEXT_TYPE_PY,
                runType: Entry.Vim.WORKSPACE_MODE,
            });
            Entry.variableContainer.functionAddButton_.addClass('disable');
        }
    },
};
