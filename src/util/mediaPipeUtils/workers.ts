// 손·포즈·얼굴·사물 인식 워커에 영상을 보내고, 워커 메시지를 받고, 인식기 화면을 준비하는 메서드.
// mediaPipeUtils.ts 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { DrawingUtils } from '@mediapipe/tasks-vision';
import { GEHelper } from '../../graphicEngine/GEHelper';
import type { MediaPipeUtils } from '../mediaPipeUtils';

const workers = {
    async sendImageBitmapForGesture(this: MediaPipeUtils) {
        if (!this.isRunningHandGesture) {
            return;
        }
        if (this.video.readyState < 2) {
            await this.sleep();
            this.sendImageBitmapForGesture();
            return;
        }
        this.gestureRecognizerWorker.postMessage({
            action: 'gesture_recognizer',
            imageBitmap: await createImageBitmap(this.video),
            flipState: this.flipState,
        });
    },

    async sendImageBitmapForPoseLandmarker(this: MediaPipeUtils) {
        if (!this.isRunningPoseLandmarker) {
            return;
        }
        if (this.video.readyState < 2) {
            await this.sleep();
            this.sendImageBitmapForPoseLandmarker();
            return;
        }
        this.poseLandmarkerWorker.postMessage({
            action: 'pose_landmarker',
            imageBitmap: await createImageBitmap(this.video),
            flipState: this.flipState,
        });
    },

    async sendImageBitmapForFaceLandmarker(this: MediaPipeUtils) {
        if (!this.isRunningFaceLandmarker) {
            return;
        }
        if (this.video.readyState < 2) {
            await this.sleep();
            this.sendImageBitmapForFaceLandmarker();
            return;
        }
        this.faceLandmarkerWorker.postMessage({
            action: 'face_landmarker',
            imageBitmap: await createImageBitmap(this.video),
            flipState: this.flipState,
        });
    },

    async sendImageBitmapForObjectDetector(this: MediaPipeUtils) {
        if (!this.isRunningObjectDetector) {
            return;
        }
        if (this.video.readyState < 2) {
            await this.sleep();
            this.sendImageBitmapForObjectDetector();
            return;
        }
        this.objectDetectorWorker.postMessage({
            action: 'object_detector',
            imageBitmap: await createImageBitmap(this.video),
            flipState: this.flipState,
        });
    },

    initGestureRecognitionWorkerEvent(this: MediaPipeUtils) {
        this.gestureRecognizerWorker.addEventListener('message', ({ data }) => {
            if (!this.isRunningHandGesture) {
                return;
            }
            if (['next_gesture_recognizer'].includes(data.action)) {
                if (GEHelper.isWebGL) {
                    (this.gestureRecognizerCanvasOverlay as PIXI.Sprite).texture.update();
                }
                this.sendImageBitmapForGesture();
            } else if (data.action === 'start_gesture_recognizer') {
                this.isPrevHandDetected = true;
                Entry.engine.fireEvent('when_hand_detection');
            } else if (data.action === 'stop_gesture_recognizer') {
                this.countDetectedHand = 0;
                this.isPrevHandDetected = false;
            } else if (data.action === 'count_detected_hand_gesture_recognizer') {
                this.countDetectedHand = data.count;
            } else if (data.action === 'gesture_recognizer_data') {
                this.prevGestureRecognizerResult = data.gestureRecognizerResult;
            }
        });
    },

    initPoseLandmarkerWorkerEvent(this: MediaPipeUtils) {
        this.poseLandmarkerWorker.addEventListener('message', ({ data }) => {
            if (!this.isRunningPoseLandmarker) {
                return;
            }
            if (['next_pose_landmarker'].includes(data.action)) {
                if (GEHelper.isWebGL) {
                    (this.poseLandmarkerCanvasOverlay as PIXI.Sprite).texture.update();
                }
                this.sendImageBitmapForPoseLandmarker();
            } else if (data.action === 'start_pose_landmarker') {
                this.isPrevPoseLandmarker = true;
                Entry.engine.fireEvent('when_pose_landmarker');
            } else if (data.action === 'stop_pose_landmarker') {
                this.countDetectedPose = 0;
                this.isPrevPoseLandmarker = false;
            } else if (data.action === 'count_detected_pose_landmarker') {
                this.countDetectedPose = data.count;
            } else if (data.action === 'pose_landmarker_data') {
                this.prevPoseLandmarkerResult = data.poseLandmarkerResult;
            }
        });
    },

    initFaceLandmarkerWorkerEvent(this: MediaPipeUtils) {
        this.faceLandmarkerWorker.addEventListener('message', ({ data }) => {
            if (!this.isRunningFaceLandmarker) {
                return;
            }
            if (['next_face_landmarker'].includes(data.action)) {
                if (GEHelper.isWebGL) {
                    (this.faceLandmarkerCanvasOverlay as PIXI.Sprite).texture.update();
                }
                this.sendImageBitmapForFaceLandmarker();
            } else if (data.action === 'run_start_face_landmarker') {
                this.isRunWorkerFaceLandmarker = true;
            } else if (data.action === 'run_stop_face_landmarker') {
                this.isRunWorkerFaceLandmarker = false;
            } else if (data.action === 'start_face_landmarker') {
                this.isPrevFaceLandmarker = true;
                Entry.engine.fireEvent('when_face_landmarker');
            } else if (data.action === 'stop_face_landmarker') {
                this.countDetectedFace = 0;
                this.isPrevFaceLandmarker = false;
            } else if (data.action === 'count_detected_face_landmarker') {
                this.countDetectedFace = data.count;
            } else if (data.action === 'face_landmarker_data') {
                this.prevFaceLandmarkerResult = data.faceLandmarkerResult;
            }
        });
    },

    initObjectDetectorWorkerEvent(this: MediaPipeUtils) {
        this.objectDetectorWorker.addEventListener('message', ({ data }) => {
            if (!this.isRunningObjectDetector) {
                return;
            }
            if (['next_object_detector'].includes(data.action)) {
                if (GEHelper.isWebGL) {
                    (this.objectDetectorCanvasOverlay as PIXI.Sprite).texture.update();
                }
                this.sendImageBitmapForObjectDetector();
            } else if (data.action === 'start_object_detector') {
                this.isPrevObjectDetector = true;
                Entry.engine.fireEvent('when_object_detector');
            } else if (data.action === 'stop_object_detector') {
                this.countDetectedObject = 0;
                this.isPrevObjectDetector = false;
            } else if (data.action === 'count_detected_object_detector') {
                this.countDetectedObject = data.count;
            } else if (data.action === 'object_detector_data') {
                this.prevObjectDetectorResult = data.objectDetectorResult;
            }
        });
    },

    initHandGestureRecognition(this: MediaPipeUtils) {
        this.isInitGestureRecognition = true;
        this.gestureRecognizerVideoCanvas = document.createElement('canvas');
        this.gestureRecognizerVideoCanvas.width = this.VIDEO_WIDTH;
        this.gestureRecognizerVideoCanvas.height = this.VIDEO_HEIGHT;
        this.gestureRecognizerCanvasOverlay = GEHelper.getOverlayElement(
            this.gestureRecognizerVideoCanvas
        );
        GEHelper.drawOverlayElement(this.gestureRecognizerCanvasOverlay);
        this.initFlipStateCanvas(this.gestureRecognizerCanvasOverlay);
        if (this.canWorker) {
            this.gestureRecognizerOffscreenCanvas =
                this.gestureRecognizerVideoCanvas.transferControlToOffscreen();
            this.gestureRecognizerWorker = new Worker(
                `${Entry.Utils.getEntryjsPath()}/extern/gesture-recognition.worker.js`
            );
            this.initGestureRecognitionWorkerEvent();
        } else {
            this.gestureRecognizerVideoCanvasCtx = this.gestureRecognizerVideoCanvas.getContext(
                '2d'
            ) as CanvasRenderingContext2D;
            this.gestureRecognizerVideoCanvasCtx.font = '20px Arial';
            this.gestureRecognizerDrawingUtils = new DrawingUtils(
                this.gestureRecognizerVideoCanvasCtx
            );
        }
    },

    initPoseLandmarker(this: MediaPipeUtils) {
        this.isInitPoseLandmarker = true;
        this.poseLandmarkerVideoCanvas = document.createElement('canvas');
        this.poseLandmarkerVideoCanvas.width = this.VIDEO_WIDTH;
        this.poseLandmarkerVideoCanvas.height = this.VIDEO_HEIGHT;
        this.poseLandmarkerCanvasOverlay = GEHelper.getOverlayElement(
            this.poseLandmarkerVideoCanvas
        );
        GEHelper.drawOverlayElement(this.poseLandmarkerCanvasOverlay);
        this.initFlipStateCanvas(this.poseLandmarkerCanvasOverlay);
        if (this.canWorker) {
            this.poseLandmarkerOffscreenCanvas =
                this.poseLandmarkerVideoCanvas.transferControlToOffscreen();
            this.poseLandmarkerWorker = new Worker(
                `${Entry.Utils.getEntryjsPath()}/extern/pose-landmarker.worker.js`
            );
            this.initPoseLandmarkerWorkerEvent();
        } else {
            this.poseLandmarkerVideoCanvasCtx = this.poseLandmarkerVideoCanvas.getContext(
                '2d'
            ) as CanvasRenderingContext2D;
            this.poseLandmarkerVideoCanvasCtx.font = '20px Arial';
            this.poseLandmarkerDrawingUtils = new DrawingUtils(this.poseLandmarkerVideoCanvasCtx);
        }
    },

    initFaceLandmarker(this: MediaPipeUtils) {
        this.isInitFaceLandmarker = true;
        this.faceLandmarkerVideoCanvas = document.createElement('canvas');
        this.faceLandmarkerVideoCanvas.width = this.VIDEO_WIDTH;
        this.faceLandmarkerVideoCanvas.height = this.VIDEO_HEIGHT;
        this.faceLandmarkerCanvasOverlay = GEHelper.getOverlayElement(
            this.faceLandmarkerVideoCanvas
        );
        GEHelper.drawOverlayElement(this.faceLandmarkerCanvasOverlay);
        this.initFlipStateCanvas(this.faceLandmarkerCanvasOverlay);
        this.faceLandmarkerOffscreenCanvas =
            this.faceLandmarkerVideoCanvas.transferControlToOffscreen();
        this.faceLandmarkerWorker = new Worker(
            `${Entry.Utils.getEntryjsPath()}/extern/face-landmarker.worker.js`
        );
        this.initFaceLandmarkerWorkerEvent();
    },

    initObjectDetector(this: MediaPipeUtils) {
        this.isInitObjectDetector = true;
        this.objectDetectorVideoCanvas = document.createElement('canvas');
        this.objectDetectorVideoCanvas.width = this.VIDEO_WIDTH;
        this.objectDetectorVideoCanvas.height = this.VIDEO_HEIGHT;
        this.objectDetectorCanvasOverlay = GEHelper.getOverlayElement(
            this.objectDetectorVideoCanvas
        );
        GEHelper.drawOverlayElement(this.objectDetectorCanvasOverlay);
        this.initFlipStateCanvas(this.objectDetectorCanvasOverlay);
        if (this.canWorker) {
            this.objectDetectorOffscreenCanvas =
                this.objectDetectorVideoCanvas.transferControlToOffscreen();
            this.objectDetectorWorker = new Worker(
                `${Entry.Utils.getEntryjsPath()}/extern/object-detector.worker.js`
            );
            this.initObjectDetectorWorkerEvent();
        } else {
            this.objectDetectorVideoCanvasCtx = this.objectDetectorVideoCanvas.getContext(
                '2d'
            ) as CanvasRenderingContext2D;
            this.objectDetectorVideoCanvasCtx.font = '20px Arial';
        }
    },
};

export default workers;
