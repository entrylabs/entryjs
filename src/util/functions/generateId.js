/**
 * Entry.Utils.generateId: 0 으로 채운 4자 무작위 id
 * 블록과 Executor 의 id 에 쓴다. 클라우드 변수 키를 만드는 Common.generateId 와는 다른 함수다.
 */
export default function generateId() {
    return `0000${((Math.random() * Math.pow(36, 4)) << 0).toString(36)}`.substr(-4);
}
