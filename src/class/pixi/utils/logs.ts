type Ilog = (...arg: any[]) => void;

const emptyLog: Ilog = (...arg: any[]) => {};

const USE_NATIVE_LOG: boolean = false;

const nlog: Ilog = console.log.bind(console);
export const clog: Ilog = USE_NATIVE_LOG ? nlog : emptyLog;

const nwarn: Ilog = console.warn.bind(console);
export const cwarn: Ilog = USE_NATIVE_LOG ? nwarn : emptyLog;
