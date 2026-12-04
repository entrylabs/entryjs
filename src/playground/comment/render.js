'use strict';

// Comment 의 SVG 틀을 만들고 위치, 보임, 접힘, 글 내용을 그리는 메서드.
// comment.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

export default {
    startRender() {
        if (this.block) {
            this._line = this.svgGroup.elem('line');
        }

        this._contentGroup = this.svgGroup.elem('g');
        this._comment = this._contentGroup.elem('rect');
        this._path = this._contentGroup.elem('defs').elem('path');
        this._text = this._contentGroup.elem('text');
        this._textPath = this._text.elem('textPath');
        this._resizeArrow = this._contentGroup.elem('image');
        this._resizeArea = this._contentGroup.elem('rect');

        this._title = this.svgGroup.elem('path');
        this._titleGroup = this.svgGroup.elem('g');
        this._toggleArrow = this._titleGroup.elem('image');
        this._titlePath = this._titleGroup.elem('defs').elem('path');
        this._titleText = this._titleGroup.elem('text');
        this._titleTextPath = this._titleText.elem('textPath');

        this._commentIcon = this.svgGroup.elem('image');
        this._toggleArea = this.svgGroup.elem('rect');

        this.canRender = true;
    },

    setFrame() {
        this._comment.attr({
            stroke: '#EDA913',
            fill: '#FFDA85',
            rx: '4',
        });

        this._title.attr({
            stroke: '#EDA913',
            fill: '#FBB315',
        });

        if (this.block) {
            this._line.attr({
                style: 'stroke:#eda913;stroke-width:2',
            });
        }

        this._path.attr({
            id: `${this.id}c`,
            stroke: 'red',
        });

        this._titlePath.attr({
            id: `${this.id}t`,
        });

        this._text.attr({
            'font-size': 10,
        });

        this._titleText.attr({
            'font-size': 10,
            fill: 'white',
            'font-weight': 'bold',
            class: 'invisible',
        });

        this._textPath.attr({
            href: `#${this.id}c`,
        });

        this._titleTextPath.attr({
            href: `#${this.id}t`,
        });

        const path = `${Entry.mediaFilePath}block_icon/comment/`;

        this._resizeArea.attr({
            width: 20,
            height: 20,
            fill: 'transparent',
            class: 'entry-comment-resize-arrow',
        });

        this._resizeArrow.attr({
            width: 8,
            height: 8,
            href: `${path}resize_arrow.svg`,
        });

        this._toggleArea.attr({
            y: this.y,
            width: 20,
            height: this.titleHeight,
            fill: 'transparent',
            class: 'entry-comment-toggle-arrow',
        });

        this._toggleArrow.attr({
            width: 8,
            height: 5,
            href: `${path}toggle_open_arrow.svg`,
        });

        this._commentIcon.attr({
            width: 12,
            height: 12,
            href: `${path}comment_icon.svg`,
        });
    },

    setPosition() {
        if (!this.visible) {
            return;
        }
        const { x, y } = this;
        let width = Math.max(this.width, 100);
        let rx = 4;
        const height = Math.max(this.height, 100);
        if (!this.isOpened && this.block) {
            width = 22;
            rx = 11;
        }

        this._title.attr({
            transform: `translate(${x}, ${y})`,
            d: this.titleAreaPath,
        });

        this._comment.attr({
            x,
            y,
            width,
            height,
        });

        if (this.block) {
            this._line.attr({
                x1: this.parentWidth,
                y1: this.parentHeight / 2,
                x2: x + width / 2,
                y2: y + this.titleHeight / 2,
            });
        }

        this._path.attr({
            transform: `translate(${x}, ${y + this.titleHeight})`,
            d: this.textAreaPath,
        });

        this._titlePath.attr({
            transform: `translate(${x}, ${y})`,
            d: this.titleTextAreaPath,
        });

        this._resizeArea.attr({
            x: x + width - 20,
            y: y + height - 20,
        });

        this._resizeArrow.attr({
            x: x + width - 14,
            y: y + height - 14,
        });

        this._toggleArea.attr({
            y,
            x: x + width - 20,
            height: this.titleHeight,
        });

        this._toggleArrow.attr({
            x: x + width - 16,
            y: y + 8,
        });

        this._commentIcon.attr({
            x: x + 5,
            y: y + 5,
        });
    },

    updateOpacity() {
        this.visible
            ? Entry.Utils.removeClass(this.svgGroup, 'invisible')
            : Entry.Utils.addClass(this.svgGroup, 'invisible');
    },

    toggleContent() {
        const path = `${Entry.mediaFilePath}block_icon/comment/`;
        let fileName;
        if (this.isOpened) {
            Entry.Utils.removeClass(this._contentGroup, 'invisible');
            Entry.Utils.addClass(this._titleText, 'invisible');
            Entry.Utils.removeClass(this._titleGroup, 'invisible');
            fileName = 'toggle_open_arrow.svg';
        } else {
            if (this._block) {
                Entry.Utils.addClass(this._titleGroup, 'invisible');
            }
            Entry.Utils.addClass(this._contentGroup, 'invisible');
            Entry.Utils.removeClass(this._titleText, 'invisible');
            fileName = 'toggle_close_arrow.svg';
            this.destroyTextArea();
        }
        this._toggleArrow.attr({
            href: path + fileName,
        });
    },

    setValue() {
        this._textPath.textContent = this.value;
        this._titleTextPath.textContent = this.value;
    },
};
