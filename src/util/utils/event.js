'use strict';

// 전역 이벤트, 키·마우스·터치 입력, 조건 대기

Entry.Utils.bindIOSDeviceWatch = function () {
    const Agent = Entry.Utils.mobileAgentParser();
    if (Agent.apple.device) {
        let lastHeight = window.innerHeight || document.documentElement.clientHeight;
        let lastSVGDomHeight = 0;
        if (Entry.Utils.SVGDom) {
            lastSVGDomHeight = Entry.Utils.SVGDom.height();
        }

        setInterval(() => {
            const nowHeight = window.innerHeight || document.documentElement.clientHeight;
            let SVGDomCheck = false;
            if (Entry.Utils.SVGDom) {
                const nowSVGDomHeight = Entry.Utils.SVGDom.height();
                SVGDomCheck = lastSVGDomHeight != nowSVGDomHeight;
                lastSVGDomHeight = nowSVGDomHeight;
            }
            if (lastHeight != nowHeight || SVGDomCheck) {
                Entry.windowResized.notify();
            }
            lastHeight = nowHeight;
        }, 1000);

        $(window).on('orientationchange', () => {
            Entry.windowResized.notify();
        });

        window.addEventListener('pagehide', Entry.beforeUnload);
    }
};

function addEntryEvent(dom, event, func) {
    if (dom && event) {
        dom.on(event, func);
    }
}

function removeEntryEvent(dom, event, func) {
    if (dom && event) {
        dom.off(event, func);
    }
}

Entry.Utils.bindGlobalEvent = function (options) {
    const doc = $(document);
    let parentDoc;
    if (window.parent !== window.self) {
        try {
            parentDoc = $(window.parent.document);
        } catch (e) {
            // 다른 출처의 부모 창이면 접근할 때 SecurityError 가 난다. 이 경우는 무시한다.
        }
    }
    if (options === undefined) {
        options = ['resize', 'mousedown', 'mousemove', 'keydown', 'keyup', 'dispose'];
    }

    if (options.indexOf('resize') > -1) {
        if (Entry.windowReszied) {
            removeEntryEvent($(window), 'resize');
            if (parentDoc) {
                removeEntryEvent($(window.parent), 'resize');
            }
            Entry.windowReszied.clear();
        }
        Entry.windowResized = new Entry.Event(window);
        const func = (e) => {
            Entry.windowResized.notify(e);
        };
        addEntryEvent($(window), 'resize', func);
        if (parentDoc) {
            addEntryEvent($(window.parent), 'resize', func);
        }
        Entry.Utils.bindIOSDeviceWatch();
    }

    if (options.indexOf('mousedown') > -1) {
        if (Entry.documentMousedown) {
            removeEntryEvent(doc, 'mousedown');
            removeEntryEvent(parentDoc, 'mousedown');
            Entry.documentMousedown.clear();
        }
        Entry.documentMousedown = new Entry.Event(window);
        const func = (e) => {
            const selectedBlock = document.querySelector('.block.selected');
            if (selectedBlock) {
                selectedBlock.classList.remove('selected');
            }
        };
        addEntryEvent(doc, 'mousedown', func);
        addEntryEvent(parentDoc, 'mousedown', func);
    }

    if (options.indexOf('mousemove') > -1) {
        if (Entry.documentMousemove) {
            removeEntryEvent(doc, 'touchmove mousemove');
            removeEntryEvent(parentDoc, 'touchmove mousemove');
            Entry.documentMousemove.clear();
        }

        Entry.mouseCoordinate = {};
        Entry.documentMousemove = new Entry.Event(window);
        const func = (e) => {
            if (e.originalEvent && e.originalEvent.touches) {
                e = e.originalEvent.touches[0];
            }
            Entry.documentMousemove.notify(e);
            Entry.mouseCoordinate.x = e.clientX;
            Entry.mouseCoordinate.y = e.clientY;
        };
        addEntryEvent(doc, 'touchmove mousemove', func);
        addEntryEvent(parentDoc, 'touchmove mousemove', func);
    }

    if (options.indexOf('keydown') > -1) {
        if (Entry.keyPressed) {
            removeEntryEvent(doc, 'keydown');
            removeEntryEvent(parentDoc, 'keydown');
            Entry.keyPressed.clear();
        }
        Entry.pressedKeys = [];
        Entry.keyPressed = new Entry.Event(window);
        const func = (e) => {
            const keyCode = Entry.Utils.inputToKeycode(e);
            if (!keyCode) {
                return;
            }
            if (Entry.pressedKeys.indexOf(keyCode) < 0) {
                Entry.pressedKeys.push(keyCode);
            }
            Entry.keyPressed.notify(e);
        };
        addEntryEvent(doc, 'keydown', func);
        addEntryEvent(parentDoc, 'keydown', func);
    }

    if (options.indexOf('keyup') > -1) {
        if (Entry.keyUpped) {
            removeEntryEvent(doc, 'keyup');
            removeEntryEvent(parentDoc, 'keyup');
            Entry.keyUpped.clear();
        }
        Entry.keyUpped = new Entry.Event(window);
        const func = (e) => {
            const keyCode = Entry.Utils.inputToKeycode(e);
            if (!keyCode) {
                return;
            }
            const index = Entry.pressedKeys.indexOf(keyCode);
            if (index > -1) {
                Entry.pressedKeys.splice(index, 1);
            }
            Entry.keyUpped.notify(e);
        };
        addEntryEvent(doc, 'keyup', func);
        addEntryEvent(parentDoc, 'keyup', func);
    }

    if (options.indexOf('dispose') > -1) {
        if (Entry.disposeEvent) {
            Entry.disposeEvent.clear();
        }
        Entry.disposeEvent = new Entry.Event(window);
        if (Entry.documentMousedown) {
            Entry.documentMousedown.attach(this, (e) => {
                Entry.disposeEvent.notify(e);
            });
        }
    }
};

Entry.Utils.inputToKeycode = (e) => {
    //https://riptutorial.com/jquery/example/21119/originalevent
    const event = e.originalEvent || e;
    let keyCode = event.code == undefined ? event.key : event.code;
    if (!keyCode) {
        return null;
    }
    keyCode = keyCode.replace('Digit', '');
    keyCode = keyCode.replace('Numpad', '');
    if (keyCode.indexOf('Shift') > -1) {
        keyCode = keyCode.replace('Left', '');
        keyCode = keyCode.replace('Right', '');
    }
    return Entry.KeyboardCode.codeToKeyCode[keyCode];
};

Entry.getKeyCodeMap = function () {
    return {
        8: 'backspace',
        9: 'tab',
        13: Lang.Blocks.START_press_some_key_enter,
        16: 'shift',
        17: 'ctrl',
        18: 'alt',
        27: 'esc',
        32: Lang.Blocks.START_press_some_key_space,
        37: Lang.Blocks.START_press_some_key_left,
        38: Lang.Blocks.START_press_some_key_up,
        39: Lang.Blocks.START_press_some_key_right,
        40: Lang.Blocks.START_press_some_key_down,
        48: '0',
        49: '1',
        50: '2',
        51: '3',
        52: '4',
        53: '5',
        54: '6',
        55: '7',
        56: '8',
        57: '9',
        65: 'a',
        66: 'b',
        67: 'c',
        68: 'd',
        69: 'e',
        70: 'f',
        71: 'g',
        72: 'h',
        73: 'i',
        74: 'j',
        75: 'k',
        76: 'l',
        77: 'm',
        78: 'n',
        79: 'o',
        80: 'p',
        81: 'q',
        82: 'r',
        83: 's',
        84: 't',
        85: 'u',
        86: 'v',
        87: 'w',
        88: 'x',
        89: 'y',
        90: 'z',
        //special Characters
        186: ';',
        187: '=',
        188: ',',
        189: '-',
        190: '.',
        191: '/',
        192: '~',
        219: '[',
        220: 'Backslash',
        221: ']',
        222: "'",
        // #2590 이슈 처리에 의해 주석처리
        // '45': 'Help',
        // '45': 'Insert',
        // '46': 'Delete',
        // '36': 'Home',
        // '35': 'End',
        // '33': 'PageUp',
        // '34': 'PageDown',
    };
};

Entry.bindAnimationCallback = function (element, func) {
    element.addEventListener('webkitAnimationEnd', func, false);
    element.addEventListener('animationend', func, false);
    element.addEventListener('oanimationend', func, false);
};

Entry.isArrowOrBackspace = function (keyCode) {
    return !!~['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].indexOf(keyCode);
};

Entry.attachEventListener = function (elem, eventType, func) {
    setTimeout(() => {
        elem.addEventListener(eventType, func);
    }, 0);
};

Entry.deAttachEventListener = function (elem, eventType, func) {
    elem.removeEventListener(eventType, func);
};

Entry.Utils.disableContextmenu = function (node) {
    if (!node) {
        return;
    }

    $(node).on('contextmenu', this.contextPreventFunction);
};

Entry.Utils.contextPreventFunction = function (e) {
    e.stopPropagation();
    e.preventDefault();
    return false;
};

Entry.Utils.enableContextmenu = function (node) {
    if (!node) {
        return;
    }

    $(node).off('contextmenu', this.contextPreventFunction);
};

Entry.Utils.isRightButton = function (e) {
    return e.button == 2 || e.ctrlKey;
};

Entry.Utils.isTouchEvent = function ({ type }) {
    return type.toLowerCase().includes('touch');
};

Entry.bindAnimationCallbackOnce = function ($elem, func) {
    $elem.one('webkitAnimationEnd animationendo animationend', func);
};

Entry.Utils.createMouseEvent = function (type, event) {
    const e = document.createEvent('MouseEvent');
    e.initMouseEvent(
        type,
        true,
        true,
        window,
        0,
        0,
        0,
        event.clientX,
        event.clientY,
        false,
        false,
        false,
        false,
        0,
        null
    );
    return e;
};

Entry.Utils.convertMouseEvent = function (e) {
    if (e.originalEvent && e.originalEvent.touches) {
        return e.originalEvent.touches[0];
    } else if (e.changedTouches) {
        return e.changedTouches[0];
    } else {
        return e;
    }
};

Entry.Utils.when = function (predicate, fn) {
    return function (...args) {
        if (predicate.apply(this, args)) {
            return fn && fn.apply(this, args);
        }
    };
};

Entry.Utils.whenEnter = function (fn) {
    return Entry.Utils.when(({ keyCode, repeat }) => keyCode === 13 && !repeat, fn);
};

Entry.Utils.blurWhenEnter = Entry.Utils.whenEnter(function () {
    this.blur();
});

Entry.Utils.whenWithTimeout = function (predicate, fn, time = 200) {
    return function (...args) {
        if (this._timer) {
            clearTimeout(this._timer);
            delete this._timer;
        }
        this._timer = setTimeout(() => {
            if (predicate.apply(this, args)) {
                return fn.apply(this, args);
            }
        }, time);
    };
};

// 터치와 마우스의 이벤트를 맞춰주는 함수
Entry.Utils.getMouseEvent = function (event) {
    let mouseEvent;
    if (event.originalEvent && event.originalEvent.touches) {
        mouseEvent = event.originalEvent.touches[0];
    } else if (event.touches) {
        mouseEvent = event.touches[0];
    } else {
        mouseEvent = event;
    }
    return mouseEvent;
};
