'use strict';

// EntryFunc 의 블록 메뉴 함수 탭(함수 블록, 이름·문자·판단 필드 블록)을 다루는 정적 메서드.
// function.js 가 클래스 정적 메서드와 같은 속성(열거 안 됨)으로 EntryFunc 에 붙인다.

export default {
    initBlock(blockMenu) {
        blockMenu.banClass('functionEdit', true);
        blockMenu.banClass('useLocalVariables', true);
        this.changeFunctionName('');
    },

    registerFunction(func) {
        const workspace = Entry && Entry.getMainWS();
        if (!workspace) {
            return;
        }
        const blockMenu = workspace.getBlockMenu();
        const menuCode = blockMenu.code;

        let index = undefined;
        if (this._fieldLabel) {
            index = menuCode.getThreadIndex(this._fieldLabel.thread);
        }

        this._targetFuncBlock = menuCode.createThread(
            [
                {
                    type: `func_${func.id}`,
                    category: 'func',
                    x: -9999,
                },
            ],
            index
        );
        func.blockMenuBlock = this._targetFuncBlock;
    },

    setupMenuCode() {
        const workspace = Entry.getMainWS();
        if (!workspace) {
            return;
        }
        const blockMenu = workspace.getBlockMenu();
        const menuCode = blockMenu.code;
        const CATEGORY = 'func';
        this._fieldLabel = menuCode
            .createThread([
                {
                    type: 'function_field_label',
                    copyable: false,
                    category: CATEGORY,
                    x: -9999,
                },
            ])
            .getFirstBlock();

        this._fieldString = menuCode
            .createThread([
                {
                    type: 'function_field_string',
                    category: CATEGORY,
                    x: -9999,
                    copyable: false,
                    assemble: false,
                    params: [{ type: this.requestParamBlock('string') }],
                },
            ])
            .getFirstBlock();

        this._fieldBoolean = menuCode
            .createThread([
                {
                    type: 'function_field_boolean',
                    copyable: false,
                    assemble: false,
                    category: CATEGORY,
                    x: -9999,
                    params: [{ type: this.requestParamBlock('boolean') }],
                },
            ])
            .getFirstBlock();

        this.menuCode = menuCode; // TODO Destroy 혹은 cleanProject 같은 로직이 동작했을때 삭제 필요
        blockMenu.align();
    },

    refreshMenuCode() {
        if (!Entry.playground.mainWorkspace) {
            return;
        }
        if (!this.menuCode) {
            this.setupMenuCode();
        }

        this._fieldString.params[0].changeType(this.requestParamBlock('string'));
        this._fieldBoolean.params[0].changeType(this.requestParamBlock('boolean'));
    },

    updateMenu() {
        const workspace = Entry.getMainWS();
        if (!workspace) {
            return;
        }
        const blockMenu = workspace.getBlockMenu();
        if (this.targetFunc) {
            !this.menuCode && this.setupMenuCode();
            blockMenu.banClass('functionInit', true);
            blockMenu.unbanClass('functionEdit', true);
            if (this.targetFunc && this.targetFunc.useLocalVariables) {
                blockMenu.unbanClass('useLocalVariables', true);
            } else {
                blockMenu.banClass('useLocalVariables', true);
            }
            Entry.variableContainer &&
                Entry.variableContainer.updateFuncSettingView(this.targetFunc);
        } else {
            !workspace.isVimMode() && blockMenu.unbanClass('functionInit', true);
            blockMenu.banClass('functionEdit', true);
            blockMenu.banClass('useLocalVariables', true);
        }
        blockMenu.lastSelector === 'func' && blockMenu.align();
    },
};
