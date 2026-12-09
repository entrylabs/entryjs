'use strict';

// Board 위에 오브젝트 이름과 블록 수를 표시하고 지우는 메서드.
// board.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import _get from 'lodash/get';

export default {
    updateObjectTitle(object) {
        if (!object) {
            this.clearObjectTitle();
            return;
        }

        if (!this.svgObjectTitle.thumbnail) {
            const thumbnail = this.svgObjectTitle.elem('g');
            const rect = thumbnail.elem('rect');
            rect.attr({
                x: 14,
                y: 12,
                rx: 2,
                ry: 2,
                width: 24,
                height: 24,
                fill: 'none',
                stroke: '#e2e2e2',
                strokeWidth: '1',
            });
            const image = thumbnail.elem('image');
            image.addClass('entryBoardObjectThumbnail');
            image.attr({
                x: 17,
                y: 15,
                width: 18,
                height: 18,
                href: object.thumbUrl,
            });
            this.svgObjectTitle.frame = rect;
            this.svgObjectTitle.thumbnail = image;
        }

        if (!this.svgObjectTitle.name) {
            const name = this.svgObjectTitle.elem('g');
            const nameText = name.elem('text');
            nameText.addClass('entryBoardObjectName');
            nameText.attr({ x: 44, y: 26, fill: '#6b6b6b' });
            nameText.style.font = "12px NanumGothicBold, 'Nanum Gothic'";
            nameText.textContent = object.name;
            this.svgObjectTitle.name = nameText;
        }

        this.svgObjectTitle.thumbnail.attr({ href: object.thumbUrl });
        this.svgObjectTitle.name.textContent = object.name;
        this.updateObjectBlockCount(object);
    },

    clearObjectTitle() {
        if (!this.svgObjectTitle) {
            return;
        }

        this.svgObjectTitle.frame?.remove();
        this.svgObjectTitle.thumbnail?.remove();
        this.svgObjectTitle.name?.remove();
        delete this.svgObjectTitle.frame;
        delete this.svgObjectTitle.thumbnail;
        delete this.svgObjectTitle.name;
    },

    clearObjectBlockCount() {
        if (!this.svgObjectBlockCount) {
            return;
        }

        this.svgObjectBlockCount.rect?.remove();
        this.svgObjectBlockCount.countText?.remove();
        delete this.svgObjectBlockCount.rect;
        delete this.svgObjectBlockCount.countText;
    },
};
