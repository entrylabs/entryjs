'use strict';

// 블록·오브젝트 추가와 블록 목록 조회, 블록 사용 제한

import DataTable from '../../class/DataTable';
import { Scheduler } from '../scheduler';
import _intersection from 'lodash/intersection';

function handleOptionalBlocksActive(item) {
    const { expansionBlocks = [], aiUtilizeBlocks = [] } = item;
    if (expansionBlocks.length > 0) {
        Entry.expansion.addExpansionBlocks(expansionBlocks);
    }
    if (aiUtilizeBlocks.length > 0) {
        Entry.aiUtilize.addAIUtilizeBlocks(aiUtilizeBlocks);
    }
}

Entry.Utils.addNewBlock = function (item) {
    const {
        functions,
        messages,
        variables,
        learning = {},
        tables = [],
        expansionBlocks = [],
        aiUtilizeBlocks = [],
    } = item;
    if (!JSON.parse(item.script)) {
        return;
    }

    if (
        Entry.getMainWS().mode === Entry.Workspace.MODE_VIMBOARD &&
        (!Entry.TextCodingUtil.canUsePythonVariables(variables) ||
            !Entry.TextCodingUtil.canUsePythonFunctions(functions))
    ) {
        return Entry.modal.alert(Lang.Menus.object_import_syntax_error);
    }

    const objectIdMap = {};
    variables.forEach((variable) => {
        const { object } = variable;
        if (object) {
            variable.object = _.get(Entry, ['container', 'selectedObject', 'id'], '');
        }
    });
    // 작품에 같은 id 가 있는데 내용이 다르면 새 id 로 바꾼다. item.script 의 참조도 함께 바뀐다.
    Entry.variableContainer.resolveImportConflicts(item);
    const parseScript = JSON.parse(item.script);
    DataTable.setTables(tables);
    if (!Entry.options.aiUtilizeDisable) {
        Entry.aiLearning.load(learning);
    }
    handleOptionalBlocksActive(item);

    Entry.variableContainer.appendMessages(messages);
    Entry.variableContainer.appendVariables(variables);
    Entry.variableContainer.appendFunctions(functions);
    if (!Entry.container || !Entry.container.isSceneObjectsExist()) {
        if (Entry.toast && !(this.objectAlert && Entry.toast.isOpen(this.objectAlert))) {
            this.objectAlert = Entry.toast.alert(
                Lang.Workspace.add_object_alert,
                Lang.Workspace.add_object_alert_msg
            );
        }
        return;
    }
    Entry.do(
        'addThread',
        parseScript.map((block) => {
            block.id = Entry.generateHash();
            return block;
        })
    );
};

Entry.Utils.addNewObject = function (sprite) {
    if (sprite) {
        const {
            objects,
            functions,
            messages,
            variables,
            tables = [],
            expansionBlocks = [],
            aiUtilizeBlocks = [],
        } = sprite;

        if (
            Entry.getMainWS().mode === Entry.Workspace.MODE_VIMBOARD &&
            (!Entry.TextCodingUtil.canUsePythonVariables(variables) ||
                !Entry.TextCodingUtil.canUsePythonFunctions(functions))
        ) {
            return Entry.modal.alert(Lang.Menus.object_import_syntax_error);
        }
        const objectIdMap = {};
        DataTable.setTables(tables);
        handleOptionalBlocksActive(sprite);
        variables.forEach((variable) => {
            const { object } = variable;
            if (object) {
                const id = variable.id;
                const idMap = objectIdMap[object];
                variable.id = Entry.generateHash();
                if (!idMap) {
                    variable.object = Entry.generateHash();
                    objectIdMap[object] = {
                        objectId: variable.object,
                        variableOriginId: [id],
                        variableId: [variable.id],
                    };
                } else {
                    variable.object = idMap.objectId;
                    idMap.variableOriginId.push(id);
                    idMap.variableId.push(variable.id);
                }
            }
        });
        // 작품에 같은 id 가 있는데 내용이 다르면 새 id 로 바꾼다. objects[].script 의 참조도 함께 바뀐다.
        Entry.variableContainer.resolveImportConflicts(sprite);
        Entry.variableContainer.appendMessages(messages);
        Entry.variableContainer.appendVariables(variables);
        Entry.variableContainer.appendFunctions(functions);

        objects.forEach((object) => {
            const idMap = objectIdMap[object.id];
            if (idMap) {
                let script = object.script;
                idMap.variableOriginId.forEach((id, idx) => {
                    const regex = new RegExp(id, 'gi');
                    script = script.replace(regex, idMap.variableId[idx]);
                });
                object.script = script;
                object.id = idMap.objectId;
            } else if (Entry.container.getObject(object.id)) {
                object.id = Entry.generateHash();
            }
            if (!object.objectType) {
                object.objectType = 'sprite';
            }
            Entry.container.addObject(object, 0);
        });
    }
};

Entry.Utils.getBlockCategory = (function () {
    const map = {};
    let allBlocks;
    return function (blockType) {
        if (!blockType) {
            return;
        }

        if (map[blockType]) {
            return map[blockType];
        }

        if (!allBlocks) {
            allBlocks = EntryStatic.getAllBlocks();
        }

        for (let i = 0; i < allBlocks.length; i++) {
            const data = allBlocks[i];
            const category = data.category;
            if (data.blocks.indexOf(blockType) > -1) {
                map[blockType] = category;
                return category;
            }
        }
    };
})();

Entry.Utils.getUniqObjectsBlocks = function (objects) {
    const _typePicker = _.partial(_.result, _, 'type');

    return _.chain(objects || Entry.container.objects_)
        .map(({ script }) => {
            if (!(script instanceof Entry.Code)) {
                script = new Entry.Code(script);
            }
            return script.getBlockList().map(_typePicker);
        })
        .flatten()
        .uniq()
        .value();
};

Entry.Utils.getObjectsBlocks = function (objects) {
    const _typePicker = _.partial(_.result, _, 'type');
    return _.chain(objects || Entry.container.objects_)
        .map(({ script }) => {
            if (!(script instanceof Entry.Code)) {
                script = new Entry.Code(script);
            }
            return script.getBlockList(true).map(_typePicker);
        })
        .flatten()
        .value();
};

const scheduler = new Scheduler();

Entry.Utils.getObjectsBlocksBySceneId = _.memoize((sceneId) => {
    if (!sceneId) {
        return [];
    }
    const _typePicker = _.partial(_.result, _, 'type');
    const job = new Promise((resolve) => {
        scheduler.run(function* () {
            const result = [];
            const codes = Entry.container.objects_;
            for (const code of codes) {
                if (code?.scene?.id !== sceneId) {
                    continue;
                }
                let script = code.script;
                if (!(script instanceof Entry.Code)) {
                    script = new Entry.Code(script);
                }
                result.push(script.getBlockListForEventThread(true).map(_typePicker));
                yield;
            }
            resolve(_.flatten(result));
        });
    });
    return job;
});

Entry.Utils.getObjectsBlocksForEventThread = _.memoize((object) => {
    const nowScheduler = new Scheduler();
    const _typePicker = _.partial(_.result, _, 'type');
    const job = new Promise((resolve) => {
        nowScheduler.run(function* () {
            const result = [];
            try {
                let codes;
                if (object) {
                    codes = [object];
                } else {
                    codes = Entry.container.objects_;
                }
                for (const code of codes) {
                    let script = code.script;
                    if (!(script instanceof Entry.Code)) {
                        script = new Entry.Code(script);
                    }
                    result.push(script.getBlockListForEventThread(true).map(_typePicker));
                    yield;
                }
                resolve(_.flatten(result));
            } catch (e) {
                console.warn('blockCount : ', e);
                resolve(_.flatten(result));
            }
        });
    });
    return job;
});

Entry.Utils.clearObjectsBlocksForEventThread = () => {
    Entry.Utils.getObjectsBlocksForEventThread.cache = new _.memoize.Cache();
    Entry.Utils.getObjectsBlocksBySceneId.cache = new _.memoize.Cache();
};

Entry.Utils.makeCategoryDataByBlocks = function (blockArr) {
    if (!blockArr) {
        return;
    }
    const that = this;

    const data = EntryStatic.getAllBlocks();
    const categoryIndexMap = {};
    for (let i = 0; i < data.length; i++) {
        const datum = data[i];
        datum.blocks = [];
        categoryIndexMap[datum.category] = i;
    }

    blockArr.forEach((b) => {
        const category = that.getBlockCategory(b);
        const index = categoryIndexMap[category];
        if (index === undefined) {
            return;
        }
        data[index].blocks.push(b);
    });

    const allBlocks = EntryStatic.getAllBlocks();
    return allBlocks
        .map((block) => {
            const { category, blocks } = block;
            if (category === 'func') {
                return { blocks: [] };
            }
            return {
                category,
                blocks: _intersection(blockArr, blocks),
            };
        })
        .filter(({ blocks }) => blocks.length);
};

Entry.Utils.restrictAction = function (exceptions = [], callback, noDispose) {
    const that = this;
    exceptions = exceptions.map(_.head);

    const handler = function (e) {
        e = e || window.event;
        const target = e.target || e.srcElement;
        if (!that.isRightButton(e)) {
            for (let i = 0; i < exceptions.length; i++) {
                const exception = exceptions[i];
                if (exception === target || $.contains(exception, target)) {
                    if (!noDispose) {
                        callback(e);
                    } else {
                        target.focus && target.focus();
                    }
                    return;
                }
            }
        }

        if (!e.preventDefault) {
            //IE quirks
            e.returnValue = false;
            e.cancelBubble = true;
        }
        e.preventDefault();
        e.stopPropagation();
    };

    this._restrictHandler = handler;

    const entryDom = Entry.getDom();
    Entry.Utils.disableContextmenu(entryDom);
    if (entryDom.addEventListener) {
        entryDom.addEventListener('click', handler, true);
        entryDom.addEventListener('mousedown', handler, true);
        entryDom.addEventListener('mouseup', handler, true);
        entryDom.addEventListener('touchstart', handler, true);
    } else {
        entryDom.attachEvent('onclick', handler);
        entryDom.attachEvent('onmousedown', handler);
        entryDom.attachEvent('onmouseup', handler);
        entryDom.attachEvent('ontouchstart', handler);
    }
};

Entry.Utils.allowAction = function () {
    const entryDom = Entry.getDom();
    Entry.Utils.enableContextmenu(entryDom);
    if (this._restrictHandler) {
        if (entryDom.addEventListener) {
            entryDom.removeEventListener('click', this._restrictHandler, true);
            entryDom.removeEventListener('mousedown', this._restrictHandler, true);
            entryDom.removeEventListener('mouseup', this._restrictHandler, true);
            entryDom.removeEventListener('touchstart', this._restrictHandler, true);
        } else {
            entryDom.detachEvent('onclick', this._restrictHandler);
            entryDom.detachEvent('onmousedown', this._restrictHandler);
            entryDom.detachEvent('onmouseup', this._restrictHandler);
            entryDom.detachEvent('ontouchstart', this._restrictHandler);
        }
        delete this._restrictHandler;
    }
};

Entry.Utils.glideBlock = function (svgGroup, x, y, callback) {
    const rect = svgGroup.getBoundingClientRect();
    const svgDom = Entry.Dom(
        $(
            '<svg id="globalSvg" width="10" height="10"' +
                'version="1.1" xmlns="http://www.w3.org/2000/svg"></svg>'
        ),
        { parent: $(document.body) }
    );
    svgGroup = $(svgGroup.cloneNode(true));
    svgGroup.attr({ transform: 'translate(8,0)' });
    svgDom.append(svgGroup);
    svgDom.css({
        top: rect.top,
        left: rect.left,
    });
    svgDom.velocity(
        {
            top: y,
            left: x - 8,
        },
        {
            duration: 1200,
            complete() {
                setTimeout(() => {
                    svgDom.remove();
                    callback();
                }, 500);
            },
            easing: 'ease-in-out',
        }
    );
};

//helper function for development and debug
Entry.Utils.getAllObjectsBlockList = function () {
    return Entry.container.objects_.reduce(
        (prev, { script }) => prev.concat(script.getBlockList()),
        []
    );
};

Entry.Utils.bindBlockViewHoverEvent = function (board, dom) {
    if (Entry.isMobile()) {
        return;
    }

    dom.on('mouseenter mouseleave', 'path', function ({ type }) {
        if (this.getAttribute('class') !== 'blockPath') {
            return;
        }
        const block = board.code.findById(this.getAttribute('blockId'));
        if (!block) {
            return;
        }
        const blockView = block.view;

        if (!blockView._mouseEnable) {
            return;
        }

        blockView.setHoverBlockView({
            that: blockView,
            blockView: type === 'mouseenter' ? blockView : undefined,
        });
    });
};

Entry.Utils.bindBlockExecuteFocusEvents = function () {
    Entry.addEventListener('blockExecute', (view) => {
        if (!view) {
            return;
        }
        this.focusBlockView(view.getBoard(), view);
    });

    Entry.addEventListener('blockExecuteEnd', this.focusBlockView);
};

Entry.Utils.focusBlockView = (() => {
    let _last;

    function _getAllElem(elem) {
        return $(elem).find('*:not(g)');
    }

    return (board, blockView) => {
        const { svgGroup, suffix } = board || Entry.getMainWS().board || {};

        if (!svgGroup || !suffix || (_last && _last === blockView)) {
            return;
        }

        if (blockView) {
            //darken all
            _getAllElem(svgGroup).attr('filter', `url(#entryBlockDarkenFilter_${suffix})`);

            //brighten only block
            const { _path, contentSvgGroup } = blockView;
            $(_path).removeAttr('filter');
            $(contentSvgGroup).find('*:not(g)').removeAttr('filter');
        } else {
            //brighten all
            _getAllElem(svgGroup).removeAttr('filter');
        }

        _last = blockView;
    };
})();

Entry.Utils.removeBlockByType = function (blockType, callback) {
    const objects = Entry.container.getAllObjects();
    objects.forEach(({ id, script }) => {
        Entry.do('selectObject', id).isPass(true);
        script.getBlockList(false, blockType).forEach((b, index) => {
            Entry.do('destroyBlock', b).isPass(true);
        });
    });
    Entry.variableContainer.removeBlocksInFunctionByType(blockType);

    if (callback) {
        callback();
    }
};

Entry.Utils.removeBlockByType2 = function (blockType, callback) {
    Entry.variableContainer.removeBlocksInFunctionByType(blockType);
    const objects = Entry.container.getAllObjects();
    objects.forEach(({ id, script }) => {
        script.getBlockList(false, blockType).forEach((block, index) => {
            block.destroy();
        });
    });

    if (callback) {
        callback();
    }
};

Entry.Utils.removeBlockByTypeAsync = async (blockType, callback) => {
    Entry.dispatchEvent('removeFunctionsStart');
    await Entry.variableContainer.removeBlocksInFunctionByTypeAsync(blockType);
    const objects = Entry.container.getAllObjects();
    await Promise.all(
        objects.map(async ({ script }) => {
            await Promise.all(
                script.getBlockList(false, blockType).map(
                    Entry.Utils.runAsyncCurry(async (block) => {
                        block.destroy();
                    })
                )
            );
        })
    );
    Entry.dispatchEvent('removeFunctionsEnd');
    if (callback) {
        callback();
    }
};

Entry.Utils.isUsedBlockType = function (blockType) {
    const objects = Entry.container.getAllObjects();
    const usedInObject = objects.some(
        ({ script }) => !!script.getBlockList(false, blockType).length
    );
    if (usedInObject) {
        return true;
    }
    return Entry.variableContainer.isUsedBlockTypeInFunction(blockType);
};

Entry.Utils.doCodeChange = () => {
    if (Entry.codeChangedEvent) {
        Entry.Utils.clearObjectsBlocksForEventThread();
        Entry.codeChangedEvent.notify();
    }
};
