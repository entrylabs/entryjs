'use strict';

// BlockView 의 오른쪽 클릭 메뉴와 나의 보관함 저장을 맡는 메서드.
// block_view.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

export default {
    _rightClick(e, eventSource) {
        const disposeEvent = Entry.disposeEvent;
        if (disposeEvent) {
            disposeEvent.notify(e);
        }

        const block = this.block;
        const board = this.getBoard();
        delete board.workingEvent;
        //if long pressed block is function_general block
        //edit function
        if (this.isInBlockMenu && eventSource === 'longPress' && block.getFuncId()) {
            return this._schema.events.dblclick[0](this);
        }

        const { clientX: x, clientY: y } = Entry.Utils.convertMouseEvent(e);

        return Entry.ContextMenu.show(_getOptions(this), null, { x, y });

        //helper functon get get context options
        function _getOptions(blockView) {
            const isBoardReadOnly = blockView._board.readOnly;
            const { block, isInBlockMenu, copyable } = blockView;
            const { options: EntryOptions = {} } = Entry;
            const {
                Blocks: {
                    AI_analyze_option,
                    Duplication_option,
                    CONTEXT_COPY_option,
                    cut_blocks,
                    Delete_Blocks,
                },
                Menus: { save_as_image },
            } = Lang;

            const aiAnalyze = {
                text: AI_analyze_option,
                enable: copyable && !isBoardReadOnly,
                callback() {
                    // NOTICE : Entry.do는 필요할지 고려 > 뒤로가기 적용이 필요한지
                    const blocksData = { ...block.copy() };

                    Entry.dispatchEvent('analyzeBlock', {
                        data: JSON.stringify(blocksData),
                    });
                },
            };

            const copyAndPaste = {
                text: Duplication_option,
                enable: copyable && !isBoardReadOnly,
                callback() {
                    Entry.do('cloneBlock', block.copy());
                },
            };

            const copy = {
                text: CONTEXT_COPY_option,
                enable: copyable && !isBoardReadOnly,
                callback() {
                    block.copyToClipboard();
                },
            };

            const cut = {
                text: cut_blocks,
                enable: copyable && block.isDeletable() && !isBoardReadOnly,
                callback() {
                    block.copyToClipboard();
                    Entry.do('destroyBlockBelow', block);
                    blockView.getBoard().setSelectedBlock(null);
                },
            };

            const remove = {
                text: Delete_Blocks,
                enable: block.isDeletable() && !isBoardReadOnly,
                callback() {
                    Entry.do('destroyBlock', block);
                },
            };

            const addStorage = !EntryOptions.backpackDisable && {
                text: Lang.Blocks.add_my_storage,
                enable: copyable && !isBoardReadOnly && !!window.user,
                callback() {
                    Entry.dispatchEvent('addStorage', {
                        type: 'block',
                        data: block,
                    });
                },
            };

            const download = {
                text: save_as_image,
                callback() {
                    blockView.downloadAsImage();
                },
            };

            const hasComment = !!block._comment;
            const comment = !EntryOptions.commentDisable && {
                text: hasComment ? Lang.Blocks.delete_comment : Lang.Blocks.add_comment,
                enable: block.isCommentable(),
                callback() {
                    hasComment
                        ? Entry.do('removeComment', block._comment)
                        : Entry.do('createComment', { id: Entry.Utils.generateId() }, board, block);
                },
            };

            let options = [];
            if (_isDownloadable()) {
                options.push(download);
            }

            if (!isInBlockMenu) {
                options = [
                    Entry.aiAssistantEnable && aiAnalyze,
                    copyAndPaste,
                    copy,
                    cut,
                    remove,
                    addStorage,
                    ...options,
                    comment,
                ].filter((x) => x);
            }

            return options;

            function _isDownloadable() {
                return (
                    Entry.blockSaveImageEnable &&
                    Entry.Utils.isChrome() &&
                    Entry.type === 'workspace' &&
                    !Entry.isMobile()
                );
            }
        }
    },

    addStorage() {
        if (this.block.view) {
            Entry.dispatchEvent('addStorage', {
                type: 'block',
                data: this.block,
            });
        }
    },
};
