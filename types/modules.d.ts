// 타입 선언이 없는 외부 모듈. 값은 any 로 받는다.
// @entrylabs/sound-editor 는 webpack externals 로 EntrySoundEditor 전역을 가리킨다.
declare module '@entrylabs/sound-editor';
declare module 'audiobuffer-to-wav';
declare module '@egjs/visible';
declare module 'ua-parser-js';
