import singleInstance from '../core/singleInstance';
import { GEHelper } from '../graphicEngine/GEHelper';
import {
    DrawingUtils,
    GestureRecognizer,
    GestureRecognizerResult,
    PoseLandmarker,
    PoseLandmarkerResult,
    ObjectDetector,
    ObjectDetectorResult,
} from '@mediapipe/tasks-vision';
import _clamp from 'lodash/clamp';
import { flipState, parser } from './mediaPipeUtils/constants';
import workers from './mediaPipeUtils/workers';
import detectors from './mediaPipeUtils/detectors';
import predict from './mediaPipeUtils/predict';
import results from './mediaPipeUtils/results';

export const getInputList = async () => {
    if (navigator.mediaDevices) {
        return (await navigator.mediaDevices.enumerateDevices()) || [];
    }
    return [];
};

export { flipState };
type FLIP_NORMAL = 0;
type FLIP_HORIZONTAL = 1;
type FLIP_VERTICAL = 2;
type FLIP_BOTH = 3;
type TFlipState = FLIP_NORMAL | FLIP_HORIZONTAL | FLIP_VERTICAL | FLIP_BOTH;

type TGestureRecognitionOption = {
    isDrawDetectedHand?: boolean;
};

type MotionElement = {
    total: number;
    direction: {
        x: number;
        y: number;
    };
};

type Pixel = {
    r: number;
    g: number;
    b: number;
    rDiff: number;
    gDiff: number;
    bDiff: number;
};

type TNames = {
    [key: string]: string;
};

const flipActions = {
    [flipState.NORMAL]: {
        [flipState.HORIZONTAL]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.hFlipVideoElement(videos);
        },
        [flipState.VERTICAL]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.vFlipVideoElement(videos);
        },
        [flipState.BOTH]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.hFlipVideoElement(videos);
            GEHelper.vFlipVideoElement(videos);
        },
    },
    [flipState.HORIZONTAL]: {
        [flipState.NORMAL]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.hFlipVideoElement(videos);
        },
        [flipState.VERTICAL]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.hFlipVideoElement(videos);
            GEHelper.vFlipVideoElement(videos);
        },
        [flipState.BOTH]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.vFlipVideoElement(videos);
        },
    },
    [flipState.VERTICAL]: {
        [flipState.NORMAL]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.vFlipVideoElement(videos);
        },
        [flipState.HORIZONTAL]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.hFlipVideoElement(videos);
            GEHelper.vFlipVideoElement(videos);
        },
        [flipState.BOTH]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.hFlipVideoElement(videos);
        },
    },
    [flipState.BOTH]: {
        [flipState.NORMAL]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.hFlipVideoElement(videos);
            GEHelper.vFlipVideoElement(videos);
        },
        [flipState.HORIZONTAL]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.vFlipVideoElement(videos);
        },
        [flipState.VERTICAL]: (videos: PIXI.Sprite[] | createjs.Bitmap[]) => {
            GEHelper.hFlipVideoElement(videos);
        },
    },
};

type WorkersMethods = typeof workers;
type DetectorsMethods = typeof detectors;
type PredictMethods = typeof predict;
type ResultsMethods = typeof results;
interface MediaPipeUtils extends WorkersMethods, DetectorsMethods, PredictMethods, ResultsMethods {}

class MediaPipeUtils {
    public isInitialized: boolean = false;
    public videoInputList: string[][] = [];
    public canvasVideo: PIXI.Sprite | createjs.Bitmap;
    public video: HTMLVideoElement;
    public videoCanvas: HTMLCanvasElement;
    public videoCanvasCtx: CanvasRenderingContext2D;
    public motionCanvas: HTMLCanvasElement;
    public motionOffscreenCanvas: HTMLCanvasElement;
    public canWorker: boolean = true;
    public flipState: TFlipState = 0;
    /** mediaPipeUtils/ 에서 씀 */
    VIDEO_WIDTH: number = 640;
    /** mediaPipeUtils/ 에서 씀 */
    VIDEO_HEIGHT: number = 360;
    /** mediaPipeUtils/ 에서 씀 */
    STAGE_WIDTH: number = 480;
    /** mediaPipeUtils/ 에서 씀 */
    STAGE_HEIGHT: number = 260;
    private SAMPLE_SIZE: number = 15;
    /** mediaPipeUtils/ 에서 씀 */
    stream?: MediaStream;
    /** mediaPipeUtils/ 에서 씀 */
    lastVideoTime: number = -1;
    private sourceTarget: number;

    public countDetectedHand: number;
    public isPrevHandDetected: boolean = false;
    public isRunningHandGesture: boolean = false;
    public isDrawDetectedHand: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    isInitGestureRecognition: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    gestureRecognizerVideoCanvas: HTMLCanvasElement;
    /** mediaPipeUtils/ 에서 씀 */
    gestureRecognizerVideoCanvasCtx: CanvasRenderingContext2D;
    /** mediaPipeUtils/ 에서 씀 */
    gestureRecognizerCanvasOverlay: PIXI.Sprite | createjs.Bitmap;
    /** mediaPipeUtils/ 에서 씀 */
    gestureRecognizerOffscreenCanvas: OffscreenCanvas;
    /** mediaPipeUtils/ 에서 씀 */
    gestureRecognizerWorker: Worker;
    /** mediaPipeUtils/ 에서 씀 */
    alreadyInitGestureRecognizerOffscreenCanvas: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    gestureRecognizerDrawingUtils: DrawingUtils;
    /** mediaPipeUtils/ 에서 씀 */
    prevGestureRecognizerResult?: GestureRecognizerResult;
    /** mediaPipeUtils/ 에서 씀 */
    gestureRecognizer: GestureRecognizer;

    public countDetectedPose: number;
    public isPrevPoseLandmarker: boolean = false;
    public isRunningPoseLandmarker: boolean = false;
    public isDrawDetectedPoseLandmarker: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    isInitPoseLandmarker: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    poseLandmarkerVideoCanvas: HTMLCanvasElement;
    /** mediaPipeUtils/ 에서 씀 */
    poseLandmarkerVideoCanvasCtx: CanvasRenderingContext2D;
    /** mediaPipeUtils/ 에서 씀 */
    poseLandmarkerCanvasOverlay: PIXI.Sprite | createjs.Bitmap;
    /** mediaPipeUtils/ 에서 씀 */
    poseLandmarkerOffscreenCanvas: OffscreenCanvas;
    /** mediaPipeUtils/ 에서 씀 */
    poseLandmarkerWorker: Worker;
    /** mediaPipeUtils/ 에서 씀 */
    alreadyInitPoseLandmarkerOffscreenCanvas: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    poseLandmarkerDrawingUtils: DrawingUtils;
    /** mediaPipeUtils/ 에서 씀 */
    prevPoseLandmarkerResult?: PoseLandmarkerResult;
    /** mediaPipeUtils/ 에서 씀 */
    poseLandmarker: PoseLandmarker;

    public countDetectedFace: number;
    public isPrevFaceLandmarker: boolean = false;
    public isRunWorkerFaceLandmarker: boolean = false;
    public isRunningFaceLandmarker: boolean = false;
    public isDrawDetectedFaceLandmarker: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    isInitFaceLandmarker: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    faceLandmarkerVideoCanvas: HTMLCanvasElement;
    /** mediaPipeUtils/ 에서 씀 */
    faceLandmarkerCanvasOverlay: PIXI.Sprite | createjs.Bitmap;
    /** mediaPipeUtils/ 에서 씀 */
    faceLandmarkerOffscreenCanvas: OffscreenCanvas;
    /** mediaPipeUtils/ 에서 씀 */
    faceLandmarkerWorker: Worker;
    /** mediaPipeUtils/ 에서 씀 */
    alreadyInitFaceLandmarkerOffscreenCanvas: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    prevFaceLandmarkerResult: any;

    public countDetectedObject: number;
    public isPrevObjectDetector: boolean = false;
    public isRunningObjectDetector: boolean = false;
    public isDrawDetectedObjectDetector: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    isInitObjectDetector: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    objectDetectorVideoCanvas: HTMLCanvasElement;
    /** mediaPipeUtils/ 에서 씀 */
    objectDetectorVideoCanvasCtx: CanvasRenderingContext2D;
    /** mediaPipeUtils/ 에서 씀 */
    objectDetectorCanvasOverlay: PIXI.Sprite | createjs.Bitmap;
    /** mediaPipeUtils/ 에서 씀 */
    objectDetectorOffscreenCanvas: OffscreenCanvas;
    /** mediaPipeUtils/ 에서 씀 */
    objectDetectorWorker: Worker;
    /** mediaPipeUtils/ 에서 씀 */
    alreadyInitObjectDetectorOffscreenCanvas: boolean = false;
    /** mediaPipeUtils/ 에서 씀 */
    prevObjectDetectorResult?: ObjectDetectorResult;
    /** mediaPipeUtils/ 에서 씀 */
    objectDetector: ObjectDetector;

    public totalMotions: MotionElement = { total: 0, direction: { x: 0, y: 0 } };
    public motions: Pixel[][] = [...Array(Math.ceil(this.STAGE_HEIGHT / this.SAMPLE_SIZE))].map(
        (e) => Array(this.STAGE_WIDTH / this.SAMPLE_SIZE)
    );
    // webpack 5 가 워커를 별도 파일로 만들고, 실행 중에 정한 __webpack_public_path__ 에서 불러온다.
    // 브라우저는 페이지와 출처가 같은 워커 파일만 열므로 dist 는 페이지와 같은 출처에 있어야 한다.
    public motionWorker: Worker = new Worker(
        /* webpackChunkName: "newmotion-worker" */ new URL(
            './workers/newmotion.worker.ts',
            import.meta.url
        )
    );

    constructor() {
        const uaResult = parser.getResult();
        if (uaResult.browser.name === 'Safari' || uaResult.os.name === 'iOS') {
            this.canWorker = false;
        }
    }

    get isRunning() {
        return Boolean(this.video.srcObject);
    }

    get allCanvases(): PIXI.Sprite[] | createjs.Bitmap[] {
        return [
            this.canvasVideo,
            this.gestureRecognizerCanvasOverlay,
            this.poseLandmarkerCanvasOverlay,
            this.faceLandmarkerCanvasOverlay,
            this.objectDetectorCanvasOverlay,
        ] as PIXI.Sprite[] | createjs.Bitmap[];
    }

    get overlayCanvases(): PIXI.Sprite[] | createjs.Bitmap[] {
        return [
            this.gestureRecognizerCanvasOverlay,
            this.poseLandmarkerCanvasOverlay,
            this.faceLandmarkerCanvasOverlay,
            this.objectDetectorCanvasOverlay,
        ] as PIXI.Sprite[] | createjs.Bitmap[];
    }

    changeCanWorker(canWorker: boolean) {
        this.canWorker = canWorker;
    }

    async initialize() {
        if (this.isInitialized) {
            return;
        }
        await this.checkPermission();
        const inputList = await getInputList();
        this.videoInputList = inputList
            .filter((input) => input.kind === 'videoinput' && input.deviceId)
            .map((item) => [item.label, item.deviceId]);

        await this.compatabilityChecker();
        this.motionCanvas = document.createElement('canvas');
        this.motionCanvas.width = this.VIDEO_WIDTH;
        this.motionCanvas.height = this.VIDEO_HEIGHT;
        const video = document.createElement('video');
        video.id = 'webCamElement';
        video.autoplay = true;
        video.width = this.VIDEO_WIDTH;
        video.height = this.VIDEO_HEIGHT;
        this.canvasVideo = GEHelper.getVideoElement(video);
        GEHelper.hFlipVideoElement(this.allCanvases as PIXI.Sprite[] | createjs.Bitmap[]);
        this.video = video;
        Entry.addEventListener('beforeStop', this.reset.bind(this));
        this.isInitialized = true;
        this.initMotionWorkerEvent();
    }

    sleep(ms?: number) {
        return new Promise((resolve) => {
            if (ms) {
                setTimeout(resolve, ms);
            } else {
                requestAnimationFrame(resolve);
            }
        });
    }

    initMotionWorkerEvent() {
        this.motionWorker.onmessage = ({ data }) => {
            if (data.action === 'init_complete') {
                this.motionDetect();
            } else if (data.action === 'next_detect_motion') {
                this.totalMotions = data.result;
                setTimeout(this.motionDetect.bind(this), 100);
            }
        };
    }

    cameraOnOff(mode: String) {
        if (mode === 'on') {
            this.turnOnWebcam();
        } else {
            this.turnOffWebcam();
        }
    }

    async changeSource(target: number) {
        const inputSource = this.videoInputList[target];
        if (!inputSource) {
            return;
        }
        this.sourceTarget = target;
        try {
            this.stream = await this.getVideoStream(inputSource[1]);
            this.video.srcObject = this.stream;
            this.video.width = this.VIDEO_WIDTH;
            this.video.height = this.VIDEO_HEIGHT;
            this.video.style.transform = 'scaleX(-1)';
        } catch (err) {
            console.log(err);
        }
    }

    setFlipState(state: TFlipState) {
        if (!this.canvasVideo) {
            return;
        }
        this.setForceFlipState(this.flipState, state);
    }

    setForceFlipState(prevState: TFlipState, nextState: TFlipState) {
        const action = flipActions[prevState][nextState];
        if (action) {
            action(this.allCanvases);
        }
        this.flipState = nextState;
    }

    initFlipStateCanvas(canvas: PIXI.Sprite | createjs.Bitmap) {
        if (this.flipState === 0) {
            GEHelper.hFlipVideoElement(canvas);
        } else if (this.flipState === 2) {
            GEHelper.vFlipVideoElement(canvas);
            GEHelper.hFlipVideoElement(canvas);
        } else if (this.flipState === 3) {
            GEHelper.vFlipVideoElement(canvas);
        }
    }

    setOpacityCamera(opacity: number) {
        GEHelper.setVideoAlpha(this.canvasVideo, opacity);
    }

    turnOffWebcam() {
        if (this.video.srcObject) {
            const stream: MediaStream = this.video.srcObject as MediaStream;
            stream.getTracks().forEach((track) => {
                track.stop();
            });
            window.requestAnimationFrame(() => {
                this.video.srcObject = null;
                this.stream = undefined;
            });
        }

        GEHelper.turnOffWebcam(this.canvasVideo);
        this.overlayCanvases.forEach((canvas: PIXI.Sprite | createjs.Bitmap) => {
            if (canvas) {
                GEHelper.turnOffOverlay(canvas);
            }
        });
        this.setForceFlipState(this.flipState, 0);
    }

    async getVideoStream(source: string) {
        const isMobile = typeof window.orientation !== 'undefined';
        const isPortrait = isMobile && window.screen.orientation.type.includes('portrait');
        const width = isPortrait ? this.VIDEO_HEIGHT : this.VIDEO_WIDTH;
        const height = isPortrait ? this.VIDEO_WIDTH : this.VIDEO_HEIGHT;
        return await navigator.mediaDevices.getUserMedia({
            video: {
                deviceId: { exact: source },
                width,
                height,
            },
        });
    }

    registerRotateEvent = () => {
        const isMobile = typeof window.orientation !== 'undefined';
        const reloadVideo = async () => {
            if (this.video.srcObject) {
                const stream: MediaStream = this.video.srcObject as MediaStream;
                stream.getTracks().forEach((track) => {
                    track.stop();
                });
            }

            const target = this.sourceTarget || 0;
            const stream = await this.getVideoStream(this.videoInputList[target][1]);
            this.video.srcObject = stream;
            this.stream = stream;
        };
        if (isMobile && !window.screen.orientation.onchange) {
            window.screen.orientation.onchange = reloadVideo;
        }
    };

    async turnOnWebcam() {
        let stream;
        try {
            const target = this.sourceTarget || 0;
            stream = await this.getVideoStream(this.videoInputList[target][1]);
        } catch (err) {
            throw new Entry.Utils.IncompatibleError('IncompatibleError', [
                Lang.Workspace.check_webcam_error,
            ]);
        }
        this.video.srcObject = stream;
        this.stream = stream;
        try {
            await this.video.play();
            this.registerRotateEvent();
        } catch {
            // 재생 직후 카메라를 끄면 play() 가 AbortError 로 거부된다. 이어서 진행한다.
        }
        GEHelper.drawVideoElement(this.canvasVideo);
        this.overlayCanvases.forEach((canvas: PIXI.Sprite | createjs.Bitmap) => {
            if (canvas) {
                GEHelper.drawOverlayElement(canvas);
            }
        });
        this.motionWorker.postMessage({
            action: 'init',
            width: this.VIDEO_WIDTH,
            height: this.VIDEO_HEIGHT,
        });
    }

    async checkPermission() {
        if (navigator.permissions) {
            const permission = await navigator.permissions.query({
                // TS 4.9 의 PermissionName 에는 'camera' 가 없지만 크롬 등에서 지원한다.
                name: 'camera' as PermissionName,
            });
            if (permission.state !== 'granted') {
                await navigator.mediaDevices.getUserMedia({ video: true });
            }
        } else {
            await navigator.mediaDevices.getUserMedia({ video: true });
        }
    }

    async compatabilityChecker() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Entry.Utils.IncompatibleError('IncompatibleError', [
                Lang.Workspace.check_browser_error_video,
            ]);
        }
        if (!this.stream && this.videoInputList.length == 0) {
            throw new Entry.Utils.IncompatibleError('IncompatibleError', [
                Lang.Workspace.check_webcam_error,
            ]);
        }
    }

    isFlipState(type: string) {
        if (type === 'horizontal') {
            return this.flipState === flipState.BOTH || this.flipState === flipState.HORIZONTAL;
        } else if (type === 'vertical') {
            return this.flipState === flipState.BOTH || this.flipState === flipState.VERTICAL;
        }
    }

    motionDetect(sprite?: any): Promise<MotionElement | undefined> {
        return new Promise(async (resolve, reject) => {
            try {
                if (!this.motionCanvas || !this.isRunning) {
                    resolve(undefined);
                    return;
                }
                if (this.video.readyState < 2) {
                    await this.sleep();
                    resolve(this.motionDetect(sprite));
                    return;
                }

                const id = Entry.generateHash();
                if (sprite) {
                    const returnMessage = ({ data }: MessageEvent) => {
                        if (data.action === 'sprite_return' && data.id === id) {
                            this.motionWorker.removeEventListener('message', returnMessage);
                            resolve(data.result);
                        }
                    };
                    this.motionWorker.addEventListener('message', returnMessage);
                }
                const { STAGE_WIDTH: width, STAGE_HEIGHT: height, SAMPLE_SIZE: sampleSize } = this;
                const [minX, maxX] = [0, width];
                const [minY, maxY] = [0, height];
                const imageBitmap = await createImageBitmap(this.video);
                this.motionWorker.postMessage({
                    sprite: sprite && {
                        x: sprite.x,
                        y: sprite.y,
                        width: sprite.width,
                        height: sprite.height,
                        scaleX: sprite.scaleX,
                        scaleY: sprite.scaleY,
                    },
                    action: 'motion',
                    range: {
                        minX,
                        maxX,
                        minY,
                        maxY,
                    },
                    imageBitmap,
                    flipState: this.flipState,
                    id,
                });

                if (!sprite) {
                    resolve(undefined);
                }
            } catch (e) {
                console.error(e);
                reject(e);
            }
        });
    }

    getYX(a: number) {
        return Math.max(1, Math.min(10, 10 * (1 - (a - -0.15) / 0.25) + (1 - (0.1 - a) / 0.25)));
    }

    contextFlip = (context: CanvasRenderingContext2D, axis: { x: number; y: number }) => {
        if (this.flipState === 0) {
            context.scale(-1, 1);
            return {
                x: -axis.x * 640,
                y: axis.y * 360 - 20,
            };
        } else if (this.flipState === 1) {
            context.scale(1, 1);
            return {
                x: axis.x * 640,
                y: axis.y * 360 - 20,
            };
        } else if (this.flipState === 2) {
            context.scale(-1, -1);
            return {
                x: -axis.x * 640,
                y: -axis.y * 360 + 20,
            };
        } else {
            // flipState === 3
            context.scale(1, -1);
            return {
                x: axis.x * 640,
                y: -axis.y * 360 + 20,
            };
        }
    };

    reset() {
        if (this.isInitGestureRecognition) {
            this.changeDrawDetectedHand(false);
            this.stopHandGestureRecognition();
            this.prevGestureRecognizerResult = undefined;
        }
        if (this.isInitPoseLandmarker) {
            this.changeDrawDetectedPoseLandmarker(false);
            this.stopPoseLandmarker();
            this.prevPoseLandmarkerResult = undefined;
        }
        if (this.isInitFaceLandmarker) {
            this.changeDrawDetectedFaceLandmarker(false);
            this.stopFaceLandmarker();
            this.prevFaceLandmarkerResult = undefined;
        }
        if (this.isInitObjectDetector) {
            this.changeDrawDetectedObjectDetector(false);
            this.stopObjectDetector();
            this.prevObjectDetectorResult = undefined;
        }
        GEHelper.setVideoAlpha(this.canvasVideo, 50);
        this.turnOffWebcam();
    }

    destroy() {
        this.isInitialized = false;
    }
}

// 인식기 워커, 인식 시작·멈춤, 메인 스레드 인식, 결과 꺼내기 메서드는 mediaPipeUtils/ 에 나눠 두었다.
// 클래스 메서드처럼 열거되지 않게 붙인다.
[workers, detectors, predict, results].forEach((methods) => {
    Object.entries(Object.getOwnPropertyDescriptors(methods)).forEach(([name, descriptor]) => {
        Object.defineProperty(MediaPipeUtils.prototype, name, {
            ...descriptor,
            enumerable: false,
        });
    });
});

export type { MediaPipeUtils };
export default singleInstance(MediaPipeUtils);
