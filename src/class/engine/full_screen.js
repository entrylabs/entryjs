// Engine 의 전체 화면 팝업을 열고 닫는 메서드.
// engine.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { GEHelper } from '../../graphicEngine/GEHelper';

export default {
    toggleFullScreen(popupClassName) {
        Entry.dispatchEvent('toggleFullScreen');
        if (!Entry.fullScreenEnable) {
            return;
        }

        if (!this.popup) {
            Entry.view_.addClass('fullscreen');
            this.popup = new Entry.Popup(popupClassName);
            if (Entry.engine.speedPanelOn) {
                Entry.engine.toggleSpeedPanel();
            }
            if (Entry.type !== 'workspace') {
                const $doc = $(document);
                const body = $(this.popup.body_);
                body.css('top', $doc.scrollTop());
                $('body').css('overflow', 'hidden');

                popup.window_.appendChild(Entry.stage.canvas.canvas);
                popup.window_.appendChild(Entry.engine.runButton[0]);
            }
            popup.window_.appendChild(Entry.engine.view_);
            if (Entry.type === 'workspace') {
                Entry.engine.view_.appendChild(this.buttonWrapper);
                if (Entry.targetChecker) {
                    popup.window_.appendChild(Entry.targetChecker.getStatusView()[0]);
                }
            }

            if (window.top !== window.self) {
                if (Entry.iframeDomAccess === 'direct') {
                    window.top.addEventListener('pointermove', this.copyEvent);
                    window.top.addEventListener('pointerdown', this.copyEvent);
                    window.top.addEventListener('pointerup', this.copyEvent);
                    window.top.addEventListener('pointerupoutside', this.copyEvent);
                    window.top.addEventListener('pointercancel', this.copyEvent);
                    window.top.addEventListener('mouseup', this.copyEvent);
                    window.top.addEventListener('mousemove', this.copyEvent);
                } else if (Entry.iframeDomAccess === 'message') {
                    window.top.postMessage({ type: 'toggleFullScreen', value: 'addEvent' }, '*');
                }
            }
        } else {
            if (window.top !== window.self) {
                if (Entry.iframeDomAccess === 'direct') {
                    window.top.removeEventListener('pointermove', this.copyEvent);
                    window.top.removeEventListener('pointerdown', this.copyEvent);
                    window.top.removeEventListener('pointerup', this.copyEvent);
                    window.top.removeEventListener('pointerupoutside', this.copyEvent);
                    window.top.removeEventListener('pointercancel', this.copyEvent);
                    window.top.removeEventListener('mouseup', this.copyEvent);
                    window.top.removeEventListener('mousemove', this.copyEvent);
                } else if (Entry.iframeDomAccess === 'message') {
                    window.top.postMessage({ type: 'toggleFullScreen', value: 'removeEvent' }, '*');
                }
            }
            this.popup.remove();
            this.popup = null;
        }
        Entry.windowResized.notify();
    },

    copyEvent(event) {
        const eventClone = new event.constructor(event.type, event);
        window.self.dispatchEvent(eventClone);
        if (GEHelper.isWebGL && ['mousemove', 'pointermove'].includes(event.type)) {
            window.document.dispatchEvent(eventClone);
        }
    },

    closeFullScreen() {
        if (this.popup) {
            this.popup.remove();
            this.popup = null;
        }

        Entry.windowResized.notify();
    },

    exitFullScreen() {
        if (document.webkitIsFullScreen || document.mozIsFullScreen || document.isFullScreen) {
            // 아직 전체 화면이면 머리말·꼬리말을 그대로 숨겨 둔다.
        } else {
            Entry.engine.footerView_.removeClass('entryRemove');
            Entry.engine.headerView_.removeClass('entryRemove');
        }
        Entry.windowResized.notify();
    },
};
