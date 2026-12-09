/*
 *
 */
'use strict';

Entry.BlockToJsParser = function (syntax, parentParser) {
    this._type = 'BlockToJsParser';
    this.syntax = syntax;

    this._parentParser = parentParser;

    this._iterVariableCount = 0;
    this._iterVariableChunk = ['i', 'j', 'k'];
};

(function (p) {
    p.Code = function (code, parseMode) {
        this._parseMode = parseMode;
        /*if (code instanceof Entry.Thread)
            return this.Thread(code);*/
        if (code instanceof Entry.Block) {
            return this.Block(code);
        }

        let textCode = '';
        const threads = code._data;

        for (let i = 0; i < threads.length; i++) {
            const thread = threads[i];
            textCode += this.Thread(thread);
        }

        return textCode.trim();
    };

    p.Thread = function (thread) {
        let block;
        if (thread instanceof Entry.Block) {
            return this.Block(thread);
        }
        let code = '';
        const blocks = thread.getBlocks();

        for (let i = 0; i < blocks.length; i++) {
            block = blocks[i];
            if (i != blocks.length - 1) {
                block = this.Block(block);
                if (this._parseMode == Entry.Parser.PARSE_GENERAL) {
                    code += `${block}\n`;
                } else if (this._parseMode == Entry.Parser.PARSE_SYNTAX) {
                    code = `${block}\n`;
                }
            } else {
                block = this.Block(block);
                if (this._parseMode == Entry.Parser.PARSE_GENERAL) {
                    code += block;
                } else if (this._parseMode == Entry.Parser.PARSE_SYNTAX) {
                    code = block;
                }
            }
        }
        return `${code}\n`;
    };

    p.Block = function (block) {
        let syntax;
        if (block._schema.syntax.js) {
            syntax = block._schema.syntax.js;
        } else {
            syntax = block._schema.syntax;
        }

        if (!syntax) {
            return '';
        }
        const syntaxType = syntax[0];
        block = this[syntaxType](block);
        return block;
    };

    p.Program = function (block) {
        return '';
    };

    p.Scope = function (block) {
        let syntax;
        let notParenthesis = false;
        let result = '';
        const paramReg = /(%.)/im;
        if (block._schema.syntax.js) {
            syntax = block._schema.syntax.js.concat();
            notParenthesis = true;
        } else {
            syntax = block._schema.syntax.concat();
        }

        syntax.shift();
        const syntaxTokens = syntax[0].split(paramReg);

        const schemaParams = block._schema.params;
        const dataParams = block.data.params;

        for (let i = 0; i < syntaxTokens.length; i++) {
            const syntaxToken = syntaxTokens[i];
            if (syntaxToken.length === 0 || syntaxToken === 'Scope') {
                continue;
            }
            if (syntaxToken === 'Judge') {
                notParenthesis = true;
                continue;
            }
            if (paramReg.test(syntaxToken)) {
                const paramIndex = syntaxToken.split('%')[1];
                let index = parseInt(paramIndex, 10) - 1;
                if (schemaParams[index]) {
                    if (schemaParams[index].type == 'Image') {
                        index++;
                    } else if (schemaParams[index].type == 'Block') {
                        const param = this.Block(dataParams[index]);
                        result += param;
                    } else {
                        result += this[schemaParams[index].type](
                            dataParams[index],
                            schemaParams[index]
                        );
                    }
                }
            } else {
                result += syntaxToken;
            }
        }

        if (result.charAt(result.length - 1) == '#') {
            notParenthesis = true;
            result = result.substring(0, result.length - 1);
            result = result.trim();
        }

        if (!notParenthesis) {
            result += '();';
        }

        result = Entry.TextCodingUtil.jsAdjustSyntax(block, result);

        return result;

        //return syntax.splice(1, syntax.length - 1).join(".") + "();\n";
    };

    p.BasicFunction = function (block) {
        const statementCode = this.Thread(block.statements[0]);
        const code = `function promise() {\n${this.indent(statementCode).trim()}}`;
        return code;
    };

    p.BasicIteration = function (block) {
        const iterateNumber = block.params[0];
        const iterVariable = this.publishIterateVariable();
        const statementCode = this.Thread(block.statements[0]);
        this.unpublishIterateVariable();
        const i = iterVariable;
        const code = `for (var ${i} = 0; ${i} < ${iterateNumber}; ${i}++) {\n${this.indent(statementCode)}}`;
        return code;
    };

    p.BasicIf = function (block) {
        let statementCode1;
        let syntax;
        let paramBlock;
        let param;
        let code;
        if (block.data.statements.length == 2) {
            statementCode1 = this.Thread(block.statements[0]);
            const statementCode2 = this.Thread(block.statements[1]);
            syntax = block._schema.syntax.concat();

            paramBlock = block.data.params[0];

            if (paramBlock && paramBlock.data.type == 'True') {
                param = syntax[1];
            } else {
                if (paramBlock === undefined) {
                    param = syntax[1];
                } else {
                    param = this.Block(paramBlock);
                }
            }

            code =
                `if (${param}) {\n${this.indent(statementCode1)}}\n` +
                `else {\n${this.indent(statementCode2)}}\n`;
        } else {
            statementCode1 = this.Thread(block.statements[0]);
            syntax = block._schema.syntax.concat();

            paramBlock = block.data.params[0];

            if (paramBlock && paramBlock.data.type == 'True') {
                param = syntax[1];
            } else {
                if (paramBlock === undefined) {
                    param = syntax[1];
                } else {
                    param = this.Block(paramBlock);
                }
            }

            code = `if (${param}) {\n${this.indent(statementCode1)}}\n`;
        }

        return code;
    };

    p.BasicWhile = function (block) {
        const statementCode = this.Thread(block.statements[0]);
        const syntax = block._schema.syntax.concat();
        const code = `while (${syntax[1]}) {\n${this.indent(statementCode)}}\n`;
        return code;
    };

    p.indent = function (textCode) {
        let result = '';
        const indentedCode = textCode.split('\n');

        for (const i in indentedCode) {
            const item = indentedCode[i];

            if (item.length == 0) {
                continue;
            }

            result += `\t${item}\n`;
        }

        return result;
    };

    // iterate variable
    p.publishIterateVariable = function () {
        let iterVariable = '';
        let iterVariableCount = this._iterVariableCount;
        do {
            const chunk = this._iterVariableChunk[iterVariableCount % 3];
            iterVariable = chunk + iterVariable;
            iterVariableCount = parseInt(iterVariableCount / 3, 10) - 1;
            if (iterVariableCount === 0) {
                iterVariable = this._iterVariableChunk[0] + iterVariable;
            }
        } while (iterVariableCount > 0);
        this._iterVariableCount++;
        return iterVariable;
    };

    p.unpublishIterateVariable = function () {
        if (this._iterVariableCount) {
            this._iterVariableCount--;
        }
    };

    p.Dropdown = function (dataParam) {
        let value = dataParam;
        if (value == 'OBSTACLE') {
            value = 'stone';
        } else if (value == 'ITEM') {
            value = value.toLowerCase();
        } else if (value == 'WALL') {
            value = value.toLowerCase();
        }

        const result = `'${value}'`;

        return result;
    };

    p.TextInput = function (dataParam) {
        const result = dataParam;

        return result;
    };

    p.DropdownDynamic = function (dataParam, schemaParam) {
        const object = Entry.playground.object;

        if (dataParam == 'null') {
            dataParam = 'none';
        } else {
            dataParam = Entry.TextCodingUtil.dropdownDynamicValueConvertor(dataParam, schemaParam);
        }

        return dataParam;
    };

    p.searchSyntax = function (datum) {
        if (datum instanceof Entry.BlockView) {
            datum = datum.block;
        }
        return this._parentParser.parse(datum, Entry.Parser.PARSE_SYNTAX);
    };

    p.getAssistScope = function () {
        if (this._assist) {
            return this._assist;
        }

        const assist = {};
        for (const key in this.syntax.Scope) {
            if (key.indexOf('%') < 0) {
                assist[`${key}();\n`] = this.syntax.Scope[key];
            }
        }
        this._assist = assist;
        return assist;
    };
})(Entry.BlockToJsParser.prototype);
