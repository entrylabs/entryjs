/**
 * Entry.generateHash: 무작위 소문자·숫자 문자열(기본 4자)
 * Thread, Code 의 id 와 Scope.key 처럼 한 화면 안에서만 쓰는 값에 쓴다.
 */
export default function generateHash(length = 4) {
    return Math.random().toString(36).substr(2, length);
}
