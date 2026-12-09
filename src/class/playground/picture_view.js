'use strict';

// Playground 의 모양 탭 화면을 만드는 메서드.
// playground.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { Sortable } from '@entrylabs/tool';

const Entry = require('../../entry');

export default {
    /**
     * Generate picture view.
     * @param {!Element} pictureView
     * @return {Element}
     */
    generatePictureView(PictureView) {
        if (Entry.type === 'workspace') {
            const pictureAdd = Entry.createElement('div', 'entryAddPicture')
                .addClass('entryPlaygroundAddPicture')
                .appendTo(PictureView);

            const innerPictureAdd = Entry.createElement('div', 'entryAddPictureInner')
                .addClass('entryPlaygroundAddPictureInner')
                .bindOnClick(() => {
                    if (!Entry.container || Entry.container.isSceneObjectsExist()) {
                        Entry.do('playgroundClickAddPicture');
                    } else {
                        Entry.toast.alert(
                            Lang.Workspace.add_object_alert,
                            Lang.Workspace.add_object_alert_msg
                        );
                    }
                })
                .appendTo(pictureAdd);
            innerPictureAdd.textContent = Lang.Workspace.picture_add;
            this._pictureAddButton = innerPictureAdd;

            const innerDrawNewPicture = Entry.createElement('div', 'entryNewPictureInner')
                .addClass('entryPlaygroundNewPictureInner')
                .bindOnClick(() => {
                    this.painter.newPicture();
                })
                .appendTo(pictureAdd);
            innerDrawNewPicture.textContent = Lang.Workspace.draw_new;
            this._drawNewPictureButton = innerDrawNewPicture;

            this.pictureListView_ = Entry.createElement('ul', 'entryPictureList')
                .addClass('entryPlaygroundPictureList')
                .appendTo(PictureView);

            const painterDom = Entry.createElement('div', 'entryPainter')
                .addClass('entryPlaygroundPainter')
                .appendTo(PictureView);

            switch (Entry.paintMode) {
                case 'entry-paint':
                    this.painter = new Entry.Painter(painterDom);
                    break;
                case 'literallycanvas':
                    this.painter = new Entry.LiterallycanvasPainter(painterDom);
                    break;
            }
        }
    },

    initSortablePictureWidget() {
        if (this.pictureSortableListWidget) {
            return;
        }

        this.pictureSortableListWidget = new Sortable({
            data: {
                height: '100%',
                sortableTarget: ['entryPlaygroundPictureThumbnail'],
                lockAxis: 'y',
                items: this._getSortablePictureList(),
            },
            container: this.pictureListView_,
        }).on('change', ([newIndex, oldIndex]) => {
            Entry.playground.movePicture(newIndex, oldIndex);
        });
    },

    updatePictureView() {
        if (this.pictureSortableListWidget) {
            Entry.Utils.runWithScrollPreserved(this.pictureListView_, () => {
                this.pictureSortableListWidget.setData({ items: [] });
                this.pictureSortableListWidget.setData({
                    items: this._getSortablePictureList(),
                });
            });
        }
        this.reloadPlayground();
    },

    _getSortablePictureList() {
        if (!this.object || !this.object.pictures) {
            return [];
        }
        const id = this.object.id;
        return this.object.pictures.map((value) => ({
            key: `${id}-${value.id}`,
            item: value.view,
        }));
    },

    /**
     * Inject picture
     */
    injectPicture(isSelect = true) {
        const view = this.pictureListView_;
        if (!view) {
            return;
        }

        if (!this.object) {
            this.painter.lc && this.painter.lc.pointerDown();
            delete Entry.stage.selectedObject;
            Entry.dispatchEvent('pictureSelected');
        } else {
            (this.object.pictures || []).forEach((picture, i) => {
                !picture.view && Entry.playground.generatePictureElement(picture);
                const element = picture.view;
                element.orderHolder.textContent = i + 1;
            });

            isSelect && this.selectPicture(this.object.selectedPicture);
        }

        this.updatePictureView();
    },

    /**
     * Add picture
     * @param {picture model} picture
     */
    addPicture(picture, isNew, isSelect = true) {
        const tempPicture = _.clone(picture);

        if (isNew === true) {
            delete tempPicture.id;
        }
        delete tempPicture.view;

        picture = Entry.Utils.copy(tempPicture);
        if (!picture.id) {
            picture.id = Entry.generateHash();
        }

        picture.name = Entry.getOrderedName(picture.name, this.object.pictures);

        this.generatePictureElement(picture);

        Entry.do('objectAddPicture', picture.objectId || this.object.id, picture, isSelect);
    },

    /**
     * set picture
     * @param {picture}
     */
    setPicture(picture) {
        const element = Entry.container.getPictureElement(picture.id, picture.objectId);
        const $element = $(element);
        if (element) {
            picture.view = element;
            element.picture = picture;

            const thumbnailView = $element.find(`#t_${picture.id}`)[0];
            if (picture.thumbUrl || picture.fileurl) {
                thumbnailView.style.backgroundImage = `url("${picture.thumbUrl || picture.fileurl}")`;
            } else {
                // deprecated
                const fileName = picture.filename;
                thumbnailView.style.backgroundImage = `url("${
                    Entry.defaultPath
                }/uploads/${fileName.substring(0, 2)}/${fileName.substring(
                    2,
                    4
                )}/thumb/${fileName}.png")`;
            }
            const sizeView = $element.find(`#s_${picture.id}`)[0];
            sizeView.textContent = `${picture.dimension.width} X ${picture.dimension.height}`;
        }

        Entry.container.setPicture(picture);
        // Entry.playground.object.setPicture(picture);
    },

    /**
     * Download a picture
     * @param {!String} pictureId
     */
    downloadPicture(pictureId) {
        const picture = Entry.playground.object.getPicture(pictureId);
        const { imageType = 'png' } = picture;
        Entry.dispatchEvent('downloadPicture', picture);
    },

    /**
     * Clone picture
     * @param {!String} pictureId
     */
    clonePicture(pictureId) {
        const sourcePicture = Entry.playground.object.getPicture(pictureId);
        this.addPicture(sourcePicture, true);
    },

    /**
     * Select picture
     * @param {picture}
     */
    selectPicture(picture, removed) {
        const pictures = this.object.pictures;
        for (let i = 0, len = pictures.length; i < len; i++) {
            const target = pictures[i];
            const view = target.view;
            if (target.id === picture.id) {
                view.addClass('entryPictureSelected');
            } else {
                view.removeClass('entryPictureSelected');
            }
        }

        let objectId_;
        if (picture && picture.id) {
            objectId_ = Entry.container.selectPicture(picture.id, picture.objectId);
        }

        if (this.object.id === objectId_) {
            if (!picture.objectId) {
                picture.objectId = this.object.id;
            }
            Entry.dispatchEvent('pictureSelected', picture, removed);
        }

        this.updateObjectTitle(this.object);
    },

    /**
     * Move picture in this.object.pictures
     * this method is for sortable
     * @param {!number} start
     * @param {!number} end
     */
    movePicture(start, end) {
        this.object.pictures.splice(end, 0, this.object.pictures.splice(start, 1)[0]);
        this.injectPicture();
    },

    generatePictureElement(picture) {
        const element = Entry.createElement('li', picture.id)
            .addClass('entryPlaygroundPictureElement')
            .bindOnClick(function () {
                Entry.playground.selectPicture(this.picture);
            });
        picture.view = element;
        element.picture = picture;

        Entry.Utils.disableContextmenu(picture.view);
        Entry.ContextMenu.onContextmenu(picture.view, (coordinate) => {
            const options = [
                {
                    text: Lang.Workspace.context_rename,
                    callback() {
                        nameView.focus();
                    },
                },
                {
                    text: Lang.Workspace.context_duplicate,
                    callback() {
                        Entry.playground.clonePicture(picture.id);
                    },
                },
                {
                    text: Lang.Workspace.context_remove,
                    callback() {
                        Entry.playground._removePicture(picture, element);
                    },
                },
                {
                    text: Lang.Workspace.context_download_image,
                    callback() {
                        Entry.playground.downloadPicture(picture.id);
                    },
                },
            ];
            Entry.ContextMenu.show(options, 'workspace-contextmenu', coordinate);
        });

        element.orderHolder = Entry.createElement('div')
            .addClass('entryPlaygroundPictureOrder')
            .appendTo(element);

        const thumbnailView = Entry.createElement('div', `t_${picture.id}`).addClass(
            'entryPlaygroundPictureThumbnail'
        );

        let mouseDownCoordinate;
        const moveThreshold = 5;
        thumbnailView.addEventListener('touchstart', (e) => {
            const event = Entry.Utils.convertMouseEvent(e);
            mouseDownCoordinate = { y: event.clientY };
        });

        thumbnailView.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const event = Entry.Utils.convertMouseEvent(e);
            if (Math.abs(event.clientY - mouseDownCoordinate.y) > moveThreshold) {
                Entry.ContextMenu.hide();
            }
        });

        if (picture.thumbUrl || picture.fileurl) {
            thumbnailView.style.backgroundImage = `url("${picture.thumbUrl || picture.fileurl}")`;
        } else {
            // deptecated
            const fileName = picture.filename;
            thumbnailView.style.backgroundImage = `url("${
                Entry.defaultPath
            }/uploads/${fileName.substring(0, 2)}/${fileName.substring(
                2,
                4
            )}/thumb/${fileName}.png")`;
        }
        element.appendChild(thumbnailView);
        const nameView = Entry.createElement('input')
            .addClass('entryPlaygroundPictureName')
            .addClass('entryEllipsis');
        nameView.picture = picture;
        nameView.value = picture.name;
        Entry.attachEventListener(nameView, 'blur', this.nameViewBlur.bind(this));
        Entry.attachEventListener(nameView, 'focus', (e) => {
            this.nameView = e.target;
            this.nameViewFocus = true;
        });

        nameView.onkeypress = Entry.Utils.blurWhenEnter;
        element.appendChild(nameView);
        Entry.createElement('div', `s_${picture.id}`)
            .addClass('entryPlaygroundPictureSize')
            .appendTo(element).textContent =
            `${picture.dimension.width} X ${picture.dimension.height}`;

        const removeButton = Entry.createElement('div').addClass('entryPlayground_del');
        const { Buttons = {} } = Lang || {};
        const { delete: delText = '삭제' } = Buttons;
        removeButton.appendTo(element).innerText = delText;
        removeButton.bindOnClick((e) => {
            try {
                e.stopPropagation();
                this._removePicture(picture, element);
            } catch (e) {
                Entry.toast.alert(
                    Lang.Workspace.shape_remove_fail,
                    Lang.Workspace.shape_remove_fail_msg
                );
            }
        });
    },

    _removePicture(picture, element) {
        if (Entry.playground.object.pictures.length > 1) {
            Entry.do('objectRemovePicture', picture.objectId, picture);
            Entry.removeElement(element);
            Entry.toast.success(
                Lang.Workspace.shape_remove_ok,
                `${picture.name} ${Lang.Workspace.shape_remove_ok_msg}`
            );
        } else {
            Entry.toast.alert(
                Lang.Workspace.shape_remove_fail,
                Lang.Workspace.shape_remove_fail_msg
            );
        }
    },

    showPictureCurtain() {
        this.pictureCurtainView_ && this.pictureCurtainView_.removeClass('entryRemove');
    },

    hidePictureCurtain() {
        this.pictureCurtainView_ && this.pictureCurtainView_.addClass('entryRemove');
    },
};
