'use strict';

// EntityObject 의 그래픽 효과(색깔·밝기·투명도 등)를 적용하는 메서드.
// entity.js 가 클래스 메서드와 같은 속성(열거 안 됨)으로 prototype 에 붙인다.

import { GEHelper } from '../../graphicEngine/GEHelper';

export default {
    /**
     * Apply easel filter
     */
    applyFilter(isForce, forceEffects) {
        const effects = this.effect;
        const object = this.object;

        let diffEffects = isEqualEffects(effects, this.getInitialEffectValue());
        if (!isForce && diffEffects.length === 0) {
            return;
        }

        if (Array.isArray(forceEffects)) {
            diffEffects = diffEffects.concat(forceEffects);
        }

        (function (e, obj) {
            const f = [];
            const adjust = Entry.adjustValueWithMaxMin;

            if (~diffEffects.indexOf('brightness')) {
                const brightness = adjust(e.brightness, -100, 100);
                f.push(GEHelper.colorFilter.brightness(brightness));
            }

            if (~diffEffects.indexOf('hue')) {
                f.push(GEHelper.colorFilter.hue(e.hue.mod(360)));
            }

            if (~diffEffects.indexOf('hsv')) {
                let matrixValue = [
                    1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1,
                ];

                const degrees = e.hsv * 3.6;
                const r = (degrees * 3 * Math.PI) / 180;
                const cosVal = Math.cos(r);
                const sinVal = Math.sin(r);

                let v = Math.abs(e.hsv / 100);
                if (v > 1) {
                    v = v - Math.floor(v);
                }

                if (v > 0 && v <= 0.33) {
                    matrixValue = [
                        1,
                        0,
                        0,
                        0,
                        0,
                        0,
                        cosVal,
                        sinVal,
                        0,
                        0,
                        0,
                        -1 * sinVal,
                        cosVal,
                        0,
                        0,
                        0,
                        0,
                        0,
                        1,
                        0,
                        0,
                        0,
                        0,
                        0,
                        1,
                    ];
                } else if (v <= 0.66) {
                    matrixValue = [
                        cosVal,
                        0,
                        sinVal,
                        0,
                        0,
                        1,
                        0,
                        0,
                        0,
                        0,
                        sinVal,
                        0,
                        cosVal,
                        0,
                        0,
                        0,
                        0,
                        0,
                        1,
                        0,
                        0,
                        0,
                        0,
                        0,
                        1,
                    ];
                } else if (v <= 0.99) {
                    matrixValue = [
                        cosVal,
                        sinVal,
                        0,
                        0,
                        0,
                        -1 * sinVal,
                        cosVal,
                        0,
                        0,
                        0,
                        0,
                        0,
                        1,
                        0,
                        0,
                        0,
                        0,
                        0,
                        1,
                        0,
                        0,
                        0,
                        0,
                        0,
                        1,
                    ];
                }

                const colorFilter = GEHelper.colorFilter.newColorMatrixFilter(matrixValue);
                f.push(colorFilter);
            }

            if (~diffEffects.indexOf('alpha')) {
                e.alpha = adjust(e.alpha, 0, 1);
                obj.alpha = e.alpha;
                if (obj.alpha < 0.001) {
                    obj.interactive = false;
                } else {
                    obj.interactive = true;
                }
            }
            if (GEHelper.isWebGL) {
                obj.setFilterAndCache(f);
            } else {
                obj.filters = f;
            }
        })(effects, object);

        this.cache();

        function isEqualEffects(effectsA, effectsB) {
            const diffEffects = [];
            for (const key in effectsA) {
                if (effectsA[key] !== effectsB[key]) {
                    diffEffects.push(key);
                }
            }
            return diffEffects;
        }
    },

    /**
     * Remove all filter
     */
    resetFilter() {
        if (this.parent.objectType !== 'sprite') {
            return;
        }

        const object = this.object;
        if (GEHelper.isWebGL) {
            object.setFilterAndCache(null);
        } else {
            object.filters = [];
        }
        this.setInitialEffectValue();
        object.alpha = this.effect.alpha;
        if (object.alpha < 0.001) {
            object.interactive = false;
        } else {
            object.interactive = true;
        }
        GEHelper.colorFilter.setCache(this, false);
    },

    /*
     * Return initial effect value
     * @return {effect}
     */
    setInitialEffectValue() {
        this.effect = this.getInitialEffectValue();
        Entry.requestUpdate = true;
    },

    /*
     * Return initial effect value
     * @return {effect}
     */
    getInitialEffectValue() {
        return {
            blur: 0,
            hue: 0,
            hsv: 0,
            brightness: 0,
            contrast: 0,
            saturation: 0,
            alpha: 1,
        };
    },
};
