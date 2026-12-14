// src/class/pixi/plugins/PIXIShortPropPlugin.js 가 실행 시점에 PIXI 객체에 붙이는 createjs 호환 속성.
declare namespace PIXI {
    interface DisplayObject {
        scaleX: number;
        scaleY: number;
        regX: number;
        regY: number;
        mouseEnabled: boolean;
    }

    interface Container {
        mouseChildren: boolean;
    }
}
