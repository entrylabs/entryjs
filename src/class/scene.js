/**
 * @fileoverview Scene controller for entry.
 */
'use strict';

import { STATIC_SCENES_COUNT } from './scene/constants';
import sceneView from './scene/scene_view';

/**
 * Class for a scene controller.
 * This have view for scenes.
 * @constructor
 */
Entry.Scene = class {
    constructor() {
        this.scenes_ = [];
        this.selectedScene = null;
        this.maxCount = this.getMaxSceneCount() || 30;
        $(window).on('resize', this.resize.bind(this));

        this.disposeEvent = Entry.disposeEvent.attach(this, (e) => {
            const elem = document.activeElement;
            if (e && elem && elem !== e.target && $(elem).hasClass('entrySceneFieldWorkspace')) {
                elem.blur();
            }
        });
    }

    /**
     * add scenes
     * @param {Array<scene model>} scenes
     */
    addScenes(scenes) {
        this.scenes_ = scenes;
        if (!scenes || scenes.length === 0) {
            this.scenes_ = [];
            this.scenes_.push(this.createScene());
        } else {
            for (let i = 0, len = scenes.length; i < len; i++) {
                this.generateElement(scenes[i]);
            }
        }

        this.selectScene(this.getScenes()[0]);
    }
    /**
     * add scenes to this.scenes_
     * @param {scene model} scene
     */
    addScene(scene, index) {
        if (scene === undefined || typeof scene === 'string') {
            scene = this.createScene(scene);
        }

        if (!scene.view) {
            this.generateElement(scene);
        }

        if (!index && typeof index != 'number') {
            this.getScenes().push(scene);
        } else {
            this.getScenes().splice(index, 0, scene);
        }

        Entry.stage.objectContainers.push(Entry.stage.createObjectContainer(scene));
        this.selectScene(scene);

        if (Entry.creationChangedEvent) {
            Entry.creationChangedEvent.notify();
        }
        const { playground = {} } = Entry || {};
        const { mainWorkspace } = playground;
        if (mainWorkspace) {
            mainWorkspace.reDraw();
        }
        return scene;
    }

    /**
     * remove scene from this.scenes_
     * @param {!scene model} scene
     */
    removeScene(scene) {
        if (this.getScenes().length <= 1) {
            Entry.toast.alert(Lang.Msgs.runtime_error, Lang.Workspace.Scene_delete_error, false);
            return;
        }
        Entry.Utils.forceStopSounds();
        scene = this.getSceneById(typeof scene === 'string' ? scene : scene.id);

        this.getScenes().splice(this.getScenes().indexOf(scene), 1);
        Entry.container
            .getSceneObjects(scene)
            .forEach((object) => Entry.container.removeObject(object, true));
        Entry.stage.removeObjectContainer(scene);
        $(scene.view).remove();
        this.selectScene();

        if (Entry.codeChangedEvent) {
            Entry.codeChangedEvent.notify();
        }
    }

    selectScene(scene) {
        const targetScene = scene || this.getScenes()[0];
        const container = Entry.container;

        container.resetSceneDuringRun();

        if (this.selectedScene && this.selectedScene.id === targetScene.id) {
            return;
        }
        if (
            Entry.playground.getViewMode() === 'picture' &&
            Entry.playground.nameViewFocus &&
            Entry.playground.nameViewBlur()
        ) {
            return;
        }

        const prevSelected = this.selectedScene;
        if (prevSelected) {
            const prevSelectedView = prevSelected.view;
            prevSelectedView.removeClass('selectedScene');
            const elem = document.activeElement;
            elem === prevSelectedView.nameField && elem.blur();
        }

        this.selectedScene = targetScene;
        targetScene.view.addClass('selectedScene');

        const stage = Entry.stage;
        const playground = Entry.playground;

        container.setCurrentObjects();

        stage.selectObjectContainer(targetScene);

        const targetObject = container.getCurrentObjects()[0];

        if (Entry.engine.isState('run')) {
            Entry.Utils.forceStopSounds();
        }

        if (targetObject && Entry.type !== 'minimize') {
            container.selectObject(targetObject.id);
            playground.refreshPlayground();
        } else {
            if (Entry.isTextMode) {
                const workspace = Entry.getMainWS();
                const vimBoard = workspace && workspace.vimBoard;
                if (vimBoard) {
                    const sObject = vimBoard._currentObject;
                    const sScene = vimBoard._currentScene;
                    const parser = vimBoard._parser;
                    try {
                        if (targetScene.id != sScene.id) {
                            workspace._syncTextCode();
                        }
                    } catch (e) {
                        // Python 문법 오류면 던진다. 결과는 아래에서 parser._onError 로 판단한다.
                    }

                    if (parser._onError) {
                        container.selectObject(sObject.id, true);
                        return;
                    }
                }
                vimBoard && vimBoard.clearText();
            }

            stage.selectObject(null);
            playground.flushPlayground();
            Entry.variableContainer.selected = null;
            Entry.variableContainer.updateList();
        }
        !container.listView_ && stage.sortZorder();

        container.updateListView();
        if (Entry.type && Entry.type !== 'minimize' && Entry.scene.listView_) {
            this.sceneListWidth = Entry.scene.listView_.offsetWidth;
        }
        this.updateView();
        Entry.requestUpdate = true;
    }

    /**
     * convert this scenes data to JSON.
     * @return {JSON}
     */
    toJSON() {
        return this.getScenes().map((scene) => _.pick(scene, ['id', 'name']));
    }

    /**
     * Move scene in this.scenes_
     * this method is for sortable
     * @param {!number} start
     * @param {!number} end
     */
    moveScene(start, end) {
        this.getScenes().splice(end, 0, this.getScenes().splice(start, 1)[0]);
        Entry.container.updateObjectsOrder();
        Entry.stage.sortZorder();
        this.updateSceneView();
        //style properties are not removed sometimes
        $('.entrySceneElementWorkspace').removeAttr('style');
    }

    /**
     * get scene by scene id
     * @param {!String} sceneId
     * @return {scene modal}
     */
    getSceneById(id) {
        return _.find(this.getScenes(), { id }) || false;
    }

    /**
     * @return {Array<Entry scene>}
     */
    getScenes() {
        return this.scenes_;
    }

    /**
     * remember selectedScene before start
     * in order to reset when stopped
     */
    takeStartSceneSnapshot() {
        this.sceneBeforeRun = this.selectedScene;
    }

    /**
     * select selectedScene before start
     * before run start
     */
    loadStartSceneSnapshot() {
        this.selectScene(this.sceneBeforeRun);
        this.sceneBeforeRun = null;
    }
    /**
     * create scene
     * @return {scene modal} scene
     */
    createScene(sceneId) {
        const regex = /[0-9]/;
        let name = Entry.getOrderedName(`${Lang.Blocks.SCENE} `, this.scenes_, 'name');
        if (!regex.test(name)) {
            name += '1';
        }
        const scene = {
            name,
            id: sceneId || Entry.generateHash(),
        };

        this.generateElement(scene);
        return scene;
    }

    /**
     * clone scene by context menu
     * @param {!scene model} scene
     */
    cloneScene(scene) {
        if (this.isMax()) {
            Entry.toast.alert(Lang.Msgs.runtime_error, Lang.Workspace.Scene_add_error, false);
            return;
        }

        const clonedScene = {
            name: (Lang.Workspace.cloned_scene + scene.name).substring(0, 10),
            id: Entry.generateHash(),
        };

        this.generateElement(clonedScene);
        this.addScene(clonedScene);

        const container = Entry.container;
        const objects = container.getSceneObjects(scene);

        try {
            const oldIds = [];
            const newIds = [];
            this.isSceneCloning = true;
            for (let i = objects.length - 1; i >= 0; i--) {
                const obj = objects[i];
                const ret = container.addCloneObject(obj, clonedScene.id, true);
                oldIds.push(obj.id);
                newIds.push(ret.id);
            }
            container.adjustClonedValues(oldIds, newIds);
            const WS = Entry.getMainWS();
            WS && WS.board && WS.board.reDraw();
            this.isSceneCloning = false;
            container.setCurrentObjects();
            container.updateObjectsOrder();
            container.updateListView();
            container.selectObject(newIds[newIds.length - 1]);
            Entry.variableContainer.updateViews();
        } catch (e) {
            console.log('error', e);
        }
    }

    getPrevScene() {
        const scenes = this.getScenes();
        return scenes[scenes.indexOf(this.selectedScene) - 1];
    }

    getNextScene() {
        const scenes = this.getScenes();
        return scenes[scenes.indexOf(this.selectedScene) + 1];
    }

    getMaxSceneCount() {
        return STATIC_SCENES_COUNT;
    }

    isMax() {
        return Entry.scene.scenes_.length >= STATIC_SCENES_COUNT;
    }

    clear() {
        this.scenes_.forEach((s) => Entry.stage.removeObjectContainer(s));
        this.scenes_ = [];
        this.selectedScene = null;
        this.updateView();
    }

    destroy() {
        // 우선 interface 만 정의함.
    }
};

// 화면을 만드는 메서드는 scene/scene_view.js 에 나눠 두었다. 클래스 메서드처럼 열거되지 않게 붙인다.
Object.entries(Object.getOwnPropertyDescriptors(sceneView)).forEach(([name, descriptor]) => {
    Object.defineProperty(Entry.Scene.prototype, name, { ...descriptor, enumerable: false });
});
