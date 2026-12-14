// Engine 의 실행 막대(실행·정지·일시정지·속도·소리 버튼과 패널, 좌표 표시)를 만들고 상태에 맞게 바꾸는 메서드.
// engine.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { EntryEngineState } from './constants';

export default {
    /**
     * Control bar view generator.
     * @param {!Element} controlView controlView from Entry.
     * @param {?string} option for choose type of view.
     */
    generateView(controlView, option = 'workspace') {
        this.option = option;
        if (option === 'workspace') {
            /** @type {!Element} */
            this.view_ = controlView;
            this.view_.addClass('entryEngine_w').addClass('entryEngineWorkspace_w');
            this.view_.addClass('test');

            this.speedButton = Entry.createElement('button')
                .addClass(
                    'entrySpeedButtonWorkspace',
                    'entryEngineTopWorkspace',
                    'entryEngineButtonWorkspace_w'
                )
                .appendTo(this.view_)
                .bindOnClick(function (e) {
                    Entry.engine.toggleSpeedPanel();
                    this.blur();
                });

            this.maximizeButton = Entry.createElement('button')
                .addClass(
                    'entryEngineButtonWorkspace_w',
                    'entryEngineTopWorkspace',
                    'entryMaximizeButtonWorkspace_w'
                )
                .appendTo(this.view_)
                .bindOnClick(function (e) {
                    Entry.engine.toggleFullScreen();
                    this.blur();
                });

            this.coordinateButton = Entry.createElement('button')
                .addClass(
                    'entryEngineButtonWorkspace_w',
                    'entryEngineTopWorkspace',
                    'entryCoordinateButtonWorkspace_w'
                )
                .appendTo(this.view_)
                .bindOnClick(function (e) {
                    if (this.hasClass('toggleOn')) {
                        this.removeClass('toggleOn');
                    } else {
                        this.addClass('toggleOn');
                    }

                    this.blur();
                    Entry.stage.toggleCoordinator();
                });

            this.mouseView = Entry.createElement('div')
                .addClass('entryMouseViewWorkspace_w')
                .addClass('entryHide')
                .appendTo(this.view_);

            this.mouseViewInput = Entry.createElement('input').appendTo(this.mouseView);
            $(this.mouseViewInput).attr('readonly', 'readonly');

            this.buttonWrapper = Entry.createElement('div').addClass('entryEngineButtonWrapper');
            this.view_.after(this.buttonWrapper);

            /*
              TODO markup
              오브젝트 추가하기, 시작하기, 미사용버튼, 기본 일시정지/다시시작,
              전체화면 일시정지/다시시작, 기본/전체화면 정지 순서
             */
            this.addButton = Entry.createElement('button')
                .addClass('entryEngineButtonWorkspace_w')
                .addClass('entryAddButtonWorkspace_w')
                .bindOnClick(function () {
                    Entry.do('addObjectButtonClick');
                    this.blur();
                })
                .appendTo(this.buttonWrapper);
            this.addButton.textContent = Lang.Workspace.add_object;
            if (!Entry.objectAddable) {
                this.addButton.addClass('entryRemove');
            }

            this.runButton = Entry.createElement('button')
                .addClass('entryEngineButtonWorkspace_w')
                .addClass('entryRunButtonWorkspace_w')
                .bindOnClick(() => Entry.do('toggleRun', 'runButton'))
                .appendTo(this.buttonWrapper);
            this.runButton.textContent = Lang.Workspace.run;

            this.runButton2 = Entry.createElement('button')
                .addClass('entryEngineButtonWorkspace_w')
                .addClass('entryRunButtonWorkspace_w2')
                .appendTo(this.buttonWrapper)
                .bindOnClick(() => Entry.engine.toggleRun());

            this.pauseButton = Entry.createElement('button')
                .addClass('entryEngineButtonWorkspace_w')
                .addClass('entryPauseButtonWorkspace_w')
                .addClass('entryRemove')
                .appendTo(this.buttonWrapper)
                .bindOnClick(function (e) {
                    this.blur();
                    Entry.engine.togglePause();
                });

            this.pauseButtonFull = Entry.createElement('button')
                .addClass('entryEngineButtonWorkspace_w')
                .addClass('entryPauseButtonWorkspace_full')
                .addClass('entryRemove')
                .appendTo(this.buttonWrapper)
                .bindOnClick(function () {
                    this.blur();
                    Entry.engine.togglePause();
                });

            this.stopButton = Entry.createElement('button')
                .addClass('entryEngineButtonWorkspace_w')
                .addClass('entryStopButtonWorkspace_w')
                .addClass('entryRemove')
                .bindOnClick(() => Entry.do('toggleStop', 'stopButton'))
                .appendTo(this.buttonWrapper);
            this.stopButton.textContent = Lang.Workspace.stop;

            this.stopButton2 = Entry.createElement('button')
                .addClass('entryEngineButtonWorkspace_w')
                .addClass('entryStopButtonWorkspace_w2')
                .addClass('entryRemove')
                .bindOnClick(function () {
                    this.blur();
                    Entry.engine.toggleStop();
                })
                .appendTo(this.buttonWrapper);
            this.stopButton2.textContent = Lang.Workspace.stop;
        } else if (option == 'minimize') {
            /** @type {!Element} */
            this.view_ = controlView;
            this.view_.addClass('entryEngine');
            this.view_.addClass('entryEngineMinimize');

            this.maximizeButton = Entry.createElement('button');
            this.maximizeButton.addClass('entryEngineButtonMinimize');
            this.maximizeButton.addClass('entryMaximizeButtonMinimize');
            this.view_.appendChild(this.maximizeButton);
            this.maximizeButton.bindOnClick((e) => {
                Entry.engine.toggleFullScreen();
            });

            this.coordinateButton = Entry.createElement('button');
            this.coordinateButton.addClass('entryEngineButtonMinimize');
            this.coordinateButton.addClass('entryCoordinateButtonMinimize');
            this.view_.appendChild(this.coordinateButton);
            this.coordinateButton.bindOnClick(function (e) {
                if (this.hasClass('toggleOn')) {
                    this.removeClass('toggleOn');
                } else {
                    this.addClass('toggleOn');
                }
                Entry.stage.toggleCoordinator();
            });

            this.stopButton = Entry.createElement('button');
            this.stopButton.addClass('entryEngineButtonMinimize');
            this.stopButton.addClass('entryStopButtonMinimize');
            this.stopButton.addClass('entryRemove');
            this.stopButton.textContent = Lang.Workspace.stop;
            this.view_.appendChild(this.stopButton);
            this.stopButton.bindOnClick(function (e) {
                this.blur();
                Entry.engine.toggleStop();
            });

            this.pauseButton = Entry.createElement('button');
            this.pauseButton.textContent = Lang.Workspace.pause;
            this.pauseButton.addClass('entryEngineButtonMinimize');
            this.pauseButton.addClass('entryPauseButtonMinimize');
            this.pauseButton.addClass('entryRemove');
            this.view_.appendChild(this.pauseButton);
            this.pauseButton.bindOnClick(function (e) {
                this.blur();
                Entry.engine.togglePause();
            });

            this.mouseView = Entry.createElement('div');
            this.mouseView.addClass('entryMouseViewMinimize');
            this.mouseView.addClass('entryHide');

            this.mouseViewInput = Entry.createElement('input').appendTo(this.mouseView);
            $(this.mouseViewInput).attr('readonly', 'readonly');
            $(this.mouseViewInput).attr(
                'style',
                'border: none;-webkit-user-select: none;-moz-user-select: none;-ms-user-select: none;user-select: none;line-height: normal'
            );

            this.view_.appendChild(this.mouseView);
            const setRunButton = (isLoaded) => {
                if (!isLoaded) {
                    return;
                }
                this.isLoaded = true;
                const isSoundEmpty = Entry.soundQueue.urls.size < 1;
                if (isSoundEmpty || Entry.soundQueue.loadComplete) {
                    if (!this.runButtonCurtain) {
                        this.runButtonCurtain = Entry.Dom('div', {
                            class: 'entryRunButtonBigMinimizeCurtain',
                            parent: $('#entryCanvasWrapper'),
                        });
                    }
                    if (!this.runButton) {
                        this.runButton = Entry.Dom('div', {
                            class: 'entryRunButtonBigMinimize',
                            parent: this.runButtonCurtain,
                        });
                        this.runButton.bindOnClick(() => Entry.engine.toggleRun());
                    }
                    if (Entry.options.isStartOnLoaded && Entry.engine.state === 'stop') {
                        Entry.engine.toggleRun();
                    }
                }
            };

            Entry.addEventListener('loadComplete', () => setRunButton(true));
            Entry.addEventListener('soundLoaded', () => setRunButton(this.isLoaded));
        } else if (option == 'phone') {
            this.view_ = controlView;
            this.view_.addClass('entryEngine', 'entryEnginePhone');

            this.headerView_ = Entry.createElement('div', 'entryEngineHeader');
            this.headerView_.addClass('entryEngineHeaderPhone');
            this.view_.appendChild(this.headerView_);

            this.maximizeButton = Entry.createElement('button');
            this.maximizeButton.addClass('entryEngineButtonPhone', 'entryMaximizeButtonPhone');
            this.headerView_.appendChild(this.maximizeButton);
            this.maximizeButton.bindOnClick((e) => {
                Entry.engine.footerView_.addClass('entryRemove');
                Entry.engine.headerView_.addClass('entryRemove');
                Entry.launchFullScreen(Entry.engine.view_);
            });
            document.addEventListener('fullscreenchange', (e) => {
                Entry.engine.exitFullScreen();
            });
            document.addEventListener('webkitfullscreenchange', (e) => {
                Entry.engine.exitFullScreen();
            });
            document.addEventListener('mozfullscreenchange', (e) => {
                Entry.engine.exitFullScreen();
            });

            this.footerView_ = Entry.createElement('div', 'entryEngineFooter');
            this.footerView_.addClass('entryEngineFooterPhone');
            this.view_.appendChild(this.footerView_);

            this.runButton = Entry.createElement('button');
            this.runButton.addClass('entryEngineButtonPhone', 'entryRunButtonPhone');
            if (Entry.objectAddable) {
                this.runButton.addClass('small');
            }
            this.runButton.textContent = Lang.Workspace.run;

            this.footerView_.appendChild(this.runButton);
            this.runButton.bindOnClick((e) => {
                Entry.engine.toggleRun();
            });

            this.stopButton = Entry.createElement('button');
            this.stopButton.addClass(
                'entryEngineButtonPhone',
                'entryStopButtonPhone',
                'entryRemove'
            );
            if (Entry.objectAddable) {
                this.stopButton.addClass('small');
            }
            this.stopButton.textContent = Lang.Workspace.stop;

            this.footerView_.appendChild(this.stopButton);
            this.stopButton.bindOnClick((e) => {
                Entry.engine.toggleStop();
            });
        }
    },

    toggleAudioShadePanel() {
        if (this.audioShadePanelOn) {
            this.audioShadePanelOn = false;
            $(this.audioShadePanel_).remove();
            delete this.audioShadePanel_;
        } else if (Entry.engine.isState('run')) {
            this.audioShadePanelOn = true;
            this.audioShadePanel_ = Entry.createElement('div', 'audioShadeCirclebox');
            this.audioShadePanel_.addClass('audioShadeCirclebox');
            const audioShadeMainCircle = Entry.createElement('div', 'audioShadeCircle').addClass(
                'audioShadeCircle'
            );
            audioShadeMainCircle.appendChild(
                Entry.createElement('div', 'audioShadeInner').addClass('audioShadeInner')
            );
            audioShadeMainCircle.appendChild(
                Entry.createElement('div', 'audioShadeInner').addClass('audioShadeInner')
            );
            audioShadeMainCircle.appendChild(
                Entry.createElement('div', 'audioShadeInner').addClass('audioShadeInner')
            );
            this.audioShadePanel_.appendChild(audioShadeMainCircle);
            const micImage = Entry.createElement('img', 'audioShadeImg').addClass('audioShadeImg');
            micImage.src = `${Entry.mediaFilePath}ic-audio-sensing-mic.svg`;
            audioShadeMainCircle.appendChild(micImage);

            const audioShadeText = Entry.createElement('div', 'audioShadeText').addClass(
                'audioShadeText'
            );
            audioShadeText.textContent = Lang.Msgs.ai_utilize_audio_listening;
            this.audioShadePanel_.appendChild(audioShadeText);
            this.minimizedView_ = document.querySelector('#entryCanvasWrapper');
            if (this.view_.classList[0] === 'entryEngine') {
                this.minimizedView_.insertBefore(this.audioShadePanel_, Entry.stage.canvas.canvas);
            } else {
                this.view_.insertBefore(this.audioShadePanel_, Entry.stage.canvas.canvas);
            }
        }
    },

    toggleAudioProgressPanel() {
        if (this.audioShadePanelOn) {
            Entry.engine.toggleAudioShadePanel();
        }
        if (this.audioProgressPanelOn) {
            this.audioProgressPanelOn = false;
            $(this.audioProgressPanel_).remove();
            delete this.audioProgressPanel_;
        } else if (Entry.engine.isState('run')) {
            this.audioProgressPanelOn = true;
            this.audioProgressPanel_ = Entry.createElement('div', 'audioShadeCirclebox');
            this.audioProgressPanel_.addClass('audioShadeCirclebox');
            const audioShadeMainCircle = Entry.createElement('div', 'audioShadeCircle').addClass(
                'audioShadeCircle'
            );

            const audioProgressSpinner = Entry.createElement(
                'canvas',
                'audioProgressCanvas'
            ).addClass('audioProgress');

            const ctx = audioProgressSpinner.getContext('2d');
            const circlesRotate = [0, 15, 30, 45, 60];
            audioProgressSpinner.width = 100;
            audioProgressSpinner.height = 100;
            function fnDraw() {
                audioProgressSpinner.width = audioProgressSpinner.width;
                fnCircle();
                window.requestAnimationFrame(fnDraw);
            }
            fnDraw();

            function fnReturnDeg(deg) {
                return (deg * Math.PI) / 180;
            }

            function fnCircle() {
                ctx.fillStyle = 'white';
                for (let i = 0; i < circlesRotate.length; i++) {
                    ctx.beginPath();
                    ctx.save();
                    ctx.translate(audioProgressSpinner.width / 2, audioProgressSpinner.height / 2);
                    ctx.rotate(fnReturnDeg(circlesRotate[i]));
                    ctx.arc(0, -audioProgressSpinner.height / 3, 7, Math.PI, 10);
                    ctx.fill();
                    ctx.restore();
                    if (circlesRotate[i] < 60 || circlesRotate[i] > 300) {
                        circlesRotate[i] += 3;
                    } else {
                        circlesRotate[i] += 7;
                    }
                    if (circlesRotate[i] > 360) {
                        circlesRotate[i] -= 360;
                    }
                }
            }
            audioShadeMainCircle.appendChild(audioProgressSpinner);

            this.audioProgressPanel_.appendChild(audioShadeMainCircle);

            const audioShadeText = Entry.createElement('div', 'audioShadeText').addClass(
                'audioShadeText'
            );
            audioShadeText.innerHTML = Lang.Msgs.ai_utilize_audio_progress;
            this.audioProgressPanel_.appendChild(audioShadeText);
            this.minimizedView_ = document.querySelector('#entryCanvasWrapper');
            if (this.view_.classList[0] === 'entryEngine') {
                this.minimizedView_.insertBefore(
                    this.audioProgressPanel_,
                    Entry.stage.canvas.canvas
                );
            } else {
                this.view_.insertBefore(this.audioProgressPanel_, Entry.stage.canvas.canvas);
            }
        }
    },

    hideAllAudioPanel() {
        if (this.audioShadePanelOn) {
            this.audioShadePanelOn = false;
            $(this.audioShadePanel_).remove();
            delete this.audioShadePanel_;
        }
        if (this.audioProgressPanelOn) {
            this.audioProgressPanelOn = false;
            $(this.audioProgressPanel_).remove();
            delete this.audioProgressPanel_;
        }
    },

    toggleSpeedPanel() {
        if (this.speedPanelOn) {
            this.speedPanelOn = false;
            this.speedButton.removeClass('on');

            $(this.speedLabel_).parent().remove();
            delete this.speedLabel_;
            $(this.speedProgress_).fadeOut(null, function (e) {
                $(this).remove();
                delete this.speedProgress_;
            });
            $(this.speedHandle_).remove();
            delete this.speedHandle_;
        } else {
            this.speedPanelOn = true;
            this.speedButton.addClass('on');

            const speedBox = Entry.createElement('div', 'entrySpeedBox');
            speedBox.addClass('entrySpeedBox');
            this.view_.insertBefore(speedBox, Entry.stage.canvas.canvas);

            this.speedLabel_ = Entry.createElement('div', 'entrySpeedLabelWorkspace');
            this.speedLabel_.textContent = Lang.Workspace.speed;
            speedBox.appendChild(this.speedLabel_);

            this.speedProgress_ = Entry.createElement('table', 'entrySpeedProgressWorkspace');
            const tr = Entry.createElement('tr').appendTo(this.speedProgress_);

            this.speeds.forEach((speed, i) => {
                Entry.createElement('td', `progressCell${i}`)
                    .addClass('progressCell')
                    .bindOnClick(() => {
                        this.setSpeedMeter(speed);
                    })
                    .appendTo(tr);
            });

            speedBox.appendChild(this.speedProgress_);
            this.setSpeedMeter(Entry.FPS);
        }
    },

    setSpeedMeter(FPS) {
        let level = this.speeds.indexOf(FPS);
        if (level < 0) {
            return;
        }
        level = Math.min(4, level);
        level = Math.max(0, level);
        if (this.speedPanelOn) {
            const elements = document.querySelectorAll(`.progressCell`);
            Array.from(elements).forEach((element, i) => {
                if (level === i) {
                    element.className = 'progressCell on';
                } else if (element.className.indexOf('on') > -1) {
                    element.className = 'progressCell';
                }
            });
        }
        if (Entry.FPS == FPS) {
            return;
        }
        clearInterval(this.ticker);
        Entry.tickTime = Math.floor(1000 / FPS);
        this.ticker = setInterval(this.update, Entry.tickTime);
        Entry.FPS = FPS;
    },

    setPauseButton() {
        if (this.state === EntryEngineState.pause) {
            if (this.pauseButton) {
                this.pauseButton.textContent = Lang.Workspace.restart;
                if (this.option !== 'minimize') {
                    this.pauseButton.removeClass('entryPauseButtonWorkspace_w');
                    this.pauseButton.addClass('entryRestartButtonWorkspace_w');
                }
            }
            if (this.pauseButtonFull) {
                this.pauseButtonFull.textContent = Lang.Workspace.restart;
                if (this.option !== 'minimize') {
                    // workspace && buttonWrapper check
                    if (this.buttonWrapper) {
                        this.pauseButtonFull.addClass('entryPauseButtonWorkspace_full');
                    } else {
                        this.pauseButtonFull.removeClass('entryPauseButtonWorkspace_full');
                    }
                    this.pauseButtonFull.addClass('entryRestartButtonWorkspace_full');
                }
            }
        } else {
            if (this.pauseButton) {
                this.pauseButton.textContent = Lang.Workspace.pause;
                if (this.option !== 'minimize') {
                    this.pauseButton.addClass('entryPauseButtonWorkspace_w');
                    this.pauseButton.removeClass('entryRestartButtonWorkspace_w');
                }
            }
            if (this.pauseButtonFull) {
                this.pauseButtonFull.textContent = Lang.Workspace.pause;
                if (this.option !== 'minimize') {
                    this.pauseButtonFull.addClass('entryPauseButtonWorkspace_full');
                    this.pauseButtonFull.removeClass('entryRestartButtonWorkspace_full');
                }
            }
        }
    },

    /**
     * 실행을 시작했을 때 실행·정지·일시정지 버튼과 엔진 영역 모양을 바꾼다. toggleRun 이 부른다.
     */
    _renderRunState() {
        if (Entry.type === 'mobile') {
            this.view_.addClass('entryEngineBlueWorkspace');
        }

        if (this.runButton) {
            this.setPauseButton(this.option);
            this.runButton.addClass('run');
            this.runButton.addClass('entryRemove');
            if (this.runButtonCurtain) {
                this.runButtonCurtain.addClass('entryRemove');
            }
            this.stopButton.removeClass('entryRemove');
            if (this.addButton) {
                this.addButton.addClass('entryRemove');
                if (Entry.objectAddable) {
                    this.pauseButton.removeClass('entryRemove');
                }
            }
            if (this.pauseButton && (Entry.type === 'minimize' || Entry.objectAddable)) {
                this.pauseButton.removeClass('entryRemove');
            }

            if (this.runButton2) {
                this.runButton2.addClass('entryRemove');
            }
            if (this.stopButton2) {
                this.stopButton2.removeClass('entryRemove');
            }
            if (this.pauseButtonFull) {
                this.pauseButtonFull.removeClass('entryRemove');
            }
        }
    },

    /**
     * 정지했을 때 버튼과 엔진 영역 모양을 되돌린다. toggleStop 이 부른다.
     */
    _renderStopState() {
        // invisible 모드처럼 generateView 를 부르지 않으면 엔진 영역이 없다.
        if (this.view_) {
            this.view_.removeClass('entryEngineBlueWorkspace');
        }
        if (this.runButton) {
            this.runButton.removeClass('entryRemove');
            if (this.runButtonCurtain) {
                this.runButtonCurtain.removeClass('entryRemove');
            }
            this.stopButton.addClass('entryRemove');
            if (this.pauseButton) {
                this.pauseButton.addClass('entryRemove');
            }
            if (this.pauseButtonFull) {
                this.pauseButtonFull.addClass('entryRemove');
            }
            if (this.addButton && Entry.objectAddable) {
                this.addButton.removeClass('entryRemove');
            }

            if (this.runButton2) {
                this.runButton2.removeClass('entryRemove');
            }
            if (this.stopButton2) {
                this.stopButton2.addClass('entryRemove');
            }
        }
    },

    /**
     * 일시정지를 풀었을 때 버튼을 바꾼다. togglePause 가 visible 일 때 부른다.
     */
    _renderResumeState() {
        if (this.runButton) {
            this.setPauseButton(this.option);
            if (this.runButton2) {
                this.runButton2.addClass('entryRemove');
            } else {
                this.runButton.addClass('entryRemove');
                if (this.runButtonCurtain) {
                    this.runButtonCurtain.addClass('entryRemove');
                }
            }
        }
    },

    /**
     * 일시정지했을 때 버튼을 바꾼다. togglePause 가 visible 일 때 부른다.
     */
    _renderPauseState() {
        if (this.runButton) {
            this.setPauseButton(this.option);
            this.stopButton.removeClass('entryRemove');
            if (this.runButton2) {
                this.runButton2.removeClass('entryRemove');
            } else {
                this.runButton.removeClass('entryRemove');
                if (this.runButtonCurtain) {
                    this.runButtonCurtain.removeClass('entryRemove');
                }
            }
        }
    },

    updateMouseView() {
        const { x, y } = Entry.stage.mouseCoordinate;
        this.mouseViewInput.value = `X : ${x}, Y : ${y}`;
        this.mouseView.removeClass('entryHide');
    },

    hideMouseView() {
        this.mouseView.addClass('entryHide');
    },

    getDom(query) {
        if (query.length >= 1) {
            switch (query.shift()) {
                case 'runButton':
                    return this.runButton;
                case 'stopButton':
                    return this.stopButton;
                case 'objectAddButton':
                    return this.addButton;
            }
        }
    },

    applyOption() {
        const SMALL = 'small';

        if (Entry.objectAddable) {
            this.runButton.addClass(SMALL);
            this.stopButton.addClass(SMALL);
            this.addButton.removeClass('entryRemove');
        } else {
            this.runButton.removeClass(SMALL);
            this.stopButton.removeClass(SMALL);
            this.addButton.addClass('entryRemove');
        }
    },
};
