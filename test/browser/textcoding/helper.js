"use strict";

var Test = {};

Test.randomString = function() {
    return Math.random().toString(36).substring(
        Math.floor(Math.random()*13 + 2)
    );
};

Test.randomNumber = function() {
    return Math.floor(Math.random() * 100);
};

Test.parsePython = function(textCode) {
    textCode = "# object code\n\nimport Entry\n\n" + textCode;
    var parser = new Entry.Parser();
    parser.setParser(Entry.Vim.WORKSPACE_MODE, Entry.Vim.PARSER_TYPE_PY_TO_BLOCK);

    var blockOutput = parser.parse(textCode);

    return blockOutput;
};


Test.pythonToBlock = function(textCode, block) {
    var blockOutput = this.parsePython(textCode);
    var result = Test.objectSimilarCheck(block, blockOutput);
    if (!result){
        // 어디가 다른지 알 수 있도록 실제 결과를 메시지에 담아 실패시킨다.
        throw new Error(
            "Python -> 블록 결과가 기대와 다릅니다\n  code:     " + textCode +
            "\n  actual:   " + JSON.stringify(blockOutput) +
            "\n  expected: " + JSON.stringify(block)
        );
    }
    return result;
}

Test.objectSimilarCheck = function(obj, targetObj) {
    for (var key in obj) {
        var value = obj[key];
        switch (typeof value) {
            case "object":
            case "array":
                if (!obj || !targetObj)
                    return false;
                var testResult = this.objectSimilarCheck(obj[key], targetObj[key]);
                if (!testResult)
                    return false;
                break;
            case "string":
            case "number":
                if (value + "" !== targetObj[key] + "")
                    return false;
                break;
            default:
                if (value !== targetObj[key])
                    return false;
                break;
        }
    }
    return true;
};

// variableContainer.addVariable / addList 는 변수 추가 패널(UI)의 입력값을 읽으므로
// 패널이 없는 invisible 모드에서는 쓸 수 없다. 프로젝트를 불러올 때와 같은 appendVariables 를 쓴다.
Test.addVariable = function(data) {
    Entry.variableContainer.appendVariables([Object.assign({ variableType: data.type || "variable" }, data)]);
};

Test.addList = function(data) {
    Entry.variableContainer.appendVariables([Object.assign({ variableType: "list" }, data)]);
};

// Entry.loadProject 는 이전 프로젝트의 변수·함수를 지우지 않는다.
// 앞 테스트가 실패해 clearProject 까지 가지 못해도 다음 테스트가 영향을 받지 않도록 먼저 지운다.
Test.resetProject = function() {
    Entry.clearProject();
    Entry.loadProject(Entry.getStartProject());
    Entry.playground.object = Entry.container.objects_[0];
};

window.Test = Test;
