'use strict';

// Board 의 우클릭 메뉴 항목을 만들고 켜고 끄고 띄우는 메서드.
// board.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

export default {
    _initContextOptions() {
        const that = this;
        const { options = {} } = Entry;
        this._contextOptions = [
            {
                activated: true,
                option: {
                    text: Lang.Blocks.Paste_blocks,
                    enable: !!Entry.clipboard && !this.readOnly,
                    callback() {
                        if (Entry.clipboard.type === 'comment') {
                            Entry.do('createComment', Entry.clipboard, that);
                        } else {
                            Entry.do('addThread', Entry.clipboard)
                                .value.getFirstBlock()
                                .copyToClipboard();
                        }
                    },
                },
            },
            {
                activated: true,
                option: {
                    text: Lang.Blocks.tidy_up_block,
                    enable: !this.readOnly,
                    callback() {
                        that.alignThreads();
                    },
                },
            },
            {
                activated: true,
                option: {
                    text: Lang.Blocks.Clear_all_blocks,
                    enable: !this.readOnly,
                    callback() {
                        Entry.do('destroyThreads');
                    },
                },
            },
            {
                activated:
                    Entry.blockSaveImageEnable &&
                    Entry.type === 'workspace' &&
                    Entry.Utils.isChrome() &&
                    !Entry.isMobile(),
                option: {
                    text: Lang.Menus.save_as_image_all,
                    enable: !this.readOnly,
                    async callback() {
                        const threads = that.code.getThreads();
                        const promises = threads.map((thread) => {
                            const topBlock = thread.getFirstBlock();
                            if (!topBlock) {
                                return;
                            }
                            return topBlock.view.getDataUrl();
                        });

                        const images = await Promise.all(promises);
                        Entry.dispatchEvent('saveBlockImages', {
                            images,
                        });
                    },
                },
            },
            {
                activated: !options.commentDisable,
                option: {
                    text: Lang.Blocks.add_comment,
                    enable: !this.readOnly,
                    callback: () => {
                        const { left: x, top: y } = that.offset();
                        Entry.do(
                            'createComment',
                            {
                                id: Entry.Utils.generateId(),
                                x: (Entry.ContextMenu.mouseCoordinate.x - x) / that.scale,
                                y: (Entry.ContextMenu.mouseCoordinate.y - y) / that.scale,
                            },
                            that
                        );
                    },
                },
            },
            {
                activated: !options.commentDisable,
                option: {
                    text: Lang.Blocks.hide_all_comment,
                    enable: !this.readOnly,
                    callback() {
                        that.isVisibleComment
                            ? Entry.do('hideAllComment', that)
                            : Entry.do('showAllComment', that);
                    },
                },
            },
        ];
    },

    activateContextOption(option) {
        this._contextOptions[option].activated = true;
    },

    deActivateContextOption(option) {
        this._contextOptions[option].activated = false;
    },

    _rightClick(e) {
        delete this.workingEvent;
        const disposeEvent = Entry.disposeEvent;
        disposeEvent && disposeEvent.notify(e);
        if (!this.visible) {
            return;
        }

        const contextOptions = this._contextOptions;
        contextOptions[Entry.Board.OPTION_PASTE].option.enable = !!Entry.clipboard;
        contextOptions[Entry.Board.OPTION_DOWNLOAD].option.enable =
            this.code.getThreads().length !== 0;
        contextOptions[Entry.Board.VISIBLE_COMMENT].option.text = this.isVisibleComment
            ? Lang.Blocks.hide_all_comment
            : Lang.Blocks.show_all_comment;

        const { clientX: x, clientY: y } = Entry.Utils.convertMouseEvent(e);
        Entry.ContextMenu.show(
            contextOptions.reduce((options, { activated, option }) => {
                if (activated) {
                    options.push(option);
                }
                return options;
            }, []),
            null,
            { x, y }
        );
    },

    handleVisibleComment() {
        if (this.isVisibleComment) {
            this.view.removeClass('invisibleComment');
        } else {
            this.view.addClass('invisibleComment');
        }
        Entry.dispatchEvent('commentVisibleChanged');
    },
};
