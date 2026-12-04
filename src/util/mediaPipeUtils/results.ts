// 인식 결과에서 좌표, 성별, 나이, 감정, 손 모양 등을 꺼내는 메서드.
// mediaPipeUtils.ts 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import _get from 'lodash/get';
import type { MediaPipeUtils } from '../mediaPipeUtils';

const results = {
    getFlipDirectionToSign(this: MediaPipeUtils) {
        if (this.flipState === 0) {
            return {
                x: 1,
                y: 1,
            };
        } else if (this.flipState === 1) {
            return {
                x: -1,
                y: 1,
            };
        } else if (this.flipState === 2) {
            return {
                x: 1,
                y: -1,
            };
        } else {
            // flipState === 3
            return {
                x: -1,
                y: -1,
            };
        }
    },

    getHandPointAxis(this: MediaPipeUtils, hand: number, handPoint: number) {
        if (!this.prevGestureRecognizerResult) {
            return;
        }
        const { landmarks } = this.prevGestureRecognizerResult;
        if (!landmarks.length) {
            return;
        }
        const landmark = landmarks[hand];
        const pointAxis = landmark[handPoint];
        const sign = this.getFlipDirectionToSign();
        return {
            x: (-pointAxis.x * this.STAGE_WIDTH + this.STAGE_WIDTH / 2) * sign.x,
            y: (-pointAxis.y * this.STAGE_HEIGHT + this.STAGE_HEIGHT / 2) * sign.y,
            z: pointAxis.z,
        };
    },

    getPosePointAxis(this: MediaPipeUtils, pose: number, posePoint: number) {
        if (!this.prevPoseLandmarkerResult) {
            return;
        }
        const { landmarks } = this.prevPoseLandmarkerResult;
        if (!landmarks.length) {
            return;
        }
        const landmark = landmarks[pose];
        const pointAxis = landmark[posePoint];
        const sign = this.getFlipDirectionToSign();
        return {
            x: (-pointAxis.x * this.STAGE_WIDTH + this.STAGE_WIDTH / 2) * sign.x,
            y: (-pointAxis.y * this.STAGE_HEIGHT + this.STAGE_HEIGHT / 2) * sign.y,
            z: pointAxis.z,
        };
    },

    getFacePointAxis(this: MediaPipeUtils, faceNum: number, facePoint: number) {
        if (!this.prevFaceLandmarkerResult) {
            return;
        }
        const { face = [] } = this.prevFaceLandmarkerResult;
        if (!face.length) {
            return;
        }
        const meshRaw = _get(face, `${faceNum}.meshRaw`);
        if (!meshRaw) {
            return;
        }
        const pointAxis = meshRaw[facePoint];
        const sign = this.getFlipDirectionToSign();
        return {
            x: (-pointAxis[0] * this.STAGE_WIDTH + this.STAGE_WIDTH / 2) * sign.x,
            y: (-pointAxis[1] * this.STAGE_HEIGHT + this.STAGE_HEIGHT / 2) * sign.y,
            z: pointAxis[2],
        };
    },

    getFaceGender(this: MediaPipeUtils, faceNum: number) {
        if (!this.prevFaceLandmarkerResult) {
            return;
        }
        const { face = [] } = this.prevFaceLandmarkerResult;
        if (!face.length) {
            return;
        }
        return _get(face, `${faceNum}.gender`);
    },

    getFaceAge(this: MediaPipeUtils, faceNum: number) {
        if (!this.prevFaceLandmarkerResult) {
            return;
        }
        const { face = [] } = this.prevFaceLandmarkerResult;
        if (!face.length) {
            return;
        }
        return Math.round(_get(face, `${faceNum}.age`, 0));
    },

    getFaceEmotion(this: MediaPipeUtils, faceNum: number) {
        if (!this.prevFaceLandmarkerResult) {
            return;
        }
        const { face = [] } = this.prevFaceLandmarkerResult;
        if (!face.length) {
            return;
        }
        return _get(face, `${faceNum}.emotion.0.emotion`);
    },

    getObjectPointAxis(this: MediaPipeUtils, face: number, facePoint: number) {
        if (!this.prevObjectDetectorResult) {
            return;
        }
        const { detections } = this.prevObjectDetectorResult;
        if (!detections.length) {
            return;
        }
        const detect = detections[face];
        return detect.boundingBox;
    },

    getHandedness(this: MediaPipeUtils, hand: number) {
        if (!this.prevGestureRecognizerResult) {
            return;
        }
        const { handednesses } = this.prevGestureRecognizerResult;
        if (!handednesses.length) {
            return;
        }
        return handednesses[hand][0];
    },

    getGesture(this: MediaPipeUtils, hand: number) {
        if (!this.prevGestureRecognizerResult) {
            return;
        }
        const { gestures } = this.prevGestureRecognizerResult;
        if (!gestures.length) {
            return;
        }
        return gestures[hand][0];
    },
};

export default results;
