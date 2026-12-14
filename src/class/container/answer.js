// Container 의 대답·음성 인식 값을 저장하고 무대의 대답 창을 보이거나 숨기는 메서드.
// container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

const answer = {
    /**
     * return canvas inputValue
     * @return {String}
     */
    getInputValue() {
        return this.inputValue.getValue();
    },

    getSttValue() {
        return this.sttValue.getValue();
    },

    /**
     * set canvas inputValue
     * @param {String} inputValue from canvas
     */
    setInputValue(inputValue) {
        if (this.inputValue.complete) {
            return;
        }
        if (!inputValue) {
            this.inputValue.setValue(0);
        } else {
            this.inputValue.setValue(inputValue);
        }
        Entry.stage.hideInputField();
        Entry.dispatchEvent('answerSubmitted');
        if (Entry.console) {
            Entry.console.stopInput(inputValue);
        }
        this.inputValue.complete = true;
    },

    setSttValue(inputValue) {
        if (this.sttValue.complete) {
            return;
        }
        if (!inputValue) {
            this.sttValue.setValue('');
        } else {
            this.sttValue.setValue(inputValue);
        }
        Entry.dispatchEvent('sttSubmitted');

        this.sttValue.complete = true;
    },

    enableSttValue() {
        this.sttValue.complete = false;
    },

    showProjectAnswer() {
        const answer = this.inputValue;
        if (!answer) {
            return;
        }
        answer.setVisible(true);
    },

    showSttAnswer() {
        const answer = this.sttValue;
        if (!answer) {
            return;
        }
        answer.setVisible(true);
    },

    hideProjectAnswer(removeBlock, notIncludeSelf) {
        const answer = this.inputValue;
        if (!answer || !answer.isVisible() || Entry.engine.isState('run')) {
            return;
        }

        const objects = this.getAllObjects();
        const answerTypes = ['ask_and_wait', 'get_canvas_input_value', 'set_visible_answer'];

        for (let i = 0, len = objects.length; i < len; i++) {
            const code = objects[i].script;
            for (let j = 0; j < answerTypes.length; j++) {
                const blocks = code.getBlockList(false, answerTypes[j]);
                if (notIncludeSelf) {
                    const index = blocks.indexOf(removeBlock);
                    if (~index) {
                        blocks.splice(index, 1);
                    }
                }
                if (blocks.length) {
                    return;
                }
            }
        }

        //answer related blocks not found
        //hide canvas answer view
        answer.setVisible(false);
    },

    hideSttAnswer(removeBlock, notIncludeSelf) {
        const answer = this.sttValue;
        if (!answer || !answer.isVisible() || Entry.engine.isState('run')) {
            return;
        }

        const objects = this.getAllObjects();
        const answerTypes = ['ask_and_wait', 'get_canvas_input_value', 'set_visible_answer'];

        for (let i = 0, len = objects.length; i < len; i++) {
            const code = objects[i].script;
            for (let j = 0; j < answerTypes.length; j++) {
                const blocks = code.getBlockList(false, answerTypes[j]);
                if (notIncludeSelf) {
                    const index = blocks.indexOf(removeBlock);
                    if (~index) {
                        blocks.splice(index, 1);
                    }
                }
                if (blocks.length) {
                    return;
                }
            }
        }

        //answer related blocks not found
        //hide canvas answer view
        answer.setVisible(false);
    },
};

export default answer;
