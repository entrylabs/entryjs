'use strict';

// DOM 요소 생성·크기·클래스·포커스, SVG 필터

Entry.getDom = function (query) {
    if (!query) {
        return this.view_;
    }

    query = JSON.parse(JSON.stringify(query));
    if (query.length > 1) {
        const key = query.shift();
        return this[key].getDom(query);
    }
};

function toggleEngineContainer(isVisible) {
    const splitterSelector = '.entryObjectSelectedImgWorkspace';
    $(Entry.engineContainer)
        .css('padding', isVisible ? '' : '0')
        .children(`:not(${splitterSelector})`)
        .toggleClass('entryRemove', !isVisible);
}

/**
 * Resize element's size.
 * @param {!json} interfaceModel
 */
Entry.resizeElement = function (interfaceModel) {
    // 워크 스페이스에 style width / height 값을 임시로 막음.
    // return;
    const mainWorkspace = Entry.getMainWS();
    if (!mainWorkspace) {
        return;
    }

    if (!interfaceModel) {
        interfaceModel = this.interfaceState;
    }

    if (Entry.type === 'workspace') {
        const interfaceState = this.interfaceState;
        if (!interfaceModel.canvasWidth && interfaceState.canvasWidth) {
            interfaceModel.canvasWidth = interfaceState.canvasWidth;
        }

        if (Entry.engine.speedPanelOn) {
            Entry.engine.toggleSpeedPanel();
        }

        let isEngineContainerVisible = true;
        let canvasSize = interfaceModel.canvasWidth;
        if (!canvasSize) {
            canvasSize = Entry.CANVAS_MIN_WIDTH;
        } else if (canvasSize < Entry.CANVAS_MIN_WIDTH) {
            canvasSize = 16;
            isEngineContainerVisible = false;
        } else if (canvasSize < Entry.CANVAS_DEFAULT_WIDTH) {
            canvasSize = Entry.CANVAS_DEFAULT_WIDTH;
        } else if (canvasSize > Entry.CANVAS_MAX_WIDTH) {
            canvasSize = Entry.CANVAS_MAX_WIDTH;
        }
        interfaceModel.canvasWidth = canvasSize;

        const engineContainer = Entry.engine.view_.parentElement;
        engineContainer.style.width = `${canvasSize}px`;
        Entry.engine.view_.style.width = `${canvasSize - 24}px`;
        Entry.stage.canvas.canvas.style.width = `${canvasSize - 26}px`;

        toggleEngineContainer(isEngineContainerVisible);

        const blockMenu = mainWorkspace.blockMenu;
        const adjust = blockMenu.hasCategory() ? -64 : 0;

        this.interfaceState = interfaceModel;
    }

    Entry.windowResized.notify();
};

/**
 * Sortable 위젯의 setData 등 리렌더 콜백 실행 중에도
 * 내부 스크롤 컨테이너(.rcs-inner-container)의 스크롤 위치를 유지한다.
 * @param {HTMLElement} containerEl Sortable이 마운트된 컨테이너
 * @param {Function} callback 리스트를 갱신하는 동기 콜백
 */
Entry.Utils.runWithScrollPreserved = function (containerEl, callback) {
    const getScrollEl = () => containerEl && containerEl.querySelector('.rcs-inner-container');
    const before = getScrollEl();
    const top = before ? before.scrollTop : 0;
    const left = before ? before.scrollLeft : 0;

    callback();

    const after = getScrollEl();
    if (after) {
        after.scrollTop = top;
        after.scrollLeft = left;
    }
};

Entry.Utils.setSVGDom = function (SVGDom) {
    Entry.Utils.SVGDom = SVGDom;
};

/**
 * Create html element with some method
 */
Entry.createElement = function (type, elementId) {
    const element = type instanceof HTMLElement ? type : document.createElement(type);
    if (elementId) {
        element.id = elementId;
    }

    return element;
};

/*
 * Replacement for element.remove() method
 * @param {Element} targetElement
 * @return {boolean} return true when target element remove or not
 */
Entry.removeElement = function (element) {
    if (element && element.parentNode) {
        element.parentNode.removeChild(element);
    }
};

/**
 * check to element is are parent child.
 * @param {Element} parent
 * @param {Element} child
 * @return {Boolean}
 */
Entry.isChild = function (parent, child) {
    if (!child) {
        while (child.parentNode) {
            if ((child = child.parentNode) == parent) {
                return true;
            }
        }
    }
    return false;
};

/**
 * @param {Element} child
 */
Entry.launchFullScreen = function (element) {
    if (element.requestFullscreen) {
        element.requestFullscreen();
    } else if (element.mozRequestFulScreen) {
        element.mozRequestFulScreen();
    } else if (element.webkitRequestFullscreen) {
        element.webkitRequestFullscreen();
    } else if (element.msRequestFullScreen) {
        element.msRequestFullScreen();
    }
};

Entry.exitFullScreen = function () {
    if (document.exitFullScreen) {
        document.exitFullScreen();
    } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen();
    } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
    }
};

Entry.computeInputWidth = (function () {
    let elem;
    const _cache = {};
    return function (value) {
        value = value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        const cached = _cache[value];
        if (cached) {
            return cached;
        } else {
            elem = elem || document.getElementById('entryInputForComputeWidth');
            if (!elem) {
                elem = document.createElement('span');
                elem.setAttribute('id', 'entryInputForComputeWidth');
                elem.className = 'elem-element';
                document.body.appendChild(elem);
            }

            elem.textContent = value;
            const ret = `${Number(elem.offsetWidth + 10)}px`;

            if (window.fontLoaded) {
                _cache[value] = ret;
            }
            return ret;
        }
    };
})();

Entry.Utils.isInInput = function ({ target: { type } }) {
    return type === 'textarea' || type === 'text' || type === 'number';
};

Entry.Utils.addFilters = function (boardSvgDom, suffix, isOnlyBlock) {
    const defs = boardSvgDom.elem('defs');

    //trashcan filter
    const trashCanFilter = defs.elem('filter', {
        id: `entryTrashcanFilter_${suffix}`,
    });
    trashCanFilter.elem('feGaussianBlur', {
        in: 'SourceAlpha',
        stdDeviation: 2,
        result: 'blur',
    });
    trashCanFilter.elem('feOffset', {
        in: 'blur',
        dx: 1,
        dy: 1,
        result: 'offsetBlur',
    });
    trashCanFilter.elem('feColorMatrix', {
        id: 'recolor',
        in: 'offsetBlur',
        type: 'matrix',
        values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.15 0',
        result: 'colorMatrix',
    });
    const feMerge = trashCanFilter.elem('feMerge');
    feMerge.elem('feMergeNode', {
        in: 'colorMatrix',
    });
    feMerge.elem(
        'feMergeNode',
        {
            in: 'SourceGraphic',
        },
        feMerge
    );

    const blockSelectFilter = defs.elem('filter', {
        id: `entryBlockSelectFilter_${suffix}`,
    });
    blockSelectFilter.elem('feGaussianBlur', {
        id: 'blur',
        in: 'SourceGraphic',
        stdDeviation: '1',
        result: 'blur',
    });
    const fct = blockSelectFilter.elem('feComponentTransfer', {
        in: 'blur',
        result: 'component',
    });
    fct.elem('feFuncA', {
        id: 'contour',
        type: 'table',
        tableValues: '0 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
    });
    blockSelectFilter.elem('feColorMatrix', {
        id: 'recolor',
        in: 'component',
        type: 'matrix',
        values: '0 0 0 0 1 0 0 0 0 0.902 0 0 0 0 0 0 0 0 1 0',
        result: 'colorMatrix',
    });
    const fm = blockSelectFilter.elem('feMerge');
    fm.elem('feMergeNode', {
        in: 'colorMatrix',
    });
    fm.elem('feMergeNode', {
        in: 'SourceGraphic',
    });

    const blockHighlightFilter = defs.elem('filter', {
        id: `entryBlockHighlightFilter_${suffix}`,
    });
    blockHighlightFilter.elem('feOffset', {
        result: 'offOut',
        in: 'SourceGraphic',
        dx: 0,
        dy: 0,
    });
    blockHighlightFilter.elem('feColorMatrix', {
        result: 'matrixOut',
        in: 'offOut',
        type: 'matrix',
        values: '1.3 0 0 0 0 0 1.3 0 0 0 0 0 1.3 0 0 0 0 0 1 0',
    });

    defs.elem('filter', {
        id: `entryBlockDarkenFilter_${suffix}`,
    }).elem('feColorMatrix', {
        type: 'matrix',
        values: '.45 0 0 0 0 0 .45 0 0 0 0 0 .45 0 0 0 0 0 1 0',
    });

    if (!isOnlyBlock) {
        const buttonShadow = defs.elem('filter', {
            id: 'entryButtonShadowFilter',
        });
        buttonShadow.elem('feOffset', {
            result: 'offOut',
            in: 'SourceGraphic',
            dx: 1,
            dy: 1,
        });
        buttonShadow.elem('feColorMatrix', {
            result: 'matrixOut',
            in: 'offOut',
            type: 'matrix',
            values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.15 0',
        });
        buttonShadow.elem('feGaussianBlur', {
            result: 'blurOut',
            in: 'matrixOut',
            stdDeviation: '1',
        });
        buttonShadow.elem('feBlend', {
            in: 'SourceGraphic',
            in2: 'blurOut',
            mode: 'normal',
        });
    }
};

Entry.Utils.addBlockPattern = function (boardSvgDom, suffix) {
    const pattern = boardSvgDom.elem('pattern', {
        id: `blockHoverPattern_${suffix}`,
        class: 'blockHoverPattern',
        patternUnits: 'userSpaceOnUse',
        patternTransform: 'translate(12, 0)',
        x: 0,
        y: 0,
        width: 48,
        height: 28,
        style: 'display: none',
    });

    const imagePath = `${Entry.mediaFilePath}block_pattern_(order).svg`;
    const order = '(order)';
    for (let i = 1; i < 5; i++) {
        pattern.elem('image', {
            class: `pattern${i}`,
            href: imagePath.replace(order, i),
            x: 0,
            y: 0,
            width: 48,
            height: 28,
        });
    }

    return { pattern };
};

Entry.Utils.blur = function () {
    const elem = document.activeElement;
    elem && elem.blur && elem.blur();
};

Entry.Utils.getWindow = function (hashId) {
    if (!hashId) {
        return;
    }
    for (let i = 0; i < window.frames.length; i++) {
        const frame = window.frames[i];
        if (frame.Entry && frame.Entry.hashId === hashId) {
            return frame;
        }
    }
};

Entry.Utils.getScrollPos = function () {
    return {
        left: window.pageXOffset || document.documentElement.scrollLeft,
        top: window.pageYOffset || document.documentElement.scrollTop,
    };
};

Entry.Utils.getBoundingClientRectMemo = _.memoize((target, offset = {}) => {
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

Entry.Utils.clearClientRectMemo = () => {
    Entry.Utils.getBoundingClientRectMemo.cache = new _.memoize.Cache();
};

Entry.Utils.getPosition = (event) => {
    const position = {
        x: 0,
        y: 0,
    };
    if (event.touches && event.touches[0]) {
        const touch = event.touches[0];
        position.x = touch.pageX;
        position.y = touch.pageY;
    } else {
        position.x = event.pageX;
        position.y = event.pageY;
    }
    return position;
};

Entry.Utils.hasClass = (elem, name) => ` ${elem.getAttribute('class')} `.indexOf(` ${name} `) >= 0;

Entry.Utils.addClass = (elem, name) => {
    if (!Entry.Utils.hasClass(elem, name)) {
        elem.setAttribute('class', (elem.getAttribute('class') ? `${elem.className} ` : '') + name);
    }
};

Entry.Utils.toggleClass = (elem, name, force) => {
    if (force || (typeof force === 'undefined' && !Entry.Utils.hasClass(elem, name))) {
        Entry.Utils.addClass(elem, name);
    } else {
        Entry.Utils.removeClass(elem, name);
    }
};

Entry.Utils.removeClass = (elem, name) => {
    let set = ` ${elem.getAttribute('class')} `;

    while (set.indexOf(` ${name} `) >= 0) {
        set = set.replace(` ${name} `, ' ');
    }

    const result = typeof set.trim === 'function' ? set.trim() : set.replace(/^\s+|\s+$/g, '');
    elem.setAttribute('class', result);
};

Entry.Utils.isDomActive = function (dom) {
    return !!(dom && document.activeElement === dom);
};

Entry.Utils.setBlurredTimer = function (func) {
    return Entry.Utils.whenWithTimeout(function () {
        if (this._focused) {
            this._focused = false;
            return true;
        }
        return false;
    }, func);
};

Entry.Utils.setFocused = function () {
    if (this._timer) {
        clearTimeout(this._timer);
        delete this._timer;
    }
    this._focused = true;
};

Entry.Utils.focusIfNotActive = function (dom) {
    if (Array.isArray(dom)) {
        dom = Entry.getDom(dom);
    }
    if (!dom) {
        return;
    }
    if (!Entry.Utils.isDomActive(dom)) {
        dom.focus && dom.focus();
    }
};
