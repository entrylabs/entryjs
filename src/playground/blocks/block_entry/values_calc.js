'use strict';

// block_entry.js 의 getBlocks 가 정의하던 블록 중 투명도, 숫자·각도·색 값, 좌표, 사칙연산, 타이머 블록.
// 블록 이름 순서가 Entry.block 의 키 순서가 되므로 block_entry.js 가 불러오는 순서를 바꾸지 않는다.

module.exports = {
    getBlocks() {
        return {
            //region basic 기본블록
            change_opacity: {
                color: EntryStatic.colorSet.block.default.BRUSH,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/brush_03.png',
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
                    type: 'change_opacity',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'brush_opacity',
                isNotFor: ['textBox'],
                func(sprite, script) {
                    let opacity = script.getNumberValue('VALUE', script);

                    if (!sprite.brush || !sprite.shapes.length) {
                        Entry.setBasicBrush(sprite);
                        sprite.brush.stop = true;
                    }
                    opacity = Entry.adjustValueWithMaxMin(sprite.brush.opacity + opacity, 0, 100);

                    if (sprite.brush) {
                        sprite.brush.opacity = opacity;
                        sprite.brush.endStroke();
                        const rgb = sprite.brush.rgb;
                        sprite.brush.beginStroke(
                            `rgba(${rgb.r},${rgb.g},${rgb.b},${sprite.brush.opacity / 100})`
                        );
                        sprite.brush.moveTo(sprite.getX(), sprite.getY() * -1);
                    }

                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            set_opacity: {
                color: EntryStatic.colorSet.block.default.BRUSH,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/brush_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        {
                            type: 'number',
                            params: ['50'],
                        },
                        null,
                    ],
                    type: 'set_opacity',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'brush_opacity',
                isNotFor: ['textBox'],
                func(sprite, script) {
                    const opacity = script.getNumberValue('VALUE', script);

                    if (!sprite.brush || !sprite.shapes.length) {
                        Entry.setBasicBrush(sprite);
                        sprite.brush.stop = true;
                    }

                    if (sprite.brush) {
                        sprite.brush.opacity = Entry.adjustValueWithMaxMin(opacity, 0, 100);
                        sprite.brush.endStroke();
                        const rgb = sprite.brush.rgb;
                        sprite.brush.beginStroke(
                            `rgba(${rgb.r},${rgb.g},${rgb.b},${sprite.brush.opacity / 100})`
                        );
                        sprite.brush.moveTo(sprite.getX(), sprite.getY() * -1);
                    }

                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            number: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'TextInput',
                        value: 10,
                    },
                ],
                events: {},
                def: {
                    params: [],
                },
                paramsKeyMap: {
                    NUM: 0,
                },
                func(sprite, script) {
                    return script.getField('NUM', script);
                },
                isPrimitive: true,
                syntax: {
                    js: ['Scope', '%1'],
                    py: [
                        {
                            syntax: '%1',
                            keyOption: 'number',
                            textParams: [
                                {
                                    type: 'TextInput',
                                    converter: Entry.block.converters.returnStringOrNumberByValue,
                                },
                            ],
                        },
                    ],
                },
            },
            angle: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'TextInput',
                        value: 90,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'angle',
                },
                paramsKeyMap: {
                    ANGLE: 0,
                },
                func(sprite, script) {
                    return script.getNumberField('ANGLE');
                },
                isPrimitive: true,
                syntax: {
                    js: [],
                    py: [
                        {
                            syntax: '%1',
                            keyOption: 'angle',
                            textParams: [
                                {
                                    type: 'Angle',
                                    converter: Entry.block.converters.returnRawNumberValueByKey,
                                },
                            ],
                        },
                    ],
                },
            },
            color: {
                color: EntryStatic.colorSet.block.default.BRUSH,
                outerLine: EntryStatic.colorSet.block.darken.BRUSH,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Color',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'color',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                func(sprite, script) {
                    return script.getField('VALUE');
                },
                syntax: {
                    js: [],
                    py: [
                        {
                            syntax: '%1',
                            keyOption: 'color',
                            textParams: [
                                {
                                    type: 'Color',
                                    converter: Entry.block.converters.returnStringValueUpperCase,
                                    codeMap: 'Entry.CodeMap.Entry.set_color[0]',
                                },
                            ],
                        },
                    ],
                },
            },
            text_color: {
                template: Lang.template.color,
                color: EntryStatic.colorSet.block.default.TEXT,
                outerLine: EntryStatic.colorSet.block.darken.TEXT,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Color',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'text_color',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                func(sprite, script) {
                    return script.getField('VALUE');
                },
                syntax: {
                    js: [],
                    py: [
                        {
                            syntax: '%1',
                            keyOption: 'text_color',
                            textParams: [
                                {
                                    type: 'Color',
                                    converter: Entry.block.converters.returnStringValueUpperCase,
                                    codeMap: 'Entry.CodeMap.Entry.set_text_color[0]',
                                },
                            ],
                        },
                    ],
                },
            },
            get_x_coordinate: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.CALC_get_x_coordinate,
                        color: '#3D3D3D',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'get_x_coordinate',
                },
                class: 'calc',
                isNotFor: [],
                func(sprite, script) {
                    return sprite.getX();
                },
                syntax: { js: [], py: [''] },
            },
            get_y_coordinate: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.CALC_get_y_coordinate,
                        color: '#3D3D3D',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'get_y_coordinate',
                },
                class: 'calc',
                isNotFor: [],
                func(sprite, script) {
                    return sprite.getY();
                },
                syntax: { js: [], py: [''] },
            },
            get_angle: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.CALC_get_angle,
                        color: '#3D3D3D',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                func(sprite, script) {
                    return parseFloat(sprite.getRotation().toFixed(1));
                },
                syntax: { js: [], py: [''] },
            },
            get_rotation_direction: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Blocks.CALC_rotation_value, 'ROTATION'],
                            [Lang.Blocks.CALC_direction_value, 'DIRECTION'],
                        ],
                        value: 'ROTATION',
                        fontSize: 11,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'get_rotation_direction',
                },
                paramsKeyMap: {
                    OPERATOR: 0,
                },
                class: 'calc',
                isNotFor: [],
                func(sprite, script) {
                    const o = script.getField('OPERATOR', script);
                    if (o.toUpperCase() == 'DIRECTION') {
                        return parseFloat(sprite.getDirection().toFixed(1));
                    } else {
                        return parseFloat(sprite.getRotation().toFixed(1));
                    }
                },
                syntax: { js: [], py: [''] },
            },
            calc_plus: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: '+',
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                func(sprite, script) {
                    const leftValue = script.getNumberValue('LEFTHAND', script);
                    const rightValue = script.getNumberValue('RIGHTHAND', script);
                    return leftValue + rightValue;
                },
                syntax: { js: [], py: [''] },
            },
            calc_minus: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: '-',
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                func(sprite, script) {
                    const leftValue = script.getNumberValue('LEFTHAND', script);
                    const rightValue = script.getNumberValue('RIGHTHAND', script);
                    return leftValue - rightValue;
                },
                syntax: { js: [], py: [''] },
            },
            calc_times: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: 'x',
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                func(sprite, script) {
                    const leftValue = script.getNumberValue('LEFTHAND', script);
                    const rightValue = script.getNumberValue('RIGHTHAND', script);
                    return leftValue * rightValue;
                },
                syntax: { js: [], py: [''] },
            },
            calc_divide: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: '/',
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                func(sprite, script) {
                    const leftValue = script.getNumberValue('LEFTHAND', script);
                    const rightValue = script.getNumberValue('RIGHTHAND', script);
                    return leftValue / rightValue;
                },
                syntax: { js: [], py: [''] },
            },
            calc_mod: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: '/',
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: Lang.Blocks.CALC_calc_mod_3,
                        color: '#3D3D3D',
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
                        {
                            type: 'number',
                            params: ['10'],
                        },
                        null,
                    ],
                    type: 'calc_mod',
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                class: 'calc',
                isNotFor: [],
                func(sprite, script) {
                    const leftValue = script.getNumberValue('LEFTHAND', script);
                    const rightValue = script.getNumberValue('RIGHTHAND', script);
                    return leftValue % rightValue;
                },
                syntax: { js: [], py: ['Entry.get_remainder(%1, %3)'] },
            },
            calc_share: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: '/',
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: '의 몫',
                        color: '#3D3D3D',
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
                        {
                            type: 'number',
                            params: ['10'],
                        },
                        null,
                    ],
                    type: 'calc_share',
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                class: 'calc',
                isNotFor: [],
                func(sprite, script) {
                    const leftValue = script.getNumberValue('LEFTHAND', script);
                    const rightValue = script.getNumberValue('RIGHTHAND', script);
                    return Math.floor(leftValue / rightValue);
                },
                syntax: { js: [], py: [''] },
            },
            reset_project_timer: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Text',
                        text: '초시계 초기화',
                        color: '#3D3D3D',
                    },
                ],
                events: {
                    viewAdd: [
                        function () {
                            if (Entry.engine) {
                                Entry.engine.showProjectTimer();
                            }
                        },
                    ],
                    viewDestroy: [
                        function (block, notIncludeSelf) {
                            if (Entry.engine) {
                                Entry.engine.hideProjectTimer(block, notIncludeSelf);
                            }
                        },
                    ],
                },
                def: {
                    params: [null],
                    type: 'reset_project_timer',
                },
                class: 'calc_timer',
                isNotFor: [],
                func(sprite, script) {
                    Entry.engine.updateProjectTimer(0);
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            set_visible_project_timer: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.CALC_timer_visible_1,
                        color: '#000',
                    },
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Blocks.CALC_timer_visible_show, 'SHOW'],
                            [Lang.Blocks.CALC_timer_visible_hide, 'HIDE'],
                        ],
                        value: 'SHOW',
                        fontSize: 11,
                        arrowColor: EntryStatic.colorSet.arrow.default.CALC,
                    },
                    {
                        type: 'Text',
                        text: Lang.Blocks.CALC_timer_visible_2,
                        color: '#000',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/calc_01.png',
                        size: 12,
                    },
                ],
                events: {
                    viewAdd: [
                        function () {
                            if (Entry.engine) {
                                Entry.engine.showProjectTimer();
                            }
                        },
                    ],
                    viewDestroy: [
                        function (block, notIncludeSelf) {
                            if (Entry.engine) {
                                Entry.engine.hideProjectTimer(block, notIncludeSelf);
                            }
                        },
                    ],
                },
                def: {
                    params: [null, 'HIDE', null, null],
                    type: 'set_visible_project_timer',
                },
                pyHelpDef: {
                    params: [null, 'A&value', null, null],
                    type: 'set_visible_project_timer',
                },
                paramsKeyMap: {
                    ACTION: 1,
                },
                class: 'calc_timer',
                isNotFor: [],
                func(sprite, script) {
                    const action = script.getField('ACTION');
                    const timer = Entry.engine.projectTimer;
                    if (action === 'SHOW') {
                        timer.setVisible(true);
                    } else {
                        timer.setVisible(false);
                    }

                    return script.callReturn();
                },
                syntax: {
                    js: [],
                    py: [
                        {
                            template: '%1 %2 %3',
                            syntax: 'Entry.timer_view(%2)',
                            textParams: [
                                {
                                    type: 'Text',
                                    text: 'Entry.timer_view(',
                                    color: '#000',
                                },
                                {
                                    type: 'Dropdown',
                                    options: [
                                        [Lang.Blocks.CALC_timer_visible_show, 'SHOW'],
                                        [Lang.Blocks.CALC_timer_visible_hide, 'HIDE'],
                                    ],
                                    value: 'SHOW',
                                    fontSize: 11,
                                    arrowColor: EntryStatic.colorSet.arrow.default.CALC,
                                    converter: Entry.block.converters.returnStringValueLowerCase,
                                    codeMap: 'Entry.CodeMap.Entry.set_visible_project_timer[1]',
                                },
                                {
                                    type: 'Text',
                                    text: ')',
                                    color: '#000',
                                },
                            ],
                        },
                    ],
                },
            },
            timer_variable: {
                color: EntryStatic.colorSet.block.lighten.CALC,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Text',
                        text: '초시계 값',
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Text',
                        text: ' ',
                        color: '#3D3D3D',
                    },
                ],
                events: {},
                def: {
                    params: [null, null],
                },
                func(sprite, script) {
                    return Entry.container.inputValue.getValue();
                },
                syntax: { js: [], py: [''] },
            },
            stop_run: {
                color: EntryStatic.colorSet.block.default.FLOW,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'Indicator',
                        img: 'block_icon/flow_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                func(sprite, script) {
                    return Entry.engine.toggleStop();
                },
                syntax: { js: [], py: [''] },
            },
            //endregion basic 기본블록
        };
    },
};
