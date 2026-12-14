// EntryObject 의 오브젝트 목록의 항목(썸네일, 이름, 좌표·크기·방향·회전 입력란, 회전 방식 버튼, 오른쪽 클릭 메뉴)을 만드는 메서드.
// object.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import DomUtils from '../../util/domUtils';

export default {
    /**
     * View generator for workspace or others.
     * Entry.type === 'phone' 관련 뷰 삭제
     * @return {!Element}
     */
    generateView() {
        return this.generateWorkspaceView();
    },

    _rightClick(e) {
        if (!this.isContextMenuEnabled()) {
            return;
        }
        e.stopPropagation();

        const object = this;
        const container = Entry.container;
        const objects = container._getSortableObjectList();
        const objectIndex = objects.findIndex((item) => item.key == this.id);
        const contextMenus = [
            {
                text: Lang.Workspace.context_duplicate,
                enable: !Entry.engine.isState('run'),
                callback() {
                    container.addCloneObject(object);
                },
            },
            {
                text: Lang.Workspace.copy_file,
                callback() {
                    container.setCopiedObject(object);
                },
            },
            {
                text: Lang.Blocks.Paste_blocks,
                enable: !Entry.engine.isState('run') && !!container.copiedObject,
                callback() {
                    if (container.copiedObject) {
                        container.addCloneObject(container.copiedObject);
                    } else {
                        Entry.toast.alert(
                            Lang.Workspace.add_object_alert,
                            Lang.Workspace.object_not_found_for_paste
                        );
                    }
                },
            },
            {
                text: Lang.Workspace.context_remove,
                enable: !Entry.engine.isState('run') && !this.getLock(),
                callback: () => {
                    if (this.getLock()) {
                        return true;
                    }
                    Entry.dispatchEvent('removeObject', object);
                    const { id } = object;
                    Entry.do('removeObject', id);
                    Entry.Utils.forceStopSounds();
                },
            },
            {
                text: Lang.Workspace.bring_forward,
                enable: objectIndex > 0,
                callback() {
                    Entry.do('objectReorder', objectIndex - 1, objectIndex);
                },
            },
            {
                text: Lang.Workspace.send_backward,
                enable: objectIndex < objects.length - 1,
                callback() {
                    Entry.do('objectReorder', objectIndex + 1, objectIndex);
                },
            },
        ];

        if (!Entry.backpackDisable) {
            contextMenus.push({
                text: Lang.Blocks.add_my_storage,
                enable: !Entry.engine.isState('run') && !!window.user,
                callback: () => {
                    this.addStorage();
                },
            });
        }

        if (Entry.exportObjectEnable) {
            contextMenus.push({
                text: Lang.Blocks.export_object,
                callback() {
                    Entry.dispatchEvent('exportObject', object);
                },
            });
        }

        const { clientX: x, clientY: y } = Entry.Utils.convertMouseEvent(e);
        Entry.ContextMenu.show(contextMenus, 'workspace-contextmenu', { x, y });
    },

    toggleEditObject() {
        if (this.isEditing || Entry.engine.isState('run')) {
            return;
        }

        this.editObjectValues(true);
        if (Entry.playground.object !== this) {
            Entry.container.selectObject(this.id);
        }
    },

    getDom(query) {
        if (_.isEmpty(query)) {
            return this.view_;
        }

        switch (query.shift()) {
            case 'editButton':
                return this.editView_;
            case 'nameInput':
                return this.nameView_;
            case 'removeButton':
                return this.deleteView_;
            case 'xInput':
                return this.coordinateView_.xInput_;
            case 'yInput':
                return this.coordinateView_.yInput_;
            case 'sizeInput':
                return this.coordinateView_.sizeInput_;
            case 'directionInput':
                return this.directionInput_;
            case 'rotationInput':
                return this.rotateInput_;
            case 'rotationMethod':
                return this._getRotateView(query.shift());
        }
    },

    setInputBlurred(...target) {
        target = this.getDom(target);
        if (!target) {
            return;
        }
        target._focused = false;
    },

    generateWorkspaceView() {
        const exceptionsForMouseDown = [];

        const that = this;
        const objectId = this.id;

        this.view_ = this.createObjectView(objectId, exceptionsForMouseDown); // container
        if (!Entry.objectEditable) {
            this.view_.addClass('entryDisabled');
        }
        this.view_.appendChild(this.createObjectInfoView()); // visible, lock

        const thumbnailView = this.createThumbnailView(objectId); // thumbnail
        this.thumbnailView_ = thumbnailView;
        this.view_.appendChild(thumbnailView);

        this.view_.appendChild(this.createWrapperView()); // name space

        const informationView = this.createInformationView();
        this.informationView_ = informationView;
        this.view_.appendChild(informationView);

        const deleteView = this.createDeleteView(exceptionsForMouseDown, that); // delete
        this.deleteView_ = deleteView;
        this.view_.appendChild(deleteView);

        const rotationWrapperView = this.createRotationWrapperView();
        this.view_.appendChild(rotationWrapperView);

        this.updateThumbnailView();
        this.updateRotateMethodView();
        this.updateInputViews();

        this.updateCoordinateView(true);
        this.updateRotationView(true);

        if (!Entry.objectEditable) {
            this.setDisabled();
        } else {
            Entry.addEventListener('run', this.setDisabled);
            Entry.addEventListener('dispatchEventDidToggleStop', this.setEnabled);
        }

        return this.view_;
    },

    createRotationMethodWrapperView() {
        const rotationMethodWrapper = Entry.createElement('div').addClass('rotationMethodWrapper');

        const rotateMethodLabelView = Entry.createElement('span').addClass(
            'entryObjectRotateMethodLabelWorkspace'
        );
        rotationMethodWrapper.appendChild(rotateMethodLabelView);
        rotateMethodLabelView.textContent = `${Lang.Workspace.rotate_method}`;

        const rotateModeAView = Entry.createElement('span').addClass(
            'entryObjectRotateModeWorkspace entryObjectRotateModeAWorkspace'
        );
        this.rotateModeAView_ = rotateModeAView;
        rotationMethodWrapper.appendChild(rotateModeAView);
        rotationMethodWrapper.appendChild(rotateModeAView);

        if (Entry.objectEditable) {
            rotateModeAView.bindOnClick(
                this._whenRotateEditable(() => {
                    Entry.do('objectUpdateRotateMethod', this.id, 'free');
                }, this)
            );
        }

        const rotateModeBView = Entry.createElement('span').addClass(
            'entryObjectRotateModeWorkspace entryObjectRotateModeBWorkspace'
        );
        this.rotateModeBView_ = rotateModeBView;
        rotationMethodWrapper.appendChild(rotateModeBView);
        if (Entry.objectEditable) {
            rotateModeBView.bindOnClick(
                this._whenRotateEditable(() => {
                    Entry.do('objectUpdateRotateMethod', this.id, 'vertical');
                }, this)
            );
        }

        const rotateModeCView = Entry.createElement('span').addClass(
            'entryObjectRotateModeWorkspace entryObjectRotateModeCWorkspace'
        );
        this.rotateModeCView_ = rotateModeCView;
        rotationMethodWrapper.appendChild(rotateModeCView);
        if (Entry.objectEditable) {
            rotateModeCView.bindOnClick(
                this._whenRotateEditable(() => {
                    Entry.do('objectUpdateRotateMethod', this.id, 'none');
                }, this)
            );
        }

        return rotationMethodWrapper;
    },

    createRotateLabelWrapperView() {
        const rotateLabelWrapperView = Entry.createElement('div').addClass(
            'entryObjectRotateLabelWrapperWorkspace'
        );

        const rotateWrapper = Entry.createElement('span').addClass(
            'entryObjectRotateWorkspaceWrapper'
        );
        const rotateSpan = Entry.createElement('span').addClass('entryObjectRotateSpanWorkspace');
        rotateSpan.textContent = `${Lang.Workspace.rotation}`;
        const RotateDegCoordi = Entry.createElement('span').addClass(
            'entryObjectCoordinateSpanWorkspace degree'
        );

        const rotateInput = Entry.createElement('input').addClass(
            'entryObjectRotateInputWorkspace'
        );
        rotateInput.setAttribute('type', 'text');
        rotateInput.onkeypress = this.editObjectValueWhenEnterPress;
        rotateInput.onfocus = this._setFocused;
        rotateInput.onblur = this._setBlurredTimer(() => {
            const object = Entry.container.getObject(this.id);
            if (!object) {
                return;
            }
            let value = rotateInput.value;
            const idx = value.indexOf('˚');
            if (~idx) {
                value = value.substring(0, idx);
            }

            Entry.do(
                'objectUpdateRotationValue',
                this.id,
                Entry.Utils.isNumber(value) ? value : this.entity.getRotation()
            );
        });

        this.rotateWrapper_ = rotateWrapper;
        this.rotateSpan_ = rotateSpan;
        this.rotateInput_ = rotateInput;

        const directionWrapper = Entry.createElement('span').addClass(
            'entryObjectDirectionWorkspaceWrapper'
        );
        const directionSpan = Entry.createElement('span').addClass(
            'entryObjectDirectionSpanWorkspace'
        );
        directionSpan.textContent = `${Lang.Workspace.direction}`;
        const DirectionDegCoordi = Entry.createElement('span').addClass(
            'entryObjectCoordinateSpanWorkspace degree'
        );
        const directionInput = Entry.createElement('input').addClass(
            'entryObjectDirectionInputWorkspace'
        );
        directionInput.setAttribute('type', 'text');
        directionInput.onkeypress = this.editObjectValueWhenEnterPress;
        directionInput.onfocus = this._setFocused;
        directionInput.onblur = this._setBlurredTimer(() => {
            const object = Entry.container.getObject(this.id);
            if (!object) {
                return;
            }
            let value = directionInput.value;
            const idx = value.indexOf('˚');
            if (~idx) {
                value = value.substring(0, idx);
            }

            Entry.do(
                'objectUpdateDirectionValue',
                this.id,
                Entry.Utils.isNumber(value) ? value : this.entity.getDirection()
            );
        });

        this.directionInput_ = directionInput;
        rotateWrapper.appendChild(rotateSpan);
        rotateWrapper.appendChild(rotateInput);
        rotateWrapper.appendChild(RotateDegCoordi);
        directionWrapper.appendChild(directionSpan);
        directionWrapper.appendChild(directionInput);
        directionWrapper.appendChild(DirectionDegCoordi);

        rotateLabelWrapperView.appendChild(rotateWrapper);
        rotateLabelWrapperView.appendChild(directionWrapper);
        rotateLabelWrapperView.rotateInput_ = rotateInput;
        rotateLabelWrapperView.directionInput_ = directionInput;

        return rotateLabelWrapperView;
    },

    createCoordinationView() {
        const coordinationView = Entry.createElement('div').addClass(
            'entryObjectCoordinateWorkspace'
        );

        const xCoordiWrapper = Entry.createElement('span').addClass(
            'entryObjectCoordinateWorkspaceWrapper'
        );
        const xCoordi = Entry.createElement('span').addClass('entryObjectCoordinateSpanWorkspace');
        xCoordi.textContent = 'X';
        const xInput = Entry.createElement('input').addClass('entryObjectCoordinateInputWorkspace');
        xInput.setAttribute('type', 'text');
        xInput.onkeypress = this.editObjectValueWhenEnterPress;
        xInput.onfocus = this._setFocused;
        xInput.onblur = this._setBlurredTimer(() => {
            const object = Entry.container.getObject(this.id);
            if (!object) {
                return;
            }

            const value = xInput.value;
            Entry.do(
                'objectUpdatePosX',
                this.id,
                Entry.Utils.isNumber(value) ? value : this.entity.getX()
            );
        });

        const yCoordiWrapper = Entry.createElement('span').addClass(
            'entryObjectCoordinateWorkspaceWrapper'
        );
        const yCoordi = Entry.createElement('span').addClass('entryObjectCoordinateSpanWorkspace');
        yCoordi.textContent = 'Y';
        const PerCoordi = Entry.createElement('span').addClass(
            'entryObjectCoordinateSpanWorkspace'
        );
        PerCoordi.textContent = '%';
        const yInput = Entry.createElement('input').addClass(
            'entryObjectCoordinateInputWorkspace entryObjectCoordinateInputWorkspace_right'
        );
        yInput.setAttribute('type', 'text');
        yInput.onkeypress = this.editObjectValueWhenEnterPress;
        yInput.onfocus = this._setFocused;
        yInput.onblur = this._setBlurredTimer(() => {
            const object = Entry.container.getObject(this.id);
            if (!object) {
                return;
            }
            const value = yInput.value;
            Entry.do(
                'objectUpdatePosY',
                this.id,
                Entry.Utils.isNumber(value) ? value : this.entity.getY()
            );
        });

        const sizeWrapper = Entry.createElement('span').addClass(
            'entryObjectCoordinateSizeWrapper'
        );
        const sizeSpan = Entry.createElement('span').addClass('entryObjectCoordinateSizeWorkspace');
        sizeSpan.textContent = `${Lang.Workspace.Size}`;
        const sizeInput = Entry.createElement('input').addClass(
            'entryObjectCoordinateInputWorkspace',
            'entryObjectCoordinateInputWorkspace_size'
        );
        sizeInput.setAttribute('type', 'text');
        sizeInput.onkeypress = this.editObjectValueWhenEnterPress;
        sizeInput.onfocus = this._setFocused;
        sizeInput.onblur = this._setBlurredTimer(() => {
            const object = Entry.container.getObject(this.id);
            if (!object) {
                return;
            }
            const value = sizeInput.value;
            Entry.do(
                'objectUpdateSize',
                this.id,
                Entry.Utils.isNumber(value) ? value : this.entity.getSize()
            );
        });

        xCoordiWrapper.appendChild(xCoordi);
        xCoordiWrapper.appendChild(xInput);
        yCoordiWrapper.appendChild(yCoordi);
        yCoordiWrapper.appendChild(yInput);
        sizeWrapper.appendChild(sizeSpan);
        sizeWrapper.appendChild(sizeInput);
        sizeWrapper.appendChild(PerCoordi);

        coordinationView.appendChild(xCoordiWrapper);
        coordinationView.appendChild(yCoordiWrapper);
        coordinationView.appendChild(sizeWrapper);
        coordinationView.xInput_ = xInput;
        coordinationView.yInput_ = yInput;
        coordinationView.sizeInput_ = sizeInput;

        return coordinationView;
    },

    createRotationWrapperView() {
        const rotationWrapperView = Entry.createElement('div').addClass(
            'entryObjectRotationWrapperWorkspace'
        );

        const coordinationView = this.createCoordinationView();
        this.coordinateView_ = coordinationView;
        rotationWrapperView.appendChild(coordinationView);

        const rotateLabelWrapperView = this.createRotateLabelWrapperView();
        rotationWrapperView.appendChild(rotateLabelWrapperView);

        const rotationMethodWrapperView = this.createRotationMethodWrapperView();
        rotateLabelWrapperView.appendChild(rotationMethodWrapperView);
        this.rotationMethodWrapper_ = rotationMethodWrapperView;

        return rotationWrapperView;
    },

    setObjectFold(isFold, isPass) {
        const $view = $(this.view_);
        if (isFold) {
            $view.addClass('fold');
        } else {
            $view.removeClass('fold');
        }
        if (!isPass) {
            this.isFolded = isFold;
        }
    },

    resetObjectFold() {
        this.setObjectFold(this.isFolded);
    },

    createInformationView() {
        const informationView = Entry.createElement('div').addClass(
            'entryObjectInformationWorkspace'
        );
        informationView.bindOnClick(() => {
            const $view = $(this.view_);
            if ($view.hasClass('selectedObject')) {
                this.setObjectFold(!this.isFolded);
            }
        });
        return informationView;
    },

    createDeleteView(exceptionsForMouseDown) {
        const deleteView = Entry.createElement('div').addClass('entryObjectDeleteWorkspace');
        exceptionsForMouseDown.push(deleteView);
        if (Entry.objectEditable && Entry.objectDeletable) {
            deleteView.bindOnClick((e) => {
                e.stopPropagation();
                if (this.getLock() || Entry.engine.isState('run')) {
                    return;
                }
                Entry.do('removeObject', this.id);
                Entry.removeEventListener('run', this.setDisabled);
                Entry.removeEventListener('dispatchEventDidToggleStop', this.setEnabled);
            });
        }
        return deleteView;
    },

    createNameView() {
        const nameView = Entry.createElement('input').addClass('entryObjectNameWorkspace');
        nameView.addEventListener('click', (e) => {
            if (!_.includes(this.view_.classList, 'selectedObject')) {
                e.preventDefault();
            }
        });
        nameView.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            if (!_.includes(this.view_.classList, 'selectedObject')) {
                this._rightClick(e);
            }
        });
        nameView.addEventListener('focus', () => {
            if (!_.includes(this.view_.classList, 'selectedObject')) {
                nameView.blur();
            }
        });

        const onKeyPressed = Entry.Utils.whenEnter(() => {
            this.editObjectValues(false);
        });

        nameView.onkeypress = onKeyPressed;

        nameView.onfocus = Entry.Utils.setFocused;

        const nameViewBlur = this._setBlurredTimer(() => {
            const object = Entry.container.getObject(this.id);
            if (!object) {
                return;
            } else if (nameView.value.trim() === '') {
                return Entry.modal.alert(Lang.Workspace.enter_the_name).then(() => {
                    nameView.focus();
                });
            }
            Entry.do('objectNameEdit', this.id, nameView.value);
        });

        Entry.attachEventListener(nameView, 'blur', nameViewBlur);
        nameView.value = this.name;
        return nameView;
    },

    createWrapperView() {
        const wrapperView = Entry.createElement('div').addClass('entryObjectWrapperWorkspace');

        const nameView = this.createNameView();
        wrapperView.appendChild(nameView);
        this.nameView_ = nameView;

        return wrapperView;
    },

    createThumbnailView(objectId) {
        const thumbnail = Entry.createElement('div').addClass('entryObjectThumbnailWorkspace');

        DomUtils.addEventListenerMultiple(thumbnail, 'mousedown touchstart', (e) => {
            Entry.do('containerSelectObject', objectId);
        });

        thumbnail.addEventListener('touchmove', (e) => {
            e.preventDefault();
        });

        return thumbnail;
    },

    createObjectInfoView() {
        const objectInfoView = Entry.createElement('ul').addClass('objectInfoView');
        const objectInfoVisible = Entry.createElement('li').addClass('objectInfo_visible');
        if (!this.entity.getVisible()) {
            objectInfoVisible.addClass('objectInfo_unvisible');
        }

        const objectInfoLock = Entry.createElement('li').addClass('objectInfo_unlock');
        if (this.getLock()) {
            objectInfoLock.addClass('objectInfo_lock');
        }

        if (Entry.objectEditable) {
            objectInfoVisible.bindOnClick(() => {
                if (Entry.engine.isState('run')) {
                    return;
                }

                const entity = this.entity;
                const visible = entity.setVisible(!entity.getVisible());
                if (visible) {
                    objectInfoVisible.removeClass('objectInfo_unvisible');
                } else {
                    objectInfoVisible.addClass('objectInfo_unvisible');
                }
            });

            objectInfoLock.bindOnClick(() => {
                if (Entry.engine.isState('run')) {
                    return;
                }

                if (this.setLock(!this.getLock())) {
                    objectInfoLock.addClass('objectInfo_lock');
                } else {
                    objectInfoLock.removeClass('objectInfo_lock');
                }

                this.updateInputViews(this.getLock());
            });
        }

        objectInfoView.appendChild(objectInfoVisible);
        objectInfoView.appendChild(objectInfoLock);
        return objectInfoView;
    },

    createObjectView(objectId, exceptionsForMouseDown) {
        const objectView = Entry.createElement('li', objectId).addClass(
            'entryContainerListElementWorkspace'
        );

        $(objectView).on('dragstart', (e) => {
            e.originalEvent.dataTransfer.setData('text', objectId);
        });
        const fragment = document.createDocumentFragment();
        fragment.appendChild(objectView);
        // generate context menu
        Entry.Utils.disableContextmenu(objectView);

        objectView.addEventListener('click', (e) => {
            const isFirstClick = !_.includes(this.view_.classList, 'selectedObject');
            if (isFirstClick && Entry.isMobile()) {
                e.preventDefault();
                document.activeElement.blur();
            }

            if (
                Entry.container.getObject(objectId) &&
                !_.includes(exceptionsForMouseDown, e.target)
            ) {
                Entry.do('selectObject', objectId);
            }
        });

        const longPressEvent = (e) => {
            const doc = $(document);
            const touchEvent = Entry.Utils.convertMouseEvent(e);
            const mouseDownCoordinate = { x: touchEvent.clientX, y: touchEvent.clientY };
            let longPressTimer = null;

            longPressTimer = setTimeout(() => {
                if (longPressTimer) {
                    longPressTimer = null;
                    this._rightClick(e);
                }
            }, 1000);

            doc.bind('mousemove.object touchmove.object', (e) => {
                const touchEvent = Entry.Utils.convertMouseEvent(e);

                const diff = Math.sqrt(
                    Math.pow(touchEvent.pageX - mouseDownCoordinate.x, 2) +
                        Math.pow(touchEvent.pageY - mouseDownCoordinate.y, 2)
                );

                if (diff > 5 && longPressTimer) {
                    clearTimeout(longPressTimer);
                    longPressTimer = null;
                }
            });
            doc.bind('mouseup.object touchend.object', (e) => {
                e.stopPropagation();
                doc.unbind('.object');
                if (longPressTimer) {
                    clearTimeout(longPressTimer);
                    longPressTimer = null;
                }
            });
        };

        objectView.addEventListener('mousedown', (e) => {
            if (Entry.Utils.isRightButton(e)) {
                e.stopPropagation();
                this._rightClick(e);
            }

            if (Entry.isMobile()) {
                e.stopPropagation();
                longPressEvent(e);
            }
        });

        objectView.addEventListener('touchstart', (e) => {
            e.eventFromEntryObject = true;
            Entry.documentMousedown.notify(e);
            longPressEvent(e);
        });

        return objectView;
    },

    _getRotateView(type = 'free') {
        if (type === 'free') {
            return this.rotateModeAView_;
        } else if (type === 'none') {
            return this.rotateModeCView_;
        } else {
            return this.rotateModeBView_;
        }
    },

    _whenRotateEditable(func, obj) {
        return Entry.Utils.when(() => !(Entry.engine.isState('run') || obj.getLock()), func);
    },
};
