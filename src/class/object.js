/**;
 * @fileoverview Object for Entry.
 */
'use strict';

import { GEHelper } from '../graphicEngine/GEHelper';
import objectView from './object/object_view';
import viewUpdate from './object/view_update';

const _findIndex = require('lodash/findIndex');

/**
 * Class for entry object.
 * @param {?object model} model for object
 * @constructor
 */
Entry.EntryObject = class {
    constructor(model) {
        if (model) {
            this.id = model.id;
            this.name = model.name || model.sprite.name;
            this.text = model.text || this.name;
            this.objectType = model.objectType || 'sprite';
            this.script = new Entry.Code(model.script || [], this);
            this.pictures = Entry.Utils.copy(model.sprite.pictures || []);
            this.sounds = Entry.Utils.copy(model.sprite.sounds || []);

            this._setFocused = Entry.Utils.setFocused;
            this._setBlurredTimer = Entry.Utils.setBlurredTimer;
            this.editObjectValueWhenEnterPress = Entry.Utils.whenEnter(() => {
                this.editObjectValues(false);
            });

            this.sounds.forEach((s) => {
                if (!s.id) {
                    s.id = Entry.generateHash();
                }
                Entry.initSound(s);
            });

            this.lock = model.lock ? model.lock : false;
            this.isEditing = false;

            if (this.objectType === 'sprite') {
                this.selectedPicture = !model.selectedPictureId
                    ? this.pictures[0]
                    : this.getPicture(model.selectedPictureId);
            }

            if (this.sounds?.length) {
                this.selectedSound = this.sounds[0];
            }

            this.scene = Entry.scene.getSceneById(model.scene) || Entry.scene.selectedScene;

            this.setRotateMethod(model.rotateMethod);

            //entity
            this.entity = new Entry.EntityObject(this);
            this.entity.injectModel(
                this.selectedPicture ? this.selectedPicture : null,
                model.entity ? model.entity : this.initEntity(model)
            );

            this.clonedEntities = [];

            Entry.stage.loadObject(this);

            const pictures = this.pictures;

            for (const i in pictures) {
                const picture = pictures[i];
                picture.objectId = this.id;
                if (!picture.id) {
                    picture.id = Entry.generateHash();
                }
                GEHelper.resManager.reqResource(null, this.scene.id, picture);
            }
            Entry.requestUpdate = true;
        }

        this._isContextMenuEnabled = true;

        this.isFolded = false;
    }

    /**
     * Object name setter
     * @param {!string} name
     */
    setName(name) {
        Entry.assert(typeof name === 'string', 'object name must be string');

        this.name = name;
        if (this.nameView_) {
            this.nameView_.value = name;
        }
    }

    getName() {
        return this.name;
    }

    /**
     * Object text setter
     * @param {!string} name
     */
    setText(text) {
        Entry.assert(typeof text === 'string', 'object text must be string');
        this.text = text;
    }

    /**
     * Object script setter
     * @param {!xml script} script
     */
    setScript(script) {
        this.script = script;
    }

    /**
     * Object script getter
     * @return {!xml script} script
     */
    getScriptText() {
        return this.script.stringify();
    }

    /**
     * Initialize entity model if not exist
     * @param {!object model} model for object
     * @return {entity model}
     */
    initEntity(model) {
        const json = {};
        json.rotation = json.x = json.y = 0;
        json.direction = 90;

        if (this.objectType == 'sprite') {
            const dimension = model.sprite.pictures[0].dimension;
            json.regX = dimension.width / 2;
            json.regY = dimension.height / 2;
            let scale;
            const mainCategory = model.sprite.category.main;
            if (mainCategory == 'background' || mainCategory == 'new') {
                scale = Math.max(270 / dimension.height, 480 / dimension.width);
            } else if (mainCategory == 'new') {
                scale = 1;
            } else {
                scale = 200 / (dimension.width + dimension.height);
            }

            json.scaleX = json.scaleY = scale;
            json.width = dimension.width;
            json.height = dimension.height;
        } else if (this.objectType == 'textBox') {
            json.regX = 25;
            json.regY = 12;
            json.scaleX = json.scaleY = 1.5;
            json.width = 50;
            json.height = 24;
            json.text = model.text;
            if (model.options) {
                const options = model.options;
                let fontStyle = '';
                const {
                    fontSize = 20,
                    textAlign = 0,
                    scaleX = 1.5,
                    regX,
                    regY,
                    width,
                    height,
                } = options;
                if (options.bold) {
                    fontStyle += 'bold ';
                }
                if (options.italic) {
                    fontStyle += 'italic ';
                }

                json.underLine = options.underLine;
                json.strike = options.strike;
                if (typeof options.font === 'string') {
                    json.font = options.font;
                } else {
                    json.font = `${fontStyle}${fontSize}px ${options.font.family}`;
                }
                json.colour = options.colour;
                json.bgColor = options.bgColor || options.background;
                json.lineBreak = options.lineBreak;
                json.textAlign = textAlign;
                json.scaleX = json.scaleY = scaleX;
                if (options.lineBreak) {
                    json.width = width || 256;
                    json.height = height || json.width * 0.5625;
                    json.regX = regX || json.width / 2;
                    json.regY = regY || json.height / 2;
                }
            } else {
                json.underLine = false;
                json.strike = false;
                json.font = '20px Nanum Gothic';
                json.colour = '#000000';
                json.bgColor = '#ffffff';
            }
        }

        return json;
    }

    /**
     * Add picture object by picture model.
     * @param {picture model} picture
     */
    addPicture(picture, index) {
        picture.objectId = this.id;

        if (typeof index === 'undefined') {
            this.pictures.push(picture);
        } else {
            this.pictures.splice(index, 0, picture);
        }

        Entry.playground.injectPicture(this);
    }

    /**
     * Remove picture object.
     * @param {string} pictureId
     * @return {boolean} return true if success
     */
    removePicture(pictureId) {
        const pictures = this.pictures;
        if (pictures.length < 2) {
            return;
        }

        const playground = Entry.playground;
        const picture = this.getPicture(pictureId);

        pictures.splice(pictures.indexOf(picture), 1);
        if (picture === this.selectedPicture) {
            playground.selectPicture(pictures[0], true);
        }
        GEHelper.resManager.imageRemoved('EntityObject::removePicture');
        playground.injectPicture(this);
        playground.reloadPlayground();
    }

    /**
     * Get picture object by Id.
     * @param {?string} pictureId
     * @return {picture object}
     */
    getPicture(value) {
        //priority
        //1. pictureId
        //2. pictureName
        //3. index
        if (!value) {
            return this.selectedPicture;
        }

        value = `${value}`.trim();
        const pictures = this.pictures;
        const len = pictures.length;

        for (let i = 0; i < len; i++) {
            if (pictures[i].id == value) {
                return pictures[i];
            }
        }

        for (let i = 0; i < len; i++) {
            if (pictures[i].name == value) {
                return pictures[i];
            }
        }

        const checker = Entry.parseNumber(value);
        if (!(checker === false && typeof checker === 'boolean') && len >= checker && checker > 0) {
            return pictures[checker - 1];
        }
        return null;
    }

    getPictureIndex(value) {
        return this.pictures.indexOf(this.getPicture(value));
    }

    /**
     * Get previous picture object by Id.
     * @param {?string} pictureId
     * @return {picture object}
     */
    getPrevPicture(pictureId) {
        const pictures = this.pictures;
        let idx = this.getPictureIndex(pictureId);
        return pictures[idx === 0 ? pictures.length - 1 : --idx];
    }

    /**
     * Get next picture object by Id.
     * @param {?string} pictureId
     * @return {picture object}
     */
    getNextPicture(pictureId) {
        const pictures = this.pictures;
        const len = pictures.length;
        let idx = this.getPictureIndex(pictureId);
        return pictures[idx == len - 1 ? 0 : ++idx];
    }

    /**
     * Select picture object by Id.
     * @param {!string} pictureId
     * @return {picture object}
     */
    selectPicture(pictureId) {
        const picture = this.getPicture(pictureId);
        if (!picture) {
            throw new Error(`No picture with pictureId : ${pictureId}`);
        }

        this.selectedPicture = picture;
        this.entity.setImage(picture);
        this.updateThumbnailView();
    }

    selectSound(soundId) {
        const sound = this.getSound(soundId);
        if (!sound) {
            throw new Error(`No sound with soundId : ${soundId}`);
        }
        this.selectedSound = sound;
    }

    /**
     * Add sound to object
     * @param {sound model} sound
     */
    addSound(sound, index) {
        if (!sound.id) {
            sound.id = Entry.generateHash();
        }

        Entry.initSound(sound, index);

        if (typeof index === 'undefined') {
            this.sounds.push(sound);
        } else {
            this.sounds.splice(index, 0, sound);
        }

        Entry.playground.injectSound(this);
    }

    /**
     * Remove sound object.
     * @param {string} soundId
     */
    removeSound(soundId) {
        const playground = Entry.playground;
        const sound = this.getSound(soundId);

        const index = _findIndex(this.sounds, (sound) => sound.id === soundId);
        this.sounds.splice(index, 1);
        if (sound === this.selectedSound) {
            if (this.sounds?.length) {
                playground.selectSound(this.sounds[0], true);
            } else {
                this.selectedSound = undefined;
            }
        }

        Entry.playground.injectSound();
        Entry.playground.reloadPlayground();
    }

    /**
     * rotate method getter
     * @return {string}
     */
    getRotateMethod() {
        if (!this.rotateMethod) {
            this.rotateMethod = 'free';
        }

        return this.rotateMethod;
    }

    /**
     * rotate method setter
     * @param {string} rotateMethod
     */
    setRotateMethod(rotateMethod = 'free') {
        /** @type {string} */
        this.rotateMethod = rotateMethod;
        this.updateRotateMethodView();

        const stage = Entry.stage;
        const entity = stage.selectedObject && stage.selectedObject.entity;

        if (entity) {
            stage.updateObject();
            stage.updateHandle();
        }
    }

    initRotateValue(rotateMethod) {
        if (this.rotateMethod === rotateMethod) {
            return;
        }

        const entity = this.entity;
        const direction = entity.direction;
        entity.direction = direction !== undefined ? direction : 90.0;
        entity.rotation = 0.0;
        entity.flip = false;
    }

    /**
     * Add clone entity for clone block
     * If parameter given, this clone the parameter entity itself.
     * Otherwise, this clone this object's entity.
     * @param {?Entry.EntryObject} object
     * @param {?Entry.EntityObject} entity
     * @param {?xml block} script
     */
    addCloneEntity(object, entity, script) {
        if (this.clonedEntities.length > Entry.maxCloneLimit) {
            return;
        }

        const clonedEntity = new Entry.EntityObject(this);
        clonedEntity.isClone = true;

        entity = entity || this.entity;

        clonedEntity.injectModel(entity.picture || null, entity.toJSON());
        clonedEntity.snapshot_ = entity.snapshot_;

        if (entity.effect) {
            clonedEntity.effect = _.clone(entity.effect);
            clonedEntity.applyFilter();
        }

        Entry.engine.raiseEventOnEntity(clonedEntity, [clonedEntity, 'when_clone_start']);

        clonedEntity.isStarted = true;
        this.addCloneVariables(
            this,
            clonedEntity,
            entity ? entity.variables : null,
            entity ? entity.lists : null
        );

        this.clonedEntities.push(clonedEntity);
        let targetIndex = Entry.stage.selectedObjectContainer.getChildIndex(entity.object);

        const offsetCount = (entity.shapes.length ? 1 : 0) + (entity.paintShapes.length ? 1 : 0);
        targetIndex -= offsetCount + entity.stamps.length;

        Entry.stage.loadEntity(clonedEntity, targetIndex);

        if (entity.brush) {
            Entry.setCloneBrush(clonedEntity, entity.brush);
        }
    }

    /**
     * return true when object is selected
     * @return {Boolean}
     */
    isSelected() {
        return this.isSelected_;
    }

    /**
     * convert this object's data to JSON.
     * @return {JSON}
     */
    toJSON(isClone) {
        const json = {};
        json.id = isClone ? Entry.generateHash() : this.id;
        json.name = this.name;
        json.script = this.getScriptText();
        json.objectType = this.objectType;
        json.rotateMethod = this.getRotateMethod();
        json.scene = this.scene.id;
        json.sprite = {
            pictures: Entry.getPicturesJSON(this.pictures, isClone),
            sounds: Entry.getSoundsJSON(this.sounds, isClone),
        };
        if (this.objectType === 'textBox') {
            json.text = this.text;
        } else {
            json.selectedPictureId =
                json.sprite.pictures[this.pictures.indexOf(this.selectedPicture)].id;
        }
        json.lock = this.lock;
        json.entity = this.entity.toJSON();
        return json;
    }

    /**
     * destroy this object
     */
    destroy() {
        this.entity && this.entity.destroy();
        // generateWorkspaceView 에서 등록한 리스너. 삭제 버튼 말고 다른 경로(clearProject 등)로 지워도 해제한다.
        Entry.removeEventListener('run', this.setDisabled);
        Entry.removeEventListener('dispatchEventDidToggleStop', this.setEnabled);
        Entry.removeElement(this.view_);
    }

    /**
     * Get sound object by Id.
     * @param {?string} soundId
     * @return {sound object}
     */
    getSound(value) {
        //priority
        //1. soundId
        //2. soundName
        //3. index
        if (!value) {
            return this.selectedSound;
        }

        value = String(value).trim();
        const sounds = this.sounds;
        const len = sounds.length;

        for (let i = 0; i < len; i++) {
            if (sounds[i].id == value) {
                return sounds[i];
            }
        }

        for (let i = 0; i < len; i++) {
            if (sounds[i].name == value) {
                return sounds[i];
            }
        }

        const checker = Entry.parseNumber(value);
        if (!(checker === false && typeof checker === 'boolean') && len >= checker && checker > 0) {
            return sounds[checker - 1];
        }

        return null;
    }

    addCloneVariables({ id }, entity, variables, lists) {
        const _whereFunc = _.partial(_.filter, _, { object_: id });
        const _cloneFunc = (v) => v.clone();
        const { variables_, lists_ } = Entry.variableContainer;

        entity.variables = (variables || _whereFunc(variables_)).map(_cloneFunc);
        entity.lists = (lists || _whereFunc(lists_)).map(_cloneFunc);
    }

    getLock() {
        return this.lock;
    }

    setLock(bool) {
        this.lock = bool;
        Entry.stage.updateObject();
        return bool;
    }

    /**
     *  get only clonedEntities among clonedEntities except for stamp entity
     *  @return {Array<clone Entity> } entities
     */
    getClonedEntities() {
        return this.clonedEntities.concat();
    }

    clearExecutor() {
        this.script.clearExecutors();

        const clonedEntities = this.clonedEntities;
        for (let j = clonedEntities.length - 1; j >= 0; j--) {
            clonedEntities[j].removeClone(true);
        }
        this.entity.removeStamps();
    }

    addStorage() {
        Entry.dispatchEvent('addStorage', {
            type: 'object',
            data: this,
        });
    }

    enableContextMenu() {
        this._isContextMenuEnabled = true;
    }

    disableContextMenu() {
        this._isContextMenuEnabled = false;
    }

    isContextMenuEnabled() {
        return this._isContextMenuEnabled && Entry.objectEditable;
    }

    setDisabled = () => {
        if (this.nameView_) {
            this.nameView_.disabled = true;
        }
        if (this.rotateInput_) {
            this.rotateInput_.disabled = true;
        }
        if (this.directionInput_) {
            this.directionInput_.disabled = true;
        }
        if (this.coordinateView_) {
            this.coordinateView_.sizeInput_.disabled = true;
            this.coordinateView_.xInput_.disabled = true;
            this.coordinateView_.yInput_.disabled = true;
        }
    };

    setEnabled = () => {
        if (this.nameView_) {
            this.nameView_.disabled = false;
        }
        if (this.rotateInput_) {
            this.rotateInput_.disabled = false;
        }
        if (this.directionInput_) {
            this.directionInput_.disabled = false;
        }
        if (this.coordinateView_) {
            this.coordinateView_.sizeInput_.disabled = false;
            this.coordinateView_.xInput_.disabled = false;
            this.coordinateView_.yInput_.disabled = false;
        }
    };

    getIndex() {
        return Entry.container.getObjectIndex(this.id);
    }
};

// 오브젝트 목록 항목을 만들고 고치는 메서드는 object/ 에 나눠 두었다. 클래스 메서드처럼 열거되지 않게 붙인다.
[objectView, viewUpdate].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(Entry.EntryObject.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});
