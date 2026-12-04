'use strict';

import validation from './textCodingUtil/validation';
import blocks from './textCodingUtil/blocks';
import converters from './textCodingUtil/converters';
import generators from './textCodingUtil/generators';

class TextCodingUtil {
    initQueue() {
        this._funcParamQ = new Entry.Queue();
        this._funcNameQ = new Entry.Queue();
    }

    clearQueue() {
        this._funcParamQ.clear();
        this._funcNameQ.clear();
    }

    indent(textCode) {
        let result = '\t';
        const indentedCodeArr = textCode.split('\n');
        indentedCodeArr.pop();
        result += indentedCodeArr.join('\n\t');
        result = `\t${result.trim()}`; //.concat('\n');

        return result;
    }

    isNumeric(value) {
        const stringValue = String(Math.abs(value));
        return !!(stringValue.match(/^-?\d+$|^-\d+$/) || stringValue.match(/^-?\d+\.\d+$/));
    }

    isBinaryOperator(value) {
        return ['==', '>', '<', '>=', '>=', '<=', '+', '-', '*', '/'].indexOf(value) > -1;
    }

    returnErrorResult = (errorMessage) => this._generateErrorObject(errorMessage, 'error');
}

// 검사, 블록 정보 찾기, 값 바꾸기, 코드 조각 만들기 메서드는 textCodingUtil/ 에 나눠 두었다.
// 클래스 메서드처럼 열거되지 않게 붙인다.
[validation, blocks, converters, generators].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(TextCodingUtil.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});

Entry.TextCodingUtil = {};
Entry.TextCodingUtil = new TextCodingUtil();
