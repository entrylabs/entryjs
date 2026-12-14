(function () {
    if (window.PIXI) {
        return;
    }

    const emptyFn = () => {};
    const names = [
        'Rectangle',
        'Texture',
        'Sprite',
        'RenderTexture',
        'Matrix',
        'Graphics',
        'Container',
        'TextStyle',
        'TextMetrics',
        'Text',
        'BaseTexture',
        'Point',
    ];
    const pixi = {};
    names.forEach((v) => {
        pixi[v] = emptyFn;
    });
    window.PIXI = pixi;

    /* //PIXI를 통해 참조하는 속성을 찾아내기 위한 함수
    var arr = [];
    window.pixinames = arr;
    window.PIXI = new Proxy({}, {
        get: (target, prop) => {
            if(arr.indexOf(prop) < 0 ) {
                arr.push(prop);
            }
            return emptyFn;
        }
    });
    */
})();
