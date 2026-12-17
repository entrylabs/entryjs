/* eslint-disable */
// 실제 Entry 작업 화면에서 실행 모드별 속도를 잰다. test/browser/run-bench.mjs 가 연다.
// 결과는 window.__benchResult 에 넣는다.
(function () {
    var MODES = {
        interpreter: {
            useBlockCompiler: false,
            useTurboCompiler: false,
            turboFastMath: false,
            turboFastCollision: false,
        },
        blockCompiler: {
            useBlockCompiler: true,
            useTurboCompiler: false,
            turboFastMath: false,
            turboFastCollision: false,
        },
        turbo: {
            useBlockCompiler: true,
            useTurboCompiler: true,
            turboFastMath: false,
            turboFastCollision: false,
        },
        turboFastMath: {
            useBlockCompiler: true,
            useTurboCompiler: true,
            turboFastMath: true,
            turboFastCollision: false,
        },
        turboAll: {
            useBlockCompiler: true,
            useTurboCompiler: true,
            turboFastMath: true,
            turboFastCollision: true,
        },
    };
    var params = new URLSearchParams(location.search);
    var modeNames = (params.get('modes') || Object.keys(MODES).join(',')).split(',');
    var N = Number(params.get('n') || 300000);
    var CLONES = Number(params.get('clones') || 300);

    var sleep = function (ms) {
        return new Promise(function (resolve) {
            setTimeout(resolve, ms);
        });
    };
    var num = function (v) {
        return { type: 'number', params: [String(v)] };
    };
    var getVar = function (id) {
        return { type: 'get_variable', params: [id] };
    };
    var setVar = function (id, v) {
        return { type: 'set_variable', params: [id, v, null] };
    };
    var changeVar = function (id, v) {
        return { type: 'change_variable', params: [id, v, null] };
    };
    var calc = function (l, op, r) {
        return { type: 'calc_basic', params: [l, op, r] };
    };
    var cmp = function (l, op, r) {
        return { type: 'boolean_basic_operator', params: [l, op, r] };
    };
    var ifThen = function (c, body) {
        return { type: '_if', params: [c, null], statements: [body] };
    };
    var repeat = function (n, body) {
        return { type: 'repeat_basic', params: [num(n), null], statements: [body] };
    };
    var forever = function (body) {
        return { type: 'repeat_inf', params: [null, null], statements: [body] };
    };
    var onStart = function (blocks) {
        return [{ type: 'when_run_button_click', params: [null], x: 40, y: 40 }].concat(blocks);
    };
    var onClone = function (blocks) {
        return [{ type: 'when_clone_start', params: [null], x: 40, y: 400 }].concat(blocks);
    };

    var baseProject = null;
    var currentMode = '';
    var profiling = false;
    function profileStart(name) {
        if (params.get('profile') && profiling) {
            console.profile(name);
        }
    }
    function profileEnd(name) {
        if (params.get('profile') && profiling) {
            console.profileEnd(name);
        }
    }

    function variable(id, visible) {
        return {
            name: id,
            id: id,
            visible: visible,
            value: 0,
            variableType: 'variable',
            isCloud: false,
            isRealTime: false,
            cloudDate: false,
            object: null,
            x: -230,
            y: -130 + 30 * ['a', 'b', 'c'].indexOf(id),
        };
    }

    function list(id, visible) {
        return {
            name: id,
            id: id,
            visible: visible,
            value: 0,
            variableType: 'list',
            isCloud: false,
            isRealTime: false,
            cloudDate: false,
            object: null,
            array: [],
            x: 100,
            y: -130,
            width: 120,
            height: 240,
        };
    }

    /**
     * options.lists: 리스트, options.functions: 함수, options.target: 두 번째 오브젝트
     * ({ id, script, x, y, size }). 두 번째 오브젝트는 첫 오브젝트를 복사해 만든다.
     */
    async function load(threads, variables, options) {
        options = options || {};
        var project = JSON.parse(JSON.stringify(baseProject));
        var object = project.objects[0];
        object.script = JSON.stringify(threads);
        project.objects = [object];
        if (options.target) {
            var target = JSON.parse(JSON.stringify(object));
            target.id = options.target.id;
            target.name = options.target.id;
            target.script = JSON.stringify(options.target.script || []);
            target.entity.x = options.target.x || 0;
            target.entity.y = options.target.y || 0;
            if (options.target.textBox) {
                target.objectType = 'textBox';
                target.text = '0';
                target.sprite = { pictures: [], sounds: [] };
                target.selectedPictureId = null;
                Object.assign(target.entity, {
                    text: '0',
                    font: '20px NanumGothic',
                    colour: '#000000',
                    bgColor: '#ffffff',
                    lineBreak: false,
                    textAlign: 0,
                    underLine: false,
                    strike: false,
                    width: 120,
                    height: 30,
                    regX: 60,
                    regY: 15,
                    scaleX: 1,
                    scaleY: 1,
                });
            }
            if (options.target.size) {
                target.entity.scaleX = options.target.size;
                target.entity.scaleY = options.target.size;
            }
            project.objects.push(target);
        }
        project.variables = (project.variables || [])
            .filter(function (v) {
                return v.variableType !== 'variable' && v.variableType !== 'list';
            })
            .concat(variables || [])
            .concat(options.lists || []);
        project.functions = options.functions || [];
        project.messages = options.messages || [];
        Entry.clearProject();
        Entry.loadProject(project);
        await sleep(300);
    }

    function setMode(name) {
        Object.assign(Entry, MODES[name]);
    }

    function runningCount() {
        return Entry.container.getAllObjects().reduce(function (sum, object) {
            var own = object.script.executors.length;
            var clones = (object.clonedEntities || []).length;
            return sum + own + clones;
        }, 0);
    }

    // 화면 그리기 시간을 잰다. stage.render 는 setTimeout 으로 자기를 다시 부르므로 update 를 감싼다.
    var renderTimes = null;
    function wrapRender() {
        var stage = Entry.stage;
        if (stage.__benchWrapped) {
            return;
        }
        var original = stage.update;
        stage.update = function () {
            var t = performance.now();
            var r = original.apply(this, arguments);
            if (renderTimes) {
                renderTimes.push(performance.now() - t);
            }
            return r;
        };
        stage.__benchWrapped = true;
    }
    function sum(list) {
        return list.reduce(function (s, t) {
            return s + t;
        }, 0);
    }

    function allEnded() {
        return Entry.container.getAllObjects().every(function (object) {
            return object.script.executors.every(function (e) {
                return e.isEnd();
            });
        });
    }

    // 터보 모드에서 스크립트가 모두 끝날 때까지 걸린 시간
    async function runToEnd(name, threads, variables, options) {
        await load(threads, variables, options);
        wrapRender();
        Entry.isTurbo = true;
        renderTimes = [];
        profileStart(name + '-' + currentMode);
        var start = performance.now();
        Entry.engine.toggleRun();
        await sleep(0);
        while (true) {
            await sleep(5);
            if (allEnded() || performance.now() - start > 120000) {
                break;
            }
        }
        var ms = performance.now() - start;
        profileEnd(name + '-' + currentMode);
        var renderMs = sum(renderTimes);
        renderTimes = null;
        var result = { ms: Math.round(ms), renderMs: Math.round(renderMs) };
        var a = Entry.variableContainer.getVariableByName('a');
        if (a) {
            result.a = a.getValue();
        }
        if (options && options.after) {
            Object.assign(result, options.after());
        }
        await Entry.engine.toggleStop();
        Entry.isTurbo = false;
        return result;
    }

    // 일반 모드에서 작품을 돌리며 프레임당 스크립트 시간·그리기 시간을 잰다
    async function framesFor(name, threads, variables, options) {
        options = options || {};
        await load(threads, variables, options);
        wrapRender();
        var engine = Entry.engine;
        var container = Entry.container;
        var original = container.mapObjectOnScene;
        var times = [];
        // engine.update 는 시작할 때 setInterval 에 넘겨져 있어 감쌀 수 없다. 그 안에서 스크립트를
        // 돌리는 mapObjectOnScene 을 잰다.
        container.mapObjectOnScene = function () {
            var t = performance.now();
            var r = original.apply(this, arguments);
            times.push(performance.now() - t);
            return r;
        };
        engine.toggleRun();
        await sleep(options.warmMs || 2000);
        times.length = 0;
        renderTimes = [];
        var wall = performance.now();
        profileStart(name + '-' + currentMode);
        await sleep(options.measureMs || 4000);
        profileEnd(name + '-' + currentMode);
        wall = performance.now() - wall;
        var count = times.length;
        var result = {
            msPerFrame: +(sum(times) / count).toFixed(3),
            renderPerFrame: +(sum(renderTimes) / Math.max(1, renderTimes.length)).toFixed(3),
            fps: +((count * 1000) / wall).toFixed(1),
            clones: Entry.container.getAllObjects()[0].clonedEntities.length,
        };
        renderTimes = null;
        container.mapObjectOnScene = original;
        var a = Entry.variableContainer.getVariableByName('a');
        if (a) {
            result.a = a.getValue();
        }
        await engine.toggleStop();
        return result;
    }

    function calcVars() {
        return [
            onStart([
                repeat(N, [
                    changeVar('a', num(1)),
                    setVar('b', calc(calc(getVar('a'), 'MULTI', num(2)), 'PLUS', num(3))),
                    ifThen(cmp(getVar('b'), 'GREATER', num(50)), [
                        setVar('c', calc(getVar('b'), 'MINUS', getVar('a'))),
                    ]),
                ]),
            ]),
        ];
    }
    function turboToEnd(visible) {
        return runToEnd(visible ? 'visible' : 'hidden', calcVars(), [
            variable('a', visible),
            variable('b', visible),
            variable('c', visible),
        ]);
    }

    var rand = function (l, r) {
        return { type: 'calc_rand', params: [null, num(l), null, num(r), null] };
    };
    var touching = function (target) {
        return { type: 'reach_something', params: [null, target, null] };
    };
    var move = function (n) {
        return { type: 'move_direction', params: [num(n), null] };
    };
    var rotate = function (n) {
        return { type: 'rotate_relative', params: [num(n), null] };
    };

    // 복제본 299개가 움직이며 벽에 튕긴다
    function clonesPerFrame() {
        return framesFor(
            'clones',
            [
                onStart([repeat(CLONES - 1, [{ type: 'create_clone', params: ['self', null] }])]),
                onClone([
                    forever([
                        move(3),
                        rotate(5),
                        { type: 'bounce_wall', params: [null] },
                        changeVar('a', num(1)),
                    ]),
                ]),
            ],
            [variable('a', true)],
            { warmMs: CLONES * 20 + 1000 }
        );
    }

    // 붓으로 선을 계속 그린다(터보). 그린 뒤 한 프레임을 다시 그리는 시간도 잰다.
    function brush() {
        var segments = Number(params.get('segments') || 20000);
        return runToEnd(
            'brush',
            [
                onStart([
                    { type: 'start_drawing', params: [null] },
                    repeat(segments, [move(7), rotate(11), changeVar('a', num(1))]),
                ]),
            ],
            [variable('a', false)],
            {
                after: function () {
                    var t = performance.now();
                    for (var i = 0; i < 10; i++) {
                        Entry.requestUpdate = true;
                        Entry.stage.update();
                    }
                    return { redrawMs: +((performance.now() - t) / 10).toFixed(2) };
                },
            }
        );
    }

    // 복제본 99개가 움직이며 다른 오브젝트에 닿았는지 본다
    function touch() {
        return framesFor(
            'touch',
            [
                onStart([repeat(99, [{ type: 'create_clone', params: ['self', null] }])]),
                onClone([
                    forever([
                        move(3),
                        rotate(5),
                        { type: 'bounce_wall', params: [null] },
                        ifThen(touching('benchTarget'), [changeVar('a', num(1))]),
                    ]),
                ]),
            ],
            [variable('a', false)],
            { target: { id: 'benchTarget', x: 0, y: 0, size: 1.5 }, warmMs: 3000 }
        );
    }

    // 보이는 리스트에 항목을 넣고 빼기(터보)
    function listOps() {
        var count = Number(params.get('listN') || 20000);
        return runToEnd(
            'list',
            [
                onStart([
                    repeat(count, [
                        { type: 'add_value_to_list', params: [rand(1, 100), 'L', null] },
                        ifThen(
                            cmp(
                                { type: 'length_of_list', params: [null, 'L', null] },
                                'GREATER',
                                num(50)
                            ),
                            [{ type: 'remove_value_from_list', params: [num(1), 'L', null] }]
                        ),
                        changeVar('a', num(1)),
                    ]),
                ]),
            ],
            [variable('a', false)],
            { lists: [list('L', true)] }
        );
    }

    // 재귀 함수: rec(n) = n > 0 이면 a 를 1 바꾸고 rec(n-1) 을 두 번 부른다(터보)
    function funcRec() {
        var depth = Number(params.get('depth') || 14);
        var paramType = 'stringParam_bnch';
        var nParam = { type: paramType, params: [] };
        var callRec = function (value) {
            return { type: 'func_bnch', params: [value, null] };
        };
        var definition = {
            type: 'function_create',
            params: [
                {
                    type: 'function_field_label',
                    params: ['rec', { type: 'function_field_string', params: [nParam, null] }],
                },
                null,
            ],
            statements: [
                [
                    ifThen(cmp(nParam, 'GREATER', num(0)), [
                        changeVar('a', num(1)),
                        callRec(calc(nParam, 'MINUS', num(1))),
                        callRec(calc(nParam, 'MINUS', num(1))),
                    ]),
                ],
            ],
            x: 40,
            y: 40,
        };
        return runToEnd('func', [onStart([callRec(num(depth))])], [variable('a', false)], {
            functions: [
                {
                    id: 'bnch',
                    type: 'normal',
                    localVariables: [],
                    useLocalVariables: false,
                    content: JSON.stringify([[definition]]),
                },
            ],
        });
    }

    // 복제본을 계속 만들고, 벽에 닿을 때까지 움직인 뒤 지운다
    function bullets() {
        return framesFor(
            'bullets',
            [
                onStart([
                    forever([
                        { type: 'create_clone', params: ['self', null] },
                        { type: 'create_clone', params: ['self', null] },
                    ]),
                ]),
                onClone([
                    { type: 'locate_xy', params: [rand(-100, 100), rand(-60, 60), null] },
                    { type: 'rotate_absolute', params: [rand(0, 359), null] },
                    {
                        type: 'repeat_while_true',
                        params: [touching('wall'), 'until', null],
                        statements: [[move(6)]],
                    },
                    changeVar('a', num(1)),
                    { type: 'delete_clone', params: [null] },
                ]),
            ],
            [variable('a', false)],
            { warmMs: 3000 }
        );
    }
    // 벽 충돌 판정이 원래 픽셀 방식과 얼마나 같은지: 위치·각도·크기를 바꿔 가며 네 벽을 모두 비교한다
    async function collisionAgreement() {
        await load([onStart([])], []);
        var entity = Entry.container.getAllObjects()[0].entity;
        var wall = Entry.stage.wall;
        var walls = [wall.up, wall.down, wall.left, wall.right];
        var total = 0;
        var mismatch = { fastOnly: 0, pixelOnly: 0 };
        var samples = [];
        for (var size = 0; size < 3; size++) {
            entity.setSize([60, 120, 200][size]);
            for (var rotation = 0; rotation < 360; rotation += 15) {
                entity.setRotation(rotation);
                for (var x = -260; x <= 260; x += 4) {
                    for (var y = -150; y <= 150; y += 150) {
                        entity.setX(x);
                        entity.setY(y);
                        for (var w = 0; w < 4; w++) {
                            var pixel = !!ndgmr.checkPixelCollision(
                                walls[w],
                                entity.object,
                                0,
                                false
                            );
                            Entry.turboFastCollision = true;
                            var fast = !!Entry.FastCollision.check(
                                walls[w],
                                entity.object,
                                0,
                                false
                            );
                            Entry.turboFastCollision = false;
                            total++;
                            if (fast !== pixel) {
                                mismatch[fast ? 'fastOnly' : 'pixelOnly']++;
                                if (samples.length < 5) {
                                    samples.push({
                                        size: size,
                                        rotation: rotation,
                                        x: x,
                                        y: y,
                                        wall: w,
                                        pixel: pixel,
                                    });
                                }
                            }
                        }
                    }
                }
            }
        }
        return {
            total: total,
            fastOnly: mismatch.fastOnly,
            pixelOnly: mismatch.pixelOnly,
            samples: samples,
        };
    }

    // 복제본 99개가 매 프레임 모양을 바꾸고 색깔 효과를 바꾸며 움직인다
    function looks() {
        return framesFor(
            'looks',
            [
                onStart([repeat(99, [{ type: 'create_clone', params: ['self', null] }])]),
                onClone([
                    forever([
                        move(3),
                        { type: 'bounce_wall', params: [null] },
                        { type: 'change_to_next_shape', params: ['next', null] },
                        { type: 'add_effect_amount', params: ['color', num(3), null] },
                        changeVar('a', num(1)),
                    ]),
                ]),
            ],
            [variable('a', false)],
            { warmMs: 3000 }
        );
    }

    // 글상자가 매 프레임 바뀌는 변수 값을 쓴다(점수판). 글상자 10개.
    function textBoxes() {
        var threads = [onStart([forever([changeVar('a', num(1))])])];
        return framesFor('text', threads, [variable('a', false)], {
            target: {
                id: 'benchText',
                textBox: true,
                script: [
                    onStart([repeat(9, [{ type: 'create_clone', params: ['self', null] }])]),
                    onClone([
                        { type: 'locate_xy', params: [rand(-200, 200), rand(-120, 120), null] },
                        forever([{ type: 'text_write', params: [getVar('a'), null] }]),
                    ]),
                    onStart([forever([{ type: 'text_write', params: [getVar('a'), null] }])]),
                ],
            },
            warmMs: 2000,
        });
    }

    // 원본이 매 프레임 신호를 보내고, 복제본 99개가 신호를 받아 변수를 바꾼다
    function signals() {
        return framesFor(
            'signal',
            [
                onStart([
                    repeat(99, [{ type: 'create_clone', params: ['self', null] }]),
                    forever([{ type: 'message_cast', params: ['benchMsg', null] }]),
                ]),
                [
                    { type: 'when_message_cast', params: [null, 'benchMsg'], x: 40, y: 600 },
                    changeVar('a', num(1)),
                    move(1),
                ],
            ],
            [variable('a', false)],
            { messages: [{ id: 'benchMsg', name: 'benchMsg' }], warmMs: 3000 }
        );
    }

    // createjs 색 행렬 필터를 GPU 로 적용한 결과가 원래 CPU 계산과 얼마나 같은지
    async function filterAgreement() {
        await load([onStart([])], []);
        var entity = Entry.container.getAllObjects()[0].entity;
        var seed = 7;
        var random = function () {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };
        var read = function () {
            var c = entity.object.cacheCanvas;
            return c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        };
        var maxDiff = 0;
        var diffPixels = 0;
        var totalPixels = 0;
        var cpuMs = 0;
        var gpuMs = 0;
        for (var n = 0; n < 40; n++) {
            entity.effect.brightness = Math.round((random() - 0.5) * 200);
            entity.effect.hsv = Math.round(random() * 300);
            entity.effect.hue = 0;
            Entry.gpuColorFilter = false;
            var t0 = performance.now();
            entity.applyFilter(true);
            var cpu = read();
            var t1 = performance.now();
            Entry.gpuColorFilter = true;
            entity.applyFilter(true);
            var gpu = read();
            var t2 = performance.now();
            cpuMs += t1 - t0;
            gpuMs += t2 - t1;
            for (var i = 0; i < cpu.length; i += 4) {
                totalPixels++;
                var d = 0;
                for (var k = 0; k < 4; k++) {
                    var diff = Math.abs(cpu[i + k] - gpu[i + k]);
                    if (diff > d) {
                        d = diff;
                    }
                }
                if (d > 0) {
                    diffPixels++;
                }
                if (d > maxDiff) {
                    maxDiff = d;
                }
            }
        }
        return {
            pixels: totalPixels,
            diffPixels: diffPixels,
            maxDiff: maxDiff,
            cpuMs: +(cpuMs / 40).toFixed(2),
            gpuMs: +(gpuMs / 40).toFixed(2),
        };
    }

    // 복제본 29개가 매 프레임 바뀌는 값을 말한다
    function dialogs() {
        return framesFor(
            'dialog',
            [
                onStart([repeat(29, [{ type: 'create_clone', params: ['self', null] }])]),
                onClone([
                    { type: 'locate_xy', params: [rand(-200, 200), rand(-120, 120), null] },
                    forever([
                        changeVar('a', num(1)),
                        { type: 'dialog', params: [getVar('a'), 'speak', null] },
                    ]),
                ]),
            ],
            [variable('a', false)],
            { warmMs: 2000 }
        );
    }

    // 움직이며 매 프레임 도장을 찍는다. 도장이 쌓인 뒤의 프레임 시간과 다시 그리는 시간을 잰다.
    function stamps() {
        return framesFor(
            'stamp',
            [
                onStart([
                    { type: 'set_scale_size', params: [num(30), null] },
                    repeat(9, [{ type: 'create_clone', params: ['self', null] }]),
                ]),
                onClone([
                    forever([
                        move(4),
                        rotate(7),
                        { type: 'bounce_wall', params: [null] },
                        { type: 'brush_stamp', params: [null] },
                    ]),
                ]),
            ],
            [variable('a', false)],
            { warmMs: 4000 }
        );
    }

    // 도장 합치기(stampLayer.js)를 켠 화면과 끈 화면이 같은지
    async function stampAgreement() {
        var shots = [];
        for (var pass = 0; pass < 2; pass++) {
            Entry.mergeStamps = pass === 1;
            await load([onStart([])], [], { target: { id: 'benchTarget', x: 100, y: 0 } });
            var objects = Entry.container.getAllObjects();
            var entity = objects[0].entity;
            var other = objects[1].entity;
            var seed = 3;
            var random = function () {
                seed = (seed * 16807) % 2147483647;
                return seed / 2147483647;
            };
            for (var i = 0; i < 300; i++) {
                var e = i % 3 === 0 ? other : entity;
                e.setX((random() - 0.5) * 440);
                e.setY((random() - 0.5) * 240);
                e.setRotation(random() * 360);
                e.setSize(20 + random() * 80);
                e.effect.brightness = Math.round((random() - 0.5) * 100);
                e.effect.alpha = params.get('stampAlpha') === '1' ? 0.3 + random() * 0.7 : 1;
                e.applyFilter(true);
                e.addStamp();
            }
            Entry.requestUpdate = true;
            Entry.stage.update();
            var canvas = Entry.stage.canvas.canvas;
            shots.push(
                canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
            );
        }
        Entry.mergeStamps = true;
        var diffPixels = 0;
        var maxDiff = 0;
        for (var p = 0; p < shots[0].length; p += 4) {
            var d = 0;
            for (var k = 0; k < 4; k++) {
                d = Math.max(d, Math.abs(shots[0][p + k] - shots[1][p + k]));
            }
            if (d > 0) {
                diffPixels++;
            }
            maxDiff = Math.max(maxDiff, d);
        }
        return { pixels: shots[0].length / 4, diffPixels: diffPixels, maxDiff: maxDiff };
    }

    // 픽셀 충돌 빠른 경로(pixelCollision.js)가 원래 ndgmr 와 같은 결과를 내는지, 한 번에 얼마나 걸리는지
    async function pixelAgreement() {
        await load([onStart([])], [], { target: { id: 'benchTarget', x: 0, y: 0 } });
        var objects = Entry.container.getAllObjects();
        var entity = objects[0].entity;
        var target = objects[1].entity;
        var wall = Entry.stage.wall;
        var cases = [
            { name: 'sprite', other: target.object, threshold: 0.2 },
            { name: 'wall', other: wall.up, threshold: 0 },
            { name: 'wallL', other: wall.left, threshold: 0 },
        ];
        var out = {};
        Entry.turboFastCollision = false;
        for (var c = 0; c < cases.length; c++) {
            var item = cases[c];
            var total = 0;
            var hits = 0;
            var mismatch = 0;
            var samples = [];
            var slowMs = 0;
            var fastMs = 0;
            var seed = 1;
            var random = function () {
                seed = (seed * 16807) % 2147483647;
                return seed / 2147483647;
            };
            for (var n = 0; n < 3000; n++) {
                entity.setSize(30 + random() * 200);
                entity.setRotation(random() * 360);
                target.setSize(30 + random() * 200);
                target.setRotation(random() * 360);
                if (item.name === 'sprite') {
                    entity.setX((random() - 0.5) * 200);
                    entity.setY((random() - 0.5) * 140);
                } else if (item.name === 'wall') {
                    entity.setX((random() - 0.5) * 400);
                    entity.setY(60 + random() * 120);
                } else {
                    entity.setX(-300 + random() * 160);
                    entity.setY((random() - 0.5) * 200);
                }
                var t0 = performance.now();
                var slow = !!ndgmr.checkPixelCollision(
                    entity.object,
                    item.other,
                    item.threshold,
                    false
                );
                var t1 = performance.now();
                Entry.fastPixelCollision = true;
                var fast = !!Entry.FastCollision.check(
                    entity.object,
                    item.other,
                    item.threshold,
                    false
                );
                var t2 = performance.now();
                slowMs += t1 - t0;
                fastMs += t2 - t1;
                total++;
                if (slow) {
                    hits++;
                }
                if (slow !== fast) {
                    mismatch++;
                    if (samples.length < 3) {
                        samples.push({ slow: slow, x: entity.getX(), y: entity.getY() });
                    }
                }
            }
            out[item.name] = {
                total: total,
                hits: hits,
                mismatch: mismatch,
                slowUs: +((slowMs * 1000) / total).toFixed(1),
                fastUs: +((fastMs * 1000) / total).toFixed(1),
                samples: samples,
            };
        }
        return { result: JSON.stringify(out) };
    }

    async function main() {
        Entry.creationChangedEvent = new Entry.Event(window);
        Entry.init(document.getElementById('workspace'), {
            libDir: '',
            entryDir: '',
            type: 'workspace',
            useWebGL: params.get('webgl') === '1',
        });
        Entry.loadProject();
        await sleep(1500);
        baseProject = Entry.exportProject();
        var result = { n: N, clones: CLONES, webgl: params.get('webgl') === '1', rows: [] };
        var SCENARIOS = {
            hidden: function () {
                return turboToEnd(false);
            },
            visible: function () {
                return turboToEnd(true);
            },
            agree: collisionAgreement,
            clones: clonesPerFrame,
            brush: brush,
            touch: touch,
            list: listOps,
            func: funcRec,
            bullets: bullets,
            pixagree: pixelAgreement,
            looks: looks,
            text: textBoxes,
            signal: signals,
            filteragree: filterAgreement,
            dialog: dialogs,
            stamp: stamps,
            stampagree: stampAgreement,
        };
        // JIT 준비: 처음 실행한 쪽이 느리게 나오지 않도록 각 시나리오를 한 번씩 버리고 시작한다
        if (params.get('warm') !== '0') {
            setMode('interpreter');
            var savedN = N;
            N = Math.min(N, 20000);
            await turboToEnd(false);
            N = savedN;
            await clonesPerFrame();
        }
        var scenarios = (params.get('scenarios') || 'hidden,visible,clones').split(',');
        for (var s = 0; s < scenarios.length; s++) {
            for (var m = 0; m < modeNames.length; m++) {
                var mode = modeNames[m];
                currentMode = mode;
                profiling = true;
                setMode(mode);
                var row = { scenario: scenarios[s], mode: mode };
                try {
                    Object.assign(row, await SCENARIOS[scenarios[s]]());
                } catch (e) {
                    row.error = String((e && e.stack) || e).slice(0, 500);
                }
                result.rows.push(row);
            }
        }
        window.__benchResult = result;
    }

    main().catch(function (e) {
        window.__benchResult = { error: String((e && e.stack) || e) };
    });
})();
