'use strict';

// Playground 의 상단 탭(모양·소리·글상자 탭 등) 화면을 만드는 메서드.
// playground.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

const Entry = require('../../entry');

export default {
    /**
     * generate tab menus
     * @param {!Element} tabView
     * @return {Element}
     */
    generateTabView(tabView) {
        const that = this;
        const tabList = Entry.createElement('ul').addClass('entryTabListWorkspace');
        this.tabList_ = tabList;
        tabView.appendChild(tabList);

        this.tabViewElements = {};
        const codeTab = Entry.createElement('li', 'entryCodeTab')
            .addClass('entryTabListItemWorkspace entryTabSelected')
            .bindOnClick(() => {
                Entry.do('playgroundChangeViewMode', 'code', that.selectedViewMode);
            })
            .appendTo(tabList);
        codeTab.textContent = Lang.Workspace.tab_code;
        this.tabViewElements.code = codeTab;
        this._codeTab = codeTab;

        const pictureTab = Entry.createElement('li', 'entryPictureTab')
            .addClass('entryTabListItemWorkspace')
            .bindOnClick(() => {
                Entry.do('playgroundChangeViewMode', 'picture', that.selectedViewMode);
            })
            .appendTo(tabList);
        pictureTab.textContent = Lang.Workspace.tab_picture;
        this.tabViewElements.picture = pictureTab;
        this.pictureTab = pictureTab;

        const textboxTab = Entry.createElement('li', 'entryTextboxTab')
            .addClass('entryTabListItemWorkspace entryRemove')
            .appendTo(tabList)
            .bindOnClick(() => {
                Entry.do('playgroundChangeViewMode', 'text', that.selectedViewMode);
            });
        textboxTab.textContent = Lang.Workspace.tab_text;
        this.tabViewElements.text = textboxTab;
        this.textboxTab = textboxTab;

        const soundTab = Entry.createElement('li', 'entrySoundTab')
            .addClass('entryTabListItemWorkspace')
            .appendTo(tabList)
            .bindOnClick(() => {
                Entry.do('playgroundChangeViewMode', 'sound', that.selectedViewMode);
            });
        soundTab.textContent = Lang.Workspace.tab_sound;
        this.tabViewElements.sound = soundTab;
        this.soundTab = soundTab;

        const variableTab = Entry.createElement('li', 'entryVariableTab')
            .addClass('entryTabListItemWorkspace entryVariableTabWorkspace')
            .appendTo(tabList)
            .bindOnClick(() => {
                Entry.do('playgroundChangeViewMode', 'variable', that.selectedViewMode);
            });
        variableTab.textContent = Lang.Workspace.tab_attribute;
        this.tabViewElements.variable = variableTab;
        this.variableTab = variableTab;
    },

    createButtonTabView(tabButtonView) {
        const { options = {} } = Entry;
        const { commentDisable, backpackDisable } = options;

        if (!commentDisable) {
            const commentToggleButton = Entry.createElement('div')
                .addClass('entryPlaygroundCommentButtonWorkspace showComment enabled')
                .appendTo(tabButtonView);
            commentToggleButton.setAttribute('alt', Lang.Blocks.show_all_comment);
            commentToggleButton.setAttribute('title', Lang.Blocks.show_all_comment);

            this.commentToggleButton_ = commentToggleButton;
            commentToggleButton.bindOnClick(() => {
                this.toggleCommentButton();
            });

            const addCommentButton = Entry.createElement('div')
                .addClass('entryPlaygroundCommentButtonWorkspace addComment enabled')
                .appendTo(tabButtonView);
            addCommentButton.setAttribute('alt', Lang.Blocks.add_comment);
            addCommentButton.setAttribute('title', Lang.Blocks.add_comment);

            this.addCommentButton_ = addCommentButton;
            addCommentButton.bindOnClick(() => {
                this.addComment();
            });
        }

        // TODO: 백팩(나의보관함) 숨김처리
        if (!backpackDisable) {
            const backPackButton = Entry.createElement('div')
                .addClass('entryPlaygroundBackPackButtonWorkspace')
                .appendTo(tabButtonView);
            backPackButton.setAttribute('alt', Lang.Workspace.my_storage);
            backPackButton.setAttribute('title', Lang.Workspace.my_storage);

            this.backPackButton_ = backPackButton;
            backPackButton.bindOnClick(() => {
                Entry.dispatchEvent('openBackPack');
            });
        }
    },

    /**
     * Generate category menu with object type.
     * @param {!string} objectType
     */
    setMenu(objectType) {
        if (this.currentObjectType == objectType) {
            return;
        }

        const blockMenu = this.blockMenu;
        blockMenu.unbanClass(this.currentObjectType, true);
        blockMenu.banClass(objectType, true);
        blockMenu.setMenu(true);
        this.currentObjectType = objectType;
    },

    hideTabs() {
        ['picture', 'text', 'sound', 'variable'].forEach(this.hideTab.bind(this));
    },

    hideTab(item) {
        if (this.tabViewElements[item]) {
            this.tabViewElements[item].addClass('hideTab');
            this.tabViewElements[item].removeClass('showTab');
        }
    },

    showTabs() {
        ['picture', 'text', 'sound', 'variable'].forEach(this.showTab.bind(this));
    },

    showTab(item) {
        if (this.tabViewElements[item]) {
            this.tabViewElements[item].addClass('showTab');
            this.tabViewElements[item].removeClass('hideTab');
        }
    },

    applyTabOption() {
        this.textboxTab.addClass('entryRemove');
        this.pictureTab.addClass('entryRemove');
        this.soundTab.addClass('entryRemove');
        this.variableTab.addClass('entryRemove');
        if (Entry.pictureEditable) {
            this.pictureTab.removeClass('entryRemove');
            this.textboxTab.removeClass('entryRemove');
        }
        if (Entry.soundEditable) {
            this.soundTab.removeClass('entryRemove');
        }
        if (Entry.hasVariableManager) {
            this.variableTab.removeClass('entryRemove');
        }
    },
};
