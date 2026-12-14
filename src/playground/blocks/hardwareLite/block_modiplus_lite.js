/**
 * MODI+ (모디 플러스) 엔트리 하드웨어 라이트 모듈 (USB 직렬, 별도 프로그램 없이 브라우저에서 바로 연결)
 * 통신·시작 절차는 modiplusCore.js, 블록은 hardware/block_modiplus.js 를 쓴다.
 */
'use strict';

const { ModiPlusLiteBase } = require('./modiplusCore');

class ModiPlusLite extends ModiPlusLiteBase {
    constructor() {
        super({
            id: '160201',
            name: 'ModiplusLite',
            imageName: 'modiplus_lite.png',
            title: { ko: 'MODI Plus', en: 'MODI Plus' },
            portData: {
                baudRate: 921600,
                dataBits: 8,
                parity: 'none',
                stopBits: 1,
                bufferSize: 4096,
                constantServing: true,
            },
        });
    }

    writeMessage(text) {
        const serial = Entry.hwLite && Entry.hwLite.serial;
        if (serial) {
            serial.writePortData(text);
        }
    }
}

const modiPlusLite = new ModiPlusLite();
Entry.MODIPLUSLite = modiPlusLite;
module.exports = modiPlusLite;
