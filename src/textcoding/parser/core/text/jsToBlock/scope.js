// 변수·함수 정의를 모으는 범위(scope) 관리 메서드.
// jsToBlock.js 가 Entry.JsToBlockParser.prototype 을 넘겨 불러서 붙인다.

export default function (p) {
    // scope method
    p.initScope = function (node) {
        let scoper;
        if (this.scope === null) {
            scoper = function () {};
            scoper.prototype = this.syntax.Scope;
            this.scope = new scoper();
        } else {
            scoper = function () {};
            scoper.prototype = this.scope;
            this.scope = new scoper();
        }

        this.scopeChain.push(this.scope);
        return this.scanDefinition(node);
    };

    p.unloadScope = function () {
        this.scopeChain.pop();
        if (this.scopeChain.length) {
            this.scope = this.scopeChain[this.scopeChain.length - 1];
        } else {
            this.scope = null;
        }
    };

    p.scanDefinition = function (node) {
        const body = node.body;
        const separatedBlocks = [];
        for (let i = 0; i < body.length; i++) {
            const childNode = body[i];
            if (childNode.type === 'FunctionDeclaration') {
                this.scope[childNode.id.name] = this.scope.promise;
                if (this.syntax.BasicFunction) {
                    const childBody = childNode.body;
                    separatedBlocks.push([
                        {
                            type: this.syntax.BasicFunction,
                            statements: [this[childBody.type](childBody)],
                        },
                    ]);
                }
            }
        }
        return separatedBlocks;
    };
}
