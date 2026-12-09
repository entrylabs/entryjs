'use strict';

// Comment 의 글을 고치는 textarea 를 열고 닫는 메서드.
// comment.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

export default {
    renderTextArea() {
        this.isEditing = true;
        const { top, left } = this._comment.getBoundingClientRect();
        const scrollTop = document.documentElement.scrollTop;
        this.event = Entry.disposeEvent.attach(this, () => {
            this._textPath.textContent = this.value;
            this.destroyTextArea();
        });
        this.textArea = Entry.Dom('textarea', {
            class: 'entry-widget-textarea',
            parent: $('body'),
        });
        this.bindDomEventTextArea();
        this.textArea.val(this.value);
        this.textArea.css({
            left: left - (1 - this.scale) * 0.2 + 2,
            top: this.titleHeight * this.scale + top + 1 + scrollTop,
            'font-size': `${this.fontSize}px`,
            width: (this.width - 16) * this.scale,
            height: (this.height - this.titleHeight - 10) * this.scale,
            border: `${this.scale}px solid transparent`,
            'border-radius': `0 0 ${4 * this.scale}px ${4 * this.scale}px`,
            padding: `${2 * this.scale}px ${4 * this.scale}px`,
        });
        const length = this.value.length;
        this.textArea.focus &&
            this.textArea.focus() &&
            this.textArea[0].setSelectionRange(length, length);
    },

    bindDomEventTextArea() {
        this.textArea.on('mousedown', (e) => {
            e.stopPropagation();
        });
        const exitKeys = [13, 27];
        this.textArea.on('keypress', (e) => {
            if (_.includes(exitKeys, e.keyCode || e.which)) {
                e.preventDefault();
            }
        });
        this.textArea.on('keyup', (e) => {
            if (_.includes(exitKeys, e.keyCode || e.which)) {
                this.destroyTextArea();
                this.isEditing = false;
            }
        });
        this.textArea.one('blur', () => {
            this.destroyTextArea();
            this.isEditing = false;
        });
    },

    destroyTextArea() {
        this.isEditing = false;

        this.event && this.event.destroy();
        delete this.event;

        if (this.textArea) {
            this.textArea.remove();
            const value = this.textArea.val();
            if (this.value !== value) {
                Entry.do('writeComment', this, value);
            }
            delete this.textArea;
        }

        Entry.Utils.blur();
    },
};
