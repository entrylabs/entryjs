export const stringToUint8Array = (e: string): Uint8Array => {
    const t = e.length;
    const n = new Uint8Array(t);
    for (let i = 0; i < t; ++i) {
        n[i] = 255 & e.charCodeAt(i);
    }
    return n;
};
