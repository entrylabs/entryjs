'use strict';

// block_entry.js 의 getBlocks 가 정의하던 블록 중 EBS(ebs_)·AI 미로(ai_) 블록.
// 블록 이름 순서가 Entry.block 의 키 순서가 되므로 block_entry.js 가 불러오는 순서를 바꾸지 않는다.

module.exports = {
    getBlocks() {
        return {
            //region basic 기본
            ebs_if: {
                parent: '_if',
                def: {
                    type: '_if',
                    params: [
                        {
                            type: 'reach_something',
                            params: [null, 'wall'],
                        },
                    ],
                },
                syntax: { js: [], py: [] },
            },
            ebs_if2: {
                parent: '_if',
                def: {
                    type: '_if',
                    params: [
                        {
                            type: 'reach_something',
                            params: [null, 'cwz5'],
                        },
                    ],
                },
                syntax: { js: [], py: [] },
            },
            ai_move_right: {
                skeleton: 'basic',
                mode: 'maze',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                syntax: ['Scope', 'move'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/moveStep.png',
                        size: 24,
                    },
                ],
                func(entity, script) {
                    if (!script.isStart) {
                        script.isStart = true;
                        script.isAction = true;
                        Ntry.dispatchEvent('gridChange', () => {
                            script.isAction = false;
                        });
                        const spaceShipComp = Ntry.entityManager.getComponent(
                            entity.id,
                            Ntry.STATIC.SPACE_SHIP
                        );
                        spaceShipComp.direction = Ntry.STATIC.EAST;
                        const gridComp = Ntry.entityManager.getComponent(
                            entity.id,
                            Ntry.STATIC.GRID
                        );
                        Ntry.entityManager.addComponent(entity.id, {
                            type: Ntry.STATIC.ANIMATE,
                            animateType: Ntry.STATIC.ROTATE_TO,
                            animateValue: 0,
                        });
                        gridComp.x++;
                        return Entry.STATIC.BREAK;
                    } else if (script.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete script.isAction;
                        delete script.isStart;
                    }
                },
            },
            ai_move_up: {
                skeleton: 'basic',
                mode: 'maze',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                syntax: ['Scope', 'up'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/ai_move_up.png',
                        size: 24,
                    },
                ],
                func(entity, script) {
                    if (!script.isStart) {
                        script.isStart = true;
                        script.isAction = true;
                        Ntry.dispatchEvent('gridChange', () => {
                            script.isAction = false;
                        });
                        const spaceShipComp = Ntry.entityManager.getComponent(
                            entity.id,
                            Ntry.STATIC.SPACE_SHIP
                        );
                        spaceShipComp.direction = Ntry.STATIC.NORTH;
                        const gridComp = Ntry.entityManager.getComponent(
                            entity.id,
                            Ntry.STATIC.GRID
                        );
                        Ntry.entityManager.addComponent(entity.id, {
                            type: Ntry.STATIC.ANIMATE,
                            animateType: Ntry.STATIC.ROTATE_TO,
                            animateValue: -45,
                        });
                        gridComp.x++;
                        gridComp.y--;
                        return script;
                    } else if (script.isAction) {
                        return script;
                    } else {
                        delete script.isAction;
                        delete script.isStart;
                        return script.callReturn();
                    }
                },
            },
            ai_move_down: {
                skeleton: 'basic',
                mode: 'maze',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                syntax: ['Scope', 'down'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/ai_move_down.png',
                        size: 24,
                    },
                ],
                func(entity, script) {
                    if (!script.isStart) {
                        script.isStart = true;
                        script.isAction = true;
                        Ntry.dispatchEvent('gridChange', () => {
                            script.isAction = false;
                        });
                        const spaceShipComp = Ntry.entityManager.getComponent(
                            entity.id,
                            Ntry.STATIC.SPACE_SHIP
                        );
                        spaceShipComp.direction = Ntry.STATIC.SOUTH;
                        const gridComp = Ntry.entityManager.getComponent(
                            entity.id,
                            Ntry.STATIC.GRID
                        );
                        Ntry.entityManager.addComponent(entity.id, {
                            type: Ntry.STATIC.ANIMATE,
                            animateType: Ntry.STATIC.ROTATE_TO,
                            animateValue: 45,
                        });
                        gridComp.x++;
                        gridComp.y++;
                        return script;
                    } else if (script.isAction) {
                        return script;
                    } else {
                        delete script.isAction;
                        delete script.isStart;
                        return script.callReturn();
                    }
                },
            },
            ai_repeat_until_reach: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicWhile', 'true'],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
                func() {
                    const statement = this.block.statements[0];
                    if (statement.getBlocks().length === 0) {
                        return;
                    }

                    return this.executor.stepInto(statement);
                },
            },
            ai_if_else_1: {
                skeleton: 'basic_double_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', "front == 'stone'"],
                statements: [
                    {
                        accept: 'basic',
                    },
                    {
                        accept: 'basic',
                    },
                ],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/ntry/bitmap/ai/obstacle_1.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                    {
                        type: 'LineBreak',
                    },
                ],
                func(entity, script) {
                    if (script.isLooped) {
                        delete script.isLooped;
                        return script.callReturn();
                    }
                    const radar = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.RADAR);

                    const statements = this.block.statements;
                    let index = 1;
                    script.isLooped = true;
                    if (radar.center.type == Ntry.STATIC.AI_METEO && radar.center.distance == 1) {
                        index = 0;
                    }
                    this.executor.stepInto(statements[index]);
                    return Entry.STATIC.BREAK;
                },
            },
            ai_boolean_distance: {
                skeleton: 'basic_boolean_field',
                mode: 'maze',
                color: '#2fc9f0',
                fontColor: EntryStatic.colorSet.common.WHITE,
                syntax: ['Scope', 'radar_%1 %2 %3#'],
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Menus.ai_above, 'UP'],
                            [Lang.Menus.ai_front, 'RIGHT'],
                            [Lang.Menus.ai_under, 'DOWN'],
                        ],
                        value: 'RIGHT',
                        fontSize: 11,
                    },
                    {
                        type: 'Dropdown',
                        options: [
                            ['>', 'BIGGER'],
                            ['>=', 'BIGGER_EQUAL'],
                            ['=', 'EQUAL'],
                            ['<', 'SMALLER'],
                            ['<=', 'SMALLER_EQUAL'],
                        ],
                        value: 'BIGGER',
                        fontSize: 11,
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                ],
                func(entity) {
                    const radar = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.RADAR);

                    const params = this.block.params;

                    const direction = params[0];
                    const operator = params[1];
                    const value = this.getParam(2);

                    let radarValue;
                    switch (direction) {
                        case 'UP':
                            radarValue = radar.left;
                            break;
                        case 'RIGHT':
                            radarValue = radar.center;
                            break;
                        case 'DOWN':
                            radarValue = radar.right;
                            break;
                    }
                    if (radarValue.type == Ntry.STATIC.AI_GOAL) {
                        radarValue = Number.MAX_VALUE;
                    } else {
                        radarValue = radarValue.distance;
                    }

                    switch (operator) {
                        case 'BIGGER':
                            return radarValue > value;
                        case 'BIGGER_EQUAL':
                            return radarValue >= value;
                        case 'EQUAL':
                            return radarValue == value;
                        case 'SMALLER':
                            return radarValue < value;
                        case 'SMALLER_EQUAL':
                            return radarValue <= value;
                    }
                },
            },
            ai_distance_value: {
                skeleton: 'basic_string_field',
                mode: 'maze',
                color: EntryStatic.colorSet.block.lighten.CALC,
                syntax: ['Scope', 'radar_%1#'],
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Menus.ai_above, 'UP'],
                            [Lang.Menus.ai_front, 'RIGHT'],
                            [Lang.Menus.ai_under, 'DOWN'],
                        ],
                        value: 'RIGHT',
                        fontSize: 11,
                    },
                ],
                func(entity, script) {
                    const radar = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.RADAR);
                    let radarValue = {};
                    switch (this.block.params[0]) {
                        case 'UP':
                            radarValue = radar.left;
                            break;
                        case 'RIGHT':
                            radarValue = radar.center;
                            break;
                        case 'DOWN':
                            radarValue = radar.right;
                            break;
                    }
                    return radarValue.type == Ntry.STATIC.AI_GOAL
                        ? Number.MAX_VALUE
                        : radarValue.distance;
                },
            },
            ai_boolean_object: {
                skeleton: 'basic_boolean_field',
                fontColor: EntryStatic.colorSet.common.WHITE,
                mode: 'maze',
                color: '#2fc9f0',
                syntax: ['Scope', 'object_%1 == %2#'],
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Menus.ai_above, 'UP'],
                            [Lang.Menus.ai_front, 'RIGHT'],
                            [Lang.Menus.ai_under, 'DOWN'],
                        ],
                        value: 'RIGHT',
                        fontSize: 11,
                        arrowColor: EntryStatic.colorSet.arrow.default.HARDWARE,
                    },
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Menus.asteroids, 'OBSTACLE'],
                            [Lang.Menus.wall, 'WALL'],
                            [Lang.Menus.item, 'ITEM'],
                        ],
                        value: 'OBSTACLE',
                        fontSize: 11,
                    },
                ],
                func(entity) {
                    const radar = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.RADAR);

                    const params = this.block.params;

                    let radarValue;
                    switch (params[0]) {
                        case 'UP':
                            radarValue = radar.left.type;
                            break;
                        case 'RIGHT':
                            radarValue = radar.center.type;
                            break;
                        case 'DOWN':
                            radarValue = radar.right.type;
                            break;
                    }
                    switch (params[1]) {
                        case 'OBSTACLE':
                            return radarValue == Ntry.STATIC.AI_METEO;
                        case 'WALL':
                            return radarValue == Ntry.STATIC.AI_WALL;
                        case 'ITEM':
                            return radarValue == Ntry.STATIC.AI_ITEM;
                    }
                },
            },
            ai_use_item: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#EACF11',
                syntax: ['Scope', 'use_item'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/item.png',
                        size: 24,
                    },
                ],
                func(entity, script) {
                    if (!script.isStart) {
                        Ntry.dispatchEvent('triggerWeapon');
                        script.isStart = true;
                        script.isAction = true;
                        Ntry.dispatchEvent('gridChange', () => {
                            script.isAction = false;
                        });
                        const spaceShipComp = Ntry.entityManager.getComponent(
                            entity.id,
                            Ntry.STATIC.SPACE_SHIP
                        );
                        spaceShipComp.direction = Ntry.STATIC.EAST;
                        const gridComp = Ntry.entityManager.getComponent(
                            entity.id,
                            Ntry.STATIC.GRID
                        );
                        Ntry.entityManager.addComponent(entity.id, {
                            type: Ntry.STATIC.ANIMATE,
                            animateType: Ntry.STATIC.ROTATE_TO,
                            animateValue: 0,
                        });
                        gridComp.x++;
                        return script;
                    } else if (script.isAction) {
                        return script;
                    } else {
                        delete script.isAction;
                        delete script.isStart;
                        return script.callReturn();
                    }
                },
            },
            ai_boolean_and: {
                color: '#2fc9f0',
                skeleton: 'basic_boolean_field',
                fontColor: EntryStatic.colorSet.common.WHITE,
                statements: [],
                syntax: ['Scope', '%1 && %3#'],
                params: [
                    {
                        type: 'Block',
                        accept: 'boolean',
                    },
                    {
                        type: 'Text',
                        text: Lang.Blocks.JUDGEMENT_boolean_and,
                        color: EntryStatic.colorSet.common.WHITE,
                    },
                    {
                        type: 'Block',
                        accept: 'boolean',
                    },
                ],
                events: {},
                func() {
                    return this.getParam(0) && this.getParam(2);
                },
            },
            ai_True: {
                color: '#2fc9f0',
                skeleton: 'basic_boolean_field',
                statements: [],
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.JUDGEMENT_true,
                        color: '#3D3D3D',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'True',
                },
                func() {
                    return true;
                },
                isPrimitive: true,
            },
            ai_if_else: {
                color: EntryStatic.colorSet.block.default.FLOW,
                skeleton: 'basic_double_loop',
                statements: [
                    {
                        accept: 'basic',
                    },
                    {
                        accept: 'basic',
                    },
                ],
                params: [
                    {
                        type: 'Block',
                        accept: 'boolean',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/if.png',
                        size: 12,
                    },
                    {
                        type: 'LineBreak',
                    },
                ],
                func(sprite, script) {
                    if (script.isCondition) {
                        delete script.isCondition;
                        return script.callReturn();
                    }
                    const value = this.getParam(0);
                    script.isCondition = true;
                    const statement = this.block.statements[value ? 0 : 1];
                    //no blocks end execute
                    if (statement.getBlocks().length === 0) {
                        return this.executor.end();
                    } else {
                        return this.executor.stepInto(statement);
                    }
                },
                syntax: ['BasicIf', 'true'],
            },
            //endregion basic 기본
        };
    },
};
