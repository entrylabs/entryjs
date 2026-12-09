'use strict';

// 프로젝트 불러오기·내보내기·초기화와 인터페이스 상태, 활동 기록

import DataTable from '../../class/DataTable';
import { GEHelper } from '../../graphicEngine/GEHelper';
import entryModuleLoader from '../../class/entryModuleLoader';

// 실행 중에 만들어지는 함수 블록과 함수 매개변수 블록. 프로젝트를 읽기 전에는 정의가 없다.
const RUNTIME_BLOCK_TYPE_PATTERN = /^(func_|stringParam_|booleanParam_)/;

function parseBlockCode(code) {
    if (typeof code !== 'string') {
        return code;
    }
    try {
        return JSON.parse(code);
    } catch (e) {
        // 깨진 코드는 아래 loadProject 에서 기존과 같이 처리된다.
        return null;
    }
}

function collectBlockTypes(node, types) {
    if (!node || typeof node !== 'object') {
        return;
    }
    if (Array.isArray(node)) {
        node.forEach((child) => collectBlockTypes(child, types));
        return;
    }
    if (typeof node.type === 'string') {
        types.add(node.type);
    }
    collectBlockTypes(node.params, types);
    collectBlockTypes(node.statements, types);
}

/**
 * 프로젝트를 읽기 전에 하드웨어 블록 청크가 필요한지 판단한다.
 * 아직 정의가 없는 블록이 있거나 하드웨어 Lite 블록을 쓰면 필요하다고 본다.
 * 정의가 없는 블록이 하드웨어 블록이 아니어도 청크를 한 번 더 받을 뿐 결과는 같다.
 * @param {Object} project
 * @return {boolean}
 */
Entry.Utils.needsHardwareModules = function (project) {
    if (!project) {
        return false;
    }
    if (project.hardwareLiteBlocks && project.hardwareLiteBlocks.length > 0) {
        return true;
    }
    const types = new Set();
    (project.objects || []).forEach(({ script }) =>
        collectBlockTypes(parseBlockCode(script), types)
    );
    (project.functions || []).forEach(({ content }) =>
        collectBlockTypes(parseBlockCode(content), types)
    );
    for (const type of types) {
        if (!Entry.block[type] && !RUNTIME_BLOCK_TYPE_PATTERN.test(type)) {
            return true;
        }
    }
    return false;
};

/**
 * Load project
 * 하드웨어 블록을 쓰는 프로젝트이고 하드웨어 블록 청크가 아직 없으면, 청크를 받은 뒤 읽고
 * 그 결과로 끝나는 Promise 를 돌려준다. 그 밖에는 지금처럼 바로 읽고 project 를 돌려준다.
 * 호스트는 `await Entry.loadProject(project)` 로 두 경우를 똑같이 다룰 수 있다.
 * @param {*} project
 */
// loadProject 나 clearProject 가 불릴 때마다 올린다. 청크를 기다리던 loadProject 는 그 사이
// 이 값이 바뀌었으면 더 새로운 요청이 있었다는 뜻이므로 프로젝트를 읽지 않는다.
let projectRequestId = 0;

Entry.loadProject = function (project) {
    const requestId = ++projectRequestId;
    if (project && !Entry.isHardwareModulesLoaded() && Entry.Utils.needsHardwareModules(project)) {
        Entry.isLoadProject = false;
        const loadAfterChunk = () => {
            if (requestId !== projectRequestId) {
                // 두 프로젝트가 섞이지 않도록 버린다. 더 새로운 요청의 결과를 쓰면 된다.
                return undefined;
            }
            const result = loadProjectNow.call(this, project);
            // 청크를 기다리는 사이 실시간 변수 서버의 welcome 이 먼저 오면, 그때는 변수가 없어 화면 값이
            // 갱신되지 않았다. 실행 중 값은 서버 데이터에서 읽으므로 화면 값만 다시 맞춘다.
            Entry.cloudVariable?.applyAll?.();
            return result;
        };
        return loadHardwareUntilReady(requestId).then(loadAfterChunk);
    }
    return loadProjectNow.call(this, project);
};

// 청크 없이 읽으면 정의가 없는 하드웨어 블록이 작품에서 빠진다. 그래서 받을 때까지 다시 시도한 뒤 읽는다.
// 간격은 1초부터 두 배씩 늘려 10초에서 멈춘다. 그사이 다른 프로젝트를 읽거나 지우면 그만둔다.
const HARDWARE_RETRY_MIN_DELAY = 1000;
const HARDWARE_RETRY_MAX_DELAY = 10000;

function loadHardwareUntilReady(requestId, delay = HARDWARE_RETRY_MIN_DELAY) {
    return Entry.loadHardwareModules().catch((e) => {
        console.error(e);
        if (requestId !== projectRequestId) {
            return undefined;
        }
        return new Promise((resolve) => setTimeout(resolve, delay)).then(() =>
            requestId === projectRequestId
                ? loadHardwareUntilReady(requestId, Math.min(delay * 2, HARDWARE_RETRY_MAX_DELAY))
                : undefined
        );
    });
}

function loadProjectNow(project) {
    Entry.isLoadProject = false;
    if (!project) {
        project = Entry.getStartProject(Entry.mediaFilePath);
    }
    if (this.type === 'workspace') {
        Entry.stateManager.startIgnore();
    }
    Entry.projectId = project._id;
    Entry.variableContainer?.setVariables(Entry.Utils.combineCloudVariable(project), {
        aiUtilizeBlocks: project.aiUtilizeBlocks,
    });
    Entry.variableContainer.setMessages(project.messages);
    Entry.variableContainer.setFunctions(project.functions);
    DataTable?.setTables(project.tables);
    Entry.aiLearning?.load(project.learning);
    Entry.scene.addScenes(project.scenes);
    Entry.stage.initObjectContainers();
    Entry.container.setObjects(project.objects);
    Entry.FPS = project.speed ? project.speed : 60;
    GEHelper.Ticker.setFPS(Entry.FPS);
    Entry.aiUtilizeBlocks = project?.aiUtilizeBlocks || [];
    if (Entry.aiUtilizeBlocks.length > 0) {
        for (const type in Entry.ALL_AI_UTILIZE_BLOCK_LIST) {
            if (Entry.aiUtilizeBlocks.indexOf(type) > -1) {
                Entry.AI_UTILIZE_BLOCK[type].init();
                if (Entry.type === 'workspace' || Entry.type === 'playground') {
                    Entry.playground.blockMenu.unbanClass(type);
                }
            }
        }
    }

    Entry.expansionBlocks = project.expansionBlocks || [];
    if (Entry.expansionBlocks.length > 0) {
        for (const type in Entry.EXPANSION_BLOCK_LIST) {
            if (Entry.expansionBlocks.indexOf(type) > -1) {
                Entry.EXPANSION_BLOCK[type].init();
                if (Entry.type === 'workspace' || Entry.type === 'playground') {
                    Entry.playground.blockMenu.unbanClass(type);
                }
            }
        }
    }

    Entry.hardwareLiteBlocks = project.hardwareLiteBlocks || [];
    if (Entry.hardwareLiteBlocks.length > 0) {
        for (const type in Entry.HARDWARE_LITE_LIST) {
            if (Entry.hardwareLiteBlocks.indexOf(type) > -1) {
                const module = Entry.HARDWARE_LITE_LIST[type];
                Entry.playground.addHardwareLiteModule(module);
            }
        }
    }

    if (!Entry.engine.projectTimer) {
        Entry.variableContainer.generateTimer();
    }

    if (Object.keys(Entry.container.inputValue).length === 0) {
        Entry.variableContainer.generateAnswer();
    }
    Entry.start();
    if (this.options.programmingMode) {
        let mode = this.options.programmingMode;
        if (Entry.Utils.isNumber(mode)) {
            const pMode = mode;
            mode = {};

            this.mode = mode;
            if (pMode == 0) {
                mode.boardType = Entry.Workspace.MODE_BOARD;
                mode.textType = -1;
            } else if (pMode == 1) {
                // Python in Text Coding
                mode.boardType = Entry.Workspace.MODE_VIMBOARD;
                mode.textType = Entry.Vim.TEXT_TYPE_PY;
                mode.runType = Entry.Vim.WORKSPACE_MODE;
            } else if (pMode == 2) {
                // Javascript in Text Coding
                mode.boardType = Entry.Workspace.MODE_VIMBOARD;
                mode.textType = Entry.Vim.TEXT_TYPE_JS;
                mode.runType = Entry.Vim.MAZE_MODE;
            }
            Entry.getMainWS().setMode(mode);
        }
    }

    Entry.Loader.isLoaded() && Entry.Loader.handleLoad();

    if (this.type == 'workspace') {
        Entry.stateManager.endIgnore();
    }

    if (project.interface && Entry.options.loadInterface) {
        Entry.loadInterfaceState(project.interface);
    }

    try {
        if (window.parent && window.parent.childIframeLoaded) {
            window.parent.childIframeLoaded();
        }
    } catch (e) {
        // 다른 출처의 부모 창이면 접근할 때 SecurityError 가 난다. 이 경우는 무시한다.
    }
    Entry.isLoadProject = true;
    return project;
}

Entry.clearProject = function () {
    // 청크를 기다리던 loadProject 가 지운 뒤에 뒤늦게 프로젝트를 읽지 않게 한다.
    projectRequestId++;
    try {
        Entry.stop();
        Entry.projectId = null;
        Entry.variableContainer.clear();
        Entry.container.clear();
        Entry.scene.clear();
        Entry.stateManager?.clear();
        DataTable?.clear();
        GEHelper.resManager.clearProject();
        Entry.Loader && (Entry.Loader.loaded = false);

        if (Entry.type !== 'invisible') {
            Entry.playground && Entry.playground.changeViewMode('code');
        }
    } catch (e) {
        console.warn('clearProject fail', e);
    }
};

/**
 * Export project
 * @param {?Project} project
 */
Entry.exportProject = function (project) {
    if (!project) {
        project = {};
    }

    if (!Entry.engine.isState('stop')) {
        Entry.engine.toggleStop();
    }
    project.objects = Entry.container.toJSON();
    const objects = project.objects;
    project.scenes = Entry.scene.toJSON();
    project.variables = Entry.variableContainer.getVariableJSON();
    project.messages = Entry.variableContainer.getMessageJSON();
    project.functions = Entry.variableContainer.getFunctionJSON();
    project.tables = DataTable.getTableJSON();
    project.speed = Entry.FPS;
    project.interface = Entry.captureInterfaceState();
    project.expansionBlocks = Entry.expansionBlocks;
    project.aiUtilizeBlocks = Entry.aiUtilizeBlocks;
    project.hardwareLiteBlocks = Entry.hardwareLiteBlocks;
    project.learning = Entry.aiLearning?.toJSON();
    project.externalModules = entryModuleLoader.moduleList;
    project.externalModulesLite = entryModuleLoader.moduleListLite;

    if (!objects || !objects.length) {
        return false;
    }

    return project;
};

/**
 * inject blocks to Entry menu.
 * Available block is different by object type.
 * @param {!string} objectType
 * @param {!xml} XML
 */
Entry.setBlock = function (objectType, XML) {
    Entry.playground.setMenuBlock(objectType, XML);
};

/**
 * This method is called when window closed;
 * @param {event} e
 */
Entry.beforeUnload = function (e) {
    Entry.dispatchEvent('EntryBeforeUnload');
    Entry.hw.closeConnection();
    if (Entry.type === 'workspace') {
        if (localStorage && Entry.interfaceState) {
            localStorage.setItem(
                'workspace-interface',
                JSON.stringify(Entry.captureInterfaceState())
            );
        }
        if (!Entry.stateManager.isSaved()) {
            return Lang.Workspace.project_changed;
        }
    }
};

Entry.captureInterfaceState = function () {
    const interfaceState = JSON.parse(JSON.stringify(Entry.interfaceState));
    const playground = Entry.playground;
    if (Entry.type === 'workspace' && playground && playground.object) {
        interfaceState.object = playground.object.id;
    }

    return interfaceState;
};

/**
 * load interface state by localstorage
 */
Entry.loadInterfaceState = function (interfaceState) {
    if (Entry.type === 'workspace') {
        if (interfaceState) {
            Entry.container.selectObject(interfaceState.object, true);
        } else if (localStorage && localStorage.getItem('workspace-interface')) {
            const interfaceModel = localStorage.getItem('workspace-interface');
            interfaceState = JSON.parse(interfaceModel);
        } else {
            interfaceState = {
                menuWidth: 280,
                canvasWidth: 480,
            };
        }
        this.resizeElement(interfaceState);
    }
};

/**
 * @return {Number} return up time time stamp
 */
Entry.getUpTime = function () {
    return new Date().getTime() - this.startTime;
};

/**
 * @param {String} activityType
 */
Entry.addActivity = function (activityType) {
    if (Entry.stateManager) {
        Entry.stateManager.addActivity(activityType);
    }
};

Entry.startActivityLogging = function () {
    if (Entry.reporter) {
        Entry.reporter.start(
            Entry.projectId,
            window.user ? window.user._id : null,
            Entry.startTime
        );
    }
};

/**
 * return activity log
 * @return {object}
 */
Entry.getActivityLog = function () {
    const log = {};
    if (Entry.stateManager) {
        log.activityLog = Entry.stateManager.activityLog_;
    }
    return log;
};

Entry.cancelObjectEdit = function ({ target, type }) {
    const object = Entry.playground.object;
    if (!object) {
        return;
    }
    const objectView = object.view_;
    const isCurrent = $(objectView).find(target).length !== 0;
    const tagName = target.tagName.toUpperCase();
    if (!object.isEditing || (tagName === 'INPUT' && isCurrent) || type === 'touchstart') {
        return;
    }
    object.editObjectValues(false);
};

Entry.getMainWS = function () {
    let ret;
    if (Entry.mainWorkspace) {
        ret = Entry.mainWorkspace;
    } else if (Entry.playground && Entry.playground.mainWorkspace) {
        ret = Entry.playground.mainWorkspace;
    }
    return ret;
};

Entry.Utils.makeActivityReporter = function () {
    Entry.activityReporter = new Entry.ActivityReporter();
    if (Entry.commander) {
        Entry.commander.addReporter(Entry.activityReporter);
    }
    return Entry.activityReporter;
};

Entry.getPicturesJSON = function (pictures = [], isClone) {
    return pictures.reduce((acc, p) => {
        const o = {};
        o._id = p._id;
        o.id = isClone ? Entry.generateHash() : p.id;
        o.dimension = p.dimension;
        o.filename = p.filename;
        o.fileurl = p.fileurl;
        o.thumbUrl = p.thumbUrl;
        o.name = p.name;
        o.scale = p.scale;
        o.imageType = p.imageType || 'png';
        acc.push(o);
        return acc;
    }, []);
};

Entry.getSoundsJSON = function (sounds = [], isClone) {
    return sounds.reduce((acc, s) => {
        const o = {};
        o._id = s._id;
        o.duration = s.duration;
        o.ext = s.ext;
        o.id = isClone ? Entry.generateHash() : s.id;
        o.filename = s.filename;
        o.fileurl = s.fileurl;
        o.name = s.name;
        acc.push(o);
        return acc;
    }, []);
};

Entry.Utils.combineCloudVariable = ({ variables, cloudVariable }) => {
    let items;
    if (typeof cloudVariable === 'string') {
        try {
            items = JSON.parse(cloudVariable);
        } catch (e) {
            // 형식이 잘못된 값이면 아래에서 원래 variables 를 그대로 돌려준다.
        }
    }
    if (!Array.isArray(items)) {
        return variables;
    }
    return variables.map((variable) => {
        const cloud = items.find(({ id }) => id === variable.id);
        if (cloud) {
            return { ...variable, ...cloud };
        }
        return variable;
    });
};
