'use strict';

// block_entry.js 의 getBlocks 가 정의하던 블록 중 숨김(hidden_) 블록과 boolean_shell.
// 블록 이름 순서가 Entry.block 의 키 순서가 되므로 block_entry.js 가 불러오는 순서를 바꾸지 않는다.

module.exports = {
    getBlocks() {
        return {
            //region basic 기본
            hidden: {
                color: EntryStatic.colorSet.block.default.HIDDEN,
                outerLine: EntryStatic.colorSet.block.darken.HIDDEN,
                skeleton: 'basic',
                template: '         %1       %2',
                statements: [],
                params: [
                    {
                        type: 'TextInput',
                        value: '?',
                        clearBG: true,
                        color: 'white',
                        fontSize: 12,
                    },
                    {
                        type: 'Indicator',
                        color: '#6B6B6B',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'hidden',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'etc',
                isNotFor: [],
                func() {},
            },
            hidden_event: {
                color: EntryStatic.colorSet.block.default.HIDDEN,
                outerLine: EntryStatic.colorSet.block.darken.HIDDEN,
                skeleton: 'basic_event',
                template: '         %1       ',
                statements: [],
                params: [
                    {
                        type: 'TextInput',
                        value: '?',
                        clearBG: true,
                        color: 'white',
                        fontSize: 12,
                    },
                    {
                        type: 'Indicator',
                        color: '#6B6B6B',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'hidden_event',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'etc',
                isNotFor: [],
                func() {},
            },
            hidden_loop: {
                color: EntryStatic.colorSet.block.default.HIDDEN,
                outerLine: EntryStatic.colorSet.block.darken.HIDDEN,
                skeleton: 'basic_loop',
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                params: [
                    {
                        type: 'Image',
                        img: '/img/assets/maze/icon/group.png',
                        size: {
                            width: 47,
                            height: 20,
                        },
                    },
                    {
                        type: 'Indicator',
                        color: '#6B6B6B',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'hidden_if',
                },
                class: 'etc',
                isNotFor: [],
                func() {},
            },
            hidden_loop2: {
                color: EntryStatic.colorSet.block.default.HIDDEN,
                outerLine: EntryStatic.colorSet.block.darken.HIDDEN,
                skeleton: 'basic_loop',
                template: '         %1       ',
                statements: [
                    {
                        accept: 'basic',
                    },
                ],
                params: [
                    {
                        type: 'TextInput',
                        value: '?',
                        clearBG: true,
                        color: 'white',
                        fontSize: 12,
                    },
                    {
                        type: 'Indicator',
                        color: '#6B6B6B',
                        size: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'hidden_loop2',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'etc',
                isNotFor: [],
                func() {},
            },
            hidden_if_else: {
                color: EntryStatic.colorSet.block.default.HIDDEN,
                outerLine: EntryStatic.colorSet.block.darken.HIDDEN,
                skeleton: 'basic_double_loop',
                template: '         %1       %2%3',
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
                        type: 'TextInput',
                        value: '?',
                        clearBG: true,
                        color: 'white',
                        fontSize: 12,
                    },
                    {
                        type: 'Indicator',
                        color: '#6B6B6B',
                        size: 12,
                    },
                    {
                        type: 'LineBreak',
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'hidden_if',
                },
                class: 'etc',
                isNotFor: [],
                func() {},
            },
            hidden_if_else2: {
                color: EntryStatic.colorSet.block.default.HIDDEN,
                outerLine: EntryStatic.colorSet.block.darken.HIDDEN,
                skeleton: 'basic_double_loop',
                template: '         %1       %2%3      %4       ',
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
                        type: 'TextInput',
                        value: '?',
                        clearBG: true,
                        color: 'white',
                        fontSize: 12,
                    },
                    {
                        type: 'Indicator',
                        color: '#6B6B6B',
                        size: 12,
                    },
                    {
                        type: 'LineBreak',
                    },
                    {
                        type: 'TextInput',
                        value: '?',
                        clearBG: true,
                        color: 'white',
                        fontSize: 12,
                    },
                ],
                events: {},
                def: {
                    params: [null],
                    type: 'hidden_if_else2',
                },
                class: 'etc',
                isNotFor: [],
                func() {},
            },
            hidden_string: {
                color: EntryStatic.colorSet.block.default.HIDDEN,
                outerLine: EntryStatic.colorSet.block.darken.HIDDEN,
                skeleton: 'basic_string_field',
                template: '    %1    ',
                fontColor: EntryStatic.colorSet.common.WHITE,
                statements: [],
                params: [
                    {
                        type: 'TextInput',
                        value: '?',
                        clearBG: true,
                        color: 'white',
                        fontSize: 12,
                    },
                ],
                events: {},
                def: {
                    params: [],
                    type: 'hidden_string',
                },
                paramsKeyMap: {
                    VALUE: 0,
                },
                class: 'etc',
                isNotFor: [],
                func() {},
            },
            hidden_boolean: {
                color: EntryStatic.colorSet.block.default.HIDDEN,
                outerLine: EntryStatic.colorSet.block.darken.HIDDEN,
                skeleton: 'basic_boolean_field',
                template: '    %1    ',
                fontColor: EntryStatic.colorSet.common.WHITE,
                statements: [],
                params: [
                    {
                        type: 'TextInput',
                        value: '?',
                        clearBG: true,
                        color: 'white',
                        fontSize: 12,
                    },
                ],
                events: {},
                def: {
                    params: [],
                    type: 'hidden_boolean',
                },
                paramsKeyMap: {},
                class: 'etc',
                isNotFor: [],
                func() {},
            },
            //endregion basic 기본
            //region basic 기본
            boolean_shell: {
                color: EntryStatic.colorSet.block.default.JUDGE,
                skeleton: 'basic_boolean_field',
                template: '%1',
                isPrimitive: true,
                params: [
                    {
                        type: 'Text',
                        text: 'A',
                        color: '#3D3D3D',
                    },
                ],
                func() {},
            },
            //endregion basic 기본
        };
    },
};
