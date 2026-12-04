// BlockMenu 의 카테고리 목록(왼쪽 카테고리 버튼, 스크롤 표시)을 만들고 고르는 메서드.
// block_menu.ts 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import Visible from '@egjs/visible';
import debounce from 'lodash/debounce';
import head from 'lodash/head';
import type BlockMenu from '../block_menu';
import type { CategoryData } from '../block_menu';
import { VARIABLE, HW, BETA_LIST } from './constants';

const categoryView = {
    setMenu(this: BlockMenu, doNotAlign?: boolean) {
        if (!this.hasCategory()) {
            return;
        }

        const sorted: [any[], any[]] = [[], []];
        this._categoryData!.forEach(({ category, blocks: threads }) => {
            if (category === 'func') {
                const funcThreads = this.code
                    .getThreadsByCategory('func')
                    .map((thread: any) => thread.getFirstBlock().type);
                threads = funcThreads.length ? funcThreads : threads;
            }
            const inVisible =
                threads.reduce(
                    (count, type) => (this.checkBanClass(Entry.block[type]) ? count - 1 : count),
                    threads.length
                ) === 0;
            const elem = this._categoryElems[category];

            if (inVisible) {
                sorted[1].push(elem);
            } else {
                sorted[0].push(elem);
            }
        });

        requestAnimationFrame(() => {
            //visible
            sorted[0].forEach((elem) => elem.removeClass('entryRemove'));
            //invisible
            sorted[1].forEach((elem) => elem.addClass('entryRemove'));
            this.selectMenu(0, true, doNotAlign);
        });
    },

    selectMenu(
        this: BlockMenu,
        selector: number | string | undefined,
        doNotFold?: boolean,
        doNotAlign?: boolean
    ) {
        if (Entry.disposeEvent) {
            Entry.disposeEvent.notify();
        }
        if (!this._isOn() || !this._categoryData) {
            return;
        }

        const oldView = this._selectedCategoryView;
        const name = this._convertSelector(selector);
        if (selector !== undefined && !name) {
            this.align();
            return;
        }

        if (name) {
            this.lastSelector = name;
        }

        switch (name) {
            case VARIABLE:
                Entry.playground.checkVariables();
                break;
            case HW:
                this._generateHwCode();
                this.align();
                break;
        }

        const elem = this._categoryElems[name];
        const animate = false;
        const board = this.workspace.board;
        const boardView = board.view;
        const handle = Entry.playground.resizeHandle_;
        const className = 'entrySelectedCategory';
        const className2 = 'entryUnSelectedCategory';

        if (oldView) {
            oldView.removeClass(className);
            oldView.addClass(className2);
        }

        if (elem === oldView && !(doNotFold || !this.hasCategory())) {
            elem.removeClass(className);
            elem.addClass(className2);
        }

        this._selectedCategoryView = elem;
        if (elem) {
            elem.removeClass(className2);
            elem.addClass(className);
        }

        doNotAlign !== true && this.align();
    },

    banCategory(this: BlockMenu, categoryName: string) {
        const categoryElem = this._categoryElems[categoryName];
        if (!categoryElem) {
            return;
        }
        categoryElem.addClass('entryRemoveCategory');
        if (this.lastSelector === categoryName) {
            this._dSelectMenu(this.firstSelector, true);
        }
    },

    unbanCategory(this: BlockMenu, category: string) {
        const blockList = this._getCategoryBlocks(category);

        if (!blockList) {
            return;
        }

        const count = blockList.reduce(
            (count, block) => (this.checkBanClass(Entry.block[block]) ? count - 1 : count),
            blockList.length
        );

        const categoryElem = this._categoryElems[category];
        if (categoryElem && count > 0) {
            categoryElem.removeClass('entryRemoveCategory');
            categoryElem.removeClass('entryRemove');
        }
    },

    makeScrollIndicator(this: BlockMenu) {
        ['append', 'prepend'].forEach((action) => {
            const point = Entry.Dom('li', {
                class: `visiblePoint ${action}`,
            });
            const indicator = Entry.Dom('a', {
                class: `scrollIndicator ${action}`,
            });
            indicator.bindOnClick!(() => {
                point[0].scrollIntoView({
                    behavior: 'smooth',
                    block: 'nearest',
                });
            });
            point.attr('data-action', action);
            indicator.attr('data-action', action);
            //@ts-ignore
            this._categoryCol[action](point);
            //@ts-ignore
            this._categoryCol[action](indicator);
        });

        this.categoryIndicatorVisible = new Visible('.entryCategoryListWorkspace', {
            targetClass: 'visiblePoint',
            expandSize: 0,
        });
        this.categoryIndicatorVisible.on('change', (e: any) => {
            e.visible.forEach((dom: any) => {
                const { dataset } = dom;
                const { action } = dataset;
                $(`.scrollIndicator.${action}`).css('display', 'none');
            });
            e.invisible.forEach((dom: any) => {
                const { dataset } = dom;
                const { action } = dataset;
                $(`.scrollIndicator.${action}`).css('display', 'block');
            });
        });
        this._categoryCol.on(
            'scroll',
            debounce(() => {
                this.categoryIndicatorVisible.check();
            }, 100)
        );
        setTimeout(() => {
            this.categoryIndicatorVisible.check();
        }, 0);
        if (Entry.windowResized) {
            Entry.windowResized.attach(this, () => {
                this.categoryIndicatorVisible.check();
            });
        }
        $(document).on('visibilitychange.blockMenuScroll', (e) => {
            if (document.visibilityState === 'visible') {
                requestAnimationFrame(() => {
                    this.categoryIndicatorVisible.check();
                });
            }
        });
    },

    _convertSelector(this: BlockMenu, selector: number | string | undefined) {
        if (!Entry.Utils.isNumber(selector)) {
            return selector;
        }

        let selectorNumber = Number(selector);
        const categories = this._categories;
        const elems = this._categoryElems;
        for (let i = 0; i < categories.length; i++) {
            const key = categories[i];
            const visible = !elems[key].hasClass('entryRemove');
            if (visible) {
                if (selectorNumber-- === 0) {
                    return key;
                }
            }
        }
    },

    /**
     * 카테고리의 목록 뷰를 그린다.
     * @param data {{category: string, blocks: object[]}[]} EntryStatic.getAllBlocks
     * @private
     */
    _generateCategoryView(this: BlockMenu, data: CategoryData[]) {
        if (!data) {
            return;
        }

        this._categoryCol?.remove();

        // 카테고리가 이미 만들어져있는 상태에서 데이터만 새로 추가된 경우,
        // categoryWrapper 는 살리고 내부 컬럼 엘리먼트만 치환한다.
        if (!this.categoryWrapper) {
            this.categoryWrapper = Entry.Dom('div', {
                class: 'entryCategoryListWorkspace',
            });
        } else {
            this.categoryWrapper.textContent = '';
        }

        this._categoryCol = Entry.Dom('ul', {
            class: 'entryCategoryList',
            parent: this.categoryWrapper,
        });
        this.view.prepend(this.categoryWrapper);

        const fragment = document.createDocumentFragment();

        /*
        visible = static_mini 의 실과형 하드웨어에서만 사용됩니다. (EntryStatic 에 책임)
         */
        data.forEach(({ category, visible }) =>
            fragment.appendChild(this._generateCategoryElement(category, visible)[0])
        );
        this.firstSelector = head(data)!.category;
        this._categoryCol[0].appendChild(fragment);
        this.makeScrollIndicator();
    },

    _generateCategoryElement(this: BlockMenu, name: string, visible?: boolean) {
        this._categoryElems[name] = Entry.Dom('li', {
            id: `entryCategory${name}`,
            classes: [
                'entryCategoryElementWorkspace',
                'entryRemove',
                visible === false ? 'entryRemoveCategory' : '',
            ],
        }).bindOnClick!(() => {
            this._cancelDynamic(true, () => {
                this.selectMenu(name, undefined, true);
                this.align();
            });
        }).text(Lang.Blocks[name.toUpperCase()]);
        if (BETA_LIST.includes(name)) {
            this._categoryElems[name][0].appendChild(
                Entry.Dom('div', {
                    id: `entryCategory${name}BetaTag`,
                    classes: ['entryCategoryBetaTag'],
                })[0]
            );
        }

        return this._categoryElems[name];
    },
};

export default categoryView;
