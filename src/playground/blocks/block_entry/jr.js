'use strict';

// block_entry.js 의 getBlocks 가 정의하던 블록 중 실행 기본 틀(run, mutant)과 엔트리 주니어(jr_) 블록.
// 블록 이름 순서가 Entry.block 의 키 순서가 되므로 block_entry.js 가 불러오는 순서를 바꾸지 않는다.

module.exports = {
    getBlocks() {
        return {
            //region basic 기본
            run: {
                skeleton: 'basic',
                color: EntryStatic.colorSet.block.default.START,
                contents: ['this is', 'basic block'],
            },
            mutant: {
                skeleton: 'basic',
                event: 'start',
                color: EntryStatic.colorSet.block.default.START,
                params: [],
                changeEvent: {
                    _listeners: [],
                },
            },
            jr_start: {
                skeleton: 'pebble_event',
                event: 'start',
                color: EntryStatic.colorSet.block.default.START,
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/ntry/bitmap/jr/block_play_image.png',
                        highlightColor: EntryStatic.colorSet.block.default.START,
                        position: {
                            x: 0,
                            y: 0,
                        },
                        size: 22,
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
                },
            },
            jr_repeat: {
                skeleton: 'pebble_loop',
                color: '#127CDB',
                params: [
                    {
                        type: 'Text',
                        text: '',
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
                        value: 3,
                        fontSize: 14,
                        roundValue: 3,
                    },
                ],
                statements: [{ accept: 'pebble_basic' }],
                func() {
                    if (this.repeatCount === undefined) {
                        this.repeatCount = this.block.params[1];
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
            jr_item: {
                skeleton: 'pebble_basic',
                color: '#F46C6C',
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/ntry/bitmap/jr/block_item_image.png',
                        highlightColor: EntryStatic.colorSet.common.WHITE,
                        position: {
                            x: 83,
                            y: 0,
                        },
                        size: 22,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            Ntry.dispatchEvent('getItem');
                            self.isAction = false;
                        };
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.GET_ITEM, callBack);
                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            cparty_jr_item: {
                skeleton: 'pebble_basic',
                color: '#8ABC1D',
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/ntry/bitmap/cpartyjr/pen.png',
                        highlightColor: EntryStatic.colorSet.common.WHITE,
                        position: {
                            x: 83,
                            y: 0,
                        },
                        size: 22,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            Ntry.dispatchEvent('getItem');
                            self.isAction = false;
                        };
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.GET_ITEM, callBack);
                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
            },
            jr_north: {
                skeleton: 'pebble_basic',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/ntry/bitmap/jr/block_up_image.png',
                        position: {
                            x: 83,
                            y: 0,
                        },
                        size: 22,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const STATIC = Ntry.STATIC;
                        const self = this;
                        const callBack = function () {
                            window.setTimeout(() => {
                                Ntry.dispatchEvent('unitAction', Ntry.STATIC.WALK, () => {
                                    self.isAction = false;
                                });
                            }, 3);
                        };
                        let actionType;
                        switch (Ntry.unitComp.direction) {
                            case Ntry.STATIC.EAST:
                                actionType = STATIC.TURN_LEFT;
                                break;
                            case Ntry.STATIC.SOUTH:
                                actionType = STATIC.HALF_ROTATION;
                                break;
                            case Ntry.STATIC.WEST:
                                actionType = STATIC.TURN_RIGHT;
                                break;
                            default:
                                callBack();
                                break;
                        }
                        if (actionType) {
                            Ntry.dispatchEvent('unitAction', actionType, callBack);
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
            jr_east: {
                skeleton: 'pebble_basic',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/ntry/bitmap/jr/block_right_image.png',
                        position: {
                            x: 83,
                            y: 0,
                        },
                        size: 22,
                    },
                ],
                func() {
                    const STATIC = Ntry.STATIC;

                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const self = this;
                        const callBack = function () {
                            window.setTimeout(() => {
                                Ntry.dispatchEvent('unitAction', STATIC.WALK, () => {
                                    self.isAction = false;
                                });
                            }, 3);
                        };

                        // turn direction
                        let actionType;
                        switch (Ntry.unitComp.direction) {
                            case STATIC.SOUTH:
                                actionType = STATIC.TURN_LEFT;
                                break;
                            case STATIC.WEST:
                                actionType = STATIC.HALF_ROTATION;
                                break;
                            case STATIC.NORTH:
                                actionType = STATIC.TURN_RIGHT;
                                break;
                            default:
                                callBack();
                                break;
                        }
                        if (actionType) {
                            Ntry.dispatchEvent('unitAction', actionType, callBack);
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
            jr_south: {
                skeleton: 'pebble_basic',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/ntry/bitmap/jr/block_down_image.png',
                        position: {
                            x: 83,
                            y: 0,
                        },
                        size: 22,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const STATIC = Ntry.STATIC;
                        const self = this;
                        const callBack = function () {
                            window.setTimeout(() => {
                                Ntry.dispatchEvent('unitAction', Ntry.STATIC.WALK, () => {
                                    self.isAction = false;
                                });
                            }, 3);
                        };

                        // turn direction
                        let actionType;
                        switch (Ntry.unitComp.direction) {
                            case STATIC.EAST:
                                actionType = STATIC.TURN_RIGHT;
                                break;
                            case STATIC.NORTH:
                                actionType = STATIC.HALF_ROTATION;
                                break;
                            case STATIC.WEST:
                                actionType = STATIC.TURN_LEFT;
                                break;
                            default:
                                callBack();
                                break;
                        }
                        if (actionType) {
                            Ntry.dispatchEvent('unitAction', actionType, callBack);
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
            jr_west: {
                skeleton: 'pebble_basic',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                params: [
                    {
                        type: 'Indicator',
                        img: '../../../img/assets/ntry/bitmap/jr/block_left_image.png',
                        position: {
                            x: 83,
                            y: 0,
                        },
                        size: 22,
                    },
                ],
                func() {
                    if (!this.isContinue) {
                        this.isContinue = true;
                        this.isAction = true;
                        const STATIC = Ntry.STATIC;
                        const self = this;
                        const callBack = function () {
                            window.setTimeout(() => {
                                Ntry.dispatchEvent('unitAction', STATIC.WALK, () => {
                                    self.isAction = false;
                                });
                            }, 3);
                        };

                        // turn direction
                        let actionType;
                        switch (Ntry.unitComp.direction) {
                            case STATIC.SOUTH:
                                actionType = STATIC.TURN_RIGHT;
                                break;
                            case STATIC.EAST:
                                actionType = STATIC.HALF_ROTATION;
                                break;
                            case STATIC.NORTH:
                                actionType = STATIC.TURN_LEFT;
                                break;
                            default:
                                callBack();
                                break;
                        }
                        if (actionType) {
                            Ntry.dispatchEvent('unitAction', actionType, callBack);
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
            jr_start_basic: {
                skeleton: 'basic_event',
                event: 'start',
                color: EntryStatic.colorSet.block.default.START,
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
                    {
                        text: '시작하기를 클릭했을때',
                        type: 'Text',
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
                },
            },
            jr_go_straight: {
                skeleton: 'basic',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/ntry/bitmap/jr/cparty_go_straight.png',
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
                syntax: ['Scope', 'move'],
            },
            jr_turn_left: {
                skeleton: 'basic',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/ntry/bitmap/jr/cparty_rotate_l.png',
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
                syntax: ['Scope', 'left'],
            },
            jr_turn_right: {
                skeleton: 'basic',
                color: EntryStatic.colorSet.block.lighten.MOVING,
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/ntry/bitmap/jr/cparty_rotate_r.png',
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
                syntax: ['Scope', 'right'],
            },
            jr_go_slow: {
                skeleton: 'basic',
                color: '#f46c6c',
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/ntry/bitmap/jr/cparty_go_slow.png',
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
                        Ntry.dispatchEvent('unitAction', Ntry.STATIC.GO_SLOW, callBack);

                        return Entry.STATIC.BREAK;
                    } else if (this.isAction) {
                        return Entry.STATIC.BREAK;
                    } else {
                        delete this.isAction;
                        delete this.isContinue;
                    }
                },
                syntax: ['Scope', 'move_slowly'],
            },
            jr_repeat_until_dest: {
                skeleton: 'basic_loop',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicWhile', 'true'],
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/ntry/bitmap/jr/jr_goal_image.png',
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
            jr_if_construction: {
                skeleton: 'basic_loop',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', "front == 'wall'"],
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/ntry/bitmap/jr/jr_construction_image.png',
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
                            tileType: Ntry.STATIC.OBSTACLE_REPAIR,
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
            jr_if_speed: {
                skeleton: 'basic_loop',
                color: EntryStatic.colorSet.block.default.FLOW,
                syntax: ['BasicIf', "front == 'hump'"],
                params: [
                    {
                        type: 'Image',
                        img: '../../../img/assets/ntry/bitmap/jr/jr_speed_image.png',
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
                            tileType: Ntry.STATIC.OBSTACLE_SLOW,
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
        };
    },
};
