/*
 *
 */
'use strict';

// CodeMirror, copyright (c) by Marijn Haverbeke and others
// Distributed under an MIT license: http://codemirror.net/LICENSE
//
Entry.PyHint = function (syntax) {
    this.setSyntax(syntax);
    this.lastHW = null;

    this._blockMenu = Entry.getMainWS().blockMenu;

    CodeMirror.registerHelper('hint', 'python', this.pythonHint.bind(this));

    const hwFunc = function (e) {
        if (Entry.hw.hwModule) {
            let name = Entry.hw.hwModule.name;
            name = name[0].toUpperCase() + name.slice(1);
            if (name === 'ArduinoExt') {
                this.addScope('Arduino', 'Ext');
            } else {
                this.addScope(name);
            }
            this.lastHW = name;
        } else {
            this.removeScope(this.lastHW);
            this.lastHW = null;
        }
    }.bind(this);

    Entry.addEventListener('hwChanged', hwFunc);

    if (Entry.hw.hwModule) {
        hwFunc();
    }
};

(function (p) {
    p.pythonHint = function (editor) {
        let variableToken;
        let searchResult;
        let searchScope;
        let scope;
        const cur = editor.getCursor();
        const tokens = editor.getLineTokens(cur.line);
        let lastToken = tokens.pop();
        let result = [];
        let menuResult = [];

        while (lastToken && cur.ch <= lastToken.start) {
            lastToken = tokens.pop();
        }

        if (!lastToken) {
            return null;
        }

        let searchString;
        let start = lastToken.start;
        const hintFunc = this.hintFunc;
        const syntax = this.syntax;

        switch (lastToken.type) {
            case 'builtin':
                if (tokens[tokens.length - 2] && tokens[tokens.length - 2].string === 'def') {
                    searchString = null;
                } else {
                    searchString = lastToken.string;
                }
            case 'def':
                if (!searchString) {
                    const defToken = tokens[tokens.length - 2];
                    if (defToken) {
                        searchString = `def ${lastToken.string}`;
                        start = defToken.start;
                    }
                }
            case 'keyword':
                if (!searchString) {
                    searchString = lastToken.string;
                }
            case 'variable':
                if (!searchString) {
                    searchString = lastToken.string;
                }
                result = this.fuzzySearch(this.getScope('_global'), searchString);
                result = result.map(function (key) {
                    let localSyntax = syntax;
                    let displayText = key.split('#')[0];
                    displayText = displayText.split('\n').join(' ');
                    displayText = displayText.replace(/%\d+/gi, '');
                    displayText = displayText.replace(/\$\d+/gi, '');
                    let localKey;
                    if (key.indexOf('.') > -1) {
                        key = key.split('.');
                        localSyntax = syntax[key[0]];
                        localKey = key.shift();
                        key = key.join('.');
                    }
                    if (localSyntax[key].key) {
                        menuResult.push(this.getMenuElement(localSyntax[key]));
                    }
                    return {
                        displayText,
                        hint: hintFunc,
                        syntax: localSyntax[key],
                        localKey,
                    };
                }, this);
                break;
            case 'property':
                variableToken = tokens[tokens.length - 2];
                if (!variableToken) {
                    break;
                }
                searchScope = this.getScope(variableToken.string);
                if (searchScope.length) {
                    searchResult = this.fuzzySearch(searchScope, lastToken.string);
                } else if (Entry.variableContainer.getListByName(variableToken.string)) {
                    searchResult = this.fuzzySearch(this.getScope('%2'), lastToken.string);
                    variableToken.string = '%2';
                } else {
                    searchResult = [];
                }
                result = searchResult.map((key) => {
                    let displayText = key.split('#')[0];
                    displayText = displayText.split('\n')[0];
                    return {
                        displayText,
                        hint: hintFunc,
                        syntax: syntax[variableToken.string][key],
                    };
                });
                scope = this.syntax[variableToken.string];
                menuResult = searchResult.map(function (key) {
                    return this.getMenuElement(scope[key]);
                }, this);
                break;
            default:
                break;
        }

        if (menuResult.length) {
            this._blockMenu._setDynamic(menuResult);
        } else {
            this._blockMenu._cancelDynamic();
        }
        return {
            list: result, // for optimize
            from: CodeMirror.Pos(cur.line, start),
            to: CodeMirror.Pos(cur.line, lastToken.end),
        };
    };

    p.addScope = function (name, extName) {
        if (this.syntax[name] && !this.scope[name]) {
            let syntax = this.syntax;
            if (name === 'Chocopi') {
                for (const key in this.syntax) {
                    if (
                        syntax[key].syntax &&
                        key.indexOf('%') < 0 &&
                        syntax[key].key.indexOf('function_field') < 0
                    ) {
                        if (key.substr(0, 6) === 'def on') {
                            this.scope._global.push(key);
                        }
                    }
                }
            }
            syntax = this.syntax[name];
            let keys = Object.keys(syntax);
            keys = keys.filter((k) => {
                const blockSyntax = Entry.block[syntax[k].key];
                if (
                    name === 'Arduino' &&
                    (extName === 'Ext') !==
                        (blockSyntax.class && blockSyntax.class.indexOf('Ext') > 0)
                ) {
                    return false;
                }
                return k.indexOf('#') < 0 && !blockSyntax.deprecated;
            });
            this.scope[name] = keys;
            this.scope._global.unshift(name);
            keys = keys.map((k) => `${name}.${k}`);
            this.scope._global = this.scope._global.concat(keys);
        }
    };

    p.removeScope = function (name) {
        if (this.scope[name]) {
            const syntax = this.syntax[name];
            let keys = Object.keys(syntax);
            keys = keys.filter((k) => k.indexOf('#') < 0 && !Entry.block[syntax[k].key].deprecated);
            keys = keys.map((k) => `${name}.${k}`);

            this.scope._global.splice(this.scope._global.indexOf(name), 1);
            while (keys.length) {
                const key = keys.pop();
                this.scope._global.splice(this.scope._global.indexOf(key), 1);
            }
            delete this.scope[name];
        }
    };

    p.getScope = function (name) {
        if (this.scope[name]) {
            return this.scope[name];
        } else {
            return [];
        }
    };

    p.fuzzySearch = function (arr, start, options) {
        options = options || {};
        options.escapeLetter = '#';
        let result = Entry.Utils.fuzzy.filter(start, arr, options).slice(0, 20);
        result = result.map((o) => o.original);
        return result;
    };

    p.hintFunc = function (cm, self, data) {
        let text;
        const syntax = data.syntax;
        let ch = self.from.ch;
        if (!syntax.syntax) {
            text = `${data.displayText}.`;
            ch += text.length;
        } else {
            text = syntax.syntax;
            if (data.localKey) {
                text = `${data.localKey}.${text}`;
            }
            text = text.split('.');
            if (text.length > 1) {
                text.shift();
            }
            text = text.join('.');
            if (text.indexOf('%') > -1) {
                ch += text.indexOf('%');
                text = text.replace(/%\d+/gi, '');
            } else {
                ch += text.length;
            }
            text = text.replace(/\$\d+/gi, '');
        }
        if (text.indexOf('\n') > -1) {
            text = text.split('\n').join(`\n${'\t'.repeat(self.from.ch)}`);
        }
        if (text.indexOf(':') > -1) {
            const cur = cm.getCursor();
            const tokens = cm.getLineTokens(cur.line);
            let newStart = tokens.shift();
            while (tokens.length) {
                if (newStart.type === 'keyword') {
                    break;
                }
                newStart = tokens.shift();
            }
            ch -= self.from.ch - newStart.start;
            self.from.ch = newStart.start;
        }

        cm.replaceRange(text, self.from, self.to);
        cm.setCursor({ line: self.from.line, ch });
        Entry.helper.renderBlock(data.syntax.key);
    };

    p.setSyntax = function (syntax) {
        this.syntax = syntax;
        this.scope = {};
        this.scope._global = [];
        this.scope._list = [];
        for (const key in syntax) {
            if (
                syntax[key].syntax &&
                key.indexOf('%') < 0 &&
                syntax[key].key.indexOf('function_field') < 0
            ) {
                if (key.substr(0, 6) === 'def on') {
                    continue;
                }
                this.scope._global.push(key);
            } else if (key.substr(0, 2) === 'if') {
                this.scope._global.push(key);
            } else if (key.substr(0, 5) === 'while') {
                this.scope._global.push(key);
            }
        }
        this.addScope('Entry');
        this.addScope('random');
        this.addScope('math');
        this.addScope('%2', '_list');

        if (this.lastHW) {
            this.addScope(this.lastHW);
        }
    };

    p.getMenuElement = function (blockSyntax) {
        const blockType = blockSyntax.key;
        if (
            blockSyntax.isDefault &&
            Entry.playground.mainWorkspace.blockMenu.getThreadByBlockKey(blockType)
        ) {
            return blockType;
        } else {
            let params = [];
            if (blockSyntax.params) {
                params = params.concat(blockSyntax.params);
            }
            return [
                blockSyntax.syntax,
                {
                    type: blockType,
                    params,
                },
            ];
        }
    };
})(Entry.PyHint.prototype);
