import { IEntry } from './entry';

declare global {
    interface Window {
        entrylms: any;
        Lang: any;
        popupHelper?: import('../src/class/popup_helper').default | null;
        EntryStatic: any;
        ImageCapture: any;
        sendSync: any | undefined;
        Entry: IEntry;
    }
    interface Navigator {
        // IE 전용 API. src/class/hardware/externalProgramLauncher.ts 에서 IE 일 때만 쓴다.
        msLaunchUri?: (
            uri: string,
            successCallback?: () => void,
            noHandlerCallback?: () => void
        ) => void;
    }
    var entrylms: any;
    var Lang: any;
    var EntryStatic: any;
    var sendSync: any | undefined;
    var Entry: IEntry;
}

declare var Lang: any;
declare var entrylms: any;
declare var EntryStatic: any;
declare var ImageCapture: any;

declare module '@egjs/*' {
    const value: any;
    export default value;
}
