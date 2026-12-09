'use strict';

// Playground 의 소리 탭 화면을 만드는 메서드.
// playground.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { Sortable } from '@entrylabs/tool';
import SoundEditor from '../sound';
import _get from 'lodash/get';

const Entry = require('../../entry');

export default {
    /**
     * 소리 편집 기능 신규 개발시 해당 로직 삭제
     * @private
     */
    _createSoundEditView() {
        const soundEditView = Entry.createElement('div', 'entrySoundEdit').addClass(
            'entryPlaygroundSoundEdit'
        );

        return soundEditView;
    },

    /**
     * Generate sound view.
     * default view is shown when object is not selected.
     * @return {Element}
     * @param soundView
     */
    generateSoundView(soundView) {
        if (Entry.type === 'workspace') {
            const soundAdd = Entry.createElement('div', 'entryAddSound');
            soundAdd.addClass('entryPlaygroundAddSound');
            const innerSoundAdd = Entry.createElement('div', 'entryAddSoundInner').addClass(
                'entryPlaygroundAddSoundInner'
            );
            innerSoundAdd.bindOnClick(() => {
                if (!Entry.container || Entry.container.isSceneObjectsExist()) {
                    Entry.do('playgroundClickAddSound');
                } else {
                    Entry.toast.alert(
                        Lang.Workspace.add_object_alert,
                        Lang.Workspace.add_object_alert_msg
                    );
                }
            });
            innerSoundAdd.textContent = Lang.Workspace.sound_add;
            soundAdd.appendChild(innerSoundAdd);
            soundView.appendChild(soundAdd);
            const soundList = Entry.createElement('ul', 'entrySoundList').addClass(
                'entryPlaygroundSoundList'
            );

            soundView.appendChild(soundList);
            this.soundListView_ = soundList;
            this._soundAddButton = innerSoundAdd;

            const soundEditView = this._createSoundEditView();
            soundView.appendChild(soundEditView);
            this.soundEditor = new SoundEditor(soundEditView);
        }
    },

    initSortableSoundWidget() {
        if (this.soundSortableListWidget) {
            return;
        }

        this.soundSortableListWidget = new Sortable({
            data: {
                height: '100%',
                sortableTarget: ['entryPlaygroundSoundThumbnail'],
                lockAxis: 'y',
                items: this._getSortableSoundList(),
            },
            container: this.soundListView_,
        }).on('change', ([newIndex, oldIndex]) => {
            Entry.playground.moveSound(newIndex, oldIndex);
        });
    },

    updateSoundsView() {
        if (this.soundSortableListWidget) {
            Entry.Utils.runWithScrollPreserved(this.soundListView_, () => {
                this.soundSortableListWidget.setData({
                    items: this._getSortableSoundList(),
                });
            });
        }

        this.reloadPlayground();
    },

    _getSortableSoundList() {
        if (!this.object || !this.object.sounds) {
            return [];
        }
        const id = this.object.id;
        return this.object.sounds.map((value) => ({
            key: `${id}-${value.id}`,
            item: value.view,
        }));
    },

    /**
     * Inject sound
     */
    injectSound(isSelect = true) {
        const view = this.soundListView_;
        if (!view) {
            return;
        }

        if (!this.object) {
            delete Entry.stage.selectedObject;
        } else {
            (this.object.sounds || []).forEach((sound, i) => {
                const soundLengthView = _get(sound, 'view.soundLengthView');
                if (soundLengthView) {
                    soundLengthView.textContent = `${sound.duration} ${Lang.General.second}`;
                } else {
                    Entry.playground.generateSoundElement(sound);
                }

                const element = sound.view;
                element.orderHolder.textContent = i + 1;
            });

            if (isSelect) {
                if (this.object.selectedSound) {
                    this.selectSound(this.object.selectedSound);
                } else {
                    this.unselectSound();
                }
            }
        }

        this.updateSoundsView();
    },

    /**
     * Move sound in this.object.sounds
     * this method is for sortable
     * @param {!number} start
     * @param {!number} end
     */
    moveSound(start, end) {
        if (this.object.sounds) {
            this.object.sounds.splice(end, 0, this.object.sounds.splice(start, 1)[0]);
            this.injectSound();
        }
    },

    /**
     * Add sound
     * @param {sound model} sound
     * @param {boolean} NotForView if this is true, add element into object also.
     */
    addSound(sound, NotForView, isNew, isSelect = true) {
        const tempSound = _.clone(sound);
        delete tempSound.view;
        if (isNew === true) {
            delete tempSound.id;
        }

        sound = Entry.Utils.copy(tempSound);
        if (!sound.id) {
            sound.id = Entry.generateHash();
        }
        sound.name = Entry.getOrderedName(sound.name, this.object.sounds);

        this.generateSoundElement(sound);
        Entry.do('objectAddSound', sound.objectId || this.object.id, sound, isSelect);
    },

    downloadSound(soundId) {
        const sound = Entry.playground.object.getSound(soundId);
        Entry.dispatchEvent('downloadSound', sound);
    },

    generateSoundElement(sound) {
        const element = Entry.createElement('sound', sound.id).addClass(
            'entryPlaygroundSoundElement'
        );
        sound.view = element;
        element.sound = sound;

        Entry.Utils.disableContextmenu(sound.view);
        Entry.ContextMenu.onContextmenu(sound.view, (coordinate) => {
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
                        const newSound = Entry.playground.object.getSound(sound.id);
                        Entry.playground.addSound(newSound, true, true);
                    },
                },
                {
                    text: Lang.Workspace.context_remove,
                    callback() {
                        const result = Entry.do(
                            'objectRemoveSound',
                            Entry.playground.object.id,
                            sound
                        );
                        if (result) {
                            Entry.removeElement(element);
                            Entry.dispatchEvent('removeSound', sound);
                            Entry.toast.success(
                                Lang.Workspace.sound_remove_ok,
                                `${sound.name} ${Lang.Workspace.sound_remove_ok_msg}`
                            );
                        } else {
                            Entry.toast.alert(Lang.Workspace.sound_remove_fail, '');
                        }
                        Entry.removeElement(element);
                    },
                },
                {
                    text: Lang.Workspace.context_download_sound,
                    callback() {
                        Entry.playground.downloadSound(sound.id);
                    },
                },
            ];
            Entry.ContextMenu.show(options, 'workspace-contextmenu', coordinate);
        });

        element.orderHolder = Entry.createElement('div')
            .addClass('entryPlaygroundSoundOrder')
            .appendTo(element);

        const thumbnailView = Entry.createElement('div')
            .addClass('entryPlaygroundSoundThumbnail entryPlaygroundSoundPlay')
            .appendTo(element);
        let isPlaying = false;
        let soundInstance;

        element.bindOnClick(() => {
            if (!this.object.sounds || !this.object.sounds.length) {
                return;
            }
            const isExist = this.object.sounds.some((os) => os.id === sound.id);
            if (isExist) {
                this.selectSound(sound);
            }
        });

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

        thumbnailView.bindOnClick(() => {
            this.selectSound(sound);

            if (isPlaying) {
                isPlaying = false;
                thumbnailView.removeClass('entryPlaygroundSoundStop');
                thumbnailView.addClass('entryPlaygroundSoundPlay');
                soundInstance.dispatchEvent('complete');
                soundInstance.stop();
                return;
            } else {
                isPlaying = true;
                thumbnailView.removeClass('entryPlaygroundSoundPlay');
                thumbnailView.addClass('entryPlaygroundSoundStop');
                soundInstance = Entry.Utils.playSound(sound.id);
                Entry.Utils.addSoundInstances(soundInstance);
            }

            soundInstance.addEventListener('complete', () => {
                thumbnailView.removeClass('entryPlaygroundSoundStop');
                thumbnailView.addClass('entryPlaygroundSoundPlay');
                isPlaying = false;
            });
        });

        const nameView = Entry.createElement('input')
            .addClass('entryPlaygroundSoundName')
            .appendTo(element);
        nameView.sound = sound;
        nameView.value = sound.name;

        Entry.attachEventListener(nameView, 'blur', nameViewBlur);

        function nameViewBlur() {
            if (this.value.trim() === '') {
                return Entry.modal.alert(Lang.Workspace.enter_the_name).then(() => {
                    nameView.focus();
                });
            }

            let nameViewArray = $('.entryPlaygroundSoundName');
            if (nameViewArray.length !== Entry.playground.object.sounds.length) {
                nameViewArray = nameViewArray.slice(0, -1); // pop last element (드래그 시 발생하는 임시 엘리먼트임)
            }

            for (let i = 0; i < nameViewArray.length; i++) {
                if (nameViewArray.eq(i).val() == nameView.value && nameViewArray[i] != this) {
                    return Entry.modal.alert(Lang.Workspace.name_already_exists).then(() => {
                        nameView.focus();
                    });
                }
            }
            const newValue = this.value;
            this.sound.name = newValue;
            Entry.playground.reloadPlayground();
        }

        nameView.onkeypress = Entry.Utils.blurWhenEnter;
        const soundLengthView = Entry.createElement('div')
            .addClass('entryPlaygroundSoundLength')
            .appendTo(element);
        soundLengthView.textContent = `${sound.duration} ${Lang.General.second}`;
        element.soundLengthView = soundLengthView;
        const removeButton = Entry.createElement('div').addClass('entryPlayground_del');
        const { Buttons = {} } = Lang || {};
        const { delete: delText = '삭제' } = Buttons;
        removeButton.appendTo(element).innerText = delText;
        removeButton.bindOnClick(() => {
            try {
                Entry.Utils.forceStopSounds();
                const result = Entry.do('objectRemoveSound', Entry.playground.object.id, sound);
                if (result) {
                    Entry.dispatchEvent('removeSound', sound);
                    Entry.toast.success(
                        Lang.Workspace.sound_remove_ok,
                        `${sound.name} ${Lang.Workspace.sound_remove_ok_msg}`
                    );
                } else {
                    Entry.toast.alert(Lang.Workspace.sound_remove_fail, '');
                }
                Entry.removeElement(element);
            } catch (e) {
                Entry.toast.alert(Lang.Workspace.sound_remove_fail, '');
            }
        });
    },

    selectSound(sound) {
        this.object.sounds.forEach((item) => {
            if (item.id !== sound.id) {
                item.view.removeClass('entrySoundSelected');
            } else {
                item.view.addClass('entrySoundSelected');
            }
        });

        let objectId_;
        if (sound && sound.id) {
            objectId_ = Entry.container.selectSound(sound.id, sound.objectId);
        }

        if (this.object.id === objectId_) {
            if (!sound.objectId) {
                sound.objectId = this.object.id;
            }
            Entry.dispatchEvent('soundSelected', sound, this.object);
        }
    },

    unselectSound() {
        Entry.dispatchEvent('soundUnselected');
    },

    setSound(sound) {
        const objectSound = Entry.container.setSound(sound);
        if (objectSound?.view) {
            objectSound.view.sound = objectSound;
        }
        const soundLengthView = _get(objectSound, 'view.soundLengthView');
        if (soundLengthView) {
            soundLengthView.textContent = `${objectSound.duration} ${Lang.General.second}`;
        }
        return objectSound;
    },
};
