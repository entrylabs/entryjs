// BlockMenu 가 카테고리별 블록 코드를 만들고, 보일 블록을 고르는 메서드.
// block_menu.ts 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import compact from 'lodash/compact';
import isEmpty from 'lodash/isEmpty';
import identity from 'lodash/identity';
import includes from 'lodash/includes';
import find from 'lodash/find';
import type BlockMenu from '../block_menu';
import { HW, practicalCourseCategoryList } from './constants';

const categoryCode = {
    /**
     * 특정 카테고리에 특정 블록명을 추가한다.
     * 카테고리가 존재하지 않거나 블록명이 이미 등록된 경우 스킵한다.
     * Entry.block 목록에 실제 데이터가 있는지, blockMenu 의 그리기 갱신이 필요한지는 상관하지 않는다.
     * @param categoryName {string}
     * @param blockName {string}
     */
    addCategoryData(this: BlockMenu, categoryName: string, blockName: string) {
        const selectedCategory = this._categoryData!.find(
            (element) => element.category === categoryName
        );
        if (selectedCategory?.blocks.indexOf(blockName) === -1) {
            selectedCategory.blocks.push(blockName);
        }

        if (!this.getThreadByBlockKey(blockName)) {
            const threadDatum = this._buildCategoryCodes([blockName], categoryName);
            this._createThread(threadDatum[0]);
        }
    },

    banClass(this: BlockMenu, className: string, doNotAlign?: boolean) {
        const banned = this._bannedClass;
        if (!includes(banned, className)) {
            banned.push(className);
            doNotAlign !== true && this.align();
        }
    },

    unbanClass(this: BlockMenu, className: string, doNotAlign?: boolean) {
        const banned = this._bannedClass;
        const index = banned.indexOf(className);
        if (index > -1) {
            banned.splice(index, 1);
            doNotAlign !== true && this.align();
        }
    },

    checkBanClass(this: BlockMenu, { isNotFor = [] }: { isNotFor?: string[] } = {}) {
        if (isEmpty(isNotFor)) {
            return false;
        }

        const banned = this._bannedClass;
        const filteredIsNotFor = isNotFor.filter(identity);

        for (let i = 0; i < filteredIsNotFor.length; i++) {
            if (!includes(banned, filteredIsNotFor[i])) {
                return false;
            }
        }

        return true;
    },

    checkCategory(this: BlockMenu, blockInfo: any) {
        if (!this.hasCategory() || !blockInfo) {
            return;
        }

        if (!this.lastSelector || this._selectDynamic) {
            return true;
        }

        return !includes(blockInfo.isFor || [], `category_${this.lastSelector}`);
    },

    _generateHwCode(this: BlockMenu, shouldHide?: boolean) {
        const targetHwCategory = [HW];
        const targetPracticalCategories = practicalCourseCategoryList.filter(
            (category) => category != 'hw_robot'
        );
        EntryStatic.isPracticalCourse && targetHwCategory.push(...targetPracticalCategories);

        targetHwCategory.map((hwCategory) => {
            const threads = this.code.getThreadsByCategory(hwCategory);

            if (!(this._categoryData && this.shouldGenerateHwCode(threads))) {
                return;
            }

            threads.forEach((t: any) => {
                this._deleteThreadsMap(t);
                t.destroy();
            });

            const blocks = this._getCategoryBlocks(hwCategory);

            if (!blocks || isEmpty(blocks)) {
                return;
            }

            this._buildCategoryCodes(
                blocks.filter((b) => !this.checkBanClass(Entry.block[b])),
                hwCategory
            ).forEach((t: any) => {
                if (shouldHide) {
                    t[0].x = -99999;
                }
                this._createThread(t);
                delete t[0].x;
            });
        });

        this.hwCodeOutdated = false;
        Entry.dispatchEvent('hwCodeGenerated');
    },

    shouldGenerateHwCode(this: BlockMenu, threads: any) {
        return this.hwCodeOutdated || threads.length === 0;
    },

    getThreadByBlockKey(this: BlockMenu, key: string) {
        return this._threadsMap[key];
    },

    _buildCategoryCodes(this: BlockMenu, blocks: any, category: string) {
        return blocks.reduce((threads: any, type: string) => {
            const block = Entry.block[type];
            if (!block || !block.def) {
                return [...threads, [{ type, category }]];
            } else {
                return (block.defs || [block.def]).reduce(
                    (threads: any, d: any) => [...threads, [Object.assign(d, { category })]],
                    threads
                );
            }
        }, []);
    },

    changeTypeThreadByBlockKey(this: BlockMenu, key: string) {
        this.getThreadByBlockKey(key)?.getFirstBlock().changeType();
    },

    _generateCategoryCodes(this: BlockMenu, elems?: any[]) {
        let elemKeys: string[];
        if (!elems) {
            this.view.addClass('init');
            elemKeys = Object.keys(this._categoryElems);
        } else {
            elemKeys = elems;
        }

        if (isEmpty(elemKeys)) {
            return;
        }
        const key = elemKeys.shift();
        if (key !== HW) {
            this._generateCategoryCode(key!);
        } else {
            this._generateHwCode(true);
        }

        if (elemKeys.length) {
            this._generateCodesTimer = setTimeout(() => this._generateCategoryCodes(elemKeys), 0);
        } else {
            this._generateCodesTimer = null;
            this.view.removeClass('init');
            this.align();
            this.categoryDoneEvent.notify();
        }
    },

    _generateCategoryCode(this: BlockMenu, category: string) {
        if (!this._categoryData) {
            return;
        }

        const code = this.code;
        const blocks = this._getCategoryBlocks(category);
        if (!blocks) {
            return;
        }

        this._categories.push(category);

        let index: number;
        if (category === 'func') {
            const threads = this.code.getThreadsByCategory('func');
            if (threads.length) {
                index = this.code.getThreadIndex(threads[0]);
            }
        }

        this._buildCategoryCodes(blocks, category).forEach((t: any) => {
            if (!t || !t[0]) {
                return;
            }
            t[0].x = -99999;
            this._createThread(t, index);
            if (index !== undefined) {
                index++;
            }
            delete t[0].x;
        });

        code.changeEvent.notify();
    },

    _isNotVisible(this: BlockMenu, blockInfo: any) {
        return this.checkCategory(blockInfo) || this.checkBanClass(blockInfo);
    },

    _getSortedBlocks(this: BlockMenu): [any[], any[]] {
        let visibles: any[] = [];
        let inVisibles: any[];
        let block;

        const allBlocks: any[] = compact(
            this.code.getThreads().map((thread: any) => thread.getFirstBlock())
        );

        if (this._selectDynamic) {
            const threadsMap = this._threadsMap;
            visibles = this._dynamicThreads.reduce((visibles, type) => {
                block = threadsMap[type].getFirstBlock();
                if (block) {
                    visibles.push(block);
                }
                return visibles;
            }, []);

            inVisibles = allBlocks;
        } else {
            inVisibles = [];
            allBlocks.forEach((block) => {
                if (!this._isNotVisible(Entry.block[block.type])) {
                    visibles.push(block);
                } else {
                    inVisibles.push(block);
                }
            });
        }

        return [visibles, inVisibles];
    },

    _registerThreadsMap(this: BlockMenu, type: string, thread: any) {
        if (!(type && thread?.getFirstBlock())) {
            return;
        }
        this._threadsMap[type] = thread;
    },

    _deleteThreadsMap(this: BlockMenu, thread: any) {
        const block = thread?.getFirstBlock();
        if (!block) {
            return;
        }
        delete this._threadsMap[block.type];
    },

    _createThread(this: BlockMenu, data: any, index?: number, keyName?: string) {
        if (typeof keyName !== 'string') {
            keyName = undefined;
        }
        const threadKey: string = keyName || data[0].type;

        const thread = this.code.createThread(data, index);
        this._registerThreadsMap(threadKey, thread);
        return thread;
    },

    _getCategoryBlocks(this: BlockMenu, category: string): string[] | undefined {
        const selectedCategory = find(this._categoryData, { category });
        return selectedCategory?.blocks;
    },
};

export default categoryCode;
