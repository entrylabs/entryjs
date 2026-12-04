// Container 의 오브젝트를 추가·삭제·선택하고 찾는 메서드.
// container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { GEHelper } from '../../graphicEngine/GEHelper';

const objects = {
    setObjects(objectModels) {
        objectModels.forEach((model) => {
            if (model) {
                const object = new Entry.EntryObject(model);
                this.objects_.push(object);
            }
        });
        this.updateObjectsOrder();
        this.updateListView();
        Entry.variableContainer.updateViews();
        const type = Entry.type;
        if (type === 'workspace' || type === 'phone' || type === 'playground') {
            const target = this.getCurrentObjects()[0];
            target && this.selectObject(target.id);
        }
    },

    /**
     * Add object
     * @param {!object model} objectModel
     * @param {?number} index exist when user add object
     * @return {Entry.EntryObject}
     */
    addObject(objectModel, ...rest) {
        let target;
        if ('name' in objectModel.sprite) {
            target = objectModel.sprite;
        } else {
            target = objectModel;
            if (!target.name) {
                target.name = 'untitled';
            }
        }
        target.name = Entry.getOrderedName(target.name, this.objects_);
        objectModel.id = objectModel.id || Entry.generateHash();
        return Entry.do('addObject', objectModel, ...rest);
    },

    addObjectFunc(objectModel, index, isNotRender) {
        delete objectModel.scene;
        const object = new Entry.EntryObject(objectModel);
        object.scene = Entry.scene.selectedScene;

        let isBackground = objectModel.sprite.category || {};
        isBackground = isBackground.main === 'background';

        if (typeof index === 'number') {
            if (isBackground) {
                object.setLock(true);
                this.objects_.push(object);
            } else {
                this.objects_.splice(index, 0, object);
            }
        } else if (isBackground) {
            this.objects_.push(object);
        } else {
            this.objects_.unshift(object);
        }
        if (!isNotRender) {
            object.generateView();
            this.setCurrentObjects();
            this.selectObject(object.id);
            this.updateObjectsOrder();
            this.updateListView();
            Entry.variableContainer.updateViews();
            Entry.variableContainer.updateList();
        }
    },

    renderObject(object) {
        object.generateView();
        this.setCurrentObjects();
        this.selectObject(object.id);
        Entry.variableContainer.updateViews();
    },

    addExtension(obj) {
        this._extensionObjects.push(obj);
        if (this._extensionListView) {
            this._extensionListView.append(obj.renderView());
        }
        return obj;
    },

    removeExtension(obj) {
        if (!obj) {
            return;
        }

        const extensions = this._extensionObjects;
        const index = extensions.indexOf(obj);
        if (~index) {
            extensions.splice(index, 1);
        }

        obj.destroy && obj.destroy();
    },

    /**
     * Add Clone object
     * @param {!Entry.EntryObject} object
     */
    addCloneObject(object, scene, isNotRender) {
        const json = object.toJSON(true);

        json.script = change('sounds', object, json);
        json.script = change('pictures', object, json);

        Entry.variableContainer.addCloneLocalVariables({
            objectId: object.id,
            newObjectId: json.id,
            json,
        });
        json.scene = scene || Entry.scene.selectedScene;
        this.addObject(json, null, isNotRender);

        return this.getObject(json.id);

        function change(keyName, object, jsonData) {
            const target = jsonData.sprite[keyName];
            let script = jsonData.script;
            (object[keyName] || []).forEach((value, index) => {
                script = script.replace(new RegExp(value.id, 'g'), target[index].id);
            });
            return script;
        }
    },

    removeObject(id, isPass) {
        const objects = this.objects_;

        const object = this.getObject(id);
        const index = objects.indexOf(object);

        const removedObjectId = object.id;
        object.destroy();
        objects.splice(index, 1);
        Entry.variableContainer.removeLocalVariables(removedObjectId);
        Entry.variableContainer.removeRefs(removedObjectId);
        Entry.engine.hideProjectTimer();

        if (isPass === true) {
            return;
        }

        this.setCurrentObjects();
        Entry.stage.sortZorder();
        const [first] = this.getCurrentObjects();
        if (first) {
            this.selectObject(first.id);
        } else {
            Entry.stage.selectObject(null);
            Entry.playground.flushPlayground();
        }

        this.updateListView();
        Entry.playground.reloadPlayground();
        GEHelper.resManager.imageRemoved('container::removeObject');
    },

    /**
     * Select object
     * @param {string} objectId
     */
    selectObject(objectId, changeScene) {
        if (!objectId) {
            return;
        }
        const object = this.getObject(objectId);
        const workspace = Entry.getMainWS();
        const isSelected = object && object.isSelected();
        if (changeScene && object) {
            Entry.scene.selectScene(object.scene);
        }

        const className = 'selectedObject';
        this.mapObjectOnScene((o) => {
            !o.view_ && _.result(o, 'generateView');
            const selected = o === object;
            const view = o.view_;
            if (view) {
                if (selected) {
                    view.addClass(className);
                } else {
                    view.removeClass(className);
                    o.setObjectFold(false);
                }
            }

            o.isSelected_ = selected;
        });

        if (object) {
            if (workspace && workspace.vimBoard && Entry.isTextMode) {
                const sObject = workspace.vimBoard._currentObject;
                const parser = workspace.vimBoard._parser;
                if (sObject && !this.getObject(sObject.id)) {
                    // 텍스트 모드에서 보던 오브젝트가 이미 지워졌으면 코드를 되돌리지 않는다.
                } else if (parser && parser._onError) {
                    if (sObject && object.id != sObject.id) {
                        if (!Entry.scene.isSceneCloning) {
                            try {
                                workspace._syncTextCode();
                            } catch (e) {
                                // Python 문법 오류면 던진다. 결과는 아래에서 parser._onError 로 판단한다.
                            }
                            if (parser && !parser._onError) {
                                this.selectObject(object.id, true);
                                return;
                            } else {
                                this.selectObject(sObject.id, true);
                                return;
                            }
                        } else {
                            this.selectObject(sObject.id);
                            return;
                        }
                    }
                } else {
                    if (sObject && object.id != sObject.id) {
                        if (!Entry.scene.isSceneCloning) {
                            try {
                                workspace._syncTextCode();
                            } catch (e) {
                                // Python 문법 오류면 던진다. 결과는 아래에서 parser._onError 로 판단한다.
                            }
                            if (parser && parser._onError) {
                                this.selectObject(sObject.id, true);
                                return;
                            }
                        } else {
                            this.selectObject(sObject.id);
                            return;
                        }
                    }
                }
            }
        } else {
            workspace && workspace.vimBoard && workspace.vimBoard.clearText();
        }

        if (Entry.playground) {
            object ? Entry.playground.injectObject(object) : Entry.playground.injectEmptyObject();
        }
        if (Entry.type !== 'minimize' && Entry.engine.isState('stop')) {
            Entry.stage.selectObject(object);
        }
        this.selectedObject = object;
        !isSelected && object && object.updateCoordinateView();
    },

    /**
     * Get all objects
     */
    getAllObjects() {
        return this.objects_;
    },

    /**
     * Object Getter
     * @param {string} objectId
     * @return {Entry.EntryObject}
     */
    getObject(objectId) {
        const playground = Entry.playground;
        if (!objectId && playground && playground.object) {
            objectId = playground.object.id;
        } else if (objectId instanceof Entry.EntryObject) {
            return objectId;
        }

        return _.find(this.objects_, { id: objectId });
    },

    /**
     * Entity Getter
     * @param {string} objectId
     * @return {Entry.EntityObject}
     */
    getEntity(objectId) {
        const object = this.getObject(objectId);
        if (!object) {
            return Entry.toast.alert(
                Lang.Msgs.runtime_error,
                Lang.Workspace.object_not_found,
                true
            );
        }
        return object.entity;
    },

    /**
     * get variable on canvas
     * @return {Entry.Variable}
     */
    getVariable(variableId) {
        for (let i = 0; i < this.variables_.length; i++) {
            const variable = this.variables_[i];
            if (variable.getId() == variableId) {
                return variable;
            }
            if (variable.getName() == variableId) {
                return variable;
            }
        }
    },

    /**
     * Move object in objects_
     * this method is for sortable
     * @param {number!} start
     * @param {number!} end
     * @param {boolean?} isCallFromState
     * @return {Entry.State}
     */
    moveElement(end, start) {
        const objs = this.getCurrentObjects();
        const startIndex = this.getAllObjects().indexOf(objs[start]);
        const endIndex = this.getAllObjects().indexOf(objs[end]);
        this.objects_.splice(endIndex, 0, this.objects_.splice(startIndex, 1)[0]);
        this.setCurrentObjects();
        this.updateListView();
        Entry.requestUpdate = true;
    },

    setCopiedObject(object) {
        this.copiedObject = object;
    },

    updateObjectsOrder() {
        this.objects_ = Entry.scene
            .getScenes()
            .reduce((objs, scene) => [...objs, ...this.getSceneObjects(scene)], []);
    },

    selectNeighborObject(option) {
        const objects = this.getCurrentObjects();
        if (!objects || objects.length === 0) {
            return;
        }

        let currentIndex = objects.indexOf(Entry.playground.object);
        const maxLen = objects.length;
        switch (option) {
            case 'prev':
                if (--currentIndex < 0) {
                    currentIndex = objects.length - 1;
                }
                break;
            case 'next':
                currentIndex = ++currentIndex % maxLen;
                break;
        }

        const object = objects[currentIndex];
        if (!object) {
            return;
        }

        this.selectObject(object.id);
    },

    getObjectIndex(objectId) {
        return this.objects_.indexOf(this.getObject(objectId));
    },

    adjustClonedValues(oldIds, newIds) {
        if (!(oldIds && newIds)) {
            return;
        }
        const that = this;
        newIds.forEach((newId) => {
            that.getObject(newId)
                .script.getBlockList()
                .forEach((b) => {
                    if (!b || !b.params) {
                        return;
                    }
                    let changed = false;
                    const ret = b.params.map((p) => {
                        if (typeof p !== 'string') {
                            return p;
                        }
                        const index = oldIds.indexOf(p);
                        if (index < 0) {
                            return p;
                        }
                        changed = true;
                        return newIds[index];
                    });
                    changed && b.set({ params: ret });
                });
        });
    },
};

export default objects;
