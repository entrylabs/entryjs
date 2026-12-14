'use strict';

// Playground 의 나의 보관함(백팩) 화면을 만드는 메서드.
// playground.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { Backpack } from '@entrylabs/tool';
import EntryEvent from '@entrylabs/event';

const Entry = require('../../entry');

export default {
    createBackPackView(backPackView) {
        this.backPack = new Backpack({
            isShow: false,
            data: {
                items: [],
                onClose: () => {
                    Entry.dispatchEvent('closeBackPack');
                },
                onRemoveItem: (id) => {
                    Entry.dispatchEvent('removeBackPackItem', id);
                },
                onChangeTitle: (id, title) => {
                    Entry.dispatchEvent('changeBackPackTitle', id, title);
                },
                onCustomDragEnter: ({ type, value, onDragEnter }) => {
                    if (Entry.GlobalSvg.isShow && Entry.GlobalSvg.canAddStorageBlock) {
                        const { _view = {} } = Entry.GlobalSvg;
                        onDragEnter({
                            type: 'block',
                            value: _view,
                        });
                    } else if (Entry.container.isObjectDragging) {
                        onDragEnter({
                            type: 'object',
                            value: Entry.container.dragObjectKey,
                        });
                    }
                },
                onDropItem: ({ type, value }) => {
                    if (type === 'object') {
                        const object = Entry.container.getObject(value);
                        object.addStorage();
                    } else if (type === 'block') {
                        if (value.addStorage) {
                            value.addStorage();
                        }
                    }
                },
            },
            container: this.backPackView,
        });
        this.blockBackPackArea = Entry.Dom('div')
            .addClass('blockBackPackDrop')
            .appendTo(backPackView);
        this.objectBackPackArea = Entry.Dom('div')
            .addClass('objectBackPackDrop')
            .appendTo(backPackView);
        const icon = Entry.Dom('div', {
            class: 'blockBackPackIcon',
        });
        const desc = Entry.Dom('div', {
            class: 'blockBackPackDesc',
            text: Lang.Workspace.playground_block_drop,
        });
        const desc2 = Entry.Dom('div', {
            class: 'objectBackPackDesc',
            text: Lang.Workspace.container_object_drop,
        });
        this.blockBackPackArea.append(icon);
        this.blockBackPackArea.append(desc);
        this.objectBackPackArea.append(icon.clone());
        this.objectBackPackArea.append(desc2);

        const { view: blockView } = this.board || {};
        if (blockView) {
            const dom = blockView[0];
            const eventDom = new EntryEvent(dom);
            this.blockBackPackEvent = eventDom;
            const areaDom = new EntryEvent(this.blockBackPackArea[0]);
            this.blockBackPackAreaEvent = areaDom;
            areaDom.on('dropitem', (e) => {
                const data = this.backPack.getData('data');
                Entry.dispatchEvent('addBackPackToEntry', 'block', data);
                this.blockBackPackArea.css({
                    display: 'none',
                });
            });
            eventDom.on('enteritem', () => {
                const isDragging = this.backPack.getData('isDragging');
                const type = this.backPack.getData('dragType');
                if (isDragging && type === 'block') {
                    const { width, height, top, left } = blockView[0].getBoundingClientRect();
                    this.blockBackPackArea.css({
                        width: width - 134,
                        height,
                        top,
                        left,
                        display: 'flex',
                    });
                }
            });
            areaDom.on('leaveitem', (e) => {
                this.blockBackPackArea.css({
                    display: 'none',
                });
            });
        }

        const { modes = {} } = Entry.propertyPanel || {};
        const { object = {} } = modes;
        const { contentDom: objectView } = object;
        if (objectView) {
            const dom = objectView[0];
            const eventDom = new EntryEvent(dom);
            this.objectBackPackEvent = eventDom;
            const areaDom = new EntryEvent(this.objectBackPackArea[0]);
            this.objectBackPackAreaEvent = areaDom;

            areaDom.on('dropitem', (e) => {
                const data = this.backPack.getData('data');
                Entry.dispatchEvent('addBackPackToEntry', 'object', data);
                this.objectBackPackArea.css({
                    display: 'none',
                });
            });

            eventDom.on('enteritem', () => {
                const isDragging = this.backPack.getData('isDragging');
                const type = this.backPack.getData('dragType');
                if (isDragging && type === 'object') {
                    const { width, height, top, left } = objectView[0].getBoundingClientRect();
                    this.objectBackPackArea.css({
                        width,
                        height,
                        top,
                        left,
                        display: 'flex',
                    });
                }
            });

            areaDom.on('leaveitem', (e) => {
                this.objectBackPackArea.css({
                    display: 'none',
                });
            });
        }

        const globalEvent = new EntryEvent(document);
        globalEvent.data = {};
        this.globalEvent = globalEvent;

        this.backPack.on('onChangeDragging', (isDragging) => {
            if (isDragging) {
                globalEvent.off().on(
                    'touchmove.itemdrag mousemove.itemdrag',
                    (e) => {
                        const isDragging = this.backPack.getData('isDragging');
                        if (isDragging) {
                            const point = Entry.Utils.getPosition(e);
                            const { data } = globalEvent;
                            const { dom: objectDom } = this.objectBackPackEvent;
                            const { dom: blockDom } = this.blockBackPackEvent;
                            const objectRect = this.getBoundingClientRectMemo(objectDom);
                            const blockRect = this.getBoundingClientRectMemo(blockDom, {
                                width: -134,
                                right: -134,
                            });
                            if (
                                !data.isObjectMouseEnter &&
                                Entry.Utils.isPointInRect(point, objectRect)
                            ) {
                                data.isObjectMouseEnter = true;
                                this.objectBackPackEvent.trigger('enteritem');
                            } else if (
                                data.isObjectMouseEnter &&
                                !Entry.Utils.isPointInRect(point, objectRect)
                            ) {
                                data.isObjectMouseEnter = false;
                                this.objectBackPackAreaEvent.trigger('leaveitem');
                            }
                            if (Entry.getMainWS().mode === Entry.Workspace.MODE_BOARD) {
                                if (
                                    !data.isBlockMouseEnter &&
                                    Entry.Utils.isPointInRect(point, blockRect)
                                ) {
                                    data.isBlockMouseEnter = true;
                                    this.blockBackPackEvent.trigger('enteritem');
                                } else if (
                                    data.isBlockMouseEnter &&
                                    !Entry.Utils.isPointInRect(point, blockRect)
                                ) {
                                    data.isBlockMouseEnter = false;
                                    this.blockBackPackAreaEvent.trigger('leaveitem');
                                }
                            }
                        } else {
                            this.objectBackPackAreaEvent.trigger('leaveitem');
                            this.blockBackPackAreaEvent.trigger('leaveitem');
                        }
                    },
                    { passive: false }
                );
            } else {
                globalEvent.off();
            }
        });

        this.backPack.data = {
            draggableOption: {
                lockAxis: 'y',
                distance: 30,
                onDropItem: (e) => {
                    const { data } = globalEvent;
                    if (data.isObjectMouseEnter) {
                        data.isObjectMouseEnter = false;
                        this.objectBackPackAreaEvent.trigger('dropitem');
                    } else if (data.isBlockMouseEnter) {
                        data.isBlockMouseEnter = false;
                        this.blockBackPackAreaEvent.trigger('dropitem');
                    }
                },
            },
        };
    },

    setBackpackPointEvent(canPointEvent) {
        this.backPack.data = {
            canPointEvent,
        };
    },

    clearClientRectMemo() {
        this.getBoundingClientRectMemo.cache = new _.memoize.Cache();
    },

    showBackPack(args) {
        this.backPack.setData({ ...args });
        this.backPack.show();
        this.backPackView.removeClass('entryRemove');
    },

    hideBackPack() {
        this.backPack.hide();
        this.backPackView.addClass('entryRemove');
    },
};
