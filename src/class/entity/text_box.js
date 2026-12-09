'use strict';

// EntityObject 의 글상자의 글자·색·글꼴·정렬·줄바꿈·배경을 다루는 메서드.
// entity.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { GEHelper } from '../../graphicEngine/GEHelper';

const FONT_PADDING_TOP_EXCEPTIONS = ['Nanum Gothic Coding', 'SDMapssi'];
const TEXT_BOX_REPOSITION_THRESHOLD = 10;
const TEXT_BOX_REPOSITION_OFFSET = 10;
const TEXT_BOX_WEBGL_OFFSET = 5.9;

export default {
    setColorWithLog(colour) {
        if (!this.defaultLog.textColor) {
            this.defaultLog.textColor = this.colour || '#000000';
        }
        this.setColour(colour);
    },

    /**
     * colour setter
     * @param {?string} colour
     */
    setColour(colour = '#000000') {
        /** @type {string} */
        this.colour = colour;
        if (this.textObject) {
            GEHelper.textHelper.setColor(this.textObject, this.colour);
        }
        Entry.requestUpdate = true;
    },

    /**
     * colour getter
     * @return {colour}
     */
    getColour() {
        return this.colour;
    },

    /**
     * NT11576 BGcolor with log #3513
     * @param {*} colour
     */
    setBGColourWithLog(colour = 'transparent') {
        if (!this.defaultLog.textBGColor) {
            this.defaultLog.textBGColor = this.bgColor || 'transparent';
        }
        this.setBGColour(colour);
    },

    /**
     * BG colour setter, for textBox object
     * @param {?string} colour
     */
    setBGColour(colour = 'transparent') {
        /** @type {string} */
        this.bgColor = colour;
        this.updateBG();
        //this.object.color = this.colour;
        Entry.requestUpdate = true;
    },

    /**
     * BG colour getter, for textBox object
     * @return {colour}
     */
    getBGColour() {
        return this.bgColor;
    },

    setUnderLine(underLine = false) {
        this.underLine = underLine;
        if (GEHelper.isWebGL) {
            this.textObject.style.underLine = underLine;
        } else {
            this.textObject.underLine = underLine;
        }
        Entry.requestUpdate = true;
    },

    getUnderLine() {
        return this.underLine;
    },

    setStrike(strike = false) {
        this.strike = strike;
        if (GEHelper.isWebGL) {
            this.textObject.style.cancelLine = strike;
        } else {
            this.textObject.strike = strike;
        }
        Entry.requestUpdate = true;
    },

    getStrike() {
        return this.strike;
    },

    /**
     * font getter
     */
    getFont() {
        const fontArray = [];
        if (this.fontBold) {
            fontArray.push('bold');
        }
        if (this.fontItalic) {
            fontArray.push('italic');
        }
        fontArray.push(`${this.getFontSize()}px`);
        fontArray.push(this.fontType);
        return fontArray.join(' ');
    },

    setFontWithLog(font, shouldUpdateWidth) {
        if (!this.defaultLog.textFont) {
            this.defaultLog.textFont = `${this.getFontSize()} ${this.fontType}`;
        }
        this.setFont(font, shouldUpdateWidth);
    },

    /**
     * font setter
     */
    setFont(font = '20 Nanum Gothic', shouldUpdateWidth = true) {
        if (this.parent.objectType !== 'textBox') {
            return;
        }
        if (this.textObject.font === font) {
            return;
        }

        const fontArray = font.split(' ');
        let i = 0;

        // NT11576 wodnjs6512
        // #3513 글씨체 변경시에 기존 bold 와 italic을 받아와서 사용하도록
        if ((i = fontArray.indexOf('bold') > -1)) {
            fontArray.splice(i - 1, 1);
            this.setFontBold(true);
        } else if (this.fontBold) {
            this.setFontBold(true);
        }
        if ((i = fontArray.indexOf('italic') > -1)) {
            fontArray.splice(i - 1, 1);
            this.setFontItalic(true);
        } else if (this.fontItalic) {
            this.setFontItalic(true);
        }

        if (this.getLineBreak()) {
            this.setLineBreak(this.getLineBreak());
        }

        this.setFontSize(parseFloat(fontArray.shift()));
        this.setFontType(fontArray.join(' '));

        this._syncFontStyle();
        Entry.stage.update();

        // NT11576 wodnjs6512
        // #3513 기존의 텍스트 상자 리사이즈가 필요없는 경우에는 disable 할수 있도록 옵션으로 실행 default = 실행
        if (shouldUpdateWidth) {
            this.setWidth(this.textObject.getMeasuredWidth());
        }

        this.updateBG();
        Entry.stage.update();
        Entry.stage.updateObject();
    },

    setLineHeight() {
        const lineHeight = this.fontSize + 2;

        if (GEHelper.isWebGL) {
            this.textObject.style.lineHeight = lineHeight;
        } else {
            this.textObject.lineHeight = lineHeight;
        }
    },

    syncFont() {
        const textObject = this.textObject;
        this._syncFontStyle();
        this.setLineHeight();
        Entry.stage.update();
        if (this.getLineBreak()) {
            if (this.fontType === 'Nanum Gothic Coding') {
                textObject.y = textObject.getMeasuredLineHeight() / 2 - this.getHeight() / 2 + 10;
            }
        } else {
            this.setWidth(textObject.getMeasuredWidth());
            this.setHeight(textObject.getMeasuredHeight());
        }
        Entry.stage.updateObject();
        Entry.requestUpdate = true;
    },

    /**
     * font type getter
     */
    getFontType() {
        return this.fontType;
    },

    /**
     * font type setter
     */
    setFontType(fontType = 'Nanum Gothic') {
        if (this.parent.objectType !== 'textBox') {
            return;
        }
        this.fontType = fontType;
        this.syncFont();
    },

    /**
     * font size getter
     */
    getFontSize() {
        return this.fontSize;
    },

    /**
     * font size setter
     */
    setFontSize(fontSize = 20) {
        if (this.parent.objectType !== 'textBox') {
            return;
        }
        if (this.fontSize === fontSize) {
            return;
        }
        this.fontSize = fontSize;
        this.syncFont();
        this.alignTextBox();
    },

    /**
     * set font bold state
     */
    setFontBold(isFontBold = false) {
        this.fontBold = isFontBold;
        this.syncFont();
        Entry.requestUpdate = true;
    },

    /**
     * toggle bold on,off and return current
     */
    toggleFontBold() {
        this.fontBold = !this.fontBold;
        this.syncFont();
        return this.fontBold;
    },

    /**
     * set font italic state
     */
    setFontItalic(isFontItalic = false) {
        this.fontItalic = isFontItalic;
        this.syncFont();
        Entry.requestUpdate = true;
    },

    /**
     * toggle italic on,off and return current
     */
    toggleFontItalic() {
        this.fontItalic = !this.fontItalic;
        this.syncFont();
        return this.fontItalic;
    },

    getFontName() {
        if (this.type !== 'textBox') {
            return;
        }
        const font = this.textObject.font;
        if (!font) {
            return '';
        }

        return font
            .split(' ')
            .filter((font) => !/^(bold|italic)$/.test(font) && !~font.indexOf('px'))
            .join(' ')
            .trim();
    },

    /**
     * NT11576 wodnjs6512
     * #3513 text effect setter
     * @param {string} effect
     */
    setTextEffect(effect, mode) {
        if (this.parent.objectType !== 'textBox') {
            return;
        }
        // remember default
        if (this.defaultLog.textEffect[effect] == undefined) {
            this.defaultLog.textEffect[effect] = this[effect];
        }
        this.textObject.text = this.text;
        this.applyEffectByNameAndValue(effect, mode == 'on');
    },

    /**
     * NT11576 wodnjs6512
     * #3513 reset text effect accroding to the log left with setTextEffect()
     */
    resetTextEffect() {
        for (const effect of Object.keys(this.defaultLog.textEffect)) {
            const value = this.defaultLog.textEffect[effect];
            this.applyEffectByNameAndValue(effect, value);
        }
        if (this.defaultLog.textColor) {
            this.setColour(this.defaultLog.textColor);
        }
        if (this.defaultLog.textFont) {
            this.setFont(this.defaultLog.textFont);
        }
        if (this.defaultLog.textBGColor) {
            this.setBGColour(this.defaultLog.textBGColor);
        }
        this.defaultLog = {
            textEffect: {},
        };
    },

    /**
     * NT11576 wodnjs6512
     * #3513 change font style and update stage
     * @param {*} effect
     * @param {*} mode
     */

    applyEffectByNameAndValue(effect, mode) {
        switch (effect) {
            case 'fontBold':
                this.setFontBold(mode);
                break;
            case 'fontItalic':
                this.setFontItalic(mode);
                break;
            case 'underLine':
                this.setUnderLine(mode);
                break;
            case 'strike':
                this.setStrike(mode);
                break;
        }
        this.updateTextbox();
    },

    updateTextbox() {
        if (!this.lineBreak) {
            this.setWidth(this.textObject.getMeasuredWidth());
            this.parent.updateCoordinateView();
        }
        this.updateBG();
        Entry.stage.updateObject();
    },

    /**
     * text setter
     * @param {string} text
     */
    setText(text = '') {
        if (this.parent.objectType !== 'textBox') {
            return;
        }
        /** @type {string} */
        this.text = text;
        this.textObject.text = this.text;
        this.updateTextbox();
    },

    /**
     * text getter
     * @return {string}
     */
    getText() {
        return this.text;
    },

    /**
     * textAlign setter
     * @param {number} textAlign
     */
    setTextAlign(textAlign = Entry.TEXT_ALIGN_CENTER) {
        if (this.parent.objectType !== 'textBox') {
            return;
        }
        this.textAlign = textAlign;

        const textObj = this.textObject;
        const alignValue = Entry.TEXT_ALIGNS[textAlign];
        if (GEHelper.isWebGL) {
            const anchorX = [0.5, 0, 1];
            textObj.anchor.x = anchorX[textAlign];
            textObj.style.align = alignValue;
        } else {
            textObj.textAlign = alignValue;
        }

        this.alignTextBox();
        this.updateBG();
        Entry.stage.updateObject();
        /*
        this.setWidth(this.textObject.getMeasuredWidth());
        this.updateBG();
        */
    },

    /**
     * textAlign getter
     * @return {number}
     */
    getTextAlign() {
        return this.textAlign;
    },

    /**
     * lineBreak setter
     * @param {boolean} lineBreak
     */
    setLineBreak(lineBreak = false) {
        if (this.parent.objectType !== 'textBox') {
            return;
        }
        const isWebGL = GEHelper.isWebGL;
        const previousState = this.lineBreak;
        this.lineBreak = lineBreak;

        if (previousState && !this.lineBreak) {
            if (isWebGL) {
                this.textObject.style.wordWrap = false;
            } else {
                this.textObject.lineWidth = null;
            }
            this.setHeight(this.textObject.getMeasuredLineHeight());
            this.setText(this.getText().replace(/\n/g, ''));
            if (isWebGL) {
                this.textObject.anchor.y = 0.5;
            }
        } else if (this.lineBreak) {
            if (previousState === false) {
                this.setFontSize(this.getFontSize() * this.getScaleX());
                this.setHeight(this.textObject.getMeasuredLineHeight() * 3);
                this.setWidth(this.getWidth() * this.getScaleX());
                this.setScaleX(1);
                this.setScaleY(1);
            }
            if (isWebGL) {
                this.textObject.anchor.y = 0;
                this.textObject.style.wordWrap = true;
                this.textObject.style.breakWords = true;
                this.textObject.style.wordWrapWidth = Math.ceil(this.getWidth());
            } else {
                this.textObject.lineWidth = Math.ceil(this.getWidth());
            }
            this.alignTextBox();
            if (this.fontType === 'Nanum Gothic Coding') {
                const textObjectHeight = this.textObject.getMeasuredLineHeight();
                this.textObject.y = textObjectHeight / 2 - this.getHeight() / 2 + 10;
            }
        }

        Entry.stage.updateObject();
    },

    /**
     * lineBreak getter
     * @return {number}
     */
    getLineBreak() {
        return this.lineBreak;
    },

    updateBG() {
        if (!this.bgObject) {
            return;
        }
        this.bgObject.graphics.clear();
        const width = this.getWidth();
        const height = this.getHeight();
        const bgColor = this.getBGColour();
        const hasColor = (bgColor || '').indexOf('#') === 0;
        this.bgObject.alpha = hasColor ? 1 : 0;

        this.bgObject.graphics.beginFill(bgColor).drawRect(-width / 2, -height / 2, width, height);
        if (this.getLineBreak()) {
            this.bgObject.x = 0;
        } else {
            const fontAlign = this.getTextAlign();
            switch (fontAlign) {
                case Entry.TEXT_ALIGN_LEFT:
                    this.bgObject.x = width / 2;
                    break;
                case Entry.TEXT_ALIGN_CENTER:
                    this.bgObject.x = 0;
                    break;
                case Entry.TEXT_ALIGN_RIGHT:
                    this.bgObject.x = -width / 2;
                    break;
            }
        }
    },

    // 통상적 높이 계산을 위한 Method
    getMeasuredLineHeight() {
        if (!this.invisibleCanvas) {
            if (this.textObject.canvas) {
                this.invisibleCanvas = this.textObject.canvas;
            } else {
                this.invisibleCanvas = Entry.Dom($('<canvas id="invisibleCanvas"></canvas>'))[0];
            }
        }
        const fontCanvas = this.invisibleCanvas;
        const context = fontCanvas.getContext('2d');
        context.font = this.textObject.font;
        return Math.round(context.measureText('M').width * 100) / 100;
    },

    alignTextBox() {
        if (this.type !== 'textBox') {
            return;
        }
        const textObject = this.textObject;
        const isWebGL = GEHelper.isWebGL;
        if (this.lineBreak) {
            if (isWebGL) {
                textObject.y =
                    -this.getHeight() / 2 + TEXT_BOX_REPOSITION_OFFSET - TEXT_BOX_WEBGL_OFFSET;
            } else {
                const desiredValue =
                    textObject.getMeasuredLineHeight() / 2 -
                    this.getHeight() / 2 +
                    TEXT_BOX_REPOSITION_OFFSET / 2;
                // 가끔씩 계산의 값이 달라지는 경우가 있어서 확인하여서 기존과 차이가 거의 없다면 그대로,
                if (Math.abs(desiredValue - textObject.y) > TEXT_BOX_REPOSITION_THRESHOLD) {
                    textObject.y =
                        FONT_PADDING_TOP_EXCEPTIONS.indexOf(this.fontType) > -1
                            ? desiredValue + TEXT_BOX_REPOSITION_OFFSET
                            : desiredValue;
                }
            }

            switch (this.textAlign) {
                case Entry.TEXT_ALIGN_CENTER:
                    textObject.x = 0;
                    break;
                case Entry.TEXT_ALIGN_LEFT:
                    textObject.x = -this.getWidth() / 2;
                    break;
                case Entry.TEXT_ALIGN_RIGHT:
                    textObject.x = this.getWidth() / 2;
                    break;
            }
            if (isWebGL) {
                textObject.style.maxHeight = this.getHeight();
            } else {
                textObject.maxHeight = this.getHeight();
            }
        } else {
            textObject.x = 0;
            textObject.y = 0;
        }
    },

    _syncFontStyle() {
        this.textObject.font = this.getFont();
        if (!GEHelper.isWebGL) {
            return;
        }
        const style = this.textObject.style;
        style.fontSize = `${this.getFontSize()}px`;
        style.fontStyle = this.fontItalic ? 'italic' : 'normal';
        style.fontWeight = this.fontBold ? 'bold' : 'normal';
        style.fontFamily = this.fontType;
    },
};
