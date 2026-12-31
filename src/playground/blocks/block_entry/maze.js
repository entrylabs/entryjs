'use strict';

// block_entry.js 의 getBlocks 가 정의하던 블록 중 미로 학습 모듈(maze_) 블록.
// 블록 이름 순서가 Entry.block 의 키 순서가 되므로 block_entry.js 가 불러오는 순서를 바꾸지 않는다.

module.exports = {
    getBlocks() {
        return {
            maze_step_start: {
                skeleton: 'basic_event',
                mode: 'maze',
                event: 'start',
                color: EntryStatic.colorSet.block.default.START,
                syntax: ['Program'],
                params: [
                    {
                        type: 'Indicator',
                        boxMultiplier: 2,
                        img: '../../../img/assets/block_icon/start_icon_play.png',
                        highlightColor: EntryStatic.colorSet.block.default.START,
                        size: 17,
                        position: {
                            x: 0,
                            y: -2,
                        },
                    },
                ],
                func() {
                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);

                    for (const key in entities) {
                        this._unit = entities[key];
                    }

                    Ntry.unitComp = Ntry.entityManager.getComponent(
                        this._unit.id,
                        Ntry.STATIC.UNIT
                    );
                    Ntry.unit = this._unit;
                },
            },
            maze_step_jump: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#FF6E4B',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/jump.png',
                        size: 24,
                    },
                ],
                syntax: ['Scope', 'jump'],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            self.isAction = false;
                        };

                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.JUMP, callBack);

                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_step_jump2: {
                parent: 'maze_step_jump',
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            self.isAction = false;
                        };

                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );
                        let unitId;
                        $.each(entities, (id, entity) => {
                            unitId = id;
                        });

                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        const checkGrid = {
                            x: unitGrid.x,
                            y: unitGrid.y,
                        };
                        const isCollisionPossible = Ntry.checkCollisionTile(
                            unitGrid,
                            unitComp.direction,
                            [Ntry.STATIC.OBSTACLE_IRON],
                            2
                        );
                        if (isCollisionPossible) {
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.FAIL_JUMP, callBack);
                            Ntry.dispatchEvent('complete', false, Ntry.STATIC.CONTACT_IRON);
                            return;
                        }
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.JUMP, callBack);
                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_step_jump_pinkbean: {
                parent: 'maze_step_jump',
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            self.isAction = false;
                        };
                        const unit = Ntry.getUnit();
                        const components = unit.components || {};
                        const unitComp = components[Ntry.STATIC.UNIT] || {};
                        const unitGrid = $.extend({}, components[Ntry.STATIC.GRID]);
                        const checkGrid = {
                            x: unitGrid.x,
                            y: unitGrid.y,
                        };
                        const isCollisionPossible = Ntry.checkCollisionTile(
                            unitGrid,
                            unitComp.direction,
                            [Ntry.STATIC.OBSTACLE_MUSHROOM],
                            1
                        );
                        if (isCollisionPossible) {
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.FAIL_JUMP, callBack);
                            Ntry.dispatchEvent('complete', false, Ntry.STATIC.HIT_UNIT_BY_MUSHROOM);
                            return;
                        }

                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.JUMP, callBack);
                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_step_for: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIteration'],
                params: [
                    {
                        type: 'Dropdown',
                        key: 'REPEAT',
                        options: [
                            [1, 1],
                            [2, 2],
                            [3, 3],
                            [4, 4],
                            [5, 5],
                            [6, 6],
                            [7, 7],
                            [8, 8],
                            [9, 9],
                            [10, 10],
                        ],
                        value: 1,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    if (this.repeatCount === undefined) {
                        this.repeatCount = this.block.params[0];
                        return Entry.STATIC.BREAK;
                    } else if (this.repeatCount > 0) {
                        this.repeatCount--;
                        const statement = this.block.statements[0];
                        if (statement.getBlocks().length === 0) {
                            return;
                        }
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.repeatCount;
                    }
                },
            },
            test: {
                skeleton: 'basic_boolean_field',
                mode: 'maze',
                color: '#127CDB',
                params: [
                    {
                        type: 'Angle',
                        value: '90',
                    },
                    {
                        type: 'Dropdown',
                        options: [
                            [1, 1],
                            [2, 2],
                            [3, 3],
                            [4, 4],
                            [5, 5],
                            [6, 6],
                            [7, 7],
                            [8, 8],
                            [9, 9],
                            [10, 10],
                        ],
                        value: 1,
                    },
                ],
            },
            maze_repeat_until_1: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicWhile', 'true'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/ntry/block_inner/repeat_goal_1.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    const statement = this.block.statements[0];
                    if (statement.getBlocks().length === 0) {
                        return;
                    }

                    this.executor.stepInto(statement);
                    return Entry.STATIC.BREAK;
                },
            },
            maze_repeat_until_2: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicWhile', 'true'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/ntry/block_inner/repeat_goal_1.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    const statement = this.block.statements[0];
                    if (statement.getBlocks().length === 0) {
                        return;
                    }

                    this.executor.stepInto(statement);
                    return Entry.STATIC.BREAK;
                },
            },
            maze_step_if_1: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', "front == 'wall'"],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/ntry/block_inner/if_target_1.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    if (this.isContinue) {
                        return;
                    }
                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);

                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }

                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);

                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);

                    const existEntities = Ntry.entityManager.find({
                        type: Ntry.STATIC.GRID,
                        x: grid.x,
                        y: grid.y,
                    });

                    const statement = this.block.statements[0];

                    if (existEntities.length === 0) {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }

                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.WALL,
                        }
                    );

                    this.isContinue = true;

                    if (fitEntities.length === 0) {
                        return;
                    } else if (statement.getBlocks().length === 0) {
                        return;
                    } else {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            maze_step_if_2: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', "front == 'bee'"],
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/ntry/bitmap/maze2/obstacle_01.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    if (this.isContinue) {
                        return;
                    }

                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);

                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }

                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);

                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);

                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_BEE,
                        }
                    );

                    this.isContinue = true;

                    const statement = this.block.statements[0];
                    if (fitEntities.length === 0) {
                        return;
                    } else if (statement.getBlocks().length === 0) {
                        return;
                    } else {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            maze_call_function: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#B57242',
                syntax: ['Scope', 'promise'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/function.png',
                        size: 24,
                    },
                ],
                func() {
                    if (!this.funcExecutor) {
                        const codes = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.CODE);

                        for (const key in codes) {
                            const code = codes[key].components[Ntry.STATIC.CODE].code;
                            this.funcExecutor = new Entry.Executor(code.getEventMap('define')[0]);
                        }
                    }

                    this.funcExecutor.execute();
                    if (this.funcExecutor.scope.block === null) {
                        return;
                    } else {
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            maze_define_function: {
                skeleton: 'basic_define',
                mode: 'maze',
                color: '#B57242',
                event: 'define',
                syntax: ['BasicFunction'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/function.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func(executor) {
                    if (this.executed) {
                        return;
                    }
                    const statement = this.block.statements[0];
                    if (statement.getBlocks().length === 0) {
                        return;
                    }
                    this.executor.stepInto(statement);
                    this.executed = true;
                    return Entry.STATIC.BREAK;
                },
            },
            maze_step_if_3: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', 'front == banana'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/ntry/block_inner/if_target_3.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    if (this.isContinue) {
                        return;
                    }

                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);

                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }

                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);

                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);

                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_BANANA,
                        }
                    );

                    this.isContinue = true;

                    const statement = this.block.statements[0];
                    if (fitEntities.length === 0) {
                        return;
                    } else if (statement.getBlocks().length === 0) {
                        return;
                    } else {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            maze_step_if_4: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', 'front == wall'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/ntry/block_inner/if_target_2.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    if (this.isContinue) {
                        return;
                    }

                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);

                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }

                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);

                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);

                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.WALL,
                        }
                    );

                    this.isContinue = true;

                    const statement = this.block.statements[0];
                    if (fitEntities.length === 0) {
                        return;
                    } else if (statement.getBlocks().length === 0) {
                        return;
                    } else {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            maze_step_move_step: {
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
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            self.isAction = false;
                        };
                        // turn direction
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.WALK, callBack);

                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_step_rotate_left: {
                skeleton: 'basic',
                mode: 'maze',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                syntax: ['Scope', 'left'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/turnL.png',
                        size: 24,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            self.isAction = false;
                        };

                        // turn direction
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.TURN_LEFT, callBack);

                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_step_rotate_right: {
                skeleton: 'basic',
                mode: 'maze',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                syntax: ['Scope', 'right'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/turnR.png',
                        size: 24,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            self.isAction = false;
                        };

                        // turn direction
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.TURN_RIGHT, callBack);

                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_step_forward: {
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
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            self.isAction = false;
                        };
                        // turn direction
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.WALK, callBack);

                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_turn_right: {
                skeleton: 'basic',
                mode: 'maze',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                syntax: ['Scope', 'turn_right'],
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/week/blocks/right_ic.png',
                        size: 12,
                    },
                ],
                func() {
                    if (this.isDead) {
                        return Entry.STATIC.BREAK;
                    } else if (this.executor.register.isTurned) {
                        Ntry.dispatchEvent('startEnemyWalk', false, () => {});
                        this.isDead = true;
                        return Entry.STATIC.BREAK;
                    } else {
                        Ntry.unit.components[Ntry.STATIC.UNIT].direction = Ntry.STATIC.EAST;
                        this.executor.register.isTurned = true;
                    }
                },
            },
            maze_turn_left: {
                skeleton: 'basic',
                mode: 'maze',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                syntax: ['Scope', 'turn_left'],
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/week/blocks/left_ic.png',
                        size: 12,
                    },
                ],
                func() {
                    if (this.isDead) {
                        return Entry.STATIC.BREAK;
                    } else if (this.executor.register.isTurned) {
                        Ntry.dispatchEvent('startEnemyWalk', false, () => {});
                        this.isDead = true;
                        return Entry.STATIC.BREAK;
                    } else {
                        Ntry.unit.components[Ntry.STATIC.UNIT].direction = Ntry.STATIC.WEST;
                        this.executor.register.isTurned = true;
                    }
                },
            },
            maze_step_if_left_monster: {
                skeleton: 'basic_double_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', 'left == monster'],
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/week/blocks/if.png',
                        size: 12,
                    },
                    {
                        type: 'LineBreak',
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                    {
                        accept: 'basic',
                    },
                ],
                statementsKeyMap: {
                    STACK_IF: 0,
                    STACK_ELSE: 1,
                },
                func(sprite, script) {
                    if (this.isContinue) {
                        return;
                    }
                    const unitComp = Ntry.entityManager.getComponent(
                        Ntry.unit.id,
                        Ntry.STATIC.UNIT
                    );
                    const gridComp = Ntry.entityManager.getComponent(
                        Ntry.unit.id,
                        Ntry.STATIC.GRID
                    );
                    const grid = { x: gridComp.x - 1, y: gridComp.y };
                    const fitEntities = Ntry.entityManager
                        .find({
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        })
                        .filter((e) => e.components[Ntry.STATIC.ENEMY]);
                    this.isContinue = true;
                    if (fitEntities.length === 0) {
                        return script.getStatement('STACK_ELSE', script);
                    } else {
                        return script.getStatement('STACK_IF', script);
                    }
                },
            },
            maze_step_if_right_monster: {
                skeleton: 'basic_double_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', 'right == monster'],
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/week/blocks/if.png',
                        size: 12,
                    },
                    {
                        type: 'LineBreak',
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                    {
                        accept: 'basic',
                    },
                ],
                statementsKeyMap: {
                    STACK_IF: 0,
                    STACK_ELSE: 1,
                },
                func(sprite, script) {
                    if (this.isContinue) {
                        return;
                    }
                    const unitComp = Ntry.entityManager.getComponent(
                        Ntry.unit.id,
                        Ntry.STATIC.UNIT
                    );
                    const gridComp = Ntry.entityManager.getComponent(
                        Ntry.unit.id,
                        Ntry.STATIC.GRID
                    );
                    const grid = { x: gridComp.x + 1, y: gridComp.y };
                    const fitEntities = Ntry.entityManager
                        .find({
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        })
                        .filter((e) => e.components[Ntry.STATIC.ENEMY]);
                    this.isContinue = true;
                    if (fitEntities.length === 0) {
                        return script.getStatement('STACK_ELSE', script);
                    } else {
                        return script.getStatement('STACK_IF', script);
                    }
                },
            },
            maze_step_if_yeti: {
                skeleton: 'basic_double_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', 'front == yeti'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/yeti.png',
                        size: 24,
                    },
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/week/blocks/if.png',
                        size: 12,
                    },
                    {
                        type: 'LineBreak',
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                    {
                        accept: 'basic',
                    },
                ],
                statementsKeyMap: {
                    STACK_IF: 0,
                    STACK_ELSE: 1,
                },
                func(sprite, script) {
                    if (this.isContinue) {
                        return;
                    }
                    const unitComp = Ntry.entityManager.getComponent(
                        Ntry.unit.id,
                        Ntry.STATIC.UNIT
                    );
                    const gridComp = Ntry.entityManager.getComponent(
                        Ntry.unit.id,
                        Ntry.STATIC.GRID
                    );
                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);
                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_YETI,
                        }
                    );
                    this.isContinue = true;
                    if (fitEntities.length === 0) {
                        return script.getStatement('STACK_ELSE', script);
                    } else {
                        return script.getStatement('STACK_IF', script);
                    }
                },
            },
            maze_repeat_until_beat_monster: {
                parent: 'repeat_inf',
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/week/blocks/for.png',
                        size: 12,
                    },
                ],
            },
            maze_ladder_climb: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#71C11B',
                emphasizedColor: '#9BDB40',
                syntax: ['Scope', 'climb'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/ladder.png',
                        size: 24,
                    },
                ],
                func(sprite, script) {
                    if (!script.isContinue) {
                        script.isContinue = true;
                        script.isAction = true;
                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );
                        let unitId;
                        $.each(entities, (id, entity) => {
                            unitId = id;
                        });
                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        script.direction = unitComp.direction;
                        const callBack = function () {
                            unitComp.direction = script.direction;
                            script.isAction = false;
                        };
                        let isCollisionPossible = false;
                        if (unitGrid.y > 3) {
                            unitComp.direction = Ntry.STATIC.NORTH;
                            isCollisionPossible = Ntry.checkCollisionTile(
                                unitGrid,
                                unitComp.direction,
                                [Ntry.STATIC.LADDER],
                                2
                            );
                        } else {
                            unitComp.direction = Ntry.STATIC.SOUTH;
                            const tile = Ntry.getTileByGrid(unitGrid);
                            if (tile.tileType === Ntry.STATIC.LADDER) {
                                isCollisionPossible = true;
                            }
                        }
                        if (isCollisionPossible) {
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.CLIMB, callBack);
                        } else {
                            Ntry.dispatchEvent(
                                'unitAction',
                                Ntry.STATIC.NOT_FOUND_LADDER,
                                callBack
                            );
                        }
                        return Entry.STATIC.BREAK;
                    } else if (script.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete script.isAction;
                        delete script.isContinue;
                    }
                },
            },
            maze_attack_lupin: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#ef6d6a',
                emphasizedColor: '#f29999',
                syntax: ['Scope', 'yoyo'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/lupin.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/pinkbean_ic.png',
                        size: 24,
                    },
                ],
                func(sprite, script) {
                    if (!script.isContinue) {
                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );
                        let unitId;
                        $.each(entities, (id, entity) => {
                            unitId = id;
                        });
                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        script.isContinue = true;
                        script.isAction = true;
                        let isFoundMushroom = false;
                        const grid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        for (let i = 0; i < 2; i++) {
                            Ntry.addVectorByDirection(grid, unitComp.direction, 1);
                            const findTile = Ntry.entityManager.find(
                                {
                                    type: Ntry.STATIC.GRID,
                                    x: grid.x,
                                    y: grid.y,
                                },
                                {
                                    type: Ntry.STATIC.TILE,
                                    tileType: Ntry.STATIC.OBSTACLE_MUSHROOM,
                                }
                            );
                            if (findTile && findTile.length) {
                                isFoundMushroom = true;
                            }
                        }
                        if (isFoundMushroom) {
                            Ntry.dispatchEvent(
                                'unitAction',
                                Ntry.STATIC.WRONG_ATTACK_OBSTACLE,
                                () => {
                                    script.isAction = false;
                                }
                            );
                            return Entry.STATIC.BREAK;
                        }
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        const isCollisionPossible = Ntry.checkCollisionTile(
                            unitGrid,
                            unitComp.direction,
                            [Ntry.STATIC.OBSTACLE_LUPIN],
                            2
                        );
                        if (!isCollisionPossible) {
                            Ntry.dispatchEvent(
                                'unitAction',
                                Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT,
                                () => {
                                    script.isAction = false;
                                }
                            );
                            return Entry.STATIC.BREAK;
                        }
                        const callBack = function () {
                            Ntry.dispatchEvent('playSound', 'dieLupin');
                            Ntry.dispatchEvent('destroyObstacle', 2, (state) => {
                                script.isAction = false;
                            });
                        };
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.ATTACK_LUPIN, callBack);
                        return Entry.STATIC.BREAK;
                    } else if (script.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete script.isAction;
                        delete script.isContinue;
                    }
                },
            },
            maze_attack_both_side: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#ef6d6a',
                emphasizedColor: '#f29999',
                syntax: ['Scope', 'both_side'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/pinkbean_ic.png',
                        size: 24,
                    },
                ],
                func(sprite, script) {
                    if (!script.isContinue) {
                        Ntry.dispatchEvent('stopEnemyWalk');
                        this.executor.register.isTurned = false;
                        script.isContinue = true;
                        script.isAction = true;
                        const grid = $.extend(
                            { type: Ntry.STATIC.GRID },
                            Ntry.entityManager.getComponent(Ntry.unit.id, Ntry.STATIC.GRID)
                        );
                        const backGrid = $.extend(
                            { type: Ntry.STATIC.GRID },
                            Ntry.entityManager.getComponent(Ntry.unit.id, Ntry.STATIC.GRID)
                        );
                        Ntry.addVectorByDirection(grid, Ntry.unitComp.direction, 1);
                        Ntry.addVectorByDirection(backGrid, Ntry.unitComp.direction, -1);
                        const frontExist = !!Ntry.entityManager
                            .find(grid)
                            .filter((e) => e.components[Ntry.STATIC.ENEMY]).length;
                        const backExist = !!Ntry.entityManager
                            .find(backGrid)
                            .filter((e) => e.components[Ntry.STATIC.ENEMY]).length;
                        if (!frontExist || !backExist) {
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.BOTH_SIDE_FAIL, () => {
                                script.isAction = false;
                            });
                            return Entry.STATIC.BREAK;
                        }
                        Ntry.dispatchEvent('destroyObstacle', 1, (state) => {});
                        Ntry.dispatchEvent('destroyObstacle', -1, (state) => {});
                        const callBack = function () {
                            Ntry.dispatchEvent('startEnemyWalk', true, () => {
                                script.isAction = false;
                            });
                        };
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.BOTH_SIDE, callBack);
                        return Entry.STATIC.BREAK;
                    } else if (script.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete script.isAction;
                        delete script.isContinue;
                    }
                },
            },
            maze_attack_pepe: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#ef6d6a',
                emphasizedColor: '#f29999',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/pepe.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/pinkbean_ic.png',
                        size: 24,
                    },
                ],
                func(sprite, script) {
                    let callBack;
                    if (!script.isContinue) {
                        Ntry.dispatchEvent('stopEnemyWalk');
                        this.executor.register.isTurned = false;
                        script.isContinue = true;
                        script.isAction = true;
                        const grid = $.extend(
                            { type: Ntry.STATIC.GRID },
                            Ntry.entityManager.getComponent(Ntry.unit.id, Ntry.STATIC.GRID)
                        );
                        const backGrid = $.extend(
                            { type: Ntry.STATIC.GRID },
                            Ntry.entityManager.getComponent(Ntry.unit.id, Ntry.STATIC.GRID)
                        );
                        Ntry.addVectorByDirection(grid, Ntry.unitComp.direction, 1);
                        const findTile = Ntry.entityManager.find(grid, {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_PEPE,
                        });
                        Ntry.addVectorByDirection(backGrid, Ntry.unitComp.direction, -1);
                        const findBackTile = Ntry.entityManager
                            .find(backGrid)
                            .filter((e) => e.components[Ntry.STATIC.ENEMY]);
                        const frontEnemyExist = !!Ntry.entityManager
                            .find(grid)
                            .filter((e) => e.components[Ntry.STATIC.ENEMY]).length;
                        const frontEnemyValid = !!findTile.length;
                        const backEnemyExist = !!findBackTile.length;
                        if (frontEnemyValid && !backEnemyExist) {
                            // success
                            callBack = function () {
                                Ntry.dispatchEvent('destroyObstacle', 1, (state) => {});
                                Ntry.dispatchEvent('startEnemyWalk', true, () => {
                                    script.isAction = false;
                                });
                            };
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.PEPE, callBack);
                        } else if (frontEnemyValid && backEnemyExist) {
                            // attack and dead
                            callBack = function () {
                                Ntry.dispatchEvent('destroyObstacle', 1, (state) => {});
                                Ntry.dispatchEvent('startEnemyWalk', false, () => {});
                            };
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.PEPE, callBack);
                        } else if (backEnemyExist) {
                            // dead
                            if (frontEnemyExist) {
                                Ntry.dispatchEvent('unitAction', Ntry.STATIC.PEPE_FAIL, () => {
                                    script.isAction = false;
                                });
                            } else {
                                Ntry.dispatchEvent('startEnemyWalk', false, () => {});
                            }
                        } else {
                            // music time
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.PEPE_FAIL, () => {
                                script.isAction = false;
                            });
                        }
                        return Entry.STATIC.BREAK;
                    } else if (script.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete script.isAction;
                        delete script.isContinue;
                    }
                },
            },
            maze_attack_yeti: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#ef6d6a',
                emphasizedColor: '#f29999',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/yeti.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/pinkbean_ic.png',
                        size: 24,
                    },
                ],
                func(sprite, script) {
                    let callBack;
                    if (!script.isContinue) {
                        Ntry.dispatchEvent('stopEnemyWalk');
                        this.executor.register.isTurned = false;
                        script.isContinue = true;
                        script.isAction = true;
                        const grid = $.extend(
                            { type: Ntry.STATIC.GRID },
                            Ntry.entityManager.getComponent(Ntry.unit.id, Ntry.STATIC.GRID)
                        );
                        const backGrid = $.extend(
                            { type: Ntry.STATIC.GRID },
                            Ntry.entityManager.getComponent(Ntry.unit.id, Ntry.STATIC.GRID)
                        );
                        Ntry.addVectorByDirection(grid, Ntry.unitComp.direction, 1);
                        const findTile = Ntry.entityManager.find(grid, {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_YETI,
                        });
                        Ntry.addVectorByDirection(backGrid, Ntry.unitComp.direction, -1);
                        const findBackTile = Ntry.entityManager
                            .find(backGrid)
                            .filter((e) => e.components[Ntry.STATIC.ENEMY]);
                        const frontEnemyExist = !!Ntry.entityManager
                            .find(grid)
                            .filter((e) => e.components[Ntry.STATIC.ENEMY]).length;
                        const frontEnemyValid = !!findTile.length;
                        const backEnemyExist = !!findBackTile.length;
                        if (frontEnemyValid && !backEnemyExist) {
                            // success
                            callBack = function () {
                                Ntry.dispatchEvent('destroyObstacle', 1, (state) => {});
                                Ntry.dispatchEvent('startEnemyWalk', true, () => {
                                    script.isAction = false;
                                });
                            };
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.PEPE, callBack);
                        } else if (frontEnemyValid && backEnemyExist) {
                            // attack and dead
                            callBack = function () {
                                Ntry.dispatchEvent('destroyObstacle', 1, (state) => {});
                                Ntry.dispatchEvent('startEnemyWalk', false, () => {});
                            };
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.PEPE, callBack);
                        } else if (backEnemyExist) {
                            // dead
                            if (frontEnemyExist) {
                                Ntry.dispatchEvent('unitAction', Ntry.STATIC.YETI_FAIL, () => {
                                    script.isAction = false;
                                });
                            } else {
                                Ntry.dispatchEvent('startEnemyWalk', false, () => {});
                            }
                        } else {
                            // music time
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.YETI_FAIL, () => {
                                script.isAction = false;
                            });
                        }
                        return Entry.STATIC.BREAK;
                    } else if (script.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete script.isAction;
                        delete script.isContinue;
                    }
                },
            },
            maze_attack_mushroom: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#ef6d6a',
                emphasizedColor: '#f29999',
                syntax: ['Scope', 'both_side'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/mushroom.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/pinkbean_ic.png',
                        size: 24,
                    },
                ],
                func(sprite, script) {
                    if (!script.isContinue) {
                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );
                        let unitId;
                        $.each(entities, (id, entity) => {
                            unitId = id;
                        });
                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        const isCollisionPossible = Ntry.checkCollisionTile(
                            unitGrid,
                            unitComp.direction,
                            [Ntry.STATIC.OBSTACLE_MUSHROOM],
                            1
                        );
                        script.isContinue = true;
                        script.isAction = true;
                        if (!isCollisionPossible) {
                            Ntry.dispatchEvent(
                                'unitAction',
                                Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT,
                                () => {
                                    script.isAction = false;
                                }
                            );
                            return Entry.STATIC.BREAK;
                        }
                        const callBack = function () {
                            Ntry.dispatchEvent('destroyObstacle', 1, (state) => {
                                script.isAction = false;
                            });
                        };
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.ATTACK_MUSHROOM, callBack);
                        return Entry.STATIC.BREAK;
                    } else if (script.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete script.isAction;
                        delete script.isContinue;
                    }
                },
            },
            maze_attack_peti: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#ef6d6a',
                emphasizedColor: '#f29999',
                syntax: ['Scope', 'both_side'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/bigYeti.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/pinkbean_ic.png',
                        size: 24,
                    },
                ],
                func(sprite, script) {
                    let callBack;
                    if (!script.isContinue) {
                        Ntry.dispatchEvent('stopEnemyWalk');
                        this.executor.register.isTurned = false;
                        script.isContinue = true;
                        script.isAction = true;
                        const grid = $.extend(
                            { type: Ntry.STATIC.GRID },
                            Ntry.entityManager.getComponent(Ntry.unit.id, Ntry.STATIC.GRID)
                        );
                        const backGrid = $.extend(
                            { type: Ntry.STATIC.GRID },
                            Ntry.entityManager.getComponent(Ntry.unit.id, Ntry.STATIC.GRID)
                        );
                        Ntry.addVectorByDirection(grid, Ntry.unitComp.direction, 1);
                        const findTile = Ntry.entityManager.find(grid, {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_PETI,
                        });
                        Ntry.addVectorByDirection(backGrid, Ntry.unitComp.direction, -1);
                        const findBackTile = Ntry.entityManager
                            .find(backGrid)
                            .filter((e) => e.components[Ntry.STATIC.ENEMY]);
                        const frontEnemyExist = !!Ntry.entityManager
                            .find(grid)
                            .filter((e) => e.components[Ntry.STATIC.ENEMY]).length;
                        const frontEnemyValid = !!findTile.length;
                        const backEnemyExist = !!findBackTile.length;
                        if (frontEnemyValid && !backEnemyExist) {
                            // success
                            Ntry.dispatchEvent('destroyObstacle', 1, (state) => {});
                            callBack = function () {
                                Ntry.dispatchEvent('startEnemyWalk', true, () => {
                                    script.isAction = false;
                                });
                            };
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.PETI, callBack);
                        } else if (frontEnemyValid && backEnemyExist) {
                            // attack and dead
                            Ntry.dispatchEvent('destroyObstacle', 1, (state) => {});
                            callBack = function () {
                                Ntry.dispatchEvent('startEnemyWalk', false, () => {});
                            };
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.PETI, callBack);
                        } else if (backEnemyExist) {
                            // dead
                            if (frontEnemyExist) {
                                Ntry.dispatchEvent('unitAction', Ntry.STATIC.PETI_FAIL, () => {
                                    script.isAction = false;
                                });
                            } else {
                                Ntry.dispatchEvent('startEnemyWalk', false, () => {});
                            }
                        } else {
                            // music time
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.PETI_FAIL, () => {
                                script.isAction = false;
                            });
                        }
                        return Entry.STATIC.BREAK;
                    } else if (script.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete script.isAction;
                        delete script.isContinue;
                    }
                },
            },
            maze_eat_item: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#b2521d',
                emphasizedColor: '#9BDB40',
                syntax: ['Scope', 'item'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/eat.png',
                        size: 24,
                    },
                ],
                func(sprite, script) {
                    if (!script.isContinue) {
                        script.isContinue = true;
                        script.isAction = true;
                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );
                        let unitId;
                        $.each(entities, (id, entity) => {
                            unitId = id;
                        });
                        const callBack = function () {
                            script.isAction = false;
                        };
                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        const meatEntity = Ntry.checkTileByGrid(unitGrid, Ntry.STATIC.MEAT);
                        if (!meatEntity || meatEntity.components[Ntry.STATIC.ITEM].isEaten) {
                            Ntry.dispatchEvent('unitAction', Ntry.STATIC.NOT_FOUND_MEAT, callBack);
                            return Entry.STATIC.BREAK;
                        }
                        Ntry.dispatchEvent('unlockItem');
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.EAT, callBack);
                        return Entry.STATIC.BREAK;
                    } else if (script.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete script.isAction;
                        delete script.isContinue;
                    }
                },
            },
            maze_rotate_left: {
                skeleton: 'basic',
                mode: 'maze',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                syntax: ['Scope', 'left'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/turnL.png',
                        size: 24,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            self.isAction = false;
                        };

                        // turn direction
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.TURN_LEFT, callBack);

                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_rotate_right: {
                skeleton: 'basic',
                mode: 'maze',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                syntax: ['Scope', 'right'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/turnR.png',
                        size: 24,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            self.isAction = false;
                        };

                        // turn direction
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.TURN_RIGHT, callBack);

                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_moon_kick: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#2EB0E8',
                syntax: ['Scope', 'right'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/sprite/moon_icon.png',
                        size: 24,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );
                        let unitId;
                        $.each(entities, (id, entity) => {
                            unitId = id;
                        });
                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        const isCollisionPossible = Ntry.checkCollisionTile(
                            unitGrid,
                            unitComp.direction,
                            [Ntry.STATIC.OBSTACLE_BRICK],
                            1
                        );

                        if (!isCollisionPossible) {
                            Ntry.dispatchEvent('playSound', Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT);
                            Ntry.dispatchEvent(
                                'complete',
                                false,
                                Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT
                            );
                            return;
                        }
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callback = function () {
                            Ntry.dispatchEvent('destroyObstacle', 1, (state) => {
                                switch (state) {
                                    case Ntry.STATIC.OBSTACLE_DESTROY_SUCCESS:
                                        self.isAction = false;
                                        break;
                                }
                            });
                        };

                        // turn direction
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.ATTACK, callback);

                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_cony_flower_throw: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#D8617D',
                syntax: ['Scope', 'right'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/sprite/cony_icon.png',
                        size: 24,
                    },
                ],
                func() {
                    const self = this;
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;

                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );
                        let unitId;
                        let components;
                        $.each(entities, (id, entity) => {
                            unitId = id;
                            components = entity.components;
                        });

                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        const isCollisionPossible = Ntry.checkCollisionTile(
                            unitGrid,
                            unitComp.direction,
                            [Ntry.STATIC.OBSTACLE_SPIDER]
                        );
                        let particleZIndex = 550;
                        if (unitComp.direction === Ntry.STATIC.NORTH) {
                            particleZIndex = 450;
                        }
                        if (!isCollisionPossible) {
                            Ntry.dispatchEvent('playSound', Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT);
                            Ntry.dispatchEvent(
                                'complete',
                                false,
                                Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT
                            );
                            return;
                        }

                        const particle = Ntry.entityManager.addEntity();
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.ATTACK, () => {
                            $.each(components, (type, component) => {
                                if (+type === Ntry.STATIC.SPRITE) {
                                    const cloneComponent = $.extend({}, component);
                                    cloneComponent.zIndex = particleZIndex;
                                    Ntry.entityManager.addComponent(particle.id, cloneComponent);
                                } else if (+type != Ntry.STATIC.UNIT) {
                                    Ntry.entityManager.addComponent(particle.id, component);
                                } else {
                                    Ntry.entityManager.addComponent(particle.id, {
                                        type: Ntry.STATIC.PARTICLE,
                                        direction: component.direction,
                                        collisionList: [Ntry.STATIC.OBSTACLE_SPIDER],
                                    });
                                }
                            });
                            Ntry.dispatchEvent('particleAction', {
                                entityId: particle.id,
                                actionType: Ntry.STATIC.FLOWER_ATTACK,
                                callback() {
                                    Ntry.entityManager.removeEntity(particle.id);
                                    self.isAction = false;
                                },
                            });
                        });
                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_cony_flower_throw2: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#D8617D',
                template: Lang.template.maze_cony_flower_throw,
                syntax: ['Scope', 'right'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/sprite/cony_icon.png',
                        size: 24,
                    },
                ],
                func() {
                    const self = this;
                    if (!this.isContinue) {
                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );

                        let unitId;
                        let components;
                        $.each(entities, (id, entity) => {
                            unitId = id;
                            components = entity.components;
                        });

                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        const isCollisionPossible = Ntry.checkCollisionTile(
                            unitGrid,
                            unitComp.direction,
                            [Ntry.STATIC.OBSTACLE_ENERMY5, Ntry.STATIC.OBSTACLE_ENERMY4],
                            2
                        );
                        let particleZIndex = 550;
                        if (unitComp.direction === Ntry.STATIC.NORTH) {
                            particleZIndex = 450;
                        }
                        if (!isCollisionPossible) {
                            Ntry.dispatchEvent('playSound', Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT);
                            Ntry.dispatchEvent(
                                'complete',
                                false,
                                Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT
                            );
                            return;
                        }

                        this.isContinue = true;
                        this.isAction = true;

                        const particle = Ntry.entityManager.addEntity();

                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.ATTACK, () => {
                            $.each(components, (type, component) => {
                                if (+type === Ntry.STATIC.SPRITE) {
                                    const cloneComponent = $.extend({}, component);
                                    cloneComponent.zIndex = particleZIndex;
                                    Ntry.entityManager.addComponent(particle.id, cloneComponent);
                                } else if (+type != Ntry.STATIC.UNIT) {
                                    Ntry.entityManager.addComponent(particle.id, component);
                                } else {
                                    Ntry.entityManager.addComponent(particle.id, {
                                        type: Ntry.STATIC.PARTICLE,
                                        direction: component.direction,
                                        collisionList: [
                                            Ntry.STATIC.OBSTACLE_ENERMY5,
                                            Ntry.STATIC.OBSTACLE_ENERMY4,
                                        ],
                                        penetrationList: [Ntry.STATIC.WALL],
                                    });
                                }
                            });

                            Ntry.dispatchEvent('particleAction', {
                                entityId: particle.id,
                                actionType: Ntry.STATIC.HEART_ATTACK,
                                callback() {
                                    Ntry.entityManager.removeEntity(particle.id);
                                    self.isAction = false;
                                },
                            });
                        });
                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_james_heart: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#D39D18',
                syntax: ['Scope', 'right'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/sprite/james_icon.png',
                        size: 24,
                    },
                ],
                func() {
                    const self = this;
                    if (!this.isContinue) {
                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );

                        let unitId;
                        let components;
                        $.each(entities, (id, entity) => {
                            unitId = id;
                            components = entity.components;
                        });

                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        const isCollisionPossible = Ntry.checkCollisionTile(
                            unitGrid,
                            unitComp.direction,
                            [
                                Ntry.STATIC.OBSTACLE_ENERMY1,
                                Ntry.STATIC.OBSTACLE_ENERMY2,
                                Ntry.STATIC.OBSTACLE_ENERMY3,
                                Ntry.STATIC.OBSTACLE_ENERMY5,
                            ]
                        );
                        let particleZIndex = 550;
                        if (unitComp.direction === Ntry.STATIC.NORTH) {
                            particleZIndex = 450;
                        }
                        if (!isCollisionPossible) {
                            Ntry.dispatchEvent('playSound', Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT);
                            Ntry.dispatchEvent(
                                'complete',
                                false,
                                Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT
                            );
                            return;
                        }

                        this.isContinue = true;
                        this.isAction = true;

                        const particle = Ntry.entityManager.addEntity();

                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.ATTACK, () => {
                            $.each(components, (type, component) => {
                                if (+type === Ntry.STATIC.SPRITE) {
                                    const cloneComponent = $.extend({}, component);
                                    cloneComponent.zIndex = particleZIndex;
                                    Ntry.entityManager.addComponent(particle.id, cloneComponent);
                                } else if (+type != Ntry.STATIC.UNIT) {
                                    Ntry.entityManager.addComponent(particle.id, component);
                                } else {
                                    Ntry.entityManager.addComponent(particle.id, {
                                        type: Ntry.STATIC.PARTICLE,
                                        direction: component.direction,
                                        collisionList: [
                                            Ntry.STATIC.OBSTACLE_ENERMY1,
                                            Ntry.STATIC.OBSTACLE_ENERMY2,
                                            Ntry.STATIC.OBSTACLE_ENERMY3,
                                            Ntry.STATIC.OBSTACLE_ENERMY5,
                                        ],
                                    });
                                }
                            });

                            Ntry.dispatchEvent('particleAction', {
                                entityId: particle.id,
                                actionType: Ntry.STATIC.HEART_ATTACK,
                                callback() {
                                    Ntry.entityManager.removeEntity(particle.id);
                                    self.isAction = false;
                                },
                            });
                        });
                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_james_heart2: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#D39D18',
                template: Lang.template.maze_james_heart,
                syntax: ['Scope', 'right'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/sprite/james_icon.png',
                        size: 24,
                    },
                ],
                func() {
                    const self = this;
                    if (!this.isContinue) {
                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );

                        let unitId;
                        let components;
                        $.each(entities, (id, entity) => {
                            unitId = id;
                            components = entity.components;
                        });

                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        const isCollisionPossible = Ntry.checkCollisionTile(
                            unitGrid,
                            unitComp.direction,
                            [Ntry.STATIC.OBSTACLE_ENERMY3, Ntry.STATIC.OBSTACLE_ENERMY4],
                            2
                        );
                        let particleZIndex = 550;
                        if (unitComp.direction === Ntry.STATIC.NORTH) {
                            particleZIndex = 450;
                        }
                        if (!isCollisionPossible) {
                            Ntry.dispatchEvent('playSound', Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT);
                            Ntry.dispatchEvent(
                                'complete',
                                false,
                                Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT
                            );
                            return;
                        }

                        this.isContinue = true;
                        this.isAction = true;

                        const particle = Ntry.entityManager.addEntity();

                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.ATTACK, () => {
                            $.each(components, (type, component) => {
                                if (+type === Ntry.STATIC.SPRITE) {
                                    const cloneComponent = $.extend({}, component);
                                    cloneComponent.zIndex = particleZIndex;
                                    Ntry.entityManager.addComponent(particle.id, cloneComponent);
                                } else if (+type != Ntry.STATIC.UNIT) {
                                    Ntry.entityManager.addComponent(particle.id, component);
                                } else {
                                    Ntry.entityManager.addComponent(particle.id, {
                                        type: Ntry.STATIC.PARTICLE,
                                        direction: component.direction,
                                        collisionList: [
                                            Ntry.STATIC.OBSTACLE_ENERMY3,
                                            Ntry.STATIC.OBSTACLE_ENERMY4,
                                            Ntry.STATIC.OBSTACLE_ENERMY_AREA,
                                        ],
                                        penetrationList: [Ntry.STATIC.OBSTACLE_ENERMY_AREA],
                                    });
                                }
                            });

                            Ntry.dispatchEvent('particleAction', {
                                entityId: particle.id,
                                actionType: Ntry.STATIC.HEART_ATTACK,
                                callback() {
                                    Ntry.entityManager.removeEntity(particle.id);
                                    self.isAction = false;
                                },
                            });
                        });
                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_iron_switch: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#748d69',
                syntax: ['Scope', 'right'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/sprite/iron_icon.png',
                        size: 24,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const eventCount = 0;
                        const self = this;
                        const gridSize = Ntry.configManager.getConfig('gridSize');
                        const tileSize = Ntry.configManager.getConfig('tileSize').width;
                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.OBSTACLE
                        );

                        for (const id in entities) {
                            const obstacleComp = Ntry.entityManager.getComponent(
                                id,
                                Ntry.STATIC.OBSTACLE
                            );
                            if (obstacleComp.tileType === Ntry.STATIC.OBSTACLE_IRON) {
                                const obstacleGrid = Ntry.entityManager.getComponent(
                                    id,
                                    Ntry.STATIC.GRID
                                );
                                const grid = {
                                    x: obstacleGrid.x,
                                    y: obstacleGrid.y === 1 ? 3 : 1,
                                };

                                obstacleGrid.y = obstacleGrid.y === 1 ? 3 : 1;

                                let deltaY = tileSize * 2;

                                if (obstacleGrid.y === 1) {
                                    deltaY = -deltaY;
                                }

                                const deltaPos = {
                                    x: 0,
                                    y: deltaY * 0.5,
                                };

                                const deltaPos2 = {
                                    x: 0,
                                    y: deltaY,
                                };

                                const targetPos = {
                                    minY: 0,
                                    maxY: gridSize.height * tileSize,
                                };

                                if (deltaY > 0) {
                                    targetPos.maxY = obstacleGrid.y * tileSize + tileSize / 2;
                                } else {
                                    targetPos.minY = obstacleGrid.y * tileSize + tileSize / 2;
                                }

                                (function (_id, _deltaPos, _deltaPos2, _targetPos, obstacleGrid) {
                                    const comp = Ntry.entityManager.getComponent(
                                        _id,
                                        Ntry.STATIC.ANIMATE
                                    );
                                    if (comp) {
                                        if (eventCount === 0) {
                                            self.isAction = false;
                                        }
                                        Ntry.entityManager.addComponent(_id, {
                                            type: Ntry.STATIC.ANIMATE,
                                            animateType: Ntry.STATIC.TRANSITION,
                                            duration: 20,
                                            option: {
                                                deltaPos: _deltaPos2,
                                                targetPos: _targetPos,
                                            },
                                            afterAnimate() {
                                                const unitGrid = Ntry.getUtilGrid();

                                                if (
                                                    obstacleGrid.x == unitGrid.x &&
                                                    obstacleGrid.y == unitGrid.y
                                                ) {
                                                    Ntry.dispatchEvent(
                                                        'unitAction',
                                                        Ntry.STATIC.CONTACT_IRON2
                                                    );
                                                }
                                            },
                                        });
                                    } else {
                                        Ntry.entityManager.addComponent(_id, {
                                            type: Ntry.STATIC.ANIMATE,
                                            animateType: Ntry.STATIC.TRANSITION,
                                            duration: 10,
                                            option: {
                                                deltaPos: _deltaPos,
                                            },
                                            afterAnimate() {
                                                if (eventCount === 0) {
                                                    self.isAction = false;
                                                }
                                                Ntry.entityManager.addComponent(_id, {
                                                    type: Ntry.STATIC.ANIMATE,
                                                    animateType: Ntry.STATIC.TRANSITION,
                                                    duration: 10,
                                                    option: {
                                                        deltaPos: _deltaPos,
                                                        targetPos: _targetPos,
                                                    },
                                                    afterAnimate() {
                                                        const unitGrid = Ntry.getUtilGrid();

                                                        if (
                                                            obstacleGrid.x == unitGrid.x &&
                                                            obstacleGrid.y == unitGrid.y
                                                        ) {
                                                            Ntry.dispatchEvent(
                                                                'unitAction',
                                                                Ntry.STATIC.CONTACT_IRON2
                                                            );
                                                        }
                                                    },
                                                });
                                            },
                                        });
                                    }
                                })(id, deltaPos, deltaPos2, targetPos, obstacleGrid);
                            }
                        }
                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_brown_punch: {
                skeleton: 'basic',
                mode: 'maze',
                color: '#6C483A',
                syntax: ['Scope', 'right'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/sprite/brown_icon.png',
                        size: 24,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        const self = this;
                        const entities = Ntry.entityManager.getEntitiesByComponent(
                            Ntry.STATIC.UNIT
                        );
                        let unitId;
                        $.each(entities, (id) => {
                            unitId = id;
                        });
                        const unitComp = Ntry.entityManager.getComponent(unitId, Ntry.STATIC.UNIT);
                        const unitGrid = $.extend(
                            {},
                            Ntry.entityManager.getComponent(unitId, Ntry.STATIC.GRID)
                        );
                        const isCollisionPossible = Ntry.checkCollisionTile(
                            unitGrid,
                            unitComp.direction,
                            [Ntry.STATIC.OBSTACLE_ICE],
                            1
                        );

                        if (!isCollisionPossible) {
                            Ntry.dispatchEvent('playSound', Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT);
                            Ntry.dispatchEvent(
                                'complete',
                                false,
                                Ntry.STATIC.NOT_FOUND_DESTORY_OBJECT
                            );
                            return;
                        }
                        this.isContinue = true;
                        this.isAction = true;

                        const callback = function () {
                            Ntry.dispatchEvent('destroyObstacle', 1, (state) => {
                                switch (state) {
                                    case Ntry.STATIC.OBSTACLE_DESTROY_SUCCESS:
                                        self.isAction = false;
                                        break;
                                }
                            });
                        };

                        // turn direction
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.ATTACK, callback);

                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            maze_repeat_until_3: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicWhile', 'true'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/tile_goal_01.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    let entities;
                    let entity;
                    let isGoal = false;
                    const statement = this.block.statements[0];
                    if (statement.getBlocks().length === 0) {
                        return;
                    }

                    entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);
                    for (const key in entities) {
                        entity = entities[key];
                    }

                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);

                    if (unitComp.isStartedUnit) {
                        const unitGrid = Ntry.entityManager.getComponent(
                            entity.id,
                            Ntry.STATIC.GRID
                        );
                        entities = Ntry.entityManager.getEntitiesByGrid(unitGrid.x, unitGrid.y);

                        for (const idx in entities) {
                            entity = entities[idx];
                            const tile = Ntry.entityManager.getComponent(
                                entity.id,
                                Ntry.STATIC.TILE
                            );
                            const item = Ntry.entityManager.getComponent(
                                entity.id,
                                Ntry.STATIC.ITEM
                            );

                            if (
                                tile &&
                                item &&
                                tile.tileType === Ntry.STATIC.GOAL &&
                                Ntry.STATIC.GOAL_ITEM_LIST.indexOf(item.itemType) > -1
                            ) {
                                isGoal = true;
                                break;
                            }
                        }
                    }

                    if (!isGoal) {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            maze_repeat_until_4: {
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/tile_goal_02.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_5: {
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/tile_goal_03.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_6: {
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/blcok-1.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_7: {
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/blcok-4.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_8: {
                template: Lang.template.maze_repeat_until_7,
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/blcok-5.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_9: {
                template: Lang.template.maze_repeat_until_7,
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/blcok-6.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_10: {
                template: Lang.template.maze_repeat_until_7,
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/blcok-7.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_11: {
                template: Lang.template.maze_repeat_until_7,
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/blcok-9.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_12: {
                template: Lang.template.maze_repeat_until_7,
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/blcok-10.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_13: {
                template: Lang.template.maze_repeat_until_7,
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/blcok-11.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_14: {
                template: Lang.template.maze_repeat_until_7,
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/blcok-12.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_15: {
                template: Lang.template.maze_repeat_until_7,
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/bitmap/ws/tile_goal_04.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_repeat_until_goal: {
                parent: 'maze_repeat_until_3',
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/for.png',
                        size: 24,
                    },
                ],
            },
            maze_radar_check: {
                skeleton: 'basic_boolean_field',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.JUDGE,
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Menus.maze_distance1, '1'],
                            [Lang.Menus.maze_distance2, '2'],
                        ],
                        value: '1',
                        fontSize: 11,
                    },
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Menus.maze_object_trap, 'TRAP'],
                            [Lang.Menus.maze_object_monster, 'MONSTER'],
                            [Lang.Menus.maze_object_obstacle1, 'OBSTACLE'],
                        ],
                        value: 'TRAP',
                        fontSize: 11,
                    },
                ],
                paramsKeyMap: {
                    DISTANCE: 0,
                    TYPE: 1,
                },
                func(sprite, script) {
                    const distance = script.getNumberField('DISTANCE', script);
                    const type = script.getField('TYPE', script);

                    const entityId = Ntry.getRadarEntityIdByDistance(distance);
                    let tileType;
                    if (entityId) {
                        const tileComp = Ntry.entityManager.getComponent(
                            entityId,
                            Ntry.STATIC.TILE
                        );
                        switch (tileComp.tileType) {
                            case Ntry.STATIC.OBSTACLE_HOLE:
                                tileType = 'TRAP';
                                break;
                            case Ntry.STATIC.OBSTACLE_ENERMY1:
                            case Ntry.STATIC.OBSTACLE_ENERMY2:
                            case Ntry.STATIC.OBSTACLE_ENERMY3:
                            case Ntry.STATIC.OBSTACLE_ENERMY4:
                            case Ntry.STATIC.OBSTACLE_ENERMY5:
                                tileType = 'MONSTER';
                                break;
                            case Ntry.STATIC.OBSTACLE_IRON:
                                tileType = 'OBSTACLE';
                                break;
                        }
                    } else {
                        tileType = 'TRAP';
                    }

                    if (type === tileType) {
                        return true;
                    } else {
                        return false;
                    }
                },
            },
            // TODO: 해당 부분 수정 필요
            maze_step_if_5: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', 'front == bee'],
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/ntry/bitmap/maze2/obstacle_01.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    if (this.isContinue) {
                        return;
                    }

                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);

                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }

                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);

                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);

                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_BEE,
                        }
                    );

                    this.isContinue = true;

                    const statement = this.block.statements[0];
                    if (fitEntities.length === 0) {
                        return;
                    } else if (statement.getBlocks().length === 0) {
                        return;
                    } else {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            // TODO: 해당 부분 수정 필요
            maze_step_if_6: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', 'front == bee'],
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/maze/bitmap/stage4/road_4_01.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    if (this.isContinue) {
                        return;
                    }

                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);

                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }

                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);

                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);

                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.ROAD,
                        }
                    );

                    this.isContinue = true;

                    const statement = this.block.statements[0];
                    if (fitEntities.length > 0) {
                        return;
                    } else if (statement.getBlocks().length === 0) {
                        return;
                    } else {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            // TODO: 해당 부분 수정 필요
            maze_step_if_7: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', 'front == ice'],
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/maze/bitmap/stage4/obj_ice_01.png',
                        size: 18,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    if (this.isContinue) {
                        return;
                    }

                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);

                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }

                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);

                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);

                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_ICE,
                        }
                    );

                    this.isContinue = true;

                    const statement = this.block.statements[0];
                    if (fitEntities.length === 0) {
                        return;
                    } else if (statement.getBlocks().length === 0) {
                        return;
                    } else {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            maze_step_if_8: {
                parent: '_if',
                class: '',
                syntax: { js: [], py: [] },
            },
            maze_step_if_mushroom: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', 'front == mushroom'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/mushroom.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    if (this.isContinue) {
                        return;
                    }
                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);
                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }
                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);
                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);
                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_MUSHROOM,
                        }
                    );
                    this.isContinue = true;
                    const statement = this.block.statements[0];
                    if (fitEntities.length === 0) {
                        return;
                    } else if (statement.getBlocks().length === 0) {
                        return;
                    } else {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            maze_step_if_lupin: {
                skeleton: 'basic_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', 'front == lupin'],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/lupin.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                func() {
                    if (this.isContinue) {
                        return;
                    }
                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);
                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }
                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);
                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 2);
                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_LUPIN,
                        }
                    );
                    this.isContinue = true;
                    const statement = this.block.statements[0];
                    if (fitEntities.length === 0) {
                        return;
                    } else if (statement.getBlocks().length === 0) {
                        return;
                    } else {
                        this.executor.stepInto(statement);
                        return Entry.STATIC.BREAK;
                    }
                },
            },
            maze_step_if_else_road: {
                skeleton: 'basic_double_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                    {
                        type: 'LineBreak',
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                    {
                        accept: 'basic',
                    },
                ],
                statementsKeyMap: {
                    STACK_IF: 0,
                    STACK_ELSE: 1,
                },
                func(sprite, script) {
                    if (script.isCondition) {
                        delete script.isCondition;
                        return script.callReturn();
                    }
                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);
                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }
                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);
                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);
                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.ROAD,
                        }
                    );
                    script.isCondition = true;
                    if (fitEntities.length) {
                        return script.getStatement('STACK_IF', script);
                    } else {
                        return script.getStatement('STACK_ELSE', script);
                    }
                },
            },
            maze_step_if_else_mushroom: {
                skeleton: 'basic_double_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/mushroom.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                    {
                        type: 'LineBreak',
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                    {
                        accept: 'basic',
                    },
                ],
                statementsKeyMap: {
                    STACK_IF: 0,
                    STACK_ELSE: 1,
                },
                func(sprite, script) {
                    if (script.isCondition) {
                        delete script.isCondition;
                        return script.callReturn();
                    }
                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);
                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }
                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);
                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);
                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_MUSHROOM,
                        }
                    );
                    script.isCondition = true;
                    if (fitEntities.length) {
                        return script.getStatement('STACK_IF', script);
                    } else {
                        return script.getStatement('STACK_ELSE', script);
                    }
                },
            },
            maze_step_if_else_lupin: {
                skeleton: 'basic_double_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/lupin.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                    {
                        type: 'LineBreak',
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                    {
                        accept: 'basic',
                    },
                ],
                statementsKeyMap: {
                    STACK_IF: 0,
                    STACK_ELSE: 1,
                },
                func(sprite, script) {
                    if (script.isCondition) {
                        delete script.isCondition;
                        return script.callReturn();
                    }
                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);
                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }
                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);
                    const grid = { x: gridComp.x, y: gridComp.y };
                    Ntry.addVectorByDirection(grid, unitComp.direction, 2);
                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.OBSTACLE_LUPIN,
                        }
                    );
                    script.isCondition = true;
                    if (fitEntities.length) {
                        return script.getStatement('STACK_IF', script);
                    } else {
                        return script.getStatement('STACK_ELSE', script);
                    }
                },
            },
            maze_step_if_else_ladder: {
                skeleton: 'basic_double_loop',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.FLOW,
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/ic_ladder.png',
                        size: 24,
                    },
                    {
                        type: 'Image',
                        img: '/img/assets/week/blocks/if.png',
                        size: 24,
                    },
                    {
                        type: 'LineBreak',
                    },
                ],
                statements: [
                    {
                        accept: 'basic',
                    },
                    {
                        accept: 'basic',
                    },
                ],
                statementsKeyMap: {
                    STACK_IF: 0,
                    STACK_ELSE: 1,
                },
                func(sprite, script) {
                    if (script.isCondition) {
                        delete script.isCondition;
                        return script.callReturn();
                    }
                    const entities = Ntry.entityManager.getEntitiesByComponent(Ntry.STATIC.UNIT);
                    let entity;
                    for (const key in entities) {
                        entity = entities[key];
                    }
                    const unitComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.UNIT);
                    const gridComp = Ntry.entityManager.getComponent(entity.id, Ntry.STATIC.GRID);
                    const grid = { x: gridComp.x, y: gridComp.y };
                    if (grid.y > 3) {
                        grid.y = 2;
                    }
                    Ntry.addVectorByDirection(grid, unitComp.direction, 1);
                    const fitEntities = Ntry.entityManager.find(
                        {
                            type: Ntry.STATIC.GRID,
                            x: grid.x,
                            y: grid.y,
                        },
                        {
                            type: Ntry.STATIC.TILE,
                            tileType: Ntry.STATIC.LADDER,
                        }
                    );
                    script.isCondition = true;
                    if (fitEntities.length) {
                        return script.getStatement('STACK_IF', script);
                    } else {
                        return script.getStatement('STACK_ELSE', script);
                    }
                },
            },
            maze_step_if_else: {
                parent: 'if_else',
                class: '',
                syntax: { js: [], py: [] },
            },
            test_wrapper: {
                skeleton: 'basic',
                mode: 'maze',
                color: EntryStatic.colorSet.block.default.START,
                params: [
                    {
                        type: 'Block',
                        accept: 'basic_boolean_field',
                        value: [
                            {
                                type: 'test',
                                params: [30, 50],
                            },
                        ],
                    },
                    {
                        type: 'Dropdown',
                        options: [
                            [1, 1],
                            [2, 2],
                            [3, 3],
                            [4, 4],
                            [5, 5],
                            [6, 6],
                            [7, 7],
                            [8, 8],
                            [9, 9],
                            [10, 10],
                        ],
                        value: 1,
                    },
                ],
            },
            basic_button: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.BUTTON_BACKGROUND,
                params: [
                    {
                        type: 'Text',
                        text: 'basic button',
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
            },
            //endregion basic 기본
        };
    },
};
