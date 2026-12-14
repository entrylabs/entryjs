// VariableContainer 의 함수를 설정·만들기·저장·삭제하고 함수 안 블록을 찾는 메서드.
// variable_container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import _find from 'lodash/find';
import EntryFunc from '../function';
import { resolveImportConflicts } from '../../util/importConflict';

const functions = {
    isUsedFunction(func) {
        if ([...this._functionRefs].some((item) => item.block.data.type === `func_${func.id}`)) {
            return true;
        } else if (
            Object.keys(this.functions_).some((key) => {
                const item = this.functions_[key]?.content.findByType(`func_${func.id}`);
                return Boolean(item);
            })
        ) {
            return true;
        }

        return false;
    },

    /**
     * @param {!Array.<function model>} variables
     */
    setFunctions(functions = []) {
        functions.forEach((func) => {
            func = new EntryFunc(func);
            func.generateBlock();
            this.functions_[func.id] = func;
        });
    },

    /**
     * @param {!Array.<function model>} variables
     */
    appendFunctions(functions = []) {
        for (const i in functions) {
            const func = functions[i];
            if (!func.id) {
                func.id = Entry.generateHash();
            } else if (`${func.id}` in this.functions_) {
                continue;
            }
            const parseFunc = new EntryFunc(func);
            this.changeFunctionName(parseFunc);
            parseFunc.generateBlock();
            this.functions_[parseFunc.id] = parseFunc;
        }
    },

    /**
     * 보관함·오브젝트 파일에서 가져오는 함수·변수·신호의 id 가 작품에 이미 있을 때,
     * 내용이 같으면 그대로 두고 다르면 새 id 로 바꾼다. item 을 직접 고친다.
     * append* 를 부르기 전에 불러야 한다.
     * @param {{ script?: string, objects?: object[], functions?: object[], variables?: object[], messages?: object[] }} item
     */
    resolveImportConflicts(item) {
        const functions = Object.keys(this.functions_).reduce((acc, id) => {
            const func = this.functions_[id];
            acc[id] = {
                type: func.type,
                content: func.content.toJSON(),
                localVariables: func.localVariables,
                useLocalVariables: func.useLocalVariables,
            };
            return acc;
        }, {});
        const variables = [...this.variables_, ...this.lists_].reduce((acc, variable) => {
            acc[variable.id_] = variable.toJSON();
            return acc;
        }, {});
        const messages = this.messages_.reduce((acc, message) => {
            acc[message.id] = message;
            return acc;
        }, {});
        // 지운 함수의 블록 모양 정보(Entry.block['func_<id>'])는 되돌리기 때문에 남아 있다.
        // 같은 id 로 다른 함수를 들여오면 옛 모양이 쓰이므로, 그 id 는 피한다.
        const reservedFunctionIds = Object.keys(Entry.block)
            .filter((type) => type.indexOf('func_') === 0)
            .map((type) => type.substr(5))
            .filter((id) => !functions[id]);

        return resolveImportConflicts(item, {
            functions,
            variables,
            messages,
            reservedFunctionIds,
            variableBlocks: EntryStatic.variableBlockList || [],
            messageBlocks: EntryStatic.messageBlockList || [],
            generateId: () => Entry.generateHash(),
        });
    },

    changeFunctionName(func) {
        const params = func.content.getEventMap('funcDef')[0].params[0].data.params;
        const funcParamInfo = this.getFunctionParamInfo(params);
        const funcParamName = this.getFunctionParamName(funcParamInfo);
        const funcKeys = Object.keys(this.functions_);
        const funcsParamNames = funcKeys.map((key) => {
            const func = this.functions_[key];
            const params = func.content.getEventMap('funcDef')[0].params[0].data.params;
            const info = this.getFunctionParamInfo(params);
            return {
                name: this.getFunctionParamName(info),
            };
        });

        const isDuplecate = funcsParamNames.some(({ name }) => funcParamName === name);

        if (isDuplecate) {
            const orderedNumber = Entry.getOrderedNameNumber(
                funcParamName,
                funcsParamNames,
                'name'
            );
            for (let i = funcParamInfo.length - 1; ; i--) {
                const info = funcParamInfo[i];
                if (info.type === 'string') {
                    info.parent[0] += orderedNumber;
                    break;
                }
            }

            EntryFunc.generateWsBlock(func);
        }
    },

    getFunctionParamName(info) {
        return info.reduce((acc, { name }) => (acc += name), '');
    },

    getFunctionParamInfo(parentParams) {
        const info = [];
        parentParams.forEach((param, index) => {
            if (typeof param === 'string') {
                info[index] = {
                    name: param,
                    type: 'string',
                    parent: parentParams,
                };
            } else if (param instanceof Entry.Block) {
                const { data = {} } = param;
                const { params = [], type } = data;

                if (type.indexOf('stringParam') === 0 || type.indexOf('booleanParam') === 0) {
                    const name = type.slice(0, -5);
                    info[index] = {
                        name,
                        type: name,
                        parent: parentParams,
                    };
                } else {
                    const childParamInfo = this.getFunctionParamInfo(params);
                    childParamInfo.forEach((childInfo, childIndex) => {
                        info[childIndex + index] = childInfo;
                    });
                }
            }
        });
        return info;
    },

    /**
     * get func
     * @return {EntryFunc}
     */
    getFunction(funcId) {
        return this.functions_[funcId];
    },

    /**
     * Create function
     */
    createFunction(data) {
        if (EntryFunc.isEdit) {
            Entry.modal.alert(
                Lang.Msgs.warning_function_aleady_being_edited,
                Lang.Workspace.function_create
            );
            return;
        }
        EntryFunc.edit(new EntryFunc(data));
        EntryFunc.save();
        this.select(EntryFunc.targetFunc);
    },

    removeBlocksInFunctionByType(blockType) {
        Object.values(this.functions_).forEach((func) => {
            Entry.do('funcEditStart', func.id).isPass(true);
            func.content.getBlockList(false, blockType).forEach((b, index) => {
                Entry.do('destroyBlock', b).isPass(true);
            });
            Entry.do('funcEditEnd', 'save').isPass(true);
        });
    },

    removeBlocksInFunctionByType2(blockType) {
        Object.values(this.functions_).forEach((func) => {
            func.content.getBlockList(false, blockType).forEach((block, index) => {
                block.destroy();
            });
        });
    },

    async removeBlocksInFunctionByTypeAsync(blockType) {
        await Promise.all(
            Object.values(this.functions_).map(async (func) => {
                await Promise.all(
                    func.content.getBlockList(false, blockType).map(
                        Entry.Utils.runAsyncCurry((block) => {
                            block.destroy();
                        })
                    )
                );
            })
        );
    },

    isUsedBlockTypeInFunction(blockType) {
        return Object.values(this.functions_).some(
            (func) => func.content.getBlockList(false, blockType).length
        );
    },

    /**
     * Remove variable
     * @param {Entry.Variable} variable
     */
    removeFunction({ id: functionId }) {
        const functions = this.functions_;
        functions[functionId].destroy();
        delete functions[functionId];
        const functionType = `func_${functionId}`;

        Entry.container.removeFuncBlocks(functionType);
        for (const id in functions) {
            functions[id].content.removeBlocksByType(functionType);
        }
        this.updateList();
    },

    removeNotPythonSupportedFunction() {
        const functions = this.functions_;
        Object.values(functions).forEach((func) => {
            const isNotPythonSupport = func.useLocalVariables || func.type === 'value';
            if (isNotPythonSupport) {
                const functionId = func.id;
                func.destroy();
                delete functions[functionId];
                const functionType = `func_${functionId}`;
                Entry.container.removeFuncBlocks(functionType);
                for (const id in functions) {
                    functions[id].content.removeBlocksByType(functionType);
                }
            }
        });
        this.updateList();
    },

    /**
     * Save variable
     * @param {EntryFunc} func
     */
    saveFunction(func) {
        this.hasBlockInFunction.cache.clear();
        this.hasParamBlockInFunction.cache.clear();
        this.hasFuncBlockInFunction.cache.clear();
        /* add to function list when not exist */
        const ws = Entry.getMainWS();

        if (ws && ws.overlayModefrom == Entry.Workspace.MODE_VIMBOARD) {
            if (func && func.description) {
                const funcName = func.description.substring(1, func.description.length - 1);
                const alertMsg = Entry.TextCodingUtil.validateNameIncludeSpace(
                    funcName,
                    'function'
                );
                if (alertMsg) {
                    Entry.modal.alert(alertMsg);
                    EntryFunc.cancelEdit();
                    return;
                }
            }
        }

        if (!this.functions_[func.id]) {
            this.functions_[func.id] = func;
            this.createFunctionView(func);
        }
        if (func.listElement) {
            func.listElement.nameField.textContent = func.description;
        }

        this.updateList();
    },

    async destroyFunction(func) {
        if (EntryFunc.targetFunc) {
            Entry.do('funcEditEnd', 'cancel');
        }
        const currentObjectId = Entry.playground.object.id;
        Entry.do('selectObject', currentObjectId);
        const functionType = `func_${func.id}`;
        await Entry.Utils.removeBlockByTypeAsync(functionType);
        Entry.do('funcRemove', func).isPass(true);
        Entry.do('selectObject', currentObjectId).isPass(true);
    },

    mapFunc(mapFunction, param) {
        Object.values(this.functions_).forEach(_.partial(mapFunction, _, param));
    },

    getFunctionByBlockId(blockId) {
        return _find(this.functions_, (func) => func.getBlockById(blockId));
    },
};

export default functions;
