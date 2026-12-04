// 워커를 쓸 수 없을 때(Safari, iOS) 메인 스레드에서 인식하고 결과를 그리는 메서드.
// mediaPipeUtils.ts 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import {
    FilesetResolver,
    DrawingUtils,
    GestureRecognizer,
    PoseLandmarker,
    ObjectDetector,
    Detection,
} from '@mediapipe/tasks-vision';
import { GEHelper } from '../../graphicEngine/GEHelper';
import type { MediaPipeUtils } from '../mediaPipeUtils';
import { colors } from './constants';

const predict = {
    async initPredictHandGesture(this: MediaPipeUtils) {
        const vision = await FilesetResolver.forVisionTasks(
            `${Entry.Utils.getEntryjsPath()}/extern/wasm`
        );
        this.gestureRecognizer = await GestureRecognizer.createFromOptions(vision, {
            baseOptions: {
                modelAssetPath: `${Entry.Utils.getEntryjsPath()}/extern/model/gesture_recognizer.task`,
                delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            numHands: 2,
        });
    },

    async initPredictPoseLandmarker(this: MediaPipeUtils) {
        const vision = await FilesetResolver.forVisionTasks(
            `${Entry.Utils.getEntryjsPath()}/extern/wasm`
        );
        this.poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: {
                modelAssetPath: `${Entry.Utils.getEntryjsPath()}/extern/model/pose_landmarker_lite.task`,
                delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            numPoses: 4,
        });
    },

    async initPredictObjectDetector(this: MediaPipeUtils) {
        const vision = await FilesetResolver.forVisionTasks(
            `${Entry.Utils.getEntryjsPath()}/extern/wasm`
        );
        this.objectDetector = await ObjectDetector.createFromOptions(vision, {
            baseOptions: {
                modelAssetPath: `${Entry.Utils.getEntryjsPath()}/extern/model/object_detector_lite.tflite`,
                delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            scoreThreshold: 0.5,
            maxResults: 8,
        });
    },

    async predictHandGesture(this: MediaPipeUtils) {
        try {
            let results;

            if (!this.gestureRecognizerVideoCanvasCtx || this.isRunningHandGesture === false) {
                return;
            }
            if (this.video.readyState < 2) {
                await this.sleep();
                this.predictHandGesture();
                return;
            }
            if (this.video.currentTime !== this.lastVideoTime) {
                this.lastVideoTime = this.video.currentTime;
                const startTimeMs = Date.now();
                results = this.gestureRecognizer.recognizeForVideo(this.video, startTimeMs);
            } else {
                return;
            }
            this.gestureRecognizerVideoCanvasCtx.save();
            this.gestureRecognizerVideoCanvasCtx.clearRect(
                0,
                0,
                this.video.width,
                this.video.height
            );

            const { landmarks, handednesses } = results;
            this.prevGestureRecognizerResult = results;
            if (landmarks.length) {
                if (!this.isPrevHandDetected) {
                    this.isPrevHandDetected = true;
                    Entry.engine.fireEvent('when_hand_detection');
                }
                if (landmarks.length !== this.countDetectedHand) {
                    this.countDetectedHand = landmarks.length;
                }
                if (!this.isDrawDetectedHand) {
                    return;
                }

                landmarks.forEach((landmark, i) => {
                    let connectColor;
                    let landmarkColor;
                    const [handedness] = handednesses[i];
                    const mark12 = landmark[12];
                    const { x, y } = this.contextFlip(this.gestureRecognizerVideoCanvasCtx, mark12);
                    if (handedness.categoryName === 'Left') {
                        this.gestureRecognizerVideoCanvasCtx.fillStyle = '#FF0000';
                        this.gestureRecognizerVideoCanvasCtx.fillText(
                            `${i + 1}-${Lang.Blocks.right_hand}`,
                            x,
                            y
                        );
                        connectColor = '#FF0000';
                        landmarkColor = '#00FF00';
                    } else {
                        this.gestureRecognizerVideoCanvasCtx.fillStyle = '#00FF00';
                        this.gestureRecognizerVideoCanvasCtx.fillText(
                            `${i + 1}-${Lang.Blocks.left_hand}`,
                            x,
                            y
                        );
                        connectColor = '#00FF00';
                        landmarkColor = '#FF0000';
                    }
                    this.contextFlip(this.gestureRecognizerVideoCanvasCtx, mark12);
                    this.gestureRecognizerDrawingUtils.drawConnectors(
                        landmark,
                        GestureRecognizer.HAND_CONNECTIONS,
                        {
                            color: connectColor,
                            lineWidth: 4,
                        }
                    );
                    this.gestureRecognizerDrawingUtils.drawLandmarks(landmark, {
                        color: connectColor,
                        lineWidth: 4,
                        fillColor: landmarkColor,
                        radius: (e) => this.getYX(e.from!.z || 0),
                    });
                });
            } else {
                this.isPrevHandDetected = false;
                this.countDetectedHand = 0;
            }
        } finally {
            if (GEHelper.isWebGL) {
                (this.gestureRecognizerCanvasOverlay as PIXI.Sprite).texture.update();
            }
            this.gestureRecognizerVideoCanvasCtx.restore();
            if (this.isRunningHandGesture === true) {
                window.requestAnimationFrame(this.predictHandGesture.bind(this));
            }
        }
    },

    async predictPoseLandmarker(this: MediaPipeUtils) {
        try {
            let results;

            if (!this.poseLandmarkerVideoCanvasCtx || this.isRunningPoseLandmarker === false) {
                return;
            }
            if (this.video.readyState < 2) {
                await this.sleep();
                this.predictPoseLandmarker();
                return;
            }
            if (this.video.currentTime !== this.lastVideoTime) {
                this.lastVideoTime = this.video.currentTime;
                const startTimeMs = performance.now();
                results = await this.poseLandmarker.detectForVideo(this.video, startTimeMs);
            } else {
                return;
            }
            this.poseLandmarkerVideoCanvasCtx.save();
            this.poseLandmarkerVideoCanvasCtx.clearRect(0, 0, this.video.width, this.video.height);

            const { landmarks } = results;
            this.prevPoseLandmarkerResult = results;
            if (landmarks.length) {
                if (!this.isPrevPoseLandmarker) {
                    this.isPrevPoseLandmarker = true;
                    Entry.engine.fireEvent('when_pose_landmarker');
                }
                if (landmarks.length !== this.countDetectedPose) {
                    this.countDetectedPose = landmarks.length;
                }
                if (!this.isDrawDetectedPoseLandmarker) {
                    return;
                }

                landmarks.forEach((landmark, i) => {
                    const mark7 = landmark[7];
                    this.poseLandmarkerVideoCanvasCtx.scale(-1, 1);
                    this.poseLandmarkerVideoCanvasCtx.fillStyle = '#FF0000';
                    this.poseLandmarkerVideoCanvasCtx.fillText(
                        `${i + 1}-${Lang.video_object_params.person}`,
                        -mark7.x * 640,
                        mark7.y * 360 - 20
                    );
                    this.poseLandmarkerVideoCanvasCtx.scale(-1, 1);
                    this.poseLandmarkerDrawingUtils.drawLandmarks(landmark, {
                        radius: (data) => DrawingUtils.lerp(data.from!.z, -0.15, 0.1, 5, 1),
                    });
                    this.poseLandmarkerDrawingUtils.drawConnectors(
                        landmark,
                        PoseLandmarker.POSE_CONNECTIONS
                    );
                });
            } else {
                this.isPrevPoseLandmarker = false;
                this.countDetectedPose = 0;
            }
        } catch (e) {
            console.error(e);
        } finally {
            if (GEHelper.isWebGL) {
                (this.poseLandmarkerCanvasOverlay as PIXI.Sprite).texture.update();
            }
            this.poseLandmarkerVideoCanvasCtx.restore();
            if (this.isRunningPoseLandmarker === true) {
                window.requestAnimationFrame(this.predictPoseLandmarker.bind(this));
            }
        }
    },

    async predictObjectDetector(this: MediaPipeUtils) {
        try {
            let results;

            if (!this.objectDetectorVideoCanvasCtx || this.isRunningObjectDetector === false) {
                return;
            }
            if (this.video.readyState < 2) {
                await this.sleep();
                this.predictObjectDetector();
                return;
            }
            if (this.video.currentTime !== this.lastVideoTime) {
                this.lastVideoTime = this.video.currentTime;
                const startTimeMs = performance.now();
                results = await this.objectDetector.detectForVideo(this.video, startTimeMs);
            } else {
                return;
            }
            this.objectDetectorVideoCanvasCtx.save();
            this.objectDetectorVideoCanvasCtx.clearRect(0, 0, this.video.width, this.video.height);

            const { detections } = results;
            this.prevObjectDetectorResult = results;
            if (detections.length) {
                if (!this.isPrevObjectDetector) {
                    this.isPrevObjectDetector = true;
                    Entry.engine.fireEvent('when_face_landmarker');
                }
                if (detections.length !== this.countDetectedObject) {
                    this.countDetectedObject = detections.length;
                }
                if (!this.isDrawDetectedObjectDetector) {
                    return;
                }
                detections.forEach((detect, i) => {
                    this.drawObjectDetections(detect, i);
                });
            } else {
                this.isPrevObjectDetector = false;
                this.countDetectedObject = 0;
            }
        } catch (e) {
            console.error(e);
        } finally {
            if (GEHelper.isWebGL) {
                (this.objectDetectorCanvasOverlay as PIXI.Sprite).texture.update();
            }
            this.objectDetectorVideoCanvasCtx.restore();
            if (this.isRunningObjectDetector === true) {
                window.requestAnimationFrame(this.predictObjectDetector.bind(this));
            }
        }
    },

    objectContextFlip(
        this: MediaPipeUtils,
        context: CanvasRenderingContext2D,
        axis: { x: number; y: number; offsetX: number; offsetY: number }
    ) {
        if (this.flipState === 0) {
            context.scale(-1, 1);
            return {
                x: -axis.x - axis.offsetX,
                y: axis.y - axis.offsetY,
            };
        } else if (this.flipState === 1) {
            context.scale(1, 1);
            return {
                x: axis.x + 3,
                y: axis.y - axis.offsetY,
            };
        } else if (this.flipState === 2) {
            context.scale(-1, -1);
            return {
                x: -axis.x - axis.offsetX,
                y: -(axis.y - axis.offsetY - 6),
            };
        } else {
            // flipState === 3
            context.scale(1, -1);
            return {
                x: axis.x + 3,
                y: -(axis.y - axis.offsetY - 6),
            };
        }
    },

    drawObjectDetections(this: MediaPipeUtils, detect: Detection, i: number) {
        try {
            const { boundingBox, categories } = detect;
            // 사물 인식 결과에는 늘 들어 있지만 라이브러리 타입에서는 선택 항목이다.
            if (!boundingBox) {
                return;
            }
            const [category] = categories;
            const displayName = category.displayName || category.categoryName;
            const text = Lang.video_object_params[displayName] || displayName;

            const x = boundingBox.originX;
            const y = boundingBox.originY;
            const w = boundingBox.width;
            const h = boundingBox.height;
            const e = (this.VIDEO_WIDTH / 600) * 4;
            const measureText = this.objectDetectorVideoCanvasCtx.measureText(text);
            const l = measureText.width + 6;
            const measureSize =
                measureText.fontBoundingBoxAscent + measureText.fontBoundingBoxDescent + 2 * e;
            const m = x + w - l;
            this.objectDetectorVideoCanvasCtx.strokeStyle = colors[i];
            this.objectDetectorVideoCanvasCtx.beginPath();
            this.objectDetectorVideoCanvasCtx.moveTo(x, y);
            this.objectDetectorVideoCanvasCtx.lineTo(x + w, y);
            this.objectDetectorVideoCanvasCtx.lineTo(x + w, y + h);
            this.objectDetectorVideoCanvasCtx.lineTo(x, y + h);
            this.objectDetectorVideoCanvasCtx.lineTo(x, y);
            this.objectDetectorVideoCanvasCtx.stroke();
            this.objectDetectorVideoCanvasCtx.fillStyle = colors[i];
            this.objectDetectorVideoCanvasCtx.fillRect(m, y, l, measureSize);
            const { x: axisX, y: axisY } = this.objectContextFlip(
                this.objectDetectorVideoCanvasCtx,
                {
                    offsetX: l - 3,
                    offsetY: 3 * e,
                    x: m,
                    y: y + measureSize,
                }
            );
            this.objectDetectorVideoCanvasCtx.fillStyle = 'white';
            this.objectDetectorVideoCanvasCtx.fillText(text, axisX, axisY);
            this.objectContextFlip(this.objectDetectorVideoCanvasCtx, {
                offsetX: 0,
                offsetY: 0,
                x: 0,
                y: 0,
            });
        } catch (e) {
            console.error(e.stack);
        }
    },
};

export default predict;
