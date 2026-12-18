'use strict';

const _union = require('lodash/union');

/*
 * 하드웨어 블록(hardware/, hardwareLite/)은 메인 번들의 80% 이상을 차지하지만 대부분의 화면은
 * 쓰지 않는다. 그래서 두 폴더를 'hardware' 청크 하나로 묶어 필요할 때 불러온다.
 * 업체 파일과 두 폴더의 index.js 는 그대로 두고, index.js 를 import() 해서 기존 등록 로직
 * (Entry.HARDWARE_LIST / Entry.HARDWARE_LITE_LIST 채우기)을 그대로 쓴다.
 *
 * 청크가 오기 전에도 코어가 두 목록을 읽을 수 있도록 빈 객체로 둔다.
 * index.js 는 실행될 때 이 객체를 새 객체로 바꾼다.
 */
Entry.HARDWARE_LIST = {};
Entry.HARDWARE_LITE_LIST = {};

// 청크 요청은 네트워크 상태에 따라 실패할 수 있다. webpack 은 실패한 청크를 다시 import()
// 하면 새로 요청하므로, 잠시 기다렸다가 몇 번 더 시도한다.
const RETRY_COUNT = 2;
const RETRY_DELAY = 500;

let loadedModules = null;
let loadingPromise = null;

function importHardwareModules(retryCount = RETRY_COUNT) {
    return Promise.all([
        import(/* webpackChunkName: "hardware" */ './hardware/index'),
        import(/* webpackChunkName: "hardware" */ './hardwareLite/index'),
    ]).catch(async (error) => {
        if (retryCount <= 0) {
            throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
        return importHardwareModules(retryCount - 1);
    });
}

// 하드웨어 모듈이 블록 메뉴에 올리겠다고 적은 블록 이름 (정의가 없는 이름도 그대로 둔다)
function getHardwareMenuBlockTypes() {
    const types = [...(EntryStatic.DynamicHardwareBlocks || [])];
    Object.values(EntryStatic.DynamicPracticalHardwareBlocks || {}).forEach((blocks) => {
        types.push(...(blocks || []));
    });
    return types;
}

/**
 * 블록 메뉴의 카테고리 데이터는 하드웨어 블록이 오기 전에 만들어졌으므로, 하드웨어 블록을 채운다.
 * 카테고리가 기본 구성(EntryStatic.getAllBlocks() 에서 하드웨어 블록만 빠진 것)과 같을 때만
 * 채우고, 호스트가 setCategoryData 로 구성을 바꿔 둔 카테고리는 그대로 둔다.
 */
function addHardwareBlocksToBlockMenu(hardwareBlockTypes) {
    const blockMenu = Entry.getMainWS && Entry.getMainWS() && Entry.getMainWS().blockMenu;
    const categoryData = blockMenu && blockMenu._categoryData;
    if (!categoryData || typeof EntryStatic === 'undefined' || !EntryStatic.getAllBlocks) {
        return;
    }
    const hardwareBlockTypeSet = new Set([...hardwareBlockTypes, ...getHardwareMenuBlockTypes()]);
    EntryStatic.getAllBlocks().forEach(({ category, blocks = [] }) => {
        const target = categoryData.find((data) => data.category === category);
        if (!target || !blocks.some((type) => hardwareBlockTypeSet.has(type))) {
            return;
        }
        const defaultBlocks = blocks.filter((type) => !hardwareBlockTypeSet.has(type));
        const currentBlocks = (target.blocks || []).filter((type) => type !== undefined);
        if (JSON.stringify(currentBlocks) === JSON.stringify(defaultBlocks)) {
            target.blocks = blocks.slice();
        }
    });
}

function refreshHardwareBlockMenu() {
    // 플레이그라운드를 처음 만들 때와 같은 처리다. 연결되지 않은 하드웨어 블록을 숨기고
    // 하드웨어 카테고리 코드를 다시 만든다.
    if (Entry.hw && Entry.hw.refreshHardwareBlockMenu) {
        Entry.hw.refreshHardwareBlockMenu();
    }
    if (Entry.hwLite && Entry.hwLite.refreshHardwareLiteBlockMenu) {
        Entry.hwLite.refreshHardwareLiteBlockMenu();
    }
}

function onHardwareModulesLoaded() {
    const hardwareBlockTypes = Entry.applyHardwareBlocks();
    // Python 변환 문법처럼 Entry.block 전체를 훑어 캐시한 값을 다시 만들게 한다.
    Entry.blockSchemaVersion = (Entry.blockSchemaVersion || 0) + 1;
    if (typeof EntryStatic !== 'undefined') {
        EntryStatic.pythonDisabled = undefined;
    }
    try {
        addHardwareBlocksToBlockMenu(hardwareBlockTypes);
        refreshHardwareBlockMenu();
        Entry.dispatchEvent('hardwareModulesLoaded');
    } catch (error) {
        // 블록 등록은 끝났으므로 메뉴 갱신이나 이벤트 리스너의 실패로 로딩 전체를 실패시키지 않는다.
        console.error(error);
    }
}

/**
 * 하드웨어 블록 청크를 불러와 블록을 등록한다. 여러 번 불러도 한 번만 받는다.
 * @return {Promise<void>}
 */
Entry.loadHardwareModules = function () {
    if (loadedModules) {
        return Promise.resolve();
    }
    if (!loadingPromise) {
        loadingPromise = importHardwareModules()
            .then(([hardware, hardwareLite]) => {
                // 블록 등록(applyHardwareBlocks)이 이 값을 읽으므로 먼저 채우고,
                // 등록이 실패하면 되돌려 '불러옴'으로 남지 않게 한다.
                loadedModules = {
                    hardware: hardware.default || hardware,
                    hardwareLite: hardwareLite.default || hardwareLite,
                };
                try {
                    onHardwareModulesLoaded();
                } catch (error) {
                    loadedModules = null;
                    throw error;
                }
            })
            .catch((error) => {
                // 다음 요청에서 다시 시도할 수 있게 비운다.
                loadingPromise = null;
                throw error;
            });
    }
    return loadingPromise;
};

Entry.isHardwareModulesLoaded = function () {
    return !!loadedModules;
};

module.exports = {
    getHardwareModuleList() {
        return loadedModules ? loadedModules.hardware.getHardwareModuleList() : [];
    },
    getHardwareLiteModuleList() {
        return loadedModules ? loadedModules.hardwareLite.getHardwareLiteModuleList() : [];
    },
};
