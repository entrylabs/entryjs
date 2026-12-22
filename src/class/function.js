import _cloneDeep from 'lodash/cloneDeep';
import _find from 'lodash/find';
import editView from './function/edit_view';
import menuView from './function/menu_view';

/**
 * 지역변수 목록에서 id 가 같은 첫 항목을 찾는다. _.find 와 결과가 같다.
 * 함수 지역변수 읽기·쓰기 블록이 실행될 때마다 부르므로 배열이면 반복문으로 찾는다
 * (_.find 는 predicate 함수를 만들고 항목마다 부른다). 항목이 비어 있으면(undefined·null)
 * _.find 와 같이 .id 를 읽다가 같은 TypeError 가 난다. 배열이 아니면 _.find 를 그대로 쓴다.
 */
function findLocalVariable(localVariables, variableId) {
    if (!Array.isArray(localVariables)) {
        return _find(localVariables, (localVariable) => localVariable.id === variableId);
    }
    for (let i = 0; i < localVariables.length; i++) {
        const localVariable = localVariables[i];
        if (localVariable.id === variableId) {
            return localVariable;
        }
    }
    return undefined;
}

class EntryFunc {
    static isEdit = false;
    static threads = {};

    constructor(func = {}) {
        const {
            type = 'normal',
            id = Entry.generateHash(),
            localVariables = [],
            useLocalVariables = false,
        } = func;
        this.id = id;
        this.type = type;
        this.localVariables = localVariables.map((localVariable) =>
            localVariable.id
                ? localVariable
                : { ...localVariable, id: `${id}_${Entry.generateHash()}` }
        );
        this.useLocalVariables = useLocalVariables;
        let content;
        //inspect empty content
        if (func && func.content && func.content.length > 4) {
            content = func.content;
        }

        let codeType = 'function_create';
        if (type === 'value') {
            codeType = 'function_create_value';
        }
        this.content = content
            ? new Entry.Code(content)
            : new Entry.Code([
                  [
                      {
                          type: codeType,
                          copyable: false,
                          deletable: false,
                          x: 40,
                          y: 40,
                      },
                  ],
              ]);
        this.block = null;
        this.blockMenuBlock = null;
        this.hashMap = {};
        this.paramMap = {};

        EntryFunc._generateFunctionSchema(this.id, type);

        if (func && func.content) {
            const blockMap = this.content._blockMap;
            for (const key in blockMap) {
                EntryFunc.registerParamBlock(blockMap[key].type);
            }
            EntryFunc.generateWsBlock(this);
        }

        EntryFunc.registerFunction(this);

        EntryFunc.updateMenu();
    }

    destroy() {
        this.blockMenuBlock && this.blockMenuBlock.destroy();
    }

    edit() {
        if (EntryFunc.isEdit) {
            return;
        }
        EntryFunc.isEdit = true;
        Entry.getMainWS().blockMenu.deleteRendered('variable');
        if (!EntryFunc.svg) {
            EntryFunc.isEdit = EntryFunc.initEditView();
        } else {
            this.parentView.appendChild(this.svg);
        }
    }

    generateBlock() {
        const generatedInfo = EntryFunc.generateBlock(this);
        this.block = generatedInfo.block;
        this.description = generatedInfo.description;
    }

    defaultLocalVariable(isForce) {
        return {
            id: `${this.id}_${Entry.generateHash()}`,
            name: this.makeLocalVariableName(isForce),
            value: 0,
        };
    }

    setLocalVariableLength(length) {
        if (!this.localVariables) {
            this.localVariables = [];
        }
        if (this.localVariables.length >= length) {
            this.localVariables.splice(length, this.localVariables.length - length);
        } else {
            const max = length - this.localVariables.length;
            for (let i = 0; i < max; i++) {
                this.localVariables.push(this.defaultLocalVariable(true));
            }
        }
        Entry.variableContainer && Entry.variableContainer.updateFuncScrollBar(this);
    }

    appendLocalVariable(value) {
        if (!this.localVariables) {
            this.localVariables = [];
        }
        this.localVariables.push(value);

        Entry.variableContainer && Entry.variableContainer.updateFuncScrollBar(this);
    }

    insertFuncLocalVariable(value, index) {
        if (!this.localVariables) {
            this.localVariables = [];
        }
        this.localVariables.splice(index, 0, value);

        Entry.variableContainer && Entry.variableContainer.updateFuncScrollBar(this);
    }

    removeLocalVariable(idx) {
        if (!Array.isArray(this.localVariables)) {
            return;
        }
        if (this.localVariables.length >= idx) {
            this.localVariables.splice(idx, 1);
        }
        Entry.variableContainer && Entry.variableContainer.updateFuncScrollBar(this);
    }

    removeLastLocalVariable() {
        this.removeLocalVariable(this.localVariables.length - 1);
    }

    toggleFunctionUseLocalVariables() {
        this.useLocalVariables = !this.useLocalVariables;
        Entry.variableContainer && Entry.variableContainer.updateFuncSettingView(this);
        EntryFunc.updateMenu();
    }

    getLocalVariables() {
        return this.localVariables;
    }

    makeLocalVariableName(isForce) {
        let name = Lang.Workspace.local_variable;
        if (this.checkLocalVariableName(name)) {
            name = Entry.getOrderedName(name, this.localVariables, 'name');
            if (!isForce) {
                Entry.toast.warning(
                    Lang.Workspace.local_variable_rename,
                    Lang.Workspace.local_variable_dup
                );
            }
        }

        return name;
    }

    checkLocalVariableName(name) {
        return this.localVariables.some((localVariable) => localVariable.name === name);
    }

    changeNameLocalVariable(name, index) {
        const localVariable = this.localVariables[index];
        localVariable.name = name;
        const { playground } = Entry;
        if (playground) {
            playground.blockMenu.deleteRendered('func');
            playground.reloadPlayground();
        }
    }

    getValue(variableId, localVariables) {
        const localVariable = findLocalVariable(localVariables || this.localVariables, variableId);
        return localVariable?.value || 0;
    }

    setValue(value, variableId, localVariables) {
        const localVariable = findLocalVariable(localVariables || this.localVariables, variableId);
        localVariable.value = value;
    }

    getBlockById(blockId) {
        return this?.content?.findById(blockId);
    }

    getFuncBlockByFuncId(funcId) {
        return this?.content?.findByType(funcId);
    }

    getBlockByParamId(paramId) {
        return this?.content?.findByParamId(paramId);
    }

    static clearThreads() {
        this.threads = {};
    }

    static requestParamBlock(type) {
        let blockPrototype;
        switch (type) {
            case 'string':
                blockPrototype = Entry.block.function_param_string;
                break;
            case 'boolean':
                blockPrototype = Entry.block.function_param_boolean;
                break;
            default:
                return null;
        }

        const blockType = `${type}Param_${Entry.generateHash()}`;
        Entry.block[blockType] = EntryFunc.createParamBlock(blockType, blockPrototype, type);
        return blockType;
    }

    static registerParamBlock(type) {
        if (!type) {
            return;
        }

        let blockPrototype;
        if (type.indexOf('stringParam') > -1) {
            blockPrototype = Entry.block.function_param_string;
        } else if (type.indexOf('booleanParam') > -1) {
            blockPrototype = Entry.block.function_param_boolean;
        }

        //not a function param block
        if (!blockPrototype) {
            return;
        }

        EntryFunc.createParamBlock(type, blockPrototype, type);
    }

    static createParamBlock(type, blockPrototype, originalType) {
        const originalTypeFullName = /string/gi.test(originalType)
            ? 'function_param_string'
            : 'function_param_boolean';
        let BlockSchema = function () {};
        BlockSchema.prototype = blockPrototype;
        BlockSchema = new BlockSchema();
        BlockSchema.changeEvent = new Entry.Event();
        BlockSchema.template = Lang.template[originalTypeFullName];
        BlockSchema.fontColor = blockPrototype.fontColor || '#FFF';

        Entry.block[type] = BlockSchema;
        return BlockSchema;
    }

    static generateBlock(func) {
        const blockSchema = Entry.block[`func_${func.id}`];
        const block = {
            template: blockSchema.template,
            params: blockSchema.params,
        };

        const reg = /(%\d)/im;
        const templateParams = blockSchema.template.split(reg);
        let description = '';
        let booleanIndex = 0;
        let stringIndex = 0;
        for (const i in templateParams) {
            const templateChunk = templateParams[i];
            if (reg.test(templateChunk)) {
                const paramIndex = Number(templateChunk.split('%')[1]) - 1;
                const param = blockSchema.params[paramIndex];
                if (param.accept === 'boolean') {
                    description +=
                        Lang.template.function_param_boolean + (booleanIndex ? booleanIndex : '');
                    booleanIndex++;
                } else if (param.type !== 'Indicator') {
                    description +=
                        Lang.template.function_param_string + (stringIndex ? stringIndex : '');
                    stringIndex++;
                }
            } else {
                description += templateChunk;
            }
        }

        return { block, description };
    }

    static generateWsBlock(target, isRestore) {
        this.unbindFuncChangeEvent();
        const targetFunc = target ? target : this.targetFunc;
        const defBlock = targetFunc.content.getEventMap('funcDef')[0];

        if (!defBlock) {
            return;
        }

        let outputBlock = defBlock.params[0];
        let booleanIndex = 0;
        let stringIndex = 0;
        const schemaParams = [];
        let schemaTemplate = '';
        let functionNmaeTemplate = '';
        const hashMap = targetFunc.hashMap;
        const paramMap = targetFunc.paramMap;
        const blockIds = [];

        while (outputBlock) {
            const value = outputBlock.params[0];
            const valueType = value.type;
            switch (outputBlock.type) {
                case 'function_field_label':
                    schemaTemplate = `${schemaTemplate} ${value}`;
                    functionNmaeTemplate = `${functionNmaeTemplate} ${value}`;
                    break;
                case 'function_field_boolean':
                    Entry.Mutator.mutate(valueType, {
                        template: `${Lang.Blocks.FUNCTION_logical_variable} ${booleanIndex + 1}`,
                    });
                    hashMap[valueType] = false;
                    paramMap[valueType] = booleanIndex + stringIndex;
                    booleanIndex++;
                    schemaParams.push({
                        type: 'Block',
                        accept: 'boolean',
                    });
                    schemaTemplate += ` %${booleanIndex + stringIndex}`;

                    functionNmaeTemplate += ` <${Lang.Blocks.FUNCTION_logical_variable} ${booleanIndex}>`;

                    blockIds.push(outputBlock.id);
                    break;
                case 'function_field_string':
                    Entry.Mutator.mutate(valueType, {
                        template: `${Lang.Blocks.FUNCTION_character_variable} ${stringIndex + 1}`,
                    });
                    hashMap[valueType] = false;
                    paramMap[valueType] = booleanIndex + stringIndex;
                    stringIndex++;
                    schemaTemplate += ` %${booleanIndex + stringIndex}`;

                    functionNmaeTemplate += ` (${Lang.Blocks.FUNCTION_character_variable} ${stringIndex})`;

                    schemaParams.push({
                        type: 'Block',
                        accept: 'string',
                    });
                    blockIds.push(outputBlock.id);
                    break;
            }
            outputBlock = outputBlock.getOutputBlock();
        }

        this.changeFunctionName(functionNmaeTemplate);

        if (targetFunc.type !== 'value') {
            schemaTemplate += ` %${booleanIndex + stringIndex + 1}`;
            schemaParams.push({
                type: 'Indicator',
                img: 'block_icon/func_icon.svg',
                size: 12,
            });
        }

        const funcName = `func_${targetFunc.id}`;
        const block = Entry.block[funcName];

        const originParams = block.params.slice(0, block.params.length - 1);
        const newParams = schemaParams.slice(0, schemaParams.length - 1);
        const originParamsLength = originParams.length;
        const newParamsLength = newParams.length;

        let changeData = {};

        if (newParamsLength > originParamsLength) {
            const outputBlockIds = targetFunc.outputBlockIds;
            if (outputBlockIds) {
                let startPos = 0;
                while (outputBlockIds[startPos] === blockIds[startPos]) {
                    if (!outputBlockIds[startPos]) {
                        break;
                    }

                    startPos++;
                }

                let endPos = 0;
                while (
                    outputBlockIds[outputBlockIds.length - endPos - 1] ===
                    blockIds[blockIds.length - endPos - 1]
                ) {
                    if (!outputBlockIds[outputBlockIds.length - endPos - 1]) {
                        break;
                    }
                    endPos++;
                }

                endPos = blockIds.length - endPos - 1;
                changeData = {
                    type: 'insert',
                    startPos,
                    endPos,
                };
            }
        } else if (newParamsLength < originParamsLength) {
            changeData = {
                type: 'cut',
                pos: newParamsLength,
            };
        } else {
            changeData = { type: 'noChange' };
        }

        changeData.isRestore = isRestore;

        targetFunc.outputBlockIds = blockIds;

        Entry.Mutator.mutate(
            funcName,
            {
                params: schemaParams,
                template: schemaTemplate,
            },
            changeData
        );

        for (const key in hashMap) {
            const state = hashMap[key];
            if (state) {
                const text = /string/.test(key)
                    ? Lang.Blocks.FUNCTION_character_variable
                    : Lang.Blocks.FUNCTION_logical_variable;

                Entry.Mutator.mutate(key, { template: text });
            } else {
                hashMap[key] = true;
            }
        }

        this.bindFuncChangeEvent(targetFunc);
    }

    static changeType(func, type = 'normal') {
        func.destroy();
        func.type = type;
        delete func.block;
        delete func.blockMenuBlock;
        EntryFunc._generateFunctionSchema(func.id, type, true);

        const tempContent = func.content.toJSON();

        if (func && func.content) {
            const blockMap = func.content._blockMap;
            for (const key in blockMap) {
                EntryFunc.registerParamBlock(blockMap[key].type);
            }
        }

        const blockType = type === 'normal' ? 'function_create' : 'function_create_value';
        let block;
        func.content.getThreads().some((thread, idx) => {
            const target = thread.getFirstBlock();
            if (
                target instanceof Entry.Block &&
                ['function_create_value', 'function_create'].includes(target?.type)
            ) {
                tempContent[idx][0].type = blockType;
                block = target;
                return true;
            }
        });

        block.changeType(blockType);
        func.content = new Entry.Code(tempContent);

        const workspace = Entry.getMainWS();
        workspace.changeOverlayBoardCode(func.content);
        func.block = block;
        Entry.variableContainer.updateList();
        EntryFunc.registerFunction(func);
        EntryFunc.generateWsBlock(func, true);
        EntryFunc.updateMenu();

        // reDrawVariableContainer()

        // b = Entry.variableContainer.getFunction(/(func_)?(.*)/.exec('0q91')[2]);
        // Entry.Func.changeType(b, 'value')
    }

    static _generateFunctionSchema(functionId, type = 'normal', isUpdate) {
        const prefixedFunctionId = `func_${functionId}`;
        if (!isUpdate && Entry.block[prefixedFunctionId]) {
            return;
        }
        let BlockSchema = function () {};
        BlockSchema.prototype = Entry.block.function_general;

        if (type === 'value') {
            BlockSchema.prototype = Entry.block.function_value;
        }

        BlockSchema = new BlockSchema();
        BlockSchema.changeEvent = new Entry.Event();
        BlockSchema.template = Lang.template.function_general;

        if (type === 'value') {
            BlockSchema.template = Lang.template.function_value;
        }

        Entry.block[prefixedFunctionId] = BlockSchema;
    }

    takeSnapshot() {
        this.snapshot_ = {
            localVariables: _cloneDeep(this.localVariables),
        };
    }

    loadSnapshot() {
        if (!this.snapshot_) {
            return;
        }
        const { localVariables } = this.snapshot_;
        this.localVariables = localVariables;
        delete this.snapshot_;
    }
}

// 함수 편집 화면과 블록 메뉴를 다루는 정적 메서드는 function/ 에 나눠 두었다.
// 클래스 정적 메서드처럼 열거되지 않게 붙인다.
[editView, menuView].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(EntryFunc, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});

Entry.Func = EntryFunc;

export default EntryFunc;
