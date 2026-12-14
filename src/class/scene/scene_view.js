// Scene 의 화면(장면 탭 목록, 추가·이전·다음 버튼, 장면 요소, 크기 맞춤)을 만드는 메서드.
// scene.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { Sortable } from '@entrylabs/tool';
import { STATIC_SCENES_COUNT } from './constants';

export default {
    /**
     * Control bar view generator.
     * @param {!Element} sceneView sceneView from Entry.
     * @param {?string} option for choose type of view.
     */
    generateView(sceneView, option) {
        this.view_ = sceneView;
        this.view_.addClass('entryScene');
        if (!option || option === 'workspace' || option === 'playground') {
            this.view_.addClass('entrySceneWorkspace');

            const listView = this.createListView();
            this.view_.appendChild(listView);
            this.listView_ = listView;

            if (Entry.sceneEditable) {
                const addButton = this.createAddButton();
                this.view_.appendChild(addButton);
                this.addButton_ = addButton;

                const scenePrevButton = this.scenePrevButton();
                const sceneNextButton = this.sceneNextButton();
                this.view_.appendChild(scenePrevButton);
                this.view_.appendChild(sceneNextButton);

                this.scenePrevButton = scenePrevButton;
                this.sceneNextButton = sceneNextButton;

                this.prevButton_ = scenePrevButton;
                this.nextButton_ = sceneNextButton;

                this.sceneListWidth = Entry.scene.listView_.offsetWidth;
                this.updateView();
            }
        }
    },

    createAddButton() {
        const addButton = Entry.createElement('span').addClass(
            'entrySceneElementWorkspace entrySceneAddButtonWorkspace'
        );

        addButton.bindOnClick((e) => {
            if (Entry.engine.isState('run')) {
                return;
            }
            Entry.do('sceneAdd', Entry.generateHash());
        });

        return addButton;
    },

    /**
     * prev scene button
     */
    scenePrevButton() {
        const prevButton = Entry.createElement('span').addClass(
            'entrySceneElementWorkspace entryScenePrevButtonWorkspace'
        );

        const prevBtn = document.createElement('span').addClass('prevBtn');
        prevButton.bindOnClick((e) => {
            this.selectScene(Entry.scene.getPrevScene());
        });

        prevButton.appendChild(prevBtn);

        return prevButton;
    },

    /**
     * next scene, add scene button
     */
    sceneNextButton() {
        const nextButton = Entry.createElement('span').addClass(
            'entrySceneElementWorkspace entrySceneNextButtonWorkspace'
        );

        const nextBtn = document.createElement('span').addClass('nextBtn');
        nextBtn.bindOnClick((e) => {
            this.selectScene(Entry.scene.getNextScene());
        });

        const addButton = document.createElement('span').addClass('addButton');
        addButton.bindOnClick((e) => {
            if (Entry.engine.isState('run')) {
                return;
            }
            Entry.do('sceneAdd', Entry.generateHash());
        });

        this.nextAddButton_ = addButton;
        nextButton.appendChild(nextBtn);
        nextButton.appendChild(addButton);

        return nextButton;
    },

    createListView() {
        const listView = Entry.createElement('div');
        listView.addClass('entrySceneListWorkspace');
        const observer = new ResizeObserver(() => {
            this.updateView();
        });
        observer.observe(listView);

        this.sceneSortableListWidget = new Sortable({
            data: {
                height: '100%',
                sortableTarget: ['entrySceneRemoveButtonWorkspace', 'entrySceneInputCover'],
                lockAxis: 'x',
                axis: 'x',
                items: this._getSortableSceneList(),
            },
            container: listView,
        });
        if (Entry.sceneEditable) {
            this.sceneSortableListWidget.on('change', ([newIndex, oldIndex]) => {
                Entry.scene.moveScene(newIndex, oldIndex);
            });
        }
        return listView;
    },

    updateSceneView() {
        const items = this._getSortableSceneList();
        if (this.sceneSortableListWidget) {
            setTimeout(() => {
                Entry.Utils.runWithScrollPreserved(this.listView_, () => {
                    this.sceneSortableListWidget.setData({ items });
                });
            }, 0);
        }
    },

    _getSortableSceneList() {
        if (!this.scenes_ || this.scenes_.length === 0) {
            return [];
        }

        return this.scenes_.map((value) => ({
            key: value.id,
            item: value.view,
        }));
    },

    /**
     * generate li element for scene
     * @param {!scene model} scene
     */
    generateElement(scene) {
        const viewTemplate = this.createViewTemplate(scene);
        Entry.Utils.disableContextmenu(viewTemplate);

        const nameField = this.createNameField(scene);
        viewTemplate.nameField = nameField;

        const sceneLeft = this.createSceneLeft();
        viewTemplate.appendChild(sceneLeft);

        const divide = this.createSceneDivider();
        viewTemplate.appendChild(divide);
        scene.inputWrapper = divide;
        divide.appendChild(nameField);

        const removeButtonCover = this.createRemoveButtonCover();
        viewTemplate.appendChild(removeButtonCover);

        if (Entry.sceneEditable) {
            scene.removeButton = this.createRemoveButton(scene, removeButtonCover);

            Entry.ContextMenu.onContextmenu(viewTemplate, (coordinate) => {
                const options = [
                    {
                        text: Lang.Workspace.duplicate_scene,
                        enable: Entry.engine.isState('stop') && !this.isMax(),
                        callback() {
                            Entry.scene.cloneScene(scene);
                        },
                    },
                ];
                Entry.ContextMenu.show(options, 'workspace-contextmenu', coordinate);
            });
        }

        scene.view = viewTemplate;

        return viewTemplate;
    },

    createRemoveButton(scene, removeButtonCover) {
        return Entry.createElement('button')
            .addClass('entrySceneRemoveButtonWorkspace')
            .bindOnClick((e) => {
                if (Entry.engine.isState('run')) {
                    return;
                }
                const isDeletable = Entry.scene.getScenes().length > 1;
                if (!isDeletable) {
                    Entry.toast.alert(
                        Lang.Msgs.runtime_error,
                        Lang.Workspace.Scene_delete_error,
                        false
                    );
                    return;
                }
                Entry.do('sceneRemove', scene.id);
            })
            .appendTo(removeButtonCover);
    },

    createRemoveButtonCover() {
        const removeButtonCover = Entry.createElement('span');
        removeButtonCover.addClass('entrySceneRemoveButtonCoverWorkspace');
        return removeButtonCover;
    },

    createSceneDivider() {
        const divide = Entry.createElement('span');
        divide.addClass('entrySceneInputCover');
        if (!Entry.sceneEditable) {
            divide.addClass('entryDisabledScene');
        }
        return divide;
    },

    createSceneLeft() {
        const sceneLeft = Entry.createElement('span');
        sceneLeft.addClass('entrySceneLeftWorkspace');
        return sceneLeft;
    },

    createNameField(scene) {
        const nameField = Entry.createElement('input');
        nameField.addClass('entrySceneFieldWorkspace');
        nameField.value = scene.name;

        nameField.addEventListener('keyup', ({ keyCode: code }) => {
            if (Entry.isArrowOrBackspace(code)) {
                return;
            }

            const applyValue = (value) => {
                value !== scene.name && Entry.do('sceneRename', scene.id, value);
                nameField.blur();
            };

            let value = nameField.value;

            if (code === 13) {
                applyValue(value);
            } else if (value.length > 10) {
                value = value.substring(0, 10);
                applyValue(value);
            }
        });
        nameField.addEventListener('blur', (e) => {
            if (nameField.value !== scene.name) {
                Entry.do('sceneRename', scene.id, nameField.value);
            }

            const { playground = {} } = Entry;
            const { mainWorkspace } = playground;
            if (mainWorkspace) {
                mainWorkspace.reDraw();
            }
        });

        if (!Entry.sceneEditable) {
            nameField.disabled = 'disabled';
        }

        return nameField;
    },

    createViewTemplate(scene) {
        const viewTemplate = Entry.createElement('div', scene.id);
        viewTemplate.addClass('entrySceneElementWorkspace  entrySceneButtonWorkspace minValue');
        $(viewTemplate).on('mousedown touchstart', (e) => {
            if (Entry.engine.isState('run')) {
                return;
            }
            if (Entry.scene.selectedScene !== scene) {
                Entry.do('sceneSelect', scene.id);
                if (e.type === 'touchstart') {
                    e.preventDefault();
                }
            }
        });
        return viewTemplate;
    },

    updateView() {
        if (!Entry.type || Entry.type === 'workspace') {
            const addBtnWidth = 72;
            const sceneListWidth = this.sceneListWidth + addBtnWidth + 170;
            const browserWidth = Entry.view_.offsetWidth;
            const maxSceneCount = Entry.scene.scenes_.length || STATIC_SCENES_COUNT;
            if (this.addButton_) {
                if (maxSceneCount >= STATIC_SCENES_COUNT) {
                    this.addButton_.addClass('entryRemove');
                    this.nextAddButton_.addClass('entryRemove');
                } else {
                    this.addButton_.removeClass('entryRemove');
                    this.prevButton_.removeClass('entryRemove');
                    this.nextButton_.removeClass('entryRemove');

                    if (sceneListWidth > browserWidth) {
                        this.addButton_.addClass('entryRemove');
                        this.nextAddButton_.removeClass('entryRemove');
                    } else {
                        this.nextButton_.addClass('entryRemove');
                        this.prevButton_.addClass('entryRemove');
                    }
                }
            }
        }
        this.updateSceneView();
        this.resize();
    },

    /**
     * resize html element by window size
     * @param {!scene model} scene
     */
    resize() {
        let i;
        let scene;
        const scenes = this.getScenes();
        const selectedScene = this.selectedScene;
        const addButton = this.addButton_;
        const firstScene = scenes[0];

        if (scenes.length === 0 || !firstScene) {
            return;
        }

        const startPos = $(firstScene.view).offset().left;
        const marginLeft = parseFloat($(selectedScene.view).css('margin-left'));
        let totalWidth = Math.floor($(this.view_).width() - startPos - 5);
        const LEFT_MARGIN = -40;

        let normWidth = startPos + 15;
        let diff = 0;
        let isSelectedView = false;
        let selectedViewWidth = 0;
        for (i in scenes) {
            scene = scenes[i];
            let view = scene.view;
            view.addClass('minValue');
            isSelectedView = view === this.selectedScene.view;
            view = $(view);

            const width = parseFloat(Entry.computeInputWidth(scene.name));
            const adjusted = (width * 10) / 9;
            if (scene === this.selectedScene) {
                diff = adjusted - width;
            }
            // $(scene.inputWrapper).width(adjusted + 'px');
            const viewWidth = view.width();
            if (isSelectedView) {
                selectedViewWidth = viewWidth;
            }
            normWidth += viewWidth + LEFT_MARGIN;
        }

        if (normWidth > totalWidth) {
            align();
        }

        function align() {
            const dummyWidth = 30.5;
            const len = scenes.length - 1;
            totalWidth =
                totalWidth -
                Math.round(selectedViewWidth || $(selectedScene.view).width()) -
                dummyWidth * len -
                diff;

            const fieldWidth = Math.floor(totalWidth / len);
            for (i in scenes) {
                scene = scenes[i];
                if (selectedScene.id != scene.id) {
                    scene.view.removeClass('minValue');
                    // $(scene.inputWrapper).width(fieldWidth);
                } else {
                    scene.view.addClass('minValue');
                }
            }
        }
    },

    getDom(query) {
        let scene;
        if (query.length > 1) {
            scene = this.getSceneById(query[1]);
        }

        switch (query[0]) {
            case 'addButton':
                return this.addButton_;
            case 'removeButton':
                return scene.removeButton;
            case 'nameField':
                return scene.view.nameField;
            case 'view':
                return scene.view;
            default:
                return;
        }
    },
};
