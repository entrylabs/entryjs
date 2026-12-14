/**
 * @fileoverview Container handle all object in entry.
 */

'use strict';

import listView from './container/list_view';
import objects from './container/objects';
import dropdown from './container/dropdown';
import scene from './container/scene';
import assets from './container/assets';
import answer from './container/answer';
/**
 * Class for a container.
 * This have view for objects.
 * @constructor
 */
Entry.Container = class Container {
    constructor() {
        /**
         * Array for entry objects
         * @type {Array.<Entry.EntryObject>}
         */
        this.objects_ = [];

        /**
         * Dictionary for caching images
         * @type {Dictionary.<createjs.Image}
         */
        this.cachedPicture = {};

        this.selectedObject = null;

        /**
         * variable for canvas input
         * @type {String}
         */
        this.inputValue = {};
        this.sttValue = {};
        /**
         * object model store copied object by context menu
         * @type {object model}
         */
        this.copiedObject = null;

        this.isObjectDragging = false;
        /**
         * Array for storing current scene objects
         * @type {Array.<object model>}
         */
        this.currentObjects_ = null;
        this._extensionObjects = [];
        Entry.addEventListener('workspaceChangeMode', () => {
            const ws = Entry.getMainWS();
            if (ws && ws.getMode() === Entry.Workspace.MODE_VIMBOARD) {
                this.objects_.forEach(({ script }) => {
                    script && script.destroyView();
                });
            }
        });

        Entry.addEventListener('run', this.disableSort.bind(this));
        Entry.addEventListener('stop', this.enableSort.bind(this));
    }

    /**
     * convert this object's data to JSON.
     * @return {JSON}
     */
    toJSON() {
        return this.objects_.map((object) => object.toJSON());
    }

    /**
     *  get project jsons in art_view for saving especially for art_viewcontroller
     *  @param {!resource project} project
     *  @return {entry project} project
     */
    getProjectWithJSON(project) {
        project.objects = this.toJSON();
        project.variables = Entry.variableContainer.getVariableJSON();
        project.messages = Entry.variableContainer.getMessageJSON();
        project.scenes = Entry.scene.toJSON();
        return project;
    }

    _rightClick = (e) => {
        e.stopPropagation();
        const touchEvent = Entry.Utils.convertMouseEvent(e);

        const options = [
            {
                text: Lang.Blocks.Paste_blocks,
                enable: !Entry.engine.isState('run') && !!this.copiedObject,
                callback: () => {
                    if (this.copiedObject) {
                        this.addCloneObject(this.copiedObject);
                    } else {
                        Entry.toast.alert(
                            Lang.Workspace.add_object_alert,
                            Lang.Workspace.object_not_found_for_paste
                        );
                    }
                },
            },
        ];

        Entry.ContextMenu.show(options, 'workspace-contextmenu', {
            x: touchEvent.clientX,
            y: touchEvent.clientY,
        });
    };

    removeFuncBlocks(functionType) {
        this.objects_.forEach(({ script }) => {
            script.removeBlocksByType(functionType);
        });
    }

    clear() {
        [...this.objects_, ...this._extensionObjects].forEach((o) => o.destroy());
        this.objects_ = [];
        // INFO : clear 시도할때 _extensionObjects 초기화
        this._extensionObjects = [];
        // TODO: clear 때 this._extensionListView 도 비워 줘야 하는지 확인 필요.
        Entry.playground.clear();
    }

    getBlockList() {
        return _.flatten(this.objects_.map(({ script }) => script.getBlockList()));
    }

    destroy() {
        // 우선 interface 만 정의함.
    }
};

// 오브젝트 목록 화면, 오브젝트 추가·삭제·선택, 드롭다운 목록, 장면별 순회·실행 상태,
// 모양·소리, 대답·음성 인식 값을 다루는 메서드는 container/ 에 나눠 두었다.
// 클래스 메서드처럼 열거되지 않게 붙인다.
[listView, objects, dropdown, scene, assets, answer].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(Entry.Container.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});
