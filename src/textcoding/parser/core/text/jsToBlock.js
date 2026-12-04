/*
 *
 */
'use strict';

import statements from './jsToBlock/statements';
import expressions from './jsToBlock/expressions';
import scope from './jsToBlock/scope';
import custom from './jsToBlock/custom';

Entry.JsToBlockParser = function (syntax, parentParser) {
    this._type = 'JsToBlockParser';
    this.syntax = syntax;

    this.scopeChain = [];
    this.scope = null;

    this._blockCount = 0;
    this._blockInfo = {};
    this._parentParser = parentParser;
};

(function (p) {
    p.Program = function (astArr) {
        const code = [];
        const thread = [];

        thread.push({
            type: this.syntax.Program,
        });

        for (const index in astArr) {
            const node = astArr[index];
            if (node.type != 'Program') {
                return;
            }

            //block statement
            const separatedBlocks = this.initScope(node);
            const blocks = this.BlockStatement(node);

            for (const i in blocks) {
                const block = blocks[i];

                thread.push(block);
            }

            this.unloadScope();
            if (thread.length != 0) {
                code.push(thread);
            }
        }
        return code;
    };

    p.Identifier = function (node) {
        return node.name;
    };

    p.Literal = function (node, type) {
        if (node.value === true) {
            return { type: 'True' };
        } else if (node.value === false) {
            return { type: 'False' };
        }

        if (type == 'ai_distance_value') {
            return node.value;
        } else if (type == 'ai_boolean_object') {
            return node.value;
        } else {
            return { type: 'text', params: [node.value] };
        }
    };

    // 문장·식 노드 변환, 범위 관리, 기본 블록 만들기 메서드는 jsToBlock/ 에 나눠 두었다.
    // 원래 자리에서 대입으로 붙여 prototype 속성 순서도 그대로 둔다.
    [statements, expressions, scope, custom].forEach((install) => install(p));

    p.searchSyntax = function (datum) {
        return null;
    };
})(Entry.JsToBlockParser.prototype);
