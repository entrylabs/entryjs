/**
 * 변수·리스트 화면 갱신 모으기
 *
 * 변수 값이나 리스트 항목이 바뀔 때마다 화면의 표시창을 다시 그리면(글자 폭 재기, 리스트 항목 뷰
 * 새로 만들기) 값을 자주 바꾸는 작품에서 실행 시간 대부분이 여기에 쓰인다. 화면은 엔진 update 가
 * 끝난 뒤에야 그려지므로, 작품이 실행 중일 때는 바뀐 변수만 모아 두었다가 update 끝에 한 번만 갱신한다.
 * 실행 중이 아닐 때(정지·편집 화면)는 바로 갱신한다.
 */
const dirty = new Set();

function isRunning() {
    const engine = Entry.engine;
    return !!engine && engine.state === 'run';
}

/** 실행 중이면 모아 두고 true, 아니면 false (부르는 쪽이 바로 갱신한다) */
function defer(variable) {
    if (!isRunning()) {
        return false;
    }
    dirty.add(variable);
    return true;
}

/** 모아 둔 변수의 화면을 갱신한다 */
function flush() {
    if (!dirty.size) {
        return;
    }
    const variables = [...dirty];
    dirty.clear();
    for (let i = 0; i < variables.length; i++) {
        variables[i].updateView();
    }
}

const ViewBatch = { defer, flush, _dirty: dirty };
Entry.ViewBatch = ViewBatch;
export default ViewBatch;
