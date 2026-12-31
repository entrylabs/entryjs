'use strict';

// block_entry.js 의 getBlocks 가 정의하던 블록 중 블록 메뉴의 추가 버튼과 하드웨어 연결 안내 블록.
// 블록 이름 순서가 Entry.block 의 키 순서가 되므로 block_entry.js 가 불러오는 순서를 바꾸지 않는다.

module.exports = {
    getBlocks() {
        return {
            aiUtilizeModelTrainButton: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.BUTTON_BACKGROUND,
                isNotFor: ['functionInit'],
                params: [
                    {
                        type: 'Text',
                        text: Lang.template.load_ai_utilize_train_block,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                def: {
                    type: 'aiUtilizeModelTrainButton',
                },
                events: {
                    mousedown: [
                        function () {
                            Entry.aiLearning.openManager();
                        },
                    ],
                },
            },
            aiUtilizeBlockAddButton: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.BUTTON_BACKGROUND,
                isNotFor: ['functionInit'],
                params: [
                    {
                        type: 'Text',
                        text: Lang.template.load_ai_utilize_block,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                def: {
                    type: 'aiUtilizeBlockAddButton',
                },
                events: {
                    mousedown: [
                        function () {
                            Entry.do('playgroundClickAddAIUtilizeBlock');
                        },
                    ],
                },
            },
            expansionBlockAddButton: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.BUTTON_BACKGROUND,
                isNotFor: ['functionInit'],
                params: [
                    {
                        type: 'Text',
                        text: Lang.template.load_expansion_block,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                def: {
                    type: 'expansionBlockAddButton',
                },
                events: {
                    mousedown: [
                        function () {
                            Entry.do('playgroundClickAddExpansionBlock');
                        },
                    ],
                },
            },
            arduino_lite_connect: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                isNotFor: ['arduinoLiteSupported'],
                class: 'arduino_default_not_installed',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.arduino_lite_connect,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                events: {
                    mousedown: [
                        function () {
                            Entry.do('playgroundClickAddHardwareLiteBlock');
                        },
                    ],
                },
            },
            arduino_lite_guide: {
                skeleton: 'clickable_text',
                skeletonOptions: {
                    box: {
                        offsetX: 3,
                    },
                },
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                isNotFor: ['arduinoLiteGuide'],
                class: 'arduino_default',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.arduino_lite_guide,
                        color: EntryStatic.colorSet.common.TEXT,
                        align: 'center',
                    },
                ],
                events: {
                    mousedown: [
                        function () {
                            window.open(
                                'https://docs.playentry.org/user/block_hardware.html#POINT-%EC%95%84%EB%91%90%EC%9D%B4%EB%85%B8-%EC%82%AC%EC%9A%A9%ED%95%98%EA%B8%B0'
                            );
                        },
                    ],
                },
            },
            arduino_lite_reconnect: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                isNotFor: ['arduinoLiteConnectFailed'],
                class: 'arduino_default',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.arduino_lite_reconnect,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                events: {
                    mousedown: [
                        function () {
                            Entry.hwLite.connect();
                        },
                    ],
                },
            },
            arduino_lite_download_firmware: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                isNotFor: ['arduinoLiteConnectFailed'],
                class: 'arduino_default',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.arduino_lite_download_firmware,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                events: {
                    mousedown: [],
                },
            },
            arduino_lite_disconnect: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                isNotFor: ['arduinoLiteConnectFailed', 'arduinoLiteConnected'],
                class: 'arduino_default',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.arduino_lite_disconnect,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                events: {
                    mousedown: [
                        function () {
                            Entry.hwLite.removeHardwareLiteModule();
                        },
                    ],
                },
            },
            hardware_device_name_title: {
                skeleton: 'basic_text_light',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.hardware_device_name_title,
                        color: EntryStatic.colorSet.common.TEXT,
                        align: 'center',
                        fontWeight: '100',
                    },
                ],
                class: 'hardware_device_info',
                isNotFor: [
                    'arduinoConnect',
                    'arduinoConnected',
                    'arduinoLiteConnectFailed',
                    'arduinoLiteConnected',
                ],
                events: {},
            },
            hardware_device_name_title_robot: {
                parent: 'hardware_device_name_title',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.hardware_device_name_title_robot,
                        color: EntryStatic.colorSet.common.TEXT,
                        align: 'center',
                        fontWeight: '100',
                    },
                ],
                isNotFor: [
                    'arduinoConnect',
                    'arduinoConnected',
                    'arduinoLiteConnectFailed',
                    'arduinoLiteConnected',
                ],
            },
            hardware_device_name_title_sensor: {
                parent: 'hardware_device_name_title_robot',
            },
            hardware_device_name_title_motor: {
                parent: 'hardware_device_name_title_robot',
            },
            hardware_device_name_title_led: {
                parent: 'hardware_device_name_title_robot',
            },
            hardware_device_name_title_melody: {
                parent: 'hardware_device_name_title_robot',
            },
            hardware_device_name_content: {
                skeleton: 'basic_text',
                skeletonOptions: {
                    box: {
                        offsetY: 10,
                    },
                },
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.hardware_device_name_content,
                        color: EntryStatic.colorSet.common.TEXT,
                        align: 'center',
                    },
                ],
                class: 'hardware_device_info',
                isNotFor: [
                    'arduinoConnect',
                    'arduinoConnected',
                    'arduinoLiteConnectFailed',
                    'arduinoLiteConnected',
                ],
                events: {},
            },
            hardware_device_name_content_sensor: {
                parent: 'hardware_device_name_content',
            },
            hardware_device_name_content_motor: {
                parent: 'hardware_device_name_content',
            },
            hardware_device_name_content_led: {
                parent: 'hardware_device_name_content',
            },
            hardware_device_name_content_melody: {
                parent: 'hardware_device_name_content',
            },
            hardware_connected_noti: {
                skeleton: 'basic_text',
                skeletonOptions: {
                    box: {
                        offsetY: 10,
                    },
                },
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.hardware_connected_noti,
                        color: EntryStatic.colorSet.common.ALERT,
                        align: 'center',
                    },
                ],
                class: 'hardware_device_alert',
                isNotFor: ['arduinoConnect'],
                events: {},
            },
            arduino_lite_connected_noti: {
                skeleton: 'basic_text',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.arduino_lite_connected_noti,
                        color: EntryStatic.colorSet.common.GRAY,
                        align: 'center',
                    },
                ],
                def: {
                    type: 'arduino_lite_connected_noti',
                },
                class: 'hardware_device_info',
                isNotFor: ['arduinoLiteConnectFailed', 'arduinoLiteConnected'],
                events: {},
            },
            arduino_lite_alert: {
                skeleton: 'basic_text',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.arduino_lite_alert,
                        color: EntryStatic.colorSet.common.ALERT,
                        align: 'center',
                    },
                ],
                def: {
                    type: 'arduino_lite_alert',
                },
                class: 'arduino_lite_alert',
                isNotFor: ['arduinoLiteConnectFailed'],
                events: {},
            },
            arduino_noti: {
                skeleton: 'basic_text',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.arduino_noti_text,
                        color: EntryStatic.colorSet.common.GRAY,
                        align: 'center',
                    },
                ],
                def: {
                    type: 'arduino_noti',
                },
                class: 'arduino_default_noti',
                isNotFor: ['arduinoDisconnected'],
                events: {},
            },
            arduino_connected: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.BUTTON_BACKGROUND,
                isNotFor: ['arduinoConnected'],
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.ARDUINO_connected,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                events: {},
            },

            arduino_reconnect: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.BUTTON_BACKGROUND,
                isNotFor: ['arduinoDisconnected'],
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.ARDUINO_reconnect,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                class: 'arduino_default_installed',
                events: {
                    mousedown: [
                        function () {
                            Entry.hw.retryConnect();
                        },
                    ],
                },
            },
            robot_connect_helper: {
                skeleton: 'clickable_text',
                skeletonOptions: {
                    box: {
                        offsetY: -10,
                    },
                },
                template: '%1%2',
                isNotFor: ['arduinoDisconnected'],
                color: EntryStatic.colorSet.common.TRANSPARENT,
                class: 'arduino_guide',
                params: [
                    {
                        type: 'Indicator',
                        img: 'question_in_round.svg',
                        size: 9,
                        position: {
                            x: -45,
                            y: 0,
                        },
                    },
                    {
                        type: 'Text',
                        text: Lang.Blocks.ROBOT_connect_helper,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                        fontSize: 13,
                    },
                ],
                events: {
                    mousedown: [
                        function () {
                            window.open('https://docs.playentry.org/user/block_hardware.html');
                        },
                    ],
                },
            },
            robot_noti: {
                skeleton: 'basic_text',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.robot_noti_text,
                        color: EntryStatic.colorSet.common.GRAY,
                        align: 'center',
                    },
                ],
                def: {
                    type: 'robot_noti',
                },
                class: 'arduino_default_noti',
                isNotFor: ['arduinoDisconnected'],
                events: {},
            },
            robot_reconnect: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.BUTTON_BACKGROUND,
                isNotFor: ['arduinoDisconnected'],
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.ROBOT_reconnect,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                events: {
                    mousedown: [
                        function () {
                            Entry.hw.retryConnect();
                        },
                    ],
                },
            },
            hardware_connect_helper: {
                skeleton: 'clickable_text',
                skeletonOptions: {
                    box: {
                        offsetY: -10,
                    },
                },
                template: '%1%2',
                isNotFor: ['arduinoDisconnected'],
                color: EntryStatic.colorSet.common.TRANSPARENT,
                class: 'arduino_guide',
                params: [
                    {
                        type: 'Indicator',
                        img: 'question_in_round.svg',
                        size: 9,
                        position: {
                            x: -55,
                            y: 0,
                        },
                    },
                    {
                        type: 'Text',
                        text: Lang.Blocks.hardware_connect_helper,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                        fontSize: 13,
                    },
                ],
                events: {
                    mousedown: [
                        function () {
                            window.open('https://docs.playentry.org/user/block_hardware.html');
                        },
                    ],
                },
            },
            hardware_noti_installed: {
                skeleton: 'basic_text',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.hardware_noti_installed,
                        color: EntryStatic.colorSet.common.TEXT,
                        align: 'center',
                        fontSize: 14,
                    },
                ],
                class: 'arduino_default_installed',
                isNotFor: ['arduinoDisconnected'],
                events: {},
            },
            arduino_open: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.BUTTON_BACKGROUND,
                isNotFor: ['arduinoDisconnected'],
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.ARDUINO_open_connector,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                class: 'arduino_default_installed',
                events: {
                    mousedown: [
                        function () {
                            Entry.hw.openHardwareProgram();
                        },
                    ],
                },
            },
            hardware_program_download: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.BUTTON_BACKGROUND,
                isNotFor: ['arduinoDisconnected'],
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.hardware_program_download,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                class: 'arduino_default_installed',
                events: {
                    mousedown: [
                        function () {
                            Entry.hw.downloadConnector();
                        },
                    ],
                },
            },
            hardware_noti_not_installed: {
                skeleton: 'basic_text',
                color: EntryStatic.colorSet.common.TRANSPARENT,
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.hardware_noti_not_installed,
                        color: EntryStatic.colorSet.common.TEXT,
                        align: 'center',
                        fontSize: 14,
                    },
                ],
                class: 'arduino_default_not_installed',
                isNotFor: ['arduinoDisconnected'],
                events: {},
            },
            arduino_cloud_pc_open: {
                skeleton: 'basic_button',
                color: EntryStatic.colorSet.common.BUTTON_BACKGROUND,
                isNotFor: ['arduinoConnect', 'arduinoConnected'],
                template: '%1',
                params: [
                    {
                        type: 'Text',
                        text: Lang.Blocks.ARDUINO_cloud_pc_connector,
                        color: EntryStatic.colorSet.common.BUTTON,
                        align: 'center',
                    },
                ],
                class: 'arduino_default',
                events: {
                    mousedown: [
                        function () {
                            Entry.hw.openHardwareProgram();
                        },
                    ],
                },
            },
            //endregion hardware 하드웨어 기본
        };
    },
};
