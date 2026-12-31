'use strict';

// block_entry.js 의 getBlocks 가 정의하던 블록 중 모양·효과·크기, 표 필드·지역 목록, 회전·방향 블록.
// 블록 이름 순서가 Entry.block 의 키 순서가 되므로 block_entry.js 가 불러오는 순서를 바꾸지 않는다.

const DataTable = require('../../../class/DataTable').default;
const { getStateOptions, getCityOptions } = require('../../../util/location');

module.exports = {
    getBlocks() {
        return {
            //region basic 기본
            change_to_nth_shape: {
                color: EntryStatic.colorSet.block.default.LOOKS,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName: 'pictures',
                        fontSize: 11,
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/looks_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null, null],
                    type: 'change_to_nth_shape',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'shape',
                isNotFor: [],
                func(sprite, script) {
                    const imageId = script.getField('VALUE', script);
                    const picture = sprite.parent.getPicture(imageId);
                    sprite.setImage(picture);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            set_effect_volume: {
                color: EntryStatic.colorSet.block.default.LOOKS,
                skeleton: 'basic',
                statements: [],
                deprecated: true,
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Blocks.color, 'color'],
                            [Lang.Blocks.brightness, 'brightness'],
                            [Lang.Blocks.opacity, 'opacity'],
                        ],
                        value: 'color',
                        fontSize: 11,
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/looks_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        null,
                        {
                            type: 'number',
                            params: ['10'],
                        },
                        null,
                    ],
                    type: 'set_effect_volume',
                },
                paramsKeyMap: {
                    EFFECT: 0,
                    VALUE: 1,
                },
                class: 'effect',
                isNotFor: ['textBox'],
                func(sprite, script) {
                    const effect = script.getField('EFFECT', script);
                    const effectValue = script.getNumberValue('VALUE', script);
                    let effectName = '';
                    // lens, swriling, pixel, mosaic, blur 효과는 지원하지 않아 바꾸지 않는다.
                    if (effect === 'color') {
                        sprite.effect.hue = effectValue + sprite.effect.hue;
                        effectName = 'hue';
                    } else if (effect === 'brightness') {
                        sprite.effect.brightness = effectValue + sprite.effect.brightness;
                        effectName = 'brightness';
                    } else if (effect === 'opacity') {
                        sprite.effect.alpha = sprite.effect.alpha + effectValue / 100;
                        effectName = 'alpha';
                    }
                    sprite.applyFilter(true, [effectName]);
                    return script.callReturn();
                },
                syntax: { js: [], py: ['Entry.set_effect_volume(%1, %2)'] },
            },
            set_effect: {
                color: EntryStatic.colorSet.block.default.LOOKS,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Blocks.color, 'color'],
                            [Lang.Blocks.brightness, 'brightness'],
                            [Lang.Blocks.opacity, 'opacity'],
                        ],
                        value: 'color',
                        fontSize: 11,
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/looks_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        null,
                        {
                            type: 'number',
                            params: ['100'],
                        },
                        null,
                    ],
                    type: 'set_effect',
                },
                paramsKeyMap: {
                    EFFECT: 0,
                    VALUE: 1,
                },
                class: 'effect',
                isNotFor: ['textBox'],
                func(sprite, script) {
                    const effect = script.getField('EFFECT', script);
                    const effectValue = script.getNumberValue('VALUE', script);
                    let effectName = '';
                    // lens, swriling, pixel, mosaic, blur 효과는 지원하지 않아 바꾸지 않는다.
                    if (effect == 'color') {
                        sprite.effect.hue = effectValue;
                        effectName = 'hue';
                    } else if (effect == 'brightness') {
                        sprite.effect.brightness = effectValue;
                        effectName = 'brightness';
                    } else if (effect == 'opacity') {
                        sprite.effect.alpha = effectValue / 100;
                        effectName = 'alpha';
                    }
                    sprite.applyFilter(true, [effectName]);
                    return script.callReturn();
                },
                syntax: { js: [], py: ['Entry.set_effect(%1, %2)'] },
            },
            change_scale_percent: {
                color: EntryStatic.colorSet.block.default.LOOKS,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/looks_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        {
                            type: 'number',
                            params: ['10'],
                        },
                        null,
                    ],
                    type: 'change_scale_percent',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'scale',
                isNotFor: [],
                func(sprite, script) {
                    const scaleValue = (script.getNumberValue('VALUE', script) + 100) / 100;
                    sprite.setScaleX(sprite.getScaleX() * scaleValue);
                    sprite.setScaleY(sprite.getScaleY() * scaleValue);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            set_scale_percent: {
                color: EntryStatic.colorSet.block.default.LOOKS,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/looks_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        {
                            type: 'number',
                            params: ['100'],
                        },
                        null,
                    ],
                    type: 'set_scale_percent',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'scale',
                isNotFor: [],
                func(sprite, script) {
                    const scaleValue = script.getNumberValue('VALUE', script) / 100;
                    const snapshot = sprite.snapshot_;
                    sprite.setScaleX(scaleValue * snapshot.scaleX);
                    sprite.setScaleY(scaleValue * snapshot.scaleY);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            set_object_order: {
                color: EntryStatic.colorSet.block.default.LOOKS,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName: 'objectSequence',
                        fontSize: 11,
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/looks_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null, null],
                    type: 'set_object_order',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'z-index',
                isNotFor: [],
                func(sprite, script) {
                    const targetIndex = script.getField('VALUE', script);
                    const currentIndex = Entry.container.getCurrentObjects().indexOf(sprite.parent);

                    if (currentIndex > -1) {
                        return script.callReturn();
                    } else {
                        throw new Error('object is not available');
                    }
                },
                syntax: { js: [], py: [''] },
            },
            get_pictures: {
                color: EntryStatic.colorSet.block.default.LOOKS,
                outerLine: EntryStatic.colorSet.block.darken.LOOKS,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName: 'pictures',
                        // defaultValue: 'null',
                        fontSize: 10,
                        bgColor: EntryStatic.colorSet.block.darken.LOOKS,
                        arrowColor: EntryStatic.colorSet.arrow.default.LOOKS,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                func(sprite, script) {
                    return script.getStringField('VALUE');
                },
                syntax: {
                    js: [],
                    py: [
                        {
                            syntax: '%1',
                            keyOption: 'get_pictures',
                            textParams: [
                                {
                                    type: 'DropdownDynamic',
                                    value: null,
                                    menuName: 'pictures',
                                    fontSize: 11,
                                    arrowColor: EntryStatic.colorSet.arrow.default.LOOKS,
                                    converter: Entry.block.converters.returnStringKey,
                                },
                            ],
                        },
                    ],
                },
            },
            get_table_fields: {
                color: EntryStatic.colorSet.block.default.ANALYSIS,
                outerLine: EntryStatic.colorSet.block.darken.ANALYSIS,
                template: '%1  ',
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName() {
                            const value = this.getTargetValue('dataTables', true);
                            if (!value) {
                                return [[Lang.Blocks.no_target, 'null']];
                            }
                            const { fields = [] } = DataTable.getSource(value) || {};
                            return fields.map((label, index) => [label, index + 1]);
                        },
                        needDeepCopy: true,
                        fontSize: 11,
                        bgColor: EntryStatic.colorSet.block.darken.ANALYSIS,
                        arrowColor: EntryStatic.colorSet.common.WHITE,
                        defaultValue: (value, options) => {
                            if (options.length) {
                                return options[0][1];
                            }
                            return null;
                        },
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                func(sprite, script) {
                    return script.getStringField('VALUE');
                },
                syntax: {
                    js: [],
                    py: [
                        {
                            syntax: '%1',
                            keyOption: 'get_table_fields',
                            textParams: [
                                {
                                    type: 'DropdownDynamic',
                                    value: null,
                                    menuName: 'fields',
                                    fontSize: 11,
                                    arrowColor: EntryStatic.colorSet.common.WHITE,
                                    converter: Entry.block.converters.returnStringKey,
                                },
                            ],
                        },
                    ],
                },
            },

            get_korea_area_code: {
                color: EntryStatic.colorSet.block.default.EXPANSION,
                outerLine: EntryStatic.colorSet.block.darken.EXPANSION,
                template: '%1 %2 ',
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Dropdown',
                        options: getStateOptions(),
                        value: 'Seoul',
                        fontSize: 11,
                        bgColor: EntryStatic.colorSet.block.darken.EXPANSION,
                        arrowColor: EntryStatic.colorSet.common.WHITE,
                        dropdownSync: 'weather',
                    },
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName() {
                            const value = this.getTargetValue('weather');
                            if (!value) {
                                return [[Lang.Blocks.no_target, 'null']];
                            }
                            return getCityOptions(value);
                        },
                        needDeepCopy: true,
                        fontSize: 11,
                        bgColor: EntryStatic.colorSet.block.darken.EXPANSION,
                        arrowColor: EntryStatic.colorSet.common.WHITE,
                        defaultValue: (value, options) => {
                            if (options.length) {
                                return options[0][1];
                            }
                            return null;
                        },
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                paramsKeyMap: {
                    STATE: 0,
                    SUB_LOC: 1,
                },
                func(sprite, script) {
                    return Entry.EXPANSION_BLOCK.weather.getCityCode({
                        parent: script.getField('STATE'),
                        sub: script.getField('SUB_LOC'),
                    });
                },
                syntax: {
                    js: [],
                    py: [
                        {
                            type: 'Dropdown',
                            options: getStateOptions(),
                            value: 'Seoul',
                            fontSize: 11,
                            bgColor: EntryStatic.colorSet.block.darken.EXPANSION,
                            arrowColor: EntryStatic.colorSet.common.WHITE,
                            dropdownSync: 'weather',
                            converter: Entry.block.converters.returnStringValue,
                        },
                        {
                            type: 'DropdownDynamic',
                            value: null,
                            menuName() {
                                const value = this.getTargetValue('weather');
                                if (!value) {
                                    return [[Lang.Blocks.no_target, 'null']];
                                }
                                return getCityOptions(value);
                            },
                            needDeepCopy: true,
                            fontSize: 11,
                            bgColor: EntryStatic.colorSet.block.darken.EXPANSION,
                            arrowColor: EntryStatic.colorSet.common.WHITE,
                            defaultValue: (value, options) => {
                                if (options.length) {
                                    return options[0][1];
                                }
                                return null;
                            },
                            converter: Entry.block.converters.returnStringValue,
                        },
                    ],
                },
            },

            set_effect_amount: {
                color: EntryStatic.colorSet.block.default.LOOKS,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Blocks.color, 'color'],
                            [Lang.Blocks.brightness, 'brightness'],
                            [Lang.Blocks.transparency, 'transparency'],
                        ],
                        value: 'color',
                        fontSize: 11,
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/looks_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        null,
                        {
                            type: 'number',
                            params: ['10'],
                        },
                        null,
                    ],
                    type: 'set_effect_amount',
                },
                paramsKeyMap: {
                    EFFECT: 0,
                    VALUE: 1,
                },
                class: 'effect',
                isNotFor: ['textBox'],
                func(sprite, script) {
                    const effect = script.getField('EFFECT', script);
                    const effectValue = script.getNumberValue('VALUE', script);
                    let effectName = '';
                    if (effect === 'color') {
                        sprite.effect.hue = effectValue + sprite.effect.hue;
                        effectName = 'hue';
                    } else if (effect === 'brightness') {
                        sprite.effect.brightness = effectValue + sprite.effect.brightness;
                        effectName = 'brightness';
                    } else if (effect === 'transparency') {
                        sprite.effect.alpha = sprite.effect.alpha - effectValue / 100;
                        effectName = 'alpha';
                    }
                    sprite.applyFilter(true, [effectName]);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            set_entity_effect: {
                color: EntryStatic.colorSet.block.default.LOOKS,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Blocks.color, 'color'],
                            [Lang.Blocks.brightness, 'brightness'],
                            [Lang.Blocks.transparency, 'transparency'],
                        ],
                        value: 'color',
                        fontSize: 11,
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/looks_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        null,
                        {
                            type: 'number',
                            params: ['100'],
                        },
                        null,
                    ],
                    type: 'set_entity_effect',
                },
                paramsKeyMap: {
                    EFFECT: 0,
                    VALUE: 1,
                },
                class: 'effect',
                isNotFor: ['textBox'],
                func(sprite, script) {
                    const effect = script.getField('EFFECT', script);
                    const effectValue = script.getNumberValue('VALUE', script);
                    let effectName = '';
                    if (effect == 'color') {
                        sprite.effect.hue = effectValue;
                        effectName = 'hue';
                    } else if (effect == 'brightness') {
                        sprite.effect.brightness = effectValue;
                        effectName = 'brightness';
                    } else if (effect == 'transparency') {
                        sprite.effect.alpha = 1 - effectValue / 100;
                        effectName = 'alpha';
                    }
                    sprite.applyFilter(true, [effectName]);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            rotate_by_angle: {
                color: EntryStatic.colorSet.block.lighten.MOVING,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/moving_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        {
                            type: 'number',
                            params: ['90'],
                        },
                        null,
                    ],
                    type: 'rotate_by_angle',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'rotate',
                isNotFor: [],
                func(sprite, script) {
                    const value = script.getNumberValue('VALUE', script);
                    sprite.setRotation(sprite.getRotation() + value);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            rotate_by_angle_dropdown: {
                color: EntryStatic.colorSet.block.lighten.MOVING,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            ['45', '45'],
                            ['90', '90'],
                            ['135', '135'],
                            ['180', '180'],
                        ],
                        value: '45',
                        fontSize: 11,
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/moving_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: ['45', null],
                    type: 'rotate_by_angle_dropdown',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'ebs',
                isNotFor: [],
                func(sprite, script) {
                    const value = script.getField('VALUE', script);
                    sprite.setRotation(sprite.getRotation() + Number(value));
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            see_angle: {
                color: EntryStatic.colorSet.block.lighten.MOVING,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/moving_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        {
                            type: 'number',
                            params: ['90'],
                        },
                        null,
                    ],
                    type: 'see_angle',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'rotate',
                isNotFor: [],
                func(sprite, script) {
                    const value = script.getNumberValue('VALUE', script);
                    sprite.setDirection(value);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            see_direction: {
                color: EntryStatic.colorSet.block.lighten.MOVING,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName: 'sprites',
                        fontSize: 11,
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/moving_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null, null],
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                func(sprite, script) {
                    const targetId = script.getField('VALUE', script);
                    const targetEntity = Entry.container.getEntity(targetId);
                    const deltaX = targetEntity.getX() - sprite.getX();
                    const deltaY = targetEntity.getY() - sprite.getY();
                    if (deltaX >= 0) {
                        sprite.setRotation((Math.atan(deltaY / deltaX) / Math.PI) * 180 + 90);
                    } else {
                        sprite.setRotation((Math.atan(deltaY / deltaX) / Math.PI) * 180 + 270);
                    }
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            rotate_by_angle_time: {
                color: EntryStatic.colorSet.block.lighten.MOVING,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'angle',
                        params: ['90'],
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/moving_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        {
                            type: 'number',
                            params: ['2'],
                        },
                        null,
                        null,
                    ],
                    type: 'rotate_by_angle_time',
                },
                paramsKeyMap: {
                    VALUE: 1,
                },
                class: 'rotate',
                isNotFor: [],
                func(sprite, script) {
                    if (!script.isStart) {
                        const timeValue = script.getNumberValue('VALUE', script);
                        const angleValue = script.getNumberField('VALUE', script);
                        script.isStart = true;
                        script.frameCount = Math.floor(timeValue * Entry.FPS);
                        script.dAngle = angleValue / script.frameCount;
                    }
                    if (script.frameCount != 0) {
                        sprite.setRotation(sprite.getRotation() + script.dAngle);
                        script.frameCount--;
                        return script;
                    } else {
                        delete script.isStart;
                        delete script.frameCount;
                        return script.callReturn();
                    }
                },
                syntax: { js: [], py: [''] },
            },
            flip_arrow_horizontal: {
                color: EntryStatic.colorSet.block.lighten.MOVING,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Indicator',
                        img: 'block_icon/moving_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                func(sprite, script) {
                    sprite.setDirection(sprite.getDirection() + 180);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            flip_arrow_vertical: {
                color: EntryStatic.colorSet.block.lighten.MOVING,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Indicator',
                        img: 'block_icon/moving_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                func(sprite, script) {
                    sprite.setDirection(sprite.getDirection() + 180);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            see_angle_direction: {
                color: EntryStatic.colorSet.block.lighten.MOVING,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/moving_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        {
                            type: 'number',
                            params: ['90'],
                        },
                        null,
                    ],
                    type: 'see_angle_direction',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'rotate',
                isNotFor: [],
                func(sprite, script) {
                    const value = script.getNumberValue('VALUE', script);
                    const nativeDirection = sprite.getDirection() + sprite.getRotation();
                    sprite.setRotation(sprite.getRotation() + value - nativeDirection);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            rotate_direction: {
                color: EntryStatic.colorSet.block.lighten.MOVING,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/moving_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        {
                            type: 'number',
                            params: ['90'],
                        },
                        null,
                    ],
                    type: 'rotate_direction',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'rotate',
                isNotFor: [],
                func(sprite, script) {
                    const value = script.getNumberValue('VALUE', script);
                    sprite.setDirection(value + sprite.getDirection());
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            //endregion basic 기본
        };
    },
};
