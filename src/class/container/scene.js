// Container 의 장면별 오브젝트·엔티티를 순회하고 실행 상태를 다루는 메서드.
// container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

const scene = {
    /**
     * Initialize entities to state before run
     */
    clearRunningState() {
        this.mapObject((object) => {
            object.clearExecutor();
        });
    },

    clearRunningStateOnScene() {
        this.mapObjectOnScene((object) => {
            if (object instanceof Entry.TargetChecker) {
                return;
            }
            object.clearExecutor();
        });
    },

    /**
     * Apply map function to objects. But this not replace object with returned one.
     * So giving map function don't have to return object.
     * And this support another arguments.
     * @param {!function} mapFunction
     * @param {} param
     */
    mapObject(mapFunction, param) {
        return [...this._extensionObjects, ...this.objects_].map((object) =>
            mapFunction(object, param)
        );
    },

    mapObjectOnScene(mapFunction, param) {
        return [...this._extensionObjects, ...this.getCurrentObjects()].map((object) =>
            mapFunction(object, param)
        );
    },

    /**
     * Apply map function to objects. But this not replace object with returned one.
     * So giving map function don't have to return object.
     * And this support another arguments.
     * @param {!function} mapFunction
     * @param {} param
     */
    mapEntity(mapFunction, param) {
        return this.objects_.map(({ entity }) => mapFunction(entity, param));
    },

    mapEntityOnScene(mapFunction, param) {
        return this.getCurrentObjects().map(({ entity }) => mapFunction(entity, param));
    },

    /**
     * Apply map function to objects. But this not replace object with returned one.
     * So giving map function don't have to return object.
     * And this support another arguments.
     * This also apply to cloned entities.
     * @param {!function} mapFunction
     * @param {} param
     */
    mapEntityIncludeClone(mapFunction, param) {
        const objects = this.objects_;
        const length = objects.length;
        const output = [];
        for (let i = 0; i < length; i++) {
            const object = objects[i];
            const lenx = object.clonedEntities.length;
            output.push(mapFunction(object.entity, param));
            for (let j = 0; j < lenx; j++) {
                const entity = object.clonedEntities[j];
                if (entity && !entity.isStamp) {
                    output.push(mapFunction(entity, param));
                }
            }
        }
        return output;
    },

    mapEntityIncludeCloneOnScene(mapFunction, param) {
        const objects = this.getCurrentObjects();
        const length = objects.length;
        const output = [];
        for (let i = 0; i < this._extensionObjects.length; i++) {
            const object = this._extensionObjects[i];
            output.push(mapFunction(object.entity, param));
        }
        for (let i = 0; i < length; i++) {
            const object = objects[i];
            output.push(mapFunction(object.entity, param));

            object.getClonedEntities().forEach((entity) => {
                output.push(mapFunction(entity, param));
            });
        }
        return output;
    },

    /**
     * take snapshot of current objects sequence
     */
    takeSequenceSnapshot() {
        const length = this.objects_.length;
        const objects = this.objects_;
        for (let i = 0; i < length; i++) {
            objects[i].index = i;
        }
    },

    /**
     * load snapshot of original objects sequence
     */
    loadSequenceSnapshot() {
        const length = this.objects_.length;
        const arr = new Array(length);
        for (let i = 0; i < length; i++) {
            const object = this.objects_[i];
            const _index = object.index !== undefined ? object.index : i;
            arr[_index] = object;
            delete object.index;
        }
        this.objects_ = arr;
        this.setCurrentObjects();
        Entry.stage.sortZorder();
        this.updateListView();
    },

    resetSceneDuringRun() {
        if (!Entry.engine.isState('run')) {
            return;
        }

        this.mapEntityOnScene((entity) => {
            entity.reset();
        });
        this.clearRunningStateOnScene();
        Entry.stage.hideInputField();
    },

    /**
     *  get objects list belonged to specific scene
     *  @param {scene model} scene
     *  @return {Array<object model>}
     */
    getSceneObjects(scene) {
        scene = scene || Entry.scene.selectedScene;
        if (!scene) {
            return [];
        }

        const sceneId = scene.id;
        return this.getAllObjects().filter(({ scene: { id } }) => id === sceneId);
    },

    /**
     *  set objects list belonged to specific scene
     */
    setCurrentObjects() {
        this.currentObjects_ = this.getSceneObjects();
        if (this.currentObjects_.length) {
            Entry.playground.hidePictureCurtain();
        } else {
            Entry.playground.showPictureCurtain();
        }
    },

    /**
     *  get objects list belonged to current scene
     */
    getCurrentObjects() {
        if (_.isEmpty(this.currentObjects_)) {
            this.setCurrentObjects();
        }
        return this.currentObjects_ || [];
    },

    isSceneObjectsExist() {
        return !_.isEmpty(this.getSceneObjects());
    },
};

export default scene;
