// VariableContainer 의 타이머·대답·음성 인식 기본 변수를 만드는 메서드.
// variable_container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

const builtins = {
    generateTimer(timer) {
        const x = 240 - (Lang.Workspace.Variable_Timer.length * 12 + 70);
        timer =
            timer ||
            Entry.Variable.create({
                id: Entry.generateHash(),
                name: Lang.Workspace.Variable_Timer,
                value: 0,
                variableType: 'timer',
                visible: false,
                x,
                y: -70,
            });

        timer.generateView();
        timer.tick = null;
        Entry.engine.projectTimer = timer;

        // 프로젝트를 불러올 때마다 불리므로 같은 리스너를 한 번만 걸어 둔다.
        if (!this._stopProjectTimerListener) {
            this._stopProjectTimerListener = () => {
                Entry.engine.stopProjectTimer();
            };
        }
        Entry.removeEventListener('stop', this._stopProjectTimerListener);
        Entry.addEventListener('stop', this._stopProjectTimerListener);
    },

    //generate Answer
    generateAnswer(answer) {
        answer =
            answer ||
            Entry.Variable.create({
                id: Entry.generateHash(),
                name: Lang.Blocks.VARIABLE_get_canvas_input_value,
                value: 0,
                variableType: 'answer',
                visible: false,
                x: 150,
                y: -100,
            });

        answer.generateView();
        Entry.container.inputValue = answer;
        Entry.container.inputValue.setName(Lang.Blocks.VARIABLE_get_canvas_input_value);
    },

    generateStt(answer) {
        answer =
            answer ||
            Entry.Variable.create({
                id: Entry.generateHash(),
                name: Lang.template.voice_title_text,
                value: '-',
                variableType: 'stt',
                visible: false,
            });
        answer.generateView();
        Entry.container.sttValue = answer;
    },
};

export default builtins;
