'use strict';

// BlockView 의 블록을 이미지로 내보내는 메서드.
// block_view.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

export default {
    getDataUrl(notClone, notPng) {
        return new Promise((resolve, reject) => {
            const svgGroup = notClone ? this.svgGroup : this.svgGroup.cloneNode(true);
            const svgCommentGroup = notClone
                ? this.svgCommentGroup
                : this.svgCommentGroup && this.svgCommentGroup.cloneNode(true);

            if (!notClone) {
                svgGroup.removeAttribute('opacity');
                svgGroup.setAttribute('class', 'block selected');
            }
            const box = this._skeleton.box(this);
            const scale = this.getBoard()?.scale || 1;
            let fontWeight = this.isWindow7() ? 0.9 : 0.95;
            if (this.type.indexOf('func_') > -1) {
                fontWeight *= 0.99;
            }
            svgGroup.setAttribute(
                'transform',
                'scale(%SCALE) translate(0,0)'.replace('%SCALE', scale)
            );
            this.svgCommentGroup &&
                svgCommentGroup.setAttribute(
                    'transform',
                    'scale(%SCALE) translate(0,0)'.replace('%SCALE', scale)
                );

            const defs = this.getBoard().svgDom.find('defs');
            const images = svgGroup.getElementsByTagName('image');
            const texts = svgGroup.getElementsByTagName('text');

            const fontFamily = EntryStatic.getDefaultFontFamily();
            const boldTypes = ['≥', '≤'];
            const notResizeTypes = ['≥', '≤', '-', '>', '<', '=', '+', '-', 'x', '/'];

            _.toArray(texts).forEach((text) => {
                text.setAttribute('font-family', fontFamily);
                const size = parseInt(text.getAttribute('font-size'), 10);
                const content = $(text).text();
                if (_.includes(boldTypes, content)) {
                    text.setAttribute('font-weight', '500');
                }
                if (_.includes(notResizeTypes, content)) {
                    text.setAttribute('font-size', `${size}px`);
                }
                text.setAttribute('alignment-baseline', 'auto');
            });

            if (images.length) {
                Array.from(images).forEach((image) => {
                    const href = image.getAttribute('href');
                    image.setAttribute('href', `${location.protocol}//${location.host}${href}`);
                });
            }
            this.processSvg(svgGroup, scale, defs, notPng)
                .then((data) => {
                    resolve(data);
                })
                .catch((err) => {
                    reject(err);
                });
        });
    },

    async downloadAsImage(i) {
        const image = await this.getDataUrl();
        Entry.dispatchEvent('saveBlockImages', {
            images: [image],
        });
    },

    processSvg(svgGroup, scale = 1, defs) {
        return new Promise((resolve, reject) => {
            let svgData =
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %W %H">(svgGroup)(defs)</svg>';
            const bBox = this.svgGroup.getBoundingClientRect();
            const boxWidth = bBox.width;
            const boxHeight = bBox.height;
            const offset = 2 * scale;
            svgData = svgData
                .replace('(svgGroup)', new XMLSerializer().serializeToString(svgGroup))
                .replace('%W', Math.ceil(boxWidth) + offset)
                .replace('%H', Math.ceil(boxHeight) + offset)
                .replace('(defs)', new XMLSerializer().serializeToString(defs[0]))
                .replace(/>\s+/g, '>')
                .replace(/\s+</g, '<');
            svgData = svgData.replace(/NS\d+:href/gi, 'href');
            const data = Entry.isOffline
                ? `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`
                : svgData;
            resolve({
                width: boxWidth,
                height: boxHeight,
                data,
            });
        });
    },

    loadImage(src, width, height, notPng, multiplier = 1) {
        return new Promise((resolve, reject) => {
            if (Entry.BlockView.pngMap[src] !== undefined) {
                return resolve(Entry.BlockView.pngMap[src]);
            }

            if (notPng) {
                return resolve(`${location.origin}${src}`);
            }

            width *= multiplier;
            height *= multiplier;
            //float point cropped
            width = Math.ceil(width);
            height = Math.ceil(height);

            const img = document.createElement('img');
            img.crossOrigin = 'Anonymous';
            const canvas = document.createElement('canvas');

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');

            img.onload = function () {
                try {
                    ctx.drawImage(img, 0, 0, width, height);
                    const data = canvas.toDataURL('image/png');
                    if (/\.png$/.test(src)) {
                        Entry.BlockView.pngMap[src] = data;
                    }
                    return resolve(data);
                } catch (e) {
                    return reject('error occured');
                }
            };

            img.onerror = function () {
                return reject('error occured');
            };
            img.src = src;
        });
    },

    isWindow7() {
        const platform = window.platform;
        if (platform && platform.name.toLowerCase() === 'windows' && platform.version[0] === '7') {
            return true;
        }
        return false;
    },
};
