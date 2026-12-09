/**
 * Playground is block construct area.
 * @fileoverview This manage playground.
 */
'use strict';

import { ColorPicker, Dropdown } from '@entrylabs/tool';
import Toast from '../playground/toast';
// @entrylabs/event, ./sound, lodash/get 을 쓰는 메서드는 playground/ 로 옮겼다.
// 처음 실행되는 시점은 그대로 두려고 원래 자리에서 계속 불러온다.
import '@entrylabs/event';
import { Destroyer } from '../util/destroyer/Destroyer';
import DataTable from './DataTable';
import './sound';
import 'lodash/get';
import tabView from './playground/tab_view';
import backPackView from './playground/back_pack_view';
import pictureView from './playground/picture_view';
import textView from './playground/text_view';
import soundView from './playground/sound_view';
import EntryFunc from './function';

const Entry = require('../entry');

/**
 * Class for a playground.
 * This manage all view related with block.
 * @constructor
 */
Entry.Playground = class Playground {
    constructor() {
        this._destroyer = this._destroyer || new Destroyer();
        this._destroyer.destroy();
        this.isTextBGMode_ = false;
        this.dataTable = DataTable;

        /**
         * playground's current view type
         * View types are 'default', 'code', 'picture', 'text', sound'
         * @type {string}
         */
        this.viewMode_ = 'default';
        Entry.addEventListener('textEdited', () => {
            this.injectText();
        });
        Entry.addEventListener('commentVisibleChanged', this.toggleCommentButtonVisible.bind(this));

        Entry.addEventListener('workspaceChangeMode', this.updateSelectedObjectTitle.bind(this));

        Entry.windowResized.attach(this, this.clearClientRectMemo.bind(this));
    }

    setMode(mode) {
        this.mainWorkspace.setMode(mode);
    }

    /**
     * Control bar view generator.
     * @param {!Element} playgroundView playgroundView from Entry.
     * @param {?string} option for choose type of view.
     */
    generateView(playgroundView, option = 'workspace') {
        /** @type {!Element} */
        this.view_ = playgroundView;
        this.view_.addClass('entryPlayground');
        if (option === 'workspace' || option === 'playground') {
            this.view_.addClass('entryPlaygroundWorkspace');

            const tabView = Entry.createElement('div', 'entryCategoryTab')
                .addClass('entryPlaygroundTabWorkspace')
                .appendTo(this.view_);
            this.generateTabView(tabView);
            this.tabView_ = tabView;

            const tabButtonView = Entry.createElement('div', 'entryButtonTab')
                .addClass('entryPlaygroundButtonTabWorkspace')
                .appendTo(this.view_);
            this.tabButtonView_ = tabButtonView;
            this.createButtonTabView(tabButtonView);

            const curtainView = Entry.createElement('div', 'entryCurtain')
                .addClass('entryPlaygroundCurtainWorkspace entryRemove')
                .appendTo(this.view_);
            curtainView.textContent = Lang.Workspace.cannot_edit_click_to_stop;
            curtainView.addEventListener('click', () => {
                Entry.engine.toggleStop();
            });
            this.curtainView_ = curtainView;

            const pictureView = Entry.createElement('div', 'entryPicture')
                .addClass('entryPlaygroundPictureWorkspace entryRemove')
                .appendTo(this.view_);
            this.generatePictureView(pictureView);
            this.pictureView_ = pictureView;

            const pictureCurtainView = Entry.createElement('div', 'entryPictureCurtain')
                .addClass('entryPlaygroundPictureCurtainWorkspace entryRemove')
                .appendTo(pictureView);
            this.pictureCurtainView_ = pictureCurtainView;

            const pictureCurtainText = Entry.createElement('span', 'entryPictureCurtainText')
                .addClass('entryPlaygroundPictureCurtainWorkspaceText')
                .appendTo(pictureCurtainView);
            pictureCurtainText.textContent = Lang.Workspace.add_object_before_edit;

            const textView = Entry.createElement('div', 'entryText')
                .addClass('entryPlaygroundTextWorkspace entryRemove')
                .appendTo(this.view_);
            this.generateTextView(textView);
            this.textView_ = textView;

            const soundView = Entry.createElement('div', 'entrySound')
                .addClass('entryPlaygroundSoundWorkspace entryRemove')
                .appendTo(this.view_);
            this.generateSoundView(soundView);
            this.soundView_ = soundView;

            const defaultView = Entry.createElement('div', 'entryDefault')
                .addClass('entryPlaygroundDefaultWorkspace')
                .appendTo(this.view_);
            this.generateDefaultView(defaultView);
            this.defaultView_ = defaultView;

            //Code view must be append at last.
            const codeView = Entry.createElement('div', 'entryCode')
                .addClass('entryPlaygroundCodeWorkspace entryRemove')
                .appendTo(this.view_);
            this.generateCodeView(codeView);
            this.codeView_ = codeView;

            const backPackView = Entry.createElement('div', 'entryBackPackView')
                .addClass('entryPlaygroundBackPackView')
                .appendTo(this.view_);
            this.backPackView = backPackView;
            this.createBackPackView(backPackView);

            const resizeHandle = Entry.createElement('div')
                .addClass('entryPlaygroundResizeWorkspace', 'entryRemove')
                .bindOnClick(() => {
                    this.mainWorkspace.blockMenu.toggleBlockMenu();
                })
                .appendTo(codeView);
            this.resizeHandle_ = resizeHandle;

            /** @type {!Element} */
            this.codeView_ = codeView;

            Entry.addEventListener('run', () => {
                Entry.playground.curtainView_.removeClass('entryRemove');
            });
            Entry.addEventListener('stop', () => {
                Entry.playground.curtainView_.addClass('entryRemove');
            });
            this.applyTabOption();
        }
    }

    /**
     * Generate default view.
     * default view is shown when object is not selected.
     * @param {!Element} defaultView
     * @return {Element}
     */
    generateDefaultView(defaultView) {
        return defaultView;
    }

    getBoundingClientRectMemo = _.memoize((target, offset = {}) => {
        const rect = target.getBoundingClientRect();
        const result = {
            top: rect.top,
            bottom: rect.bottom,
            left: rect.left,
            right: rect.right,
        };
        Object.keys(offset).forEach((key) => {
            result[key] += offset[key];
        });
        return result;
    });

    toggleCommentButton() {
        if (this.board.isVisibleComment) {
            this.toast.show(Lang.Blocks.hide_all_comment);
            Entry.do('hideAllComment', this.board);
        } else {
            this.toast.show(Lang.Blocks.show_all_comment);
            Entry.do('showAllComment', this.board);
        }
        this.toggleCommentButtonVisible();
    }

    addComment() {
        if (!Entry.options.commentDisable && this.board) {
            const { svg, scale } = this.board;
            const boardCenterX = svg.clientWidth / 2 / scale;
            const boardCenterY = svg.clientHeight / 2 / scale;

            Entry.do(
                'createComment',
                {
                    id: Entry.Utils.generateId(),
                    x: Math.max(boardCenterX - 80, 0),
                    y: Math.max(boardCenterY - 80, 0),
                },
                this.board
            );
        }
    }

    toggleCommentButtonVisible() {
        const button = this.commentToggleButton_;
        const addButton = this.addCommentButton_;

        if (this.board.isVisibleComment) {
            addButton.addClass('enabled');
            button.addClass('enabled');
            button.setAttribute('alt', Lang.Blocks.show_all_comment);
            button.setAttribute('title', Lang.Blocks.show_all_comment);
        } else {
            addButton.removeClass('enabled');
            button.removeClass('enabled');
            button.setAttribute('alt', Lang.Blocks.hide_all_comment);
            button.setAttribute('title', Lang.Blocks.hide_all_comment);
        }
    }

    /**
     * Inject and generate code view
     * @param {!Element} codeView
     * @return {Element}
     */
    generateCodeView(codeView) {
        const variableView = this.createVariableView();
        codeView.appendChild(variableView);
        this.variableView_ = variableView;

        codeView = Entry.Dom(codeView);
        const boardView = Entry.Dom('div', {
            parent: codeView,
            id: 'entryWorkspaceBoard',
            class: 'entryWorkspaceBoard',
        });
        this.boardView_ = boardView;

        const blockMenuView = Entry.Dom('div', {
            parent: codeView,
            id: 'entryWorkspaceBlockMenu',
            class: 'entryWorkspaceBlockMenu',
        });

        const initOpts = {
            blockMenu: {
                dom: blockMenuView,
                align: 'LEFT',
                categoryData: EntryStatic.getAllBlocks(),
                scroll: true,
            },
            board: {
                dom: boardView,
            },
            readOnly: Entry.readOnly,
        };
        if (Entry.textCodingEnable) {
            initOpts.vimBoard = { dom: boardView };
        }

        this.mainWorkspace = new Entry.Workspace(initOpts);
        this.blockMenu = this.mainWorkspace.blockMenu;
        this.board = this.mainWorkspace.board;
        this.toast = new Toast(this.board);
        this.blockMenu.banClass('checker');
        EntryFunc.initBlock(this.blockMenu);
        Entry.expansion?.banAllExpansionBlock();
        Entry.aiUtilize?.banAllAIUtilizeBlock();
        DataTable?.banAllBlock();
        Entry.aiLearning?.banBlocks();
        this.vimBoard = this.mainWorkspace.vimBoard;

        this._destroyer.add(this.mainWorkspace);
        this._destroyer.add(this.toast);

        if (Entry.hw) {
            Entry.hw.refreshHardwareBlockMenu();
        }
        if (Entry.hwLite) {
            Entry.hwLite.refreshHardwareLiteBlockMenu();
        }
        if (Entry.options.expansionDisable) {
            Entry.playground.blockMenu.banCategory('expansion');
        }
        if (Entry.options.aiUtilizeDisable) {
            Entry.playground.blockMenu.banCategory('ai_utilize');
        }
    }

    /**
     * Inject object
     * @param {?Entry.EntryObject} object
     */
    injectObject(object) {
        /** @type {Entry.Entryobject} */
        if (!object) {
            this.object = null; //[박봉배-2018.11.12] - 아래 위치에 있으면 죽은 object의 메서드를 호출함. 그래서 위로 올림.
            this.changeViewMode('code');
            return;
        }
        if (object === this.object) {
            return;
        }

        this.object = object;

        const objectType = object.objectType;
        this.setMenu(objectType);

        this.injectCode();

        const { text: textTab, picture: pictureTab } = this.tabViewElements;
        if (objectType === 'sprite' && Entry.pictureEditable) {
            if (textTab) {
                textTab.addClass('entryRemove');
            }
            if (pictureTab) {
                pictureTab.removeClass('entryRemove');
            }
        } else if (objectType === 'textBox') {
            if (pictureTab) {
                pictureTab.addClass('entryRemove');
            }
            if (textTab) {
                textTab.removeClass('entryRemove');
            }
        }

        this.updateObjectTitle(object);

        const viewMode = this.viewMode_;
        if (viewMode === 'default') {
            this.changeViewMode('code');
        } else if (viewMode === 'variable') {
            this.changeViewMode('variable');
        } else if ((viewMode === 'picture' || viewMode === 'text') && objectType === 'textBox') {
            this.changeViewMode('text');
        } else if ((viewMode === 'text' || viewMode === 'picture') && objectType === 'sprite') {
            this.changeViewMode('picture');
        } else if (viewMode === 'sound') {
            this.changeViewMode('sound');
        }

        _.result(this.blockMenu, 'clearRendered');
        this.reloadPlayground();
    }

    /**
     * Inject object
     * @param {?Entry.EntryObject} object
     */
    injectEmptyObject() {
        this.object = null;
    }

    /**
     * Inject code
     */
    injectCode() {
        const workspace = Entry.getMainWS();
        if (!workspace) {
            return;
        }

        const object = this.object;
        const vimBoard = workspace.vimBoard;

        if (vimBoard && Entry.textCodingEnable && !vimBoard._parser._onError) {
            vimBoard._changedObject = object;
            vimBoard._currentScene = object.scene;
        }

        const board = workspace.getBoard();
        const engine = Entry.engine;
        workspace.changeBoardCode(
            object.script,
            engine && engine.isState('run') ? undefined : board.adjustThreadsPosition.bind(board)
        );
    }

    addHardwareLiteModule(module) {
        Entry.hwLite.addHardwareLiteModule(module);
    }

    removeHardwareLiteModule() {
        Entry.hwLite.removeHardwareLiteModule();
    }

    addExpansionBlocks(items) {
        Entry.expansion.addExpansionBlocks(items.map(({ name }) => name));
    }

    removeExpansionBlocks(items) {
        Entry.expansion.banExpansionBlocks(items.map(({ name }) => name));
    }

    addAIUtilizeBlocks(items) {
        Entry.aiUtilize.addAIUtilizeBlocks(items.map(({ name }) => name));
    }

    removeAIUtilizeBlocks(items) {
        Entry.aiUtilize.banAIUtilizeBlocks(items.map(({ name }) => name));
    }

    setAiLearningBlock(data) {
        Entry.aiLearning.removeLearningBlocks();
        Entry.aiLearning.load({ ...data });
    }

    /**
     * select view mode
     * @param {string} viewType
     */
    changeViewMode(viewType) {
        if (!this.tabViewElements) {
            return;
        }

        for (const i in this.tabViewElements) {
            this.tabViewElements[i].removeClass('entryTabSelected');
        }
        if (viewType !== 'default') {
            this.tabViewElements[viewType].addClass('entryTabSelected');
        }
        if (viewType === 'variable') {
            Entry.playground.toggleOnVariableView();
            this.tabViewElements.code.removeClass('entryTabSelected');
            this.tabViewElements[viewType].addClass('entryTabSelected');
            this.resizeHandle_.removeClass('unfolding');
            this.resizeHandle_.addClass('entryRemove');
            this.boardView_.addClass('wideView');
            Entry.windowResized.notify();
            return;
        } else {
            this.resizeHandle_.removeClass('entryRemove');
            this.boardView_.removeClass('wideView');
            Entry.windowResized.notify();
        }
        const views = this.view_.children;
        for (let i = 0; i < views.length; i++) {
            const view = views[i];
            if (view.id.toUpperCase().indexOf(viewType.toUpperCase()) > -1) {
                view.removeClass('entryRemove');
            } else {
                view.addClass('entryRemove');
            }
        }

        if (Entry.pictureEditable) {
            if (viewType === 'picture') {
                this.painter.show();
                this.initSortablePictureWidget();
                if (!this.pictureView_.object || this.pictureView_.object != this.object) {
                    this.pictureView_.object = this.object;
                    this.injectPicture();
                } else if (
                    this.object &&
                    this.pictureListView_ &&
                    !this.pictureListView_.hasChildNodes()
                ) {
                    const pictures = this.object.pictures;
                    if (pictures && pictures.length) {
                        this.injectPicture();
                    }
                }
            } else {
                this.painter.hide();
            }
        }

        if (Entry.soundEditable) {
            if (viewType === 'sound') {
                this.initSortableSoundWidget();
                if (!this.soundView_.object || this.soundView_.object != this.object) {
                    this.soundView_.object = this.object;
                    this.injectSound();
                } else if (
                    this.object &&
                    this.soundListView_ &&
                    !this.soundListView_.hasChildNodes()
                ) {
                    const sounds = this.object.sounds;
                    if (sounds && sounds.length) {
                        this.injectSound();
                    }
                }
            } else {
                this.soundEditor.hide();
            }
        }

        if (
            (viewType === 'text' && this.object.objectType === 'textBox') ||
            this.textView_.object != this.object
        ) {
            this.textView_.object = this.object;
            this.injectText();
        }

        if (viewType === 'code') {
            this.resizeHandle_ && this.resizeHandle_.removeClass('entryRemove');
            this.tabButtonView_ && this.tabButtonView_.addClass('entryCode');
            this.blockMenu.reDraw();
        } else {
            this.tabButtonView_ && this.tabButtonView_.removeClass('entryCode');
        }

        if (Entry.engine.isState('run')) {
            this.curtainView_.removeClass('entryRemove');
        }
        this.viewMode_ = viewType;
        this.selectedViewMode = viewType;
        this.toggleOffVariableView();
    }

    /**
     * render variable view
     * @return {!Element}
     */
    createVariableView() {
        const view = Entry.createElement('div');
        if (!Entry.type || Entry.type === 'workspace') {
            view.addClass('entryVariablePanelWorkspace');
        } else if (Entry.type === 'phone') {
            view.addClass('entryVariablePanelPhone');
        }
        this.variableViewWrapper_ = view;
        Entry.variableContainer.createDom(view);
        return view;
    }

    /**
     * toggle on variable view
     */
    toggleOnVariableView() {
        Entry.playground.changeViewMode('code');
        this.hideBlockMenu();
        this.variableView_.removeClass('entryRemove');
        this.resizeHandle_.removeClass('entryRemove');
        this.viewMode_ = 'variable';
        this.selectedViewMode = 'variable';
    }

    toggleOffVariableView() {
        this.showBlockMenu();
        this.variableView_.addClass('entryRemove');
    }

    /**
     * Reload playground
     */
    reloadPlayground() {
        const engine = Entry.engine;

        if (engine && engine.isState('run')) {
            return;
        }
        _.result(this.mainWorkspace, 'dReDraw');
    }

    /**
     * flush playground when object is not exist
     */
    flushPlayground() {
        this.object = null;
        if (Entry.playground && Entry.playground.view_) {
            this.injectPicture();
            this.injectSound();

            const mainWS = Entry.getMainWS();
            if (mainWS) {
                const board = mainWS.getBoard();
                board.clear();
                board.changeCode(null);
            }
            this.resetViewWithoutObject();
        }
    }

    /**
     * 선택된 오브젝트가 없을 때 탭과 블록 꾸러미를 맞춘다.
     * 탭·뷰·블록 메뉴는 injectObject 에서만 갱신되므로, 오브젝트 없이 끝나는 경로에서는
     * 직전 오브젝트의 화면이나 초기 상태가 그대로 남는다.
     * 모양·소리·속성 탭은 오브젝트가 없을 때의 화면이 따로 있으므로 보던 탭을 유지한다.
     */
    resetViewWithoutObject() {
        const { text: textTab, picture: pictureTab } = this.tabViewElements || {};
        if (Entry.pictureEditable) {
            textTab && textTab.addClass('entryRemove');
            pictureTab && pictureTab.removeClass('entryRemove');
        }

        const viewMode = this.viewMode_;
        if (viewMode === 'default') {
            this.changeViewMode('code');
        } else if (viewMode === 'text') {
            // 글상자 탭은 숨겨지므로 injectObject 와 같이 짝이 되는 모양 탭으로 넘긴다.
            this.changeViewMode('picture');
        }

        // 카테고리는 숨겨진 채 만들어지고 오브젝트 유형이 처음 정해질 때 펼쳐진다.
        // 오브젝트를 한 번도 선택하지 않았다면 여기서 펼쳐준다.
        if (!this.currentObjectType && this.blockMenu) {
            this.blockMenu.setMenu(true);
        }
    }

    refreshPlayground() {
        if (Entry.playground && Entry.playground.view_) {
            if (this.getViewMode() === 'picture') {
                this.injectPicture();
            }
            if (this.getViewMode() === 'sound') {
                this.injectSound();
            }
        }
    }

    clear() {
        this.flushPlayground();
        if (this.painter) {
            this.painter.clear();
        }
    }

    nameViewBlur() {
        if (!Entry.playground.nameViewFocus) {
            return;
        }
        if (this.nameView.value.trim() === '') {
            Entry.modal.alert(Lang.Workspace.enter_the_name).then(() => {
                this.nameView.focus();
            });
            return true;
        }

        let nameViewArray = $('.entryPlaygroundPictureName');
        if (nameViewArray.length !== Entry.playground.object.pictures.length) {
            nameViewArray = nameViewArray.slice(0, -1); // pop last element (드래그 시 발생하는 임시 엘리먼트임)
        }

        for (let i = 0; i < nameViewArray.length; i++) {
            if (
                nameViewArray.eq(i).val() == this.nameView.value &&
                nameViewArray[i] != this.nameView
            ) {
                Entry.modal.alert(Lang.Workspace.name_already_exists).then(() => {
                    this.nameView.focus();
                });
                return true;
            }
        }
        const newValue = this.nameView.value;
        this.nameView.picture.name = newValue;
        const playground = Entry.playground;
        if (playground) {
            if (playground.object) {
                const pic = playground.object.getPicture(this.nameView.picture.id);
                if (pic) {
                    pic.name = newValue;
                }
            }
            const painter = playground.painter;
            if (painter && painter.file) {
                painter.file.name = newValue;
            }

            playground.reloadPlayground();
        }
        Entry.dispatchEvent('pictureNameChanged', this.nameView.picture);
        Entry.playground.nameViewFocus = false;
    }

    isDuplicatedTableName(name, selectedIndex = -1) {
        let nameViewArray = $('.entryPlaygroundTableName');
        if (nameViewArray.length !== Entry.playground.dataTable.tables.length) {
            nameViewArray = nameViewArray.slice(0, -1);
        }

        for (let i = 0; i < nameViewArray.length; i++) {
            if (nameViewArray.eq(i).val() == name && i != selectedIndex) {
                return true;
            }
        }

        return false;
    }

    openDropDown = (options, target, callback, closeCallback) => {
        const containers = $('.entry-widget-dropdown');
        if (containers.length > 0) {
            closeCallback();
            return containers.remove();
        }

        const container = Entry.Dom('div', {
            class: 'entry-widget-dropdown',
            parent: $('body'),
        })[0];

        const dropdownWidget = new Dropdown({
            data: {
                items: options,
                positionDom: target,
                outsideExcludeDom: [target],
                onOutsideClick: () => {
                    if (dropdownWidget) {
                        closeCallback();
                        dropdownWidget.hide();
                        dropdownWidget.remove();
                    }
                    if (container) {
                        container.remove();
                    }
                },
            },
            container,
        }).on('select', (item) => {
            callback(item);
            closeCallback();
            dropdownWidget.hide();
        });
        return dropdownWidget;
    };

    openColourPicker = (target, color, canTransparent, callback) => {
        const containers = $('.entry-color-picker');
        if (containers.length > 0) {
            $(target).removeClass('on');
            return containers.remove();
        }
        const container = Entry.Dom('div', {
            class: 'entry-color-picker',
            parent: $('body'),
        })[0];
        $(target).addClass('on');
        const colorPicker = new ColorPicker({
            data: {
                color,
                positionDom: target,
                canTransparent,
                outsideExcludeDom: [target],
                onOutsideClick: (color) => {
                    if (colorPicker) {
                        $(target).removeClass('on');
                        colorPicker.hide();
                        colorPicker.remove();
                    }

                    if (container) {
                        container.remove();
                    }
                },
            },
            container,
        }).on('change', (color) => {
            if (color) {
                callback(color, true);
            }
        });
        return colorPicker;
    };

    checkVariables() {
        if (Entry.forEBS) {
            return;
        }
        const blockMenu = this.blockMenu;
        const { lists_, variables_ } = Entry.variableContainer;

        if (lists_.length) {
            blockMenu.unbanClass('listNotExist');
        } else {
            blockMenu.banClass('listNotExist');
        }

        if (variables_.length) {
            blockMenu.unbanClass('variableNotExist');
        } else {
            blockMenu.banClass('variableNotExist');
        }
    }

    getViewMode() {
        return this.viewMode_;
    }

    banExpansionBlock() {
        const blockMenu = _.result(this.mainWorkspace, 'blockMenu');
        if (!blockMenu) {
            return;
        }

        Object.values(Entry.EXPANSION_BLOCK_LIST).forEach((block) => {
            blockMenu.banClass(block.name, true);
            blockMenu.banClass(`${block.name}_legacy`, true);
        });
    }

    banAIUtilizeBlock() {
        const blockMenu = _.result(this.mainWorkspace, 'blockMenu');
        if (!blockMenu) {
            return;
        }

        Object.values(Entry.ALL_AI_UTILIZE_BLOCK_LIST).forEach((block) => {
            blockMenu.banClass(block.name, true);
            blockMenu.banClass(`${block.name}_legacy`, true);
        });
    }

    banHardwareLiteBlock() {
        const blockMenu = _.result(this.mainWorkspace, 'blockMenu');
        if (!blockMenu) {
            return;
        }

        Object.values(Entry.HARDWARE_LITE_LIST).forEach((block) => {
            blockMenu.banClass(block.name, true);
            blockMenu.banClass(`${block.name}_legacy`, true);
            blockMenu.banClass(`${block.name.toLowerCase()}`, true);
        });
    }

    hideBlockMenu() {
        this.mainWorkspace.getBlockMenu().hide();
    }

    showBlockMenu() {
        this.mainWorkspace.getBlockMenu().show();
    }

    getDom(query) {
        if (query.length) {
            switch (query.shift()) {
                case 'tabViewElements':
                    return this.tabViewElements[query.shift()];
                case 'blockMenu':
                    return this.blockMenu.getDom(query);
                case 'board':
                case 'overlayBoard':
                    return this.mainWorkspace.getCurrentBoard().getDom(query);
                case 'pictureAddButton':
                    return this._pictureAddButton;
                case 'soundAddButton':
                    return this._soundAddButton;
            }
        }
    }

    updateObjectTitle(object) {
        if (this.board) {
            this.board.updateObjectTitle(object);
        }
    }

    updateSelectedObjectTitle() {
        if (
            this.board &&
            Entry.container.selectedObject &&
            this.board.workspace.getMode() === Entry.Workspace.MODE_BOARD
        ) {
            this.board.updateObjectTitle(Entry.container.selectedObject);
            Entry.Utils.doCodeChange();
        }
    }

    destroy() {
        this.commentToggleButton_ && this.commentToggleButton_.unBindOnClick();
        this.addCommentButton_ && this.addCommentButton_.unBindOnClick();
        this.backPackButton_ && this.backPackButton_.unBindOnClick();
        this.blockBackPackEvent && this.blockBackPackEvent.off();
        this.blockBackPackAreaEvent && this.blockBackPackAreaEvent.off();
        this.objectBackPackEvent && this.objectBackPackEvent.off();
        this.objectBackPackAreaEvent && this.objectBackPackAreaEvent.off();
        this.globalEvent && this.globalEvent.destroy();
        this.soundEditor && this.soundEditor.destory();
        this._destroyer.destroy();
    }
};

// 탭 화면을 만드는 메서드는 playground/ 에 나눠 두었다. 클래스 메서드처럼 열거되지 않게 붙인다.
[tabView, backPackView, pictureView, textView, soundView].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(Entry.Playground.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});
