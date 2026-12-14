/*
 *
 */
'use strict';

(function (c) {
    const COMMAND_TYPES = Entry.STATIC.COMMAND_TYPES;

    c[COMMAND_TYPES.toggleRun] = {
        do(callerName) {
            Entry.engine.toggleRun();
        },
        state() {
            return [];
        },
        log(callerName) {
            return [['callerName', callerName]];
        },
        restrict(data, domQuery, callback, restrictor) {
            const engine = Entry.engine;
            if (!engine.isState('stop')) {
                engine.toggleStop();
            }

            const isDone = false;
            return new Entry.Tooltip(
                [
                    {
                        title: data.tooltip.title,
                        content: data.tooltip.content,
                        target: domQuery,
                    },
                ],
                {
                    dimmed: true,
                    restrict: true,
                    callBack(isFromInit) {},
                }
            );
        },
        validate: false,
        recordable: Entry.STATIC.RECORDABLE.SUPPORT,
        undo: 'toggleStop',
        dom: ['engine', '&0'],
    };

    c[COMMAND_TYPES.toggleStop] = {
        do(callerName) {
            Entry.engine.toggleStop();
        },
        state() {
            return [];
        },
        log(callerName) {
            return [['callerName', callerName]];
        },
        restrict(data, domQuery, callback, restrictor) {
            const engine = Entry.engine;
            if (Entry.engine.popup) {
                Entry.engine.closeFullScreen();
            }
            if (!engine.isState('run')) {
                engine.toggleRun(false);
            }

            return new Entry.Tooltip(
                [
                    {
                        title: data.tooltip.title,
                        content: data.tooltip.content,
                        target: domQuery,
                    },
                ],
                {
                    dimmed: true,
                    restrict: true,
                    callBack(isFromInit) {
                        callback();
                    },
                }
            );
        },
        validate: false,
        recordable: Entry.STATIC.RECORDABLE.SUPPORT,
        undo: 'toggleRun',
        dom: ['engine', '&0'],
    };
})(Entry.Command);
