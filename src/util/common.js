import _isNaN from 'lodash/isNaN';
import _toNumber from 'lodash/toNumber';
import _isNumber from 'lodash/isNumber';
import _uid from 'uid';

const _memoize = require('lodash/memoize');
const _assign = require('lodash/assign');

const ID_CHARS = '0123456789abcdefghijklmnopqrstuvwxyz';
// 256 을 넘지 않는 36 의 배수. 이 값 이상인 바이트를 버려 36 글자가 고르게 나오게 한다.
const ID_BYTE_LIMIT = 252;

function randomIdChars(length) {
    let result = '';
    const bytes = new Uint8Array(length * 2);
    while (result.length < length) {
        crypto.getRandomValues(bytes);
        for (let i = 0; i < bytes.length && result.length < length; i++) {
            if (bytes[i] < ID_BYTE_LIMIT) {
                result += ID_CHARS[bytes[i] % ID_CHARS.length];
            }
        }
    }
    return result;
}

const Common = {
    toQueryString: (obj) =>
        encodeURI(
            Object.keys(obj)
                .map((k) => `${k}=${obj[k]}`)
                .join('&')
        ),
    callApi: _memoize(async (key, opt, header) => {
        const options = _assign(
            {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    ...header,
                },
            },
            opt
        );
        if (typeof options.data !== 'string') {
            options.body = JSON.stringify(options.data);
        }
        const queryString = options.params ? `?${Common.toQueryString(options.params)}` : '';
        const fetchPromise = fetch(`${Entry.baseUrl || ''}${options.url}${queryString}`, options);
        const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Request timeout')), 3000)
        );
        try {
            const response = await Promise.race([fetchPromise, timeoutPromise]);
            if (response.status >= 400) {
                Common.callApi.cache = new _memoize.Cache();
                throw new Error(response);
            }
            const data = await response.json();
            return { data };
        } catch (error) {
            Common.callApi.cache = new _memoize.Cache();
            throw error;
        }
    }),
    toNumber: (str) => {
        if (typeof str === 'number') {
            return str;
        }
        if (Array.isArray(str)) {
            return str.map((x) => Common.toNumber(x));
        }
        if (!_isNaN(parseInt(str, 10)) && !_isNaN(_toNumber(str))) {
            return _toNumber(str);
        }
        return str;
    },
    /**
     * 클라우드 변수 데이터(dmet)의 키. 예전에 쓰던 cuid 와 같은 형식('c' + 소문자·숫자 24자)으로
     * 만들어 앞에 8자를 붙인다. cuid 는 지원이 끝났다.
     */
    generateId() {
        return `${_uid(8)}c${randomIdChars(24)}`;
    },
};

module.exports = Common;
