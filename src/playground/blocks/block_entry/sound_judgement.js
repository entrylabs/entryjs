'use strict';

// block_entry.js 의 getBlocks 가 정의하던 블록 중 소리, 비교·논리, 키 입력, 글상자 블록.
// 블록 이름 순서가 Entry.block 의 키 순서가 되므로 block_entry.js 가 불러오는 순서를 바꾸지 않는다.

module.exports = {
    getBlocks() {
        return {
            //region basic 기본
            sound_something: {
                color: EntryStatic.colorSet.block.default.SOUND,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName: 'sounds',
                        fontSize: 11,
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/sound_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null, null],
                    type: 'sound_something',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'sound',
                isNotFor: [],
                func(sprite, script) {
                    const soundId = script.getField('VALUE', script);
                    const sounds = sprite.parent.sounds;
                    const isExist = Entry.isExist(soundId, 'id', sounds);
                    if (isExist) {
                        Entry.Utils.playSound(soundId);
                    }
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            sound_something_second: {
                color: EntryStatic.colorSet.block.default.SOUND,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName: 'sounds',
                        fontSize: 11,
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/sound_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        null,
                        {
                            type: 'number',
                            params: ['1'],
                        },
                        null,
                    ],
                    type: 'sound_something_second',
                },
                paramsKeyMap: {
                    VALUE: 0,
                    SECOND: 1,
                },
                class: 'sound',
                isNotFor: [],
                func(sprite, script) {
                    const soundId = script.getField('VALUE', script);
                    const timeValue = script.getNumberValue('SECOND', script);
                    const sounds = sprite.parent.sounds;
                    const isExist = Entry.isExist(soundId, 'id', sounds);
                    if (isExist) {
                        const instance = Entry.Utils.playSound(soundId);
                        Entry.Utils.addSoundInstances(instance);
                        setTimeout(() => {
                            instance.stop();
                        }, timeValue * 1000);
                    }
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            sound_something_wait: {
                color: EntryStatic.colorSet.block.default.SOUND,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName: 'sounds',
                        fontSize: 11,
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/sound_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null, null],
                    type: 'sound_something_wait',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'sound',
                isNotFor: [],
                func(sprite, script) {
                    if (!script.isPlay) {
                        script.isPlay = true;
                        script.playState = 1;
                        const soundId = script.getField('VALUE', script);
                        const sound = sprite.parent.getSound(soundId);
                        const sounds = sprite.parent.sounds;
                        const isExist = Entry.isExist(soundId, 'id', sounds);
                        if (isExist) {
                            const duration = Math.floor(
                                (sound.duration * 1000) / Entry.playbackRateValue
                            );
                            const instance = Entry.Utils.playSound(soundId);
                            Entry.Utils.addSoundInstances(instance);
                            setTimeout(() => {
                                script.playState = 0;
                            }, duration);
                        }
                        return script;
                    } else if (script.playState === 1) {
                        return script;
                    } else {
                        delete script.playState;
                        delete script.isPlay;
                        return script.callReturn();
                    }
                },
                syntax: { js: [], py: [''] },
            },
            sound_something_second_wait: {
                color: EntryStatic.colorSet.block.default.SOUND,
                skeleton: 'basic',
                statements: [],
                params: [
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName: 'sounds',
                        fontSize: 11,
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/sound_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [
                        null,
                        {
                            type: 'number',
                            params: ['1'],
                        },
                        null,
                    ],
                    type: 'sound_something_second_wait',
                },
                paramsKeyMap: {
                    VALUE: 0,
                    SECOND: 1,
                },
                class: 'sound',
                isNotFor: [],
                func(sprite, script) {
                    if (!script.isPlay) {
                        script.isPlay = true;
                        script.playState = 1;
                        const soundId = script.getField('VALUE', script);
                        const sounds = sprite.parent.sounds;
                        const isExist = Entry.isExist(soundId, 'id', sounds);
                        if (isExist) {
                            const instance = Entry.Utils.playSound(soundId);
                            const timeValue = script.getNumberValue('SECOND', script);
                            Entry.Utils.addSoundInstances(instance);
                            setTimeout(() => {
                                instance.stop();
                                script.playState = 0;
                            }, timeValue * 1000);
                            instance.addEventListener('complete', (e) => {});
                        }
                        return script;
                    } else if (script.playState == 1) {
                        return script;
                    } else {
                        delete script.isPlay;
                        delete script.playState;
                        return script.callReturn();
                    }
                },
                syntax: { js: [], py: [''] },
            },
            get_sounds: {
                color: EntryStatic.colorSet.block.default.SOUND,
                outerLine: EntryStatic.colorSet.block.darken.SOUND,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'DropdownDynamic',
                        value: null,
                        menuName: 'sounds',
                        fontSize: 10,
                        bgColor: EntryStatic.colorSet.block.darken.SOUND,
                        arrowColor: EntryStatic.colorSet.arrow.default.DEFAULT,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'get_sounds',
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
                            textParams: [
                                {
                                    type: 'DropdownDynamic',
                                    value: null,
                                    menuName: 'sounds',
                                    fontSize: 11,
                                    arrowColor: EntryStatic.colorSet.arrow.default.SOUND,
                                    converter: Entry.block.converters.returnStringKey,
                                },
                            ],
                            keyOption: 'get_sounds',
                        },
                    ],
                },
            },
            boolean_comparison: {
                color: EntryStatic.colorSet.block.default.JUDGE,
                skeleton: 'basic_boolean_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Dropdown',
                        options: [
                            ['=', 'EQUAL'],
                            ['<', 'SMALLER'],
                            ['>', 'BIGGER'],
                        ],
                        value: 'EQUAL',
                        fontSize: 11,
                    },
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'boolean_comparison',
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    OPERATOR: 1,
                    RIGHTHAND: 2,
                },
                func(sprite, script) {
                    const operator = script.getField('OPERATOR', script);
                    const leftValue = script.getNumberValue('LEFTHAND', script);
                    const rightValue = script.getNumberValue('RIGHTHAND', script);
                    if (operator === 'EQUAL') {
                        return leftValue === rightValue;
                    } else if (operator === 'BIGGER') {
                        return leftValue > rightValue;
                    } else {
                        return leftValue < rightValue;
                    }
                },
                syntax: { js: [], py: [''] },
            },
            boolean_equal: {
                color: EntryStatic.colorSet.block.default.JUDGE,
                skeleton: 'basic_boolean_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: '=',
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'string',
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
                    ],
                    type: 'boolean_equal',
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                class: 'boolean_compare',
                isNotFor: [],
                func(sprite, script) {
                    const leftValue = script.getStringValue('LEFTHAND', script);
                    const rightValue = script.getStringValue('RIGHTHAND', script);
                    return leftValue == rightValue;
                },
                syntax: { js: [], py: [''] },
            },
            boolean_bigger: {
                color: EntryStatic.colorSet.block.default.JUDGE,
                skeleton: 'basic_boolean_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: '>',
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'string',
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
                    ],
                    type: 'boolean_bigger',
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                class: 'boolean_compare',
                isNotFor: [],
                func(sprite, script) {
                    const leftValue = script.getNumberValue('LEFTHAND', script);
                    const rightValue = script.getNumberValue('RIGHTHAND', script);
                    return leftValue > rightValue;
                },
                syntax: { js: [], py: [''] },
            },
            boolean_smaller: {
                color: EntryStatic.colorSet.block.default.JUDGE,
                skeleton: 'basic_boolean_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'string',
                    },
                    {
                        type: 'Text',
                        text: '<',
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'string',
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
                    ],
                    type: 'boolean_smaller',
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                class: 'boolean_compare',
                isNotFor: [],
                func(sprite, script) {
                    const leftValue = script.getNumberValue('LEFTHAND', script);
                    const rightValue = script.getNumberValue('RIGHTHAND', script);
                    return leftValue < rightValue;
                },
                syntax: { js: [], py: [''] },
            },
            boolean_and: {
                color: EntryStatic.colorSet.block.default.JUDGE,
                skeleton: 'basic_boolean_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'boolean',
                    },
                    {
                        type: 'Text',
                        text: Lang.Blocks.JUDGEMENT_boolean_and,
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'boolean',
                    },
                ],
                events: {},
                def: {
                    params: [
                        {
                            type: 'True',
                        },
                        null,
                        {
                            type: 'True',
                        },
                    ],
                    type: 'boolean_and',
                },
                pyHelpDef: {
                    params: [
                        {
                            type: 'boolean_shell',
                            params: ['A'],
                        },
                        null,
                        {
                            type: 'boolean_shell',
                            params: ['B'],
                        },
                    ],
                    type: 'boolean_and',
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                class: 'boolean',
                isNotFor: [],
                func(sprite, script) {
                    const leftValue = script.getBooleanValue('LEFTHAND', script);
                    const rightValue = script.getBooleanValue('RIGHTHAND', script);
                    return leftValue && rightValue;
                },
                syntax: {
                    js: [],
                    py: [
                        {
                            syntax: '(%1 and %3)',
                            template: '%1 and %3',
                            blockType: 'param',
                            dic: '&&',
                        },
                    ],
                },
            },
            boolean_or: {
                color: EntryStatic.colorSet.block.default.JUDGE,
                skeleton: 'basic_boolean_field',
                statements: [],
                params: [
                    {
                        type: 'Block',
                        accept: 'boolean',
                    },
                    {
                        type: 'Text',
                        text: Lang.Blocks.JUDGEMENT_boolean_or,
                        color: '#3D3D3D',
                    },
                    {
                        type: 'Block',
                        accept: 'boolean',
                    },
                ],
                events: {},
                def: {
                    params: [{ type: 'True' }, null, { type: 'False' }],
                    type: 'boolean_or',
                },
                pyHelpDef: {
                    params: [
                        {
                            type: 'boolean_shell',
                            params: ['A'],
                        },
                        null,
                        {
                            type: 'boolean_shell',
                            params: ['B'],
                        },
                    ],
                    type: 'boolean_or',
                },
                paramsKeyMap: {
                    LEFTHAND: 0,
                    RIGHTHAND: 2,
                },
                class: 'boolean',
                isNotFor: [],
                func(sprite, script) {
                    const leftValue = script.getBooleanValue('LEFTHAND', script);
                    const rightValue = script.getBooleanValue('RIGHTHAND', script);
                    return leftValue || rightValue;
                },
                syntax: {
                    js: [],
                    py: [
                        {
                            syntax: '(%1 or %3)',
                            template: '%1 or %3',
                            blockType: 'param',
                            dic: '||',
                        },
                    ],
                },
            },
            true_or_false: {
                color: EntryStatic.colorSet.block.default.JUDGE,
                skeleton: 'basic_boolean_field',
                statements: [],
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            [Lang.Blocks.JUDGEMENT_true, 'true'],
                            [Lang.Blocks.JUDGEMENT_false, 'false'],
                        ],
                        value: 'true',
                        fontSize: 11,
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
                    const value = script.children[0].textContent;
                    return value === 'true';
                },
                syntax: { js: [], py: [''] },
            },
            True: {
                color: EntryStatic.colorSet.block.default.JUDGE,
                skeleton: 'basic_boolean_field',
                statements: [],
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.JUDGEMENT_true,
                        color: EntryStatic.colorSet.common.WHITE,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'True',
                },
                func(sprite, script) {
                    return true;
                },
                isPrimitive: true,
                syntax: { js: ['Scope', 'true'], py: ['True'] },
            },
            False: {
                color: EntryStatic.colorSet.block.default.JUDGE,
                skeleton: 'basic_boolean_field',
                statements: [],
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.JUDGEMENT_false,
                        color: EntryStatic.colorSet.common.WHITE,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'False',
                },
                func(sprite, script) {
                    return false;
                },
                isPrimitive: true,
                syntax: { js: [], py: ['False'] },
            },
            press_some_key: {
                color: EntryStatic.colorSet.block.default.START,
                skeleton: 'basic_event',
                statements: [],
                params: [
                    {
                        type: 'Indicator',
                        img: 'block_icon/start_icon_keyboard.png',
                        size: 17,
                        position: {
                            x: 0,
                            y: -2,
                        },
                    },
                    {
                        type: 'Dropdown',
                        options: [
                            ['q', 81],
                            ['w', 87],
                            ['e', 69],
                            ['r', 82],
                            ['a', 65],
                            ['s', 83],
                            ['d', 68],
                            ['위쪽 화살표', 38],
                            ['아래쪽 화살표', 40],
                            ['왼쪽 화살표', 37],
                            ['오른쪽 화살표', 39],
                            ['엔터', 13],
                            ['스페이스', 32],
                        ],
                        value: 81,
                        fontSize: 11,
                    },
                    {
                        type: 'Indicator',
                        img: 'block_icon/start_03.png',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null, null, null],
                },
                paramsKeyMap: {
                    VALUE: 1,
                },
                func(sprite, script) {
                    return script.callReturn();
                },
                syntax: { js: [], py: [''] },
            },
            text: {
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
                    type: 'text',
                },
                paramsKeyMap: {
                    NAME: 0,
                },
                func(sprite, script) {
                    return script.getField('NAME', script);
                },
                isPrimitive: true,
                syntax: {
                    js: ['Scope', '%1'],
                    py: [
                        {
                            syntax: '%1',
                            keyOption: 'text',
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
            options_for_list: {
                color: EntryStatic.colorSet.block.default.VARIABLE,
                skeleton: 'basic_string_field',
                statements: [],
                params: [
                    {
                        type: 'Dropdown',
                        options: [
                            ['첫번째', 'FIRST'],
                            ['마지막', 'LAST'],
                            ['무작위', 'RANDOM'],
                        ],
                        value: 'FIRST',
                        fontSize: 11,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                },
                paramsKeyMap: {
                    OPERATOR: 0,
                },
                func(sprite, script) {
                    return script.getField('OPERATOR', script);
                },
                syntax: { js: [], py: [''] },
            },
            //endregion basic 기본
        };
    },
};
