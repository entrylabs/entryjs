// Container 의 블록 드롭다운 메뉴 목록을 만드는 메서드.
// container.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import DataTable from '../DataTable';
import { getInputList } from '@entrylabs/legacy-video';
import EntryFunc from '../function';

const dropdown = {
    /**
     * generate list for dropdown dynamic
     * obj param for renderview.changeCode
     * @param {string} menuName
     * @param {string} obj
     */
    async getDropdownList(menuName, obj) {
        let result = [];
        switch (menuName) {
            case 'sprites':
                result = this.getCurrentObjects().map(({ name, id }) => [name, id]);
                break;
            case 'allSprites':
                result = this.getAllObjects().map(({ name, id, scene = {} }) => {
                    const { name: sceneName } = scene;
                    return [`${sceneName} - ${name}`, id];
                });
                break;
            case 'spritesWithMouse':
                result = this.getCurrentObjects().map(({ name, id }) => [name, id]);
                result.push([Lang.Blocks.mouse_pointer, 'mouse']);
                break;
            case 'spritesWithSelf':
                result = this.getCurrentObjects().map(({ name, id }) => [name, id]);
                result.push([Lang.Blocks.self, 'self']);
                break;
            case 'textBoxWithSelf': {
                result = [
                    ...this.getCurrentObjects().reduce((acc, { objectType, name, id }) => {
                        if (objectType === 'textBox') {
                            acc.push([name, id]);
                        }
                        return acc;
                    }, result),
                    [Lang.Blocks.self, 'self'],
                ];
                break;
            }
            case 'collision':
                result = [
                    [Lang.Blocks.mouse_pointer, 'mouse'],
                    ...this.getCurrentObjects().map(({ name, id }) => [name, id]),
                    [Lang.Blocks.wall, 'wall'],
                    [Lang.Blocks.wall_up, 'wall_up'],
                    [Lang.Blocks.wall_down, 'wall_down'],
                    [Lang.Blocks.wall_right, 'wall_right'],
                    [Lang.Blocks.wall_left, 'wall_left'],
                ];
                break;
            case 'pictures': {
                const object = Entry.playground.object || obj;
                if (!object) {
                    break;
                }
                result = (object.pictures || []).map(({ name, id }) => [name, id]);
                break;
            }
            case 'messages':
                result = Entry.variableContainer.messages_.map(({ name, id }) => [name, id]);
                break;
            case 'variables': {
                const object = Entry.playground.object || obj;
                if (!object) {
                    break;
                }
                Entry.variableContainer.variables_.forEach((variable) => {
                    if (
                        variable.object_ &&
                        object &&
                        (variable.object_ != object.id || EntryFunc.isEdit)
                    ) {
                        return;
                    }
                    result.push([variable.getName(), variable.getId()]);
                });
                if (!result || result.length === 0) {
                    // result.push([Lang.Blocks.VARIABLE_variable, 'null']);
                    result = [];
                }
                break;
            }
            case 'lists': {
                const object = Entry.playground.object || obj;
                if (!object) {
                    break;
                }
                Entry.variableContainer.lists_.forEach((list) => {
                    if (list.object_ && object && (list.object_ != object.id || EntryFunc.isEdit)) {
                        return;
                    }
                    result.push([list.getName(), list.getId()]);
                });

                if (!result || result.length === 0) {
                    // result.push([Lang.Blocks.VARIABLE_list, 'null']);
                    result = [];
                }
                break;
            }
            case 'tables': {
                const { tables } = DataTable;
                if (tables) {
                    result = tables.map((table) => [table.name, table.id]);
                }
                break;
            }
            case 'scenes':
                result = Entry.scene.getScenes().map(({ name, id }) => [name, id]);
                break;
            case 'sounds': {
                const object = Entry.playground.object || obj;
                if (!object) {
                    break;
                }
                result = (object.sounds || []).map(({ name, id }) => [name, id]);
                break;
            }
            case 'clone':
                result = [
                    [Lang.Blocks.oneself, 'self'],
                    ...this.getCurrentObjects().map(({ name, id }) => [name, id]),
                ];
                break;
            case 'objectSequence':
                for (let i = 0; i < this.getCurrentObjects().length; i++) {
                    result.push([(i + 1).toString(), i.toString()]);
                }
                break;
            case 'fonts':
                result = EntryStatic.fonts
                    .filter((x) => x.visible)
                    .map((font) => [font.name, font.family]);
                break;
            case 'connectedCameras': {
                const inputList = await getInputList();
                result = [].concat(
                    inputList
                        .filter((input) => input.kind === 'videoinput')
                        .map((item, index) => [
                            item.label || `Unspecified Device-${index + 1}`,
                            index,
                        ])
                );
                break;
            }
            case 'blockCount':
                result = [
                    [Lang.Blocks.this_project, 'all'],
                    [Lang.Blocks.this_object, 'self'],
                    ...this.getCurrentObjects().map(({ name, id }) => [name, `object-${id}`]),
                    ...Entry.scene.getScenes().map(({ name, id }) => [name, `scene-${id}`]),
                ];
        }
        if (!result.length) {
            result = [[Lang.Blocks.no_target, 'null']];
        }
        return result;
    },
};

export default dropdown;
