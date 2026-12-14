import Block from '../block';

/**
 * 블록 인자를 비교하고 백업하고 꺼내는 메서드.
 * block.js 가 Block.prototype 에 붙인다.
 */
export default {
    isSameParamWith(target) {
        if (target.type.substr(0, 8) === 'wildcard' || this.type.substr(0, 8) === 'wildcard') {
            return true;
        }

        const targetType = target.type;
        const thisType = this.type;

        if (
            (targetType === 'number' && thisType === 'positive_number') ||
            (targetType === 'number' && thisType === 'negative_number') ||
            (targetType === 'angle' && thisType === 'text') ||
            (targetType === 'text' && thisType === 'angle')
        ) {
            // 서로 바꿔 끼울 수 있는 타입이다.
        } else if (targetType !== thisType) {
            return false;
        }
        for (let i = 0; i < this.params.length; i++) {
            const param = this.params[i];
            if (param instanceof Block) {
                if (!param.isSameParamWith(target.params[i])) {
                    return false;
                }
            } else {
                let l = this.params[i];
                let r = target.params[i];
                //entry-js로 변경되며서 null로 오던 것이 undefined로 와서 맞춰 줌.
                if (l === undefined) {
                    l = null;
                }
                l = typeof l === 'number' ? `${l}` : l;
                r = typeof r === 'number' ? `${r}` : r;
                if (l === 'positive') {
                    return r > 0;
                } else if (l === 'negative') {
                    return r < 0;
                } else if (l !== r) {
                    return false;
                }
            }
        }
        return true;
    },

    paramsBackup() {
        //do not backup params for blockMenu block
        if (_.result(this.view, 'isInBlockMenu')) {
            return;
        }

        this._backupParams = this.params.slice();
    },

    destroyParamsBackup() {
        this._backupParams = null;
    },

    getDom(query = []) {
        if (_.isEmpty(query)) {
            return this.view.svgGroup;
        }

        query = [...query];

        const key = query.shift();
        if (key === 'magnet') {
            return this.view.getMagnet(query);
        }
    },

    getParam(index) {
        return this.params[index];
    },

    isParamBlockType() {
        return /^(basic_string_field|basic_boolean_field)$/.test(this._schema.skeleton);
    },
};
