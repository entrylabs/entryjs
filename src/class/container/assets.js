// Container 의 오브젝트의 모양·소리를 고르고 모양 이미지를 캐시하는 메서드.
// container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

const assets = {
    /**
     * Set Pictures
     * @param {!Object picture} picture
     */
    setPicture(picture) {
        const pictures = this.getObject(picture.objectId).pictures;
        const index = _.findIndex(pictures, ({ id }) => id === picture.id);
        if (!~index) {
            throw new Error('No picture found');
        }
        pictures[index] = Object.assign(
            _.pick(picture, [
                'dimension',
                'id',
                'filename',
                'fileurl',
                'thumbUrl',
                'name',
                'imageType',
            ]),
            { view: pictures[index].view }
        );
    },

    /**
     * Set Pictures
     * @param {!String} pictureId
     */
    selectPicture(pictureId, objectId) {
        const object = this.getObject(objectId);
        const picture_ = object.getPicture(pictureId);
        if (picture_) {
            object.selectedPicture = picture_;
            object.entity.setImage(picture_);
            object.updateThumbnailView();
            this.sortableListViewWidget.setData({
                items: this._getSortableObjectList(),
            });
            return object.id;
        }
        throw new Error('No picture found');
    },

    selectSound(soundId, objectId) {
        const object = this.getObject(objectId);
        const sound = object.getSound(soundId);
        if (sound) {
            object.selectedSound = sound;
            return object.id;
        }
        throw new Error('No sound found');
    },

    /**
     * @deprecated 새로운 리소스 관리자 생겨서 이제 사용안함
     * Get cached picture
     * @param {!string} pictureId
     * @return {?createjs.Image}
     */
    getCachedPicture(pictureId) {
        Entry.assert(typeof pictureId === 'string', 'pictureId must be string');
        return this.cachedPicture[pictureId];
    },

    /**
     * @deprecated 새로운 리소스 관리자 생겨서 이제 사용안함
     * cache picture
     * @param {!picture object} pictureModel
     */
    cachePicture(pictureId, image) {
        this.cachedPicture[pictureId] = image;
    },

    /**
     * @deprecated 새로운 리소스 관리자 생겨서 이제 사용안함
     * @param entity
     * @param pictures
     * @param isClone
     */
    unCachePictures(entity, pictures, isClone) {
        if (!entity || !pictures) {
            return;
        }
        let entityId;

        if (pictures.constructor !== Array) {
            pictures = [pictures];
        }

        if (entity.constructor === Entry.EntityObject) {
            entityId = entity.id;
        } else {
            entityId = entity;
        }

        pictures.forEach(({ id }) => {
            delete this.cachedPicture[id + (isClone ? '' : entityId)];
        });
    },

    setSound(sound) {
        const sounds = this.getObject(sound.objectId).sounds;
        const index = _.findIndex(sounds, ({ id }) => id === sound.id);
        if (!~index) {
            throw new Error('No sound found');
        }
        const path =
            sound.fileurl ||
            `${Entry.defaultPath}/uploads/${sound.filename.substring(
                0,
                2
            )}/${sound.filename.substring(2, 4)}/${Entry.soundPath}${sound.filename}${
                sound.ext || '.mp3'
            }`;
        sounds[index] = Object.assign(
            _.pick(sound, [
                'duration',
                'ext',
                'fileurl',
                'filename',
                'id',
                'label',
                'name',
                'path',
            ]),
            {
                view: sounds[index].view,
                path,
            }
        );
        return sounds[index];
    },
};

export default assets;
