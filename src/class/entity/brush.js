'use strict';

// EntityObject 의 붓·페인트·도장을 다루는 메서드.
// entity.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { GEHelper } from '../../graphicEngine/GEHelper';
import { stampAdded, stampsRemoved } from '../../graphicEngine/stampLayer';

export default {
    /*
     * remove brush
     */
    removeBrush() {
        this._removeShapes();
        this.brush = null;
    },

    removePaint() {
        this._removePaintShapes();
        this.paint = null;
    },

    eraseBrush() {
        const brush = this.brush;
        if (brush) {
            // WebGL 인경우 createjs와 같은 코드로 동작하지 않아서 코드 분기생성 (#11626)
            const isWebGL = GEHelper.isWebGL;
            if (isWebGL) {
                const { r, g, b } = brush.rgb;
                const thickness = brush.thickness;
                const opacity = 1 - brush.opacity / 100;
                brush.clear();
                brush.setStrokeStyle(thickness);
                brush.beginStrokeFast(Entry.rgb2Number(r, g, b), opacity);
            } else {
                // 기존 스펙으로 롤백(#11434)
                const stroke = brush._stroke.style;
                const thickness = brush._strokeStyle.width;
                brush.clear().setStrokeStyle(thickness).beginStroke(stroke);
            }
        }
        Entry.requestUpdate = true;
    },

    erasePaint() {
        const paint = this.paint;
        if (paint) {
            paint.clear();
        }
        Entry.requestUpdate = true;
    },

    _removeShapes() {
        const container = Entry.stage.selectedObjectContainer;
        const shapes = this.shapes;
        const LEN = shapes.length;
        let s;
        for (let i = 0; i < LEN; i++) {
            s = shapes[i];
            container.removeChild(s);
            s.destroy && s.destroy(true); //pixi 일때만 호출
        }
        this.shapes = [];
    },

    _removePaintShapes() {
        const container = Entry.stage.selectedObjectContainer;
        const shapes = this.paintShapes;
        const LEN = shapes.length;
        let s;
        for (let i = 0; i < LEN; i++) {
            s = shapes[i];
            container.removeChild(s);
            s.destroy && s.destroy(true); //pixi 일때만 호출
        }
        this.paintShapes = [];
    },

    addStamp() {
        const stampEntity = new Entry.StampEntity(this.parent, this);
        const stage = Entry.stage;
        stage.loadEntity(stampEntity, stage.selectedObjectContainer.getChildIndex(this.object));
        this.stamps.push(stampEntity);
        if (!GEHelper.isWebGL) {
            // 연달아 쌓인 도장은 한 장으로 합쳐 그린다(stampLayer.js)
            stampAdded(this);
        }

        Entry.requestUpdate = true;
    },

    removeStamps() {
        stampsRemoved(this);
        this.stamps.forEach((s) => s.destroy());
        this.stamps = [];
        Entry.requestUpdate = true;
    },
};
