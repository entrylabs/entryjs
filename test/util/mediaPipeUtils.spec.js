/**
 * MediaPipeUtils 의 인식 결과 꺼내기·결과 그리기 설정 메서드
 *
 * 이 메서드들은 mediaPipeUtils/ 의 results.ts, detectors.ts 에 나뉘어 있고
 * mediaPipeUtils.ts 가 prototype 에 붙인다.
 *
 * mediaPipeUtils.ts 는 워커 경로에 import.meta.url 을 써서 jest 에서 불러올 수 없으므로
 * 메서드 객체를 직접 불러 this 로 쓸 객체에 섞어 확인한다.
 */

jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));

const { default: results } = require('../../src/util/mediaPipeUtils/results');
const { default: detectors } = require('../../src/util/mediaPipeUtils/detectors');

function createUtils(props) {
    return Object.assign(Object.create({ ...results, ...detectors }), {
        STAGE_WIDTH: 480,
        STAGE_HEIGHT: 260,
        flipState: 0,
        ...props,
    });
}

describe('인식 결과 꺼내기', () => {
    test.each([
        [0, { x: 1, y: 1 }],
        [1, { x: -1, y: 1 }],
        [2, { x: 1, y: -1 }],
        [3, { x: -1, y: -1 }],
    ])('반전 상태 %i 의 좌표 부호는 %o 다', (flipState, sign) => {
        expect(createUtils({ flipState }).getFlipDirectionToSign()).toEqual(sign);
    });

    test('손 좌표를 무대 좌표로 바꾸고 좌우 반전이면 x 부호를 바꾼다', () => {
        const prevGestureRecognizerResult = {
            landmarks: [[{ x: 0, y: 1, z: 0.5 }]],
            handednesses: [[{ categoryName: 'Left' }]],
            gestures: [[{ categoryName: 'Victory' }]],
        };
        const utils = createUtils({ prevGestureRecognizerResult });

        expect(utils.getHandPointAxis(0, 0)).toEqual({ x: 240, y: -130, z: 0.5 });
        expect(utils.getHandedness(0)).toEqual({ categoryName: 'Left' });
        expect(utils.getGesture(0)).toEqual({ categoryName: 'Victory' });

        utils.flipState = 1;
        expect(utils.getHandPointAxis(0, 0)).toEqual({ x: -240, y: -130, z: 0.5 });
    });

    test('인식 결과가 없으면 아무것도 돌려주지 않는다', () => {
        const utils = createUtils({});

        expect(utils.getHandPointAxis(0, 0)).toBeUndefined();
        expect(utils.getFaceAge(0)).toBeUndefined();
        expect(utils.getObjectPointAxis(0, 0)).toBeUndefined();
    });

    test('얼굴 결과에서 나이는 반올림하고 성별과 첫 번째 감정을 꺼낸다', () => {
        const prevFaceLandmarkerResult = {
            face: [{ age: 17.6, gender: 'female', emotion: [{ emotion: 'happy' }] }],
        };
        const utils = createUtils({ prevFaceLandmarkerResult });

        expect(utils.getFaceAge(0)).toBe(18);
        expect(utils.getFaceGender(0)).toBe('female');
        expect(utils.getFaceEmotion(0)).toBe('happy');
        expect(utils.getFacePointAxis(0, 0)).toBeUndefined();
    });
});

describe('결과 그리기 설정', () => {
    test('워커를 쓸 수 있으면 바뀐 그리기 설정을 워커에 보낸다', () => {
        const gestureRecognizerWorker = { postMessage: jest.fn() };
        const utils = createUtils({ canWorker: true, gestureRecognizerWorker });

        utils.changeDrawDetectedHand(true);

        expect(utils.isDrawDetectedHand).toBe(true);
        expect(gestureRecognizerWorker.postMessage).toHaveBeenCalledWith({
            action: 'gesture_recognizer_change_option',
            option: { isDrawDetectedHand: true },
        });
    });

    test('워커를 쓸 수 없으면 설정만 바꾼다', () => {
        const gestureRecognizerWorker = { postMessage: jest.fn() };
        const utils = createUtils({ canWorker: false, gestureRecognizerWorker });

        utils.changeDrawDetectedHand(false);

        expect(utils.isDrawDetectedHand).toBe(false);
        expect(gestureRecognizerWorker.postMessage).not.toHaveBeenCalled();
    });
});
