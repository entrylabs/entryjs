/**
 * Container 의 오브젝트 추가·삭제·선택, 드롭다운 목록, 장면별 순회·실행 상태, 모양·소리,
 * 대답·음성 인식 값 메서드
 *
 * 이 메서드들은 container/ 의 objects.js, dropdown.js, scene.js, assets.js, answer.js 에
 * 나뉘어 있고 container.js 가 prototype 에 붙인다. 클래스 안에 있을 때와 같은 속성으로
 * 붙는지, 붙인 뒤에도 파일을 넘나들며 this 로 서로를 부르는지 확인한다.
 */

jest.mock('../../src/graphicEngine/GEHelper', () => ({ GEHelper: {} }));
jest.mock('../../src/class/DataTable', () => ({ tables: [] }));
jest.mock('../../src/class/function', () => ({ isEdit: false }));
jest.mock('@entrylabs/legacy-video', () => ({ getInputList: jest.fn() }), { virtual: true });
jest.mock('@entrylabs/tool', () => ({ Draggable: jest.fn() }), { virtual: true });

global._ = require('lodash');
global.Entry = {
    addEventListener: jest.fn(),
    assert: jest.fn(),
    EntryObject: class EntryObject {},
};
require('../../src/class/container');

const movedMethods = [
    'setObjects',
    'setPicture',
    'selectPicture',
    'selectSound',
    'addObject',
    'addObjectFunc',
    'renderObject',
    'addExtension',
    'removeExtension',
    'addCloneObject',
    'removeObject',
    'selectObject',
    'getAllObjects',
    'getObject',
    'getEntity',
    'getVariable',
    'moveElement',
    'getDropdownList',
    'clearRunningState',
    'clearRunningStateOnScene',
    'mapObject',
    'mapObjectOnScene',
    'mapEntity',
    'mapEntityOnScene',
    'mapEntityIncludeClone',
    'mapEntityIncludeCloneOnScene',
    'getCachedPicture',
    'cachePicture',
    'unCachePictures',
    'takeSequenceSnapshot',
    'loadSequenceSnapshot',
    'getInputValue',
    'getSttValue',
    'setInputValue',
    'setSttValue',
    'enableSttValue',
    'resetSceneDuringRun',
    'setCopiedObject',
    'updateObjectsOrder',
    'getSceneObjects',
    'setCurrentObjects',
    'getCurrentObjects',
    'showProjectAnswer',
    'showSttAnswer',
    'hideProjectAnswer',
    'hideSttAnswer',
    'selectNeighborObject',
    'getObjectIndex',
    'isSceneObjectsExist',
    'adjustClonedValues',
    'setSound',
];

const sceneA = { id: 'sceneA' };
const sceneB = { id: 'sceneB' };

function createContainer(objects) {
    const container = new Entry.Container();
    container.objects_ = objects;
    return container;
}

beforeEach(() => {
    Entry.playground = { hidePictureCurtain: jest.fn(), showPictureCurtain: jest.fn() };
    Entry.scene = { selectedScene: sceneA };
});

describe('prototype 에 붙는 방식', () => {
    test.each(movedMethods)('%s 는 클래스 메서드와 같은 속성으로 붙는다', (name) => {
        const descriptor = Object.getOwnPropertyDescriptor(Entry.Container.prototype, name);

        expect(typeof descriptor.value).toBe('function');
        expect(descriptor.enumerable).toBe(false);
        expect(descriptor.writable).toBe(true);
        expect(descriptor.configurable).toBe(true);
    });

    test('getDropdownList 는 원래처럼 async 함수다', () => {
        const { getDropdownList } = Entry.Container.prototype;

        expect(getDropdownList.constructor.name).toBe('AsyncFunction');
    });
});

describe('오브젝트 찾기와 장면별 순회', () => {
    const first = { id: 'a', scene: sceneA, entity: 'entityA' };
    const second = { id: 'b', scene: sceneB, entity: 'entityB' };
    const third = { id: 'c', scene: sceneA, entity: 'entityC' };

    test('id 로 오브젝트와 엔티티, 순서를 찾는다', () => {
        const container = createContainer([first, second, third]);

        expect(container.getObject('b')).toBe(second);
        expect(container.getEntity('c')).toBe('entityC');
        expect(container.getObjectIndex('c')).toBe(2);
    });

    test('선택된 장면의 오브젝트만 현재 오브젝트로 모으고 그림 가림막을 숨긴다', () => {
        const container = createContainer([first, second, third]);

        expect(container.getCurrentObjects()).toEqual([first, third]);
        expect(container.isSceneObjectsExist()).toBe(true);
        expect(Entry.playground.hidePictureCurtain).toHaveBeenCalled();
    });

    test('현재 장면을 순회할 때 확장 오브젝트를 먼저 돈다', () => {
        const container = createContainer([first, second, third]);
        container._extensionObjects = [{ id: 'ext' }];

        expect(container.mapObjectOnScene(({ id }) => id)).toEqual(['ext', 'a', 'c']);
        expect(container.mapEntity((entity) => entity)).toEqual(['entityA', 'entityB', 'entityC']);
    });
});

describe('모양 캐시와 대답 값', () => {
    test('모양 이미지를 캐시에 넣고 꺼낸다', () => {
        const container = createContainer([]);
        const image = {};

        container.cachePicture('picture', image);

        expect(container.getCachedPicture('picture')).toBe(image);
    });

    test('대답이 이미 끝났으면 새 값을 넣지 않는다', () => {
        const container = createContainer([]);
        container.inputValue = { complete: true, setValue: jest.fn(), getValue: () => '처음' };

        container.setInputValue('다음');

        expect(container.inputValue.setValue).not.toHaveBeenCalled();
        expect(container.getInputValue()).toBe('처음');
    });
});
