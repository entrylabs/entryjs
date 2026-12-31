import { GEHelper } from '../graphicEngine/GEHelper';
import audioUtils from '../util/audioUtils';
import { EntryEngineState } from './engine/constants';
import ViewBatch from '../playground/viewBatch';
import controlView from './engine/control_view';
import fullScreen from './engine/full_screen';
import EntryFunc from './function';

Entry.Engine = class Engine {
    constructor() {
        this.execPromises = [];
        this.state = EntryEngineState.stop;
        // 정지할 때마다 올린다. 실행기는 만들어질 때의 값을 기억해 자기 실행이 끝났는지 판단한다.
        this.runId = 0;
        this.popup = null;
        this.isUpdating = true;
        this.speeds = [1, 15, 30, 45, 60];
        this.engineTimer = {
            isInit: false,
            isPaused: false,
            start: 0,
            pauseStart: 0,
            pausedTime: 0,
        };
        this._engineTimeouts = [];
        this._engineTimeoutSeq = 0;

        this.attachKeyboardCapture();

        const _addEventListener = Entry.addEventListener.bind(Entry);

        _addEventListener('canvasClick', () => this.fireEvent('mouse_clicked'));
        _addEventListener('canvasClickCanceled', () => this.fireEvent('mouse_click_cancled'));
        _addEventListener('entityClick', (entity) => {
            const objId = entity.id;
            Entry.stage.clickedObjectId = objId;
            this.fireEventOnEntity('when_object_click', entity);
        });
        _addEventListener('entityClickCanceled', (entity) => {
            delete Entry.stage.clickedObjectId;
            this.fireEventOnEntity('when_object_click_canceled', entity);
        });

        if (Entry.type !== 'phone' && Entry.type !== 'playground') {
            _addEventListener(
                'stageMouseMove',
                _.throttle(this.updateMouseView.bind(this), 100, {
                    leading: false,
                })
            );
            _addEventListener('stageMouseOut', this.hideMouseView.bind(this));
        }

        const $win = $(window);
        _addEventListener('run', () => $win.bind('keydown', arrowHandler));
        _addEventListener('stop', () => $win.unbind('keydown', arrowHandler));

        function arrowHandler(e) {
            const code = e.keyCode || e.which;
            const input = Entry.stage.inputField;

            if (code === 32 && input && input.hasFocus()) {
                return;
            }

            if (_.includes([37, 38, 39, 40, 32], code)) {
                e.preventDefault();
            }
        }

        Entry.message = new Entry.Event(window);
    }

    start() {
        GEHelper.Ticker.setFPS(Entry.FPS);

        if (!this.ticker) {
            Entry.tickTime = Math.floor(1000 / Entry.FPS);
            this.ticker = setInterval(this.update, Entry.tickTime);
        }
    }

    stop() {
        GEHelper.Ticker.reset();
        audioUtils.stopRecord();
        clearInterval(this.ticker);
        this.ticker = null;
        this._stopEngineTimer();
        this._clearEngineTimeouts();
    }

    /**
     * 매 틱당 실행되며, canvas, object 를 업데이트한다.
     * 추가로, 하드웨어의 데이터도 업데이트한다.
     */
    update = () => {
        if (Entry.engine.isState('run')) {
            Entry.container.mapObjectOnScene(this.computeFunction);
            // 실행 중에 바뀐 변수·리스트의 화면 표시를 프레임마다 한 번 갱신한다(viewBatch.js)
            ViewBatch.flush();
            if (Entry.hw.communicationType !== 'manual') {
                Entry.hw.update();
            }
            this._processEngineTimeouts();
        }
    };

    /**
     * Compute function for map. (Ntry 에 동일한 명칭의 함수가 있어 그대로 둠)
     */
    computeFunction({ script }) {
        script.tick();
    }

    /**
     * Check this state is same with argument
     * @param {string} state
     * @return {boolean}
     */
    isState(state) {
        return this.state.indexOf(state) > -1;
    }

    /**
     * Execute this function when click start button
     */
    run() {
        if (this.isState('run')) {
            this.toggleStop();
        } else if (this.isState('stop') || this.isState('pause')) {
            this.toggleRun();
        }
    }

    /**
     * toggle this engine state run
     */
    toggleRun(disableAchieve) {
        // 실행 중에는 블록을 고칠 수 없으므로, 시작할 때마다 컴파일한 스크립트를 버린다
        Entry.TurboCompiler && Entry.TurboCompiler.reset();
        const isSupportWebAudio = window.AudioContext || window.webkitAudioContext;
        if (isSupportWebAudio && !this.isSoundInitialized) {
            createjs.WebAudioPlugin.playEmptySound();
            this.isSoundInitialized = true;
        }
        Entry.Utils.forceStopSounds();
        const variableContainer = Entry.variableContainer;
        const container = Entry.container;
        const WS = Entry.getMainWS();

        if (this.state === EntryEngineState.pause) {
            return this.togglePause();
        }

        Entry.Utils.blur();

        WS && WS.syncCode();

        Entry.addActivity('run');

        if (this.state === EntryEngineState.stop) {
            container.mapEntity((entity) => {
                entity.takeSnapshot();
            });
            variableContainer.mapVariable((variable) => {
                variable.takeSnapshot();
            });
            variableContainer.mapList((variable) => {
                variable.takeSnapshot();
            });
            variableContainer.mapFunc((func) => {
                func.takeSnapshot();
            });
            if (Entry.container.sttValue) {
                Entry.container.sttValue.takeSnapshot();
            }
            this.projectTimer.takeSnapshot();
            container.inputValue.takeSnapshot();

            container.takeSequenceSnapshot();
            Entry.scene.takeStartSceneSnapshot();
            this.state = EntryEngineState.run;
            this._resetEngineTimer();
            this.fireEvent('start');
            this.achieveEnabled = !(disableAchieve === false);
        }
        this.state = EntryEngineState.run;
        this._renderRunState();

        if (!this.isUpdating) {
            this.update();
            this.isUpdating = true;
        }

        this.setEnableInputField(true);

        this.selectedObject = Entry.stage.selectedObject;
        Entry.stage.selectObject();
        Entry.dispatchEvent('closeBackPack');
        Entry.dispatchEvent('run');
    }

    /**
     * toggle this engine state stop
     */
    async toggleStop() {
        ViewBatch.flush();
        this.state = EntryEngineState.stopping;
        this.runId++;
        Entry.dispatchEvent('beforeStop');
        try {
            await Promise.all(this.execPromises);
        } catch (e) {
            // 실행 중이던 블록이 실패해도 정지는 끝까지 진행한다.
        }
        const container = Entry.container;
        const variableContainer = Entry.variableContainer;

        Entry.Utils.blur();
        audioUtils.stopRecord();
        Entry.addActivity('stop');

        container.mapEntity((entity) => {
            entity.loadSnapshot();
            entity.object.filters = [];
            entity.resetFilter();
            if (entity.dialog) {
                entity.dialog.remove();
            }
            if (entity.brush) {
                entity.removeBrush();
            }
            if (entity.paint) {
                entity.removePaint();
            }
        });

        variableContainer.mapVariable((variable) => {
            variable.loadSnapshot();
        });
        variableContainer.mapList((variable) => {
            variable.loadSnapshot();
        });
        variableContainer.mapFunc((func) => {
            func.loadSnapshot();
        });
        this.stopProjectTimer();
        if (Entry.timerInstances) {
            Entry.timerInstances.forEach((instance) => {
                instance.destroy();
            });
        }
        if (Entry.container.sttValue) {
            Entry.container.sttValue.loadSnapshot();
        }
        container.clearRunningState();
        container.loadSequenceSnapshot();
        this.projectTimer.loadSnapshot();
        container.inputValue.loadSnapshot();
        Entry.scene.loadStartSceneSnapshot();
        EntryFunc.clearThreads();
        Entry.Utils.setVolume(1);
        if (Entry.hwLite.getStatus() === 'connected') {
            Entry.hwLite.setZero();
        }
        createjs.Sound.setVolume(1);
        createjs.Sound.stop();
        Entry.soundInstances.clear();
        Entry.bgmInstances.clear();
        Entry.playbackRateValue = 1;
        Entry.targetChecker && Entry.targetChecker.clearListener();

        this._renderStopState();

        this.state = EntryEngineState.stop;
        this._stopEngineTimer();
        this._clearEngineTimeouts();
        this.setEnableInputField(false);
        Entry.dispatchEvent('stop');
        Entry.stage.hideInputField();
        (function (w) {
            w && w.getMode() === Entry.Workspace.MODE_VIMBOARD && w.codeToText();
        })(Entry.getMainWS());
        Entry.dispatchEvent('dispatchEventDidToggleStop');
        Entry.stage.selectObject(this.selectedObject);
    }

    setEnableInputField(on) {
        const inputField = Entry.stage.inputField;
        if (inputField) {
            inputField._readonly = !on;
            if (!inputField._isHidden) {
                on ? inputField.focus() : inputField.blur();
            }
        }
    }

    /**
     * toggle this engine state pause
     */
    togglePause({ visible = true } = {}) {
        ViewBatch.flush();
        const timer = Entry.engine.projectTimer;
        if (this.state === EntryEngineState.pause) {
            this.setEnableInputField(true);
            timer.pausedTime += new Date().getTime() - timer.pauseStart;
            if (timer.isPaused) {
                timer.pauseStart = new Date().getTime();
            } else {
                delete timer.pauseStart;
            }
            this.state = EntryEngineState.run;
            this._resumeEngineTimer();
            Entry.Utils.recoverSoundInstances();
            if (visible) {
                this._renderResumeState();
            }

            if (Entry.timerInstances) {
                Entry.timerInstances.forEach((instance) => {
                    instance.resume();
                });
            }
        } else {
            this.state = EntryEngineState.pause;
            this.setEnableInputField(false);
            if (!timer.isPaused) {
                timer.pauseStart = new Date().getTime();
            } else {
                timer.pausedTime += new Date().getTime() - timer.pauseStart;
                timer.pauseStart = new Date().getTime();
            }
            this._pauseEngineTimer();
            Entry.Utils.pauseSoundInstances();
            if (visible) {
                this._renderPauseState();
            }

            if (Entry.timerInstances) {
                Entry.timerInstances.forEach((instance) => {
                    instance.pause();
                });
            }
        }
        Entry.dispatchEvent('dispatchEventDidTogglePause');
    }

    /**
     * @param {string} eventName
     */
    fireEvent(eventName) {
        if (this.state !== EntryEngineState.run) {
            return;
        }
        Entry.container.mapEntityIncludeCloneOnScene(this.raiseEvent, eventName);
    }

    /**
     * @param {string} eventName
     * @param {string} value
     */
    fireEventWithValue(eventName, value) {
        if (this.state !== EntryEngineState.run) {
            return;
        }
        return Entry.container.mapEntityIncludeCloneOnScene(this.raiseKeyEvent, [eventName, value]);
    }

    /**
     * this is callback function for map.
     * @param {Entry.EntryObject} object
     * @param {string} eventName
     */
    raiseEvent = (entity, eventName) => {
        entity.parent.script.raiseEvent(eventName, entity);
    };

    /**
     * @param {string} eventName
     * @param {Entry.EntityObject} entity
     */
    fireEventOnEntity(eventName, entity) {
        if (this.state === EntryEngineState.run) {
            Entry.container.mapEntityIncludeCloneOnScene(this.raiseEventOnEntity, [
                entity,
                eventName,
            ]);
        }
    }

    /**
     * this is callback function for map.
     * @param {Entry.EntryObject} object
     * @param {Array} param
     */
    raiseEventOnEntity(entity, param) {
        if (entity !== param[0]) {
            return;
        }
        const eventName = param[1];
        entity.parent.script.raiseEvent(eventName, entity);
    }

    /**
     * @param {KeyboardEvent} e
     * @param {boolean} isForce
     */
    captureKeyEvent(e, isForce) {
        const keyCode = Entry.Utils.inputToKeycode(e);
        if (!keyCode) {
            return;
        }
        const isWorkspace = Entry.type === 'workspace';

        if (Entry.Utils.isInInput(e) && !isForce) {
            return;
        }

        //mouse shortcuts
        if (keyCode !== 17 && e.ctrlKey && isWorkspace) {
            if (keyCode === 83) {
                e.preventDefault();
                Entry.dispatchEvent(e.shiftKey ? 'saveAsWorkspace' : 'saveWorkspace');
            } else if (keyCode === 82) {
                e.preventDefault();
                Entry.engine.run();
            } else if (keyCode === 90) {
                e.preventDefault();
                Entry.dispatchEvent(e.shiftKey ? 'redo' : 'undo');
            }
        } else if (Entry.engine.isState('run')) {
            e.preventDefault && e.preventDefault();
            Entry.container.mapEntityIncludeCloneOnScene(Entry.engine.raiseKeyEvent, [
                'keyPress',
                keyCode,
            ]);
        }

        if (Entry.engine.isState('stop')) {
            if (isWorkspace && keyCode >= 37 && keyCode <= 40) {
                Entry.stage.moveSprite(e);
            }
        }
    }

    raiseKeyEvent(entity, [eventName, keyCode]) {
        return entity.parent.script.raiseEvent(eventName, entity, String(keyCode));
    }

    showProjectTimer() {
        const timer = Entry.engine.projectTimer;
        if (!timer) {
            return;
        }
        this.projectTimer.setVisible(true);
    }

    hideProjectTimer(removeBlock, notIncludeSelf) {
        const timer = this.projectTimer;
        if (!timer || !timer.isVisible() || this.isState('run')) {
            return;
        }
        const objects = Entry.container.getAllObjects();

        const timerTypes = [
            'get_project_timer_value',
            'reset_project_timer',
            'set_visible_project_timer',
            'choose_project_timer_action',
        ];

        for (let i = 0, len = objects.length; i < len; i++) {
            const code = objects[i].script;
            for (let j = 0; j < timerTypes.length; j++) {
                const blocks = code.getBlockList(false, timerTypes[j]);
                if (notIncludeSelf) {
                    const index = blocks.indexOf(removeBlock);
                    if (index > -1) {
                        blocks.splice(index, 1);
                    }
                }
                if (blocks.length > 0) {
                    return;
                }
            }
        }
        timer.setVisible(false);
    }

    clearTimer() {
        clearInterval(this.ticker);
        clearInterval(this.projectTimer.tick);
    }

    startProjectTimer() {
        const timer = this.projectTimer;

        if (!timer) {
            return;
        }

        timer.start = new Date().getTime();
        timer.isInit = true;
        timer.isPaused = false;
        timer.pausedTime = 0;
        timer.tick = setInterval((e) => {
            Entry.engine.updateProjectTimer();
        }, 1000 / 60);
    }

    stopProjectTimer() {
        const timer = this.projectTimer;
        if (!timer) {
            return;
        }
        this.updateProjectTimer(0);
        timer.isPaused = false;
        timer.isInit = false;
        timer.pausedTime = 0;
        clearInterval(timer.tick);
    }

    resetTimer() {
        const timer = this.projectTimer;
        if (!timer.isInit) {
            return;
        }
        const isPaused = timer.isPaused;

        delete timer.pauseStart;

        this.updateProjectTimer(0);
        timer.pausedTime = 0;

        timer.isPaused = isPaused;

        if (!isPaused) {
            return;
        }

        clearInterval(timer.tick);
        timer.isInit = false;
        delete timer.start;
    }

    updateProjectTimer(value) {
        const engine = Entry.engine;
        const timer = engine.projectTimer;
        if (!timer) {
            return;
        }
        const current = new Date().getTime();
        if (typeof value == 'undefined') {
            if (!timer.isPaused && !engine.isState('pause')) {
                timer.setValue(
                    Math.max((current - (timer.start || current) - timer.pausedTime) / 1000, 0)
                );
            }
        } else {
            timer.setValue(value);
            timer.pausedTime = 0;
            timer.start = current;
        }
    }

    raiseMessage(value) {
        Entry.message.notify(Entry.variableContainer.getMessage(value));
        return Entry.container.mapEntityIncludeCloneOnScene(this.raiseKeyEvent, [
            'when_message_cast',
            value,
        ]);
    }

    attachKeyboardCapture() {
        if (Entry.keyPressed) {
            this._keyboardEvent && this.detachKeyboardCapture();
            this._keyboardEvent = Entry.keyPressed.attach(this, this.captureKeyEvent);
        }
    }

    detachKeyboardCapture() {
        if (Entry.keyPressed && this._keyboardEvent) {
            this._keyboardEvent.destroy();
            delete this._keyboardEvent;
        }
    }

    destroy() {
        // 우선 interface 만 정의함.
    }

    trimPromiseExecutor() {
        return this.execPromises.filter((promise) => promise instanceof Promise);
    }

    addPromiseExecutor(promises) {
        this.execPromises = this.trimPromiseExecutor();
        const index = this.execPromises.length;
        promises.forEach((promise, i) => {
            const execPromise = (async function () {
                const result = await promise;
                const j = Entry.engine.execPromises.indexOf(execPromise);
                Entry.engine.execPromises[j] = result;
            })();
            this.execPromises[index + i] = execPromise;
        });
    }

    _resetEngineTimer() {
        const timer = this.engineTimer;
        timer.start = new Date().getTime();
        timer.pausedTime = 0;
        timer.pauseStart = 0;
        timer.isPaused = false;
        timer.isInit = true;
    }

    _pauseEngineTimer() {
        const timer = this.engineTimer;
        if (!timer.isInit || timer.isPaused) {
            return;
        }
        timer.isPaused = true;
        timer.pauseStart = new Date().getTime();
    }

    _resumeEngineTimer() {
        const timer = this.engineTimer;
        if (!timer.isInit || !timer.isPaused) {
            return;
        }
        if (timer.pauseStart) {
            timer.pausedTime += new Date().getTime() - timer.pauseStart;
        }
        timer.pauseStart = 0;
        timer.isPaused = false;
    }

    _stopEngineTimer() {
        const timer = this.engineTimer;
        timer.isInit = false;
        timer.isPaused = false;
        timer.start = 0;
        timer.pauseStart = 0;
        timer.pausedTime = 0;
    }

    _getEngineTimeMs() {
        const timer = this.engineTimer;
        if (!timer.isInit) {
            return 0;
        }
        const now = timer.isPaused && timer.pauseStart ? timer.pauseStart : new Date().getTime();
        return Math.max(now - timer.start - timer.pausedTime, 0);
    }

    _processEngineTimeouts() {
        if (!this._engineTimeouts.length) {
            return;
        }
        const nowMs = this._getEngineTimeMs();
        const timeouts = this._engineTimeouts;
        let writeIndex = 0;
        for (let i = 0; i < timeouts.length; i++) {
            const item = timeouts[i];
            if (item.targetTimeMs <= nowMs) {
                try {
                    item.callback();
                } catch (e) {
                    console.error('Engine setTimeout callback error', e);
                }
            } else {
                timeouts[writeIndex++] = item;
            }
        }
        if (writeIndex !== timeouts.length) {
            timeouts.length = writeIndex;
        }
    }

    _clearEngineTimeouts() {
        this._engineTimeouts = [];
    }

    setTimeout(callback, delay) {
        if (typeof callback !== 'function') {
            return null;
        }
        const id = ++this._engineTimeoutSeq;
        const targetTimeMs = this._getEngineTimeMs() + Math.max(Number(delay) || 0, 0);
        this._engineTimeouts.push({
            id,
            callback,
            targetTimeMs,
        });
        return id;
    }

    clearTimeout(id) {
        this._engineTimeouts = this._engineTimeouts.filter((item) => item.id !== id);
    }
};

// 실행 막대와 전체 화면을 다루는 메서드는 engine/ 에 나눠 두었다. 클래스 메서드처럼 열거되지 않게 붙인다.
[controlView, fullScreen].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(Entry.Engine.prototype, name, { ...descriptor, enumerable: false });
    });
});
