// Container 의 오브젝트 목록 화면(목록 영역, 정렬, 목록 갱신, 항목 DOM 조회·스크롤)을 다루는 메서드.
// container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { Draggable } from '@entrylabs/tool';

export default {
    /**
     * Control bar view generator.
     * @param {!Element} containerView containerView from Entry.
     */
    generateView(containerView) {
        this._view = containerView;
        this._view.addClass('entryContainer');
        this._view.addClass('entryContainerWorkspace');
        this._view.setAttribute('id', 'entryContainerWorkspaceId');

        const addButton = Entry.createElement('div')
            .addClass('entryAddObjectWorkspace')
            .bindOnClick(() => {
                Entry.dispatchEvent('openSpriteManager');
            });
        addButton.textContent = Lang.Workspace.add_object;

        const ulWrapper = Entry.createElement('div');
        this._view.appendChild(ulWrapper);

        // const scroll = new Simplebar(ulWrapper, { autoHide: false });
        const scrollWrapper = ulWrapper;
        let baseClass = 'entryContainerListWorkspaceWrapper';
        if (Entry.isForLecture) {
            baseClass += ' lecture';
        }
        scrollWrapper.addClass(baseClass);
        Entry.Utils.disableContextmenu(scrollWrapper);

        const longPressEvent = (e) => {
            let longPressTimer = null;
            const doc = $(document);

            longPressTimer = setTimeout(() => {
                if (longPressTimer) {
                    longPressTimer = null;
                    this._rightClick(e);
                }
            }, 1000);

            const event = Entry.Utils.convertMouseEvent(e);
            const mouseDownCoordinate = { x: event.clientX, y: event.clientY };

            // 움직임 포착된 경우 타이머 종료
            doc.bind('mousemove.container touchmove.container', (e) => {
                const event = Entry.Utils.convertMouseEvent(e);
                const moveThreshold = 5;
                if (!mouseDownCoordinate) {
                    return;
                }
                const diff = Math.sqrt(
                    Math.pow(event.pageX - mouseDownCoordinate.x, 2) +
                        Math.pow(event.pageY - mouseDownCoordinate.y, 2)
                );

                if (diff > moveThreshold && longPressTimer) {
                    clearTimeout(longPressTimer);
                    longPressTimer = null;
                }
            });

            // 터치가 끝난 경우 타이머 종료
            doc.bind('mouseup.container touchend.container', () => {
                doc.unbind('.container');
                if (longPressTimer) {
                    clearTimeout(longPressTimer);
                    longPressTimer = null;
                }
            });
        };
        /*
         * 오른쪽 버튼 클릭 시 컨텍스트메뉴 발생
         */
        scrollWrapper.addEventListener('mousedown', (e) => {
            if (Entry.Utils.isRightButton(e)) {
                e.stopPropagation();
                this._rightClick(e);
            }

            if (Entry.isMobile()) {
                e.stopPropagation();
                longPressEvent(e);
            }
        });

        /*
         * 터치 디바이스의 롱클릭 대응. touch 1초간 유지시 컨텍스트메뉴 발생.
         * 현재위치에서 일정 범위 이상 벗어난 경우취소
         */
        scrollWrapper.addEventListener('touchstart', (e) => {
            if (e.eventFromEntryObject) {
                return;
            }

            longPressEvent(e);
        });

        const extensionListView = Entry.createElement('ul');
        scrollWrapper.appendChild(extensionListView);
        this._extensionListView = Entry.Dom(extensionListView, {
            class: 'entryContainerExtensions',
        });

        const listView = Entry.createElement('ul').addClass('entryContainerListWorkspace');
        scrollWrapper.appendChild(listView);
        this.listView_ = listView;

        this.enableSort();
    },

    enableSort() {
        if (this.sortableListViewWidget) {
            this.sortableListViewWidget.setData({
                disabled: false,
            });
        } else {
            const draggableOption = {};
            if (Entry.isMobile()) {
                draggableOption.lockAxis = 'y';
                draggableOption.distance = 50;
            }
            this.sortableListViewWidget = new Draggable({
                data: {
                    ...draggableOption,
                    canSortable: true,
                    sortableTarget: ['entryObjectThumbnailWorkspace'],
                    items: this._getSortableObjectList(),
                    itemShadowStyle: {
                        position: 'absolute',
                        height: '100%',
                        width: '100%',
                        backgroundColor: '#8aa3b2',
                        border: 'solid 1px #728997',
                    },
                    onDragActionChange: (isDragging, key) => {
                        if (!Entry.objectEditable) {
                            return;
                        }
                        Entry.ContextMenu.hide();
                        if (isDragging) {
                            this.selectedObject.setObjectFold(isDragging, true);
                        } else {
                            this.selectedObject.resetObjectFold();
                        }
                        Entry.playground.setBackpackPointEvent(isDragging);
                        this.dragObjectKey = key;
                        this.isObjectDragging = isDragging;
                    },
                    onChangeList: (newIndex, oldIndex) => {
                        if (!Entry.objectEditable) {
                            return;
                        }
                        if (newIndex !== oldIndex) {
                            Entry.do('objectReorder', newIndex, oldIndex);
                        }
                    },
                },
                container: this.listView_,
            });
        }
    },

    updateSortableObjectList(objects) {
        this.sortableListViewWidget.setData({
            items: this._getSortableObjectList(objects),
        });
    },

    _getSortableObjectList(objects) {
        const targetObjects = objects || this.currentObjects_ || [];

        return targetObjects.map((value) => {
            const { id, view_, thumbUrl } = value;
            return {
                key: id,
                item: view_,
                image: thumbUrl,
            };
        });
    },

    /**
     * disable sort.
     */
    disableSort() {
        const view = this.listView_;

        if (!view) {
            return;
        }

        this.sortableListViewWidget.setData({ disabled: true });
    },

    /**
     * update list view to sort item.
     */
    updateListView() {
        const view = this.listView_;

        if (!view) {
            return;
        }

        let objs = this.getCurrentObjects().slice();

        const ret = objs.filter(({ index }) => index !== undefined);

        if (ret.length === objs.length) {
            objs = objs.sort((a, b) => a.index - b.index);
        }

        objs.forEach((obj) => {
            !obj.view_ && obj.generateView();
        });

        Entry.stage.sortZorder();
        this.updateSortableObjectList(objs);
        return true;
    },

    /**
     * get Pictures element
     * @param {!String} pictureId
     */
    getPictureElement(pictureId, objectId) {
        const object = this.getObject(objectId);
        const picture = object.getPicture(pictureId);
        if (picture) {
            return picture.view;
        } else {
            throw new Error('No picture found');
        }
    },

    blurAllInputs() {
        this.getSceneObjects().map(({ view_ }) => {
            $(view_).find('input').blur();
        });
    },

    getView() {
        return this._view;
    },

    // dummy
    resize() {
        return;
    },

    getDom(query) {
        if (query.length >= 1) {
            switch (query.shift()) {
                case 'objectIndex':
                    return this.objects_[query.shift()].getDom(query);
                case 'objectId':
                    return this.getObject(query.shift()).getDom(query);
            }
        }
    },

    scrollToObject(ObjectId) {
        const { view_ } = this.getObject(ObjectId);

        view_ && view_.scrollIntoView();
        document.body.scrollIntoView();
    },
};
