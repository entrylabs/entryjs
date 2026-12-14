// 손·포즈·얼굴·사물 인식을 시작하고, 멈추고, 결과 그리기를 켜고 끄는 메서드.
// mediaPipeUtils.ts 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { GEHelper } from '../../graphicEngine/GEHelper';
import type { MediaPipeUtils } from '../mediaPipeUtils';
import { parser } from './constants';

const detectors = {
    async startHandGestureRecognition(this: MediaPipeUtils) {
        try {
            if (!this.stream) {
                await this.turnOnWebcam();
            }
            if (!this.isInitGestureRecognition) {
                this.initHandGestureRecognition();
            }
            this.isRunningHandGesture = true;

            if (this.canWorker) {
                if (!this.alreadyInitGestureRecognizerOffscreenCanvas) {
                    this.gestureRecognizerWorker.postMessage(
                        {
                            action: 'gesture_recognizer_init',
                            canvas: this.gestureRecognizerOffscreenCanvas,
                            lang: {
                                leftHand: Lang.Blocks.left_hand,
                                rightHand: Lang.Blocks.right_hand,
                            },
                            option: {
                                isDrawDetectedHand: this.isDrawDetectedHand,
                            },
                        },
                        [this.gestureRecognizerOffscreenCanvas]
                    );
                    this.alreadyInitGestureRecognizerOffscreenCanvas = true;
                } else {
                    this.gestureRecognizerWorker.postMessage({
                        action: 'gesture_recognizer_restart',
                    });
                    this.sendImageBitmapForGesture();
                }
            } else {
                await this.initPredictHandGesture();
                this.predictHandGesture();
            }
        } catch (e) {
            console.error(e);
        }
    },

    async startPoseLandmarker(this: MediaPipeUtils) {
        try {
            if (!this.stream) {
                await this.turnOnWebcam();
            }
            if (!this.isInitPoseLandmarker) {
                this.initPoseLandmarker();
            }
            this.isRunningPoseLandmarker = true;

            if (this.canWorker) {
                if (!this.alreadyInitPoseLandmarkerOffscreenCanvas) {
                    this.poseLandmarkerWorker.postMessage(
                        {
                            action: 'pose_landmarker_init',
                            canvas: this.poseLandmarkerOffscreenCanvas,
                            lang: {
                                person: Lang.video_object_params.person,
                            },
                            option: {
                                isDrawDetectedPoseLandmarker: this.isDrawDetectedPoseLandmarker,
                            },
                        },
                        [this.poseLandmarkerOffscreenCanvas]
                    );
                    this.alreadyInitPoseLandmarkerOffscreenCanvas = true;
                } else {
                    this.poseLandmarkerWorker.postMessage({
                        action: 'pose_landmarker_restart',
                    });
                    this.sendImageBitmapForPoseLandmarker();
                }
            } else {
                await this.initPredictPoseLandmarker();
                this.predictPoseLandmarker();
            }
        } catch (e) {
            console.error(e);
        }
    },

    async startFaceLandmarker(this: MediaPipeUtils) {
        try {
            if (!this.stream) {
                await this.turnOnWebcam();
            }
            if (!this.isInitFaceLandmarker) {
                this.initFaceLandmarker();
            }
            this.isRunningFaceLandmarker = true;

            if (!this.alreadyInitFaceLandmarkerOffscreenCanvas) {
                const uaResult = parser.getResult();
                this.faceLandmarkerWorker.postMessage(
                    {
                        action: 'face_landmarker_init',
                        canvas: this.faceLandmarkerOffscreenCanvas,
                        isSafari: uaResult.browser.name === 'Safari' || uaResult.os.name === 'iOS',
                        lang: {
                            face: Lang.Blocks.video_face,
                        },
                        option: {
                            isDrawDetectedFaceLandmarker: this.isDrawDetectedFaceLandmarker,
                        },
                    },
                    [this.faceLandmarkerOffscreenCanvas]
                );
                this.alreadyInitFaceLandmarkerOffscreenCanvas = true;
            } else if (!this.isRunWorkerFaceLandmarker) {
                this.faceLandmarkerWorker.postMessage({
                    action: 'face_landmarker_restart',
                });
                this.sendImageBitmapForFaceLandmarker();
            }
        } catch (e) {
            console.error(e);
        }
    },

    async startObjectDetector(this: MediaPipeUtils) {
        try {
            if (!this.stream) {
                await this.turnOnWebcam();
            }
            if (!this.isInitObjectDetector) {
                this.initObjectDetector();
            }
            this.isRunningObjectDetector = true;

            if (this.canWorker) {
                if (!this.alreadyInitObjectDetectorOffscreenCanvas) {
                    this.objectDetectorWorker.postMessage(
                        {
                            action: 'object_detector_init',
                            canvas: this.objectDetectorOffscreenCanvas,
                            lang: {
                                objectNameList: Lang.video_object_params,
                            },
                            option: {
                                isDrawDetectedObjectDetector: this.isDrawDetectedObjectDetector,
                            },
                        },
                        [this.objectDetectorOffscreenCanvas]
                    );
                    this.alreadyInitObjectDetectorOffscreenCanvas = true;
                } else {
                    this.objectDetectorWorker.postMessage({
                        action: 'object_detector_restart',
                    });
                    this.sendImageBitmapForObjectDetector();
                }
            } else {
                await this.initPredictObjectDetector();
                this.predictObjectDetector();
            }
        } catch (e) {
            console.error(e);
        }
    },

    changeDrawDetectedHand(this: MediaPipeUtils, isDrawDetectedHand: boolean) {
        this.isDrawDetectedHand = isDrawDetectedHand;
        this.updateHandGestureRecognition();
    },

    changeDrawDetectedPoseLandmarker(this: MediaPipeUtils, isDrawDetectedPoseLandmarker: boolean) {
        this.isDrawDetectedPoseLandmarker = isDrawDetectedPoseLandmarker;
        this.updatePoseLandmarker();
    },

    changeDrawDetectedFaceLandmarker(this: MediaPipeUtils, isDrawDetectedFaceLandmarker: boolean) {
        this.isDrawDetectedFaceLandmarker = isDrawDetectedFaceLandmarker;
        this.updateFaceLandmarker();
    },

    changeDrawDetectedObjectDetector(this: MediaPipeUtils, isDrawDetectedObjectDetector: boolean) {
        this.isDrawDetectedObjectDetector = isDrawDetectedObjectDetector;
        this.updateObjectDetector();
    },

    updateHandGestureRecognition(this: MediaPipeUtils) {
        if (this.canWorker) {
            this.gestureRecognizerWorker.postMessage({
                action: 'gesture_recognizer_change_option',
                option: {
                    isDrawDetectedHand: this.isDrawDetectedHand,
                },
            });
        }
    },

    updatePoseLandmarker(this: MediaPipeUtils) {
        if (this.canWorker) {
            this.poseLandmarkerWorker.postMessage({
                action: 'pose_landmarker_change_option',
                option: {
                    isDrawDetectedPoseLandmarker: this.isDrawDetectedPoseLandmarker,
                },
            });
        }
    },

    updateFaceLandmarker(this: MediaPipeUtils) {
        this.faceLandmarkerWorker.postMessage({
            action: 'face_landmarker_change_option',
            option: {
                isDrawDetectedFaceLandmarker: this.isDrawDetectedFaceLandmarker,
            },
        });
    },

    updateObjectDetector(this: MediaPipeUtils) {
        if (this.canWorker) {
            this.objectDetectorWorker.postMessage({
                action: 'object_detector_change_option',
                option: {
                    isDrawDetectedObjectDetector: this.isDrawDetectedObjectDetector,
                },
            });
        }
    },

    async stopHandGestureRecognition(this: MediaPipeUtils) {
        if (this.canWorker) {
            this.gestureRecognizerWorker.postMessage({
                action: 'clear_gesture_recognizer',
            });
        } else {
            this.gestureRecognizerVideoCanvasCtx.clearRect(
                0,
                0,
                this.video.width,
                this.video.height
            );
            if (GEHelper.isWebGL) {
                (this.gestureRecognizerCanvasOverlay as PIXI.Sprite).texture.update();
            }
        }
        this.isRunningHandGesture = false;
        this.isPrevHandDetected = false;
        this.countDetectedHand = 0;
    },

    async stopPoseLandmarker(this: MediaPipeUtils) {
        if (this.canWorker) {
            this.poseLandmarkerWorker.postMessage({
                action: 'clear_pose_landmarker',
            });
        } else {
            this.poseLandmarkerVideoCanvasCtx.clearRect(0, 0, this.video.width, this.video.height);
            if (GEHelper.isWebGL) {
                (this.poseLandmarkerCanvasOverlay as PIXI.Sprite).texture.update();
            }
        }
        this.isRunningPoseLandmarker = false;
        this.isPrevPoseLandmarker = false;
        this.countDetectedPose = 0;
    },

    async stopFaceLandmarker(this: MediaPipeUtils) {
        this.faceLandmarkerWorker.postMessage({
            action: 'clear_face_landmarker',
        });
        this.isRunningFaceLandmarker = false;
        this.isPrevFaceLandmarker = false;
        this.isRunWorkerFaceLandmarker = false;
        this.countDetectedFace = 0;
    },

    async stopObjectDetector(this: MediaPipeUtils) {
        if (this.canWorker) {
            this.objectDetectorWorker.postMessage({
                action: 'clear_object_detector',
            });
        } else {
            this.objectDetectorVideoCanvasCtx.clearRect(0, 0, this.video.width, this.video.height);
            if (GEHelper.isWebGL) {
                (this.objectDetectorCanvasOverlay as PIXI.Sprite).texture.update();
            }
        }
        this.isRunningObjectDetector = false;
        this.isPrevObjectDetector = false;
        this.countDetectedObject = 0;
    },
};

export default detectors;
