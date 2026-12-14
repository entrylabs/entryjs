/**
 * tsc --noEmit 결과를 기준선(scripts/tsc-baseline.json)과 비교한다.
 *
 * 기존 타입 오류는 기준선에 기록해 두고, 기준선보다 늘어난 오류가 있을 때만 실패한다.
 * 줄 번호는 코드가 바뀌면 함께 밀리므로 "파일 + 오류 코드 + 메시지" 단위로 개수를 센다.
 *
 *   node scripts/typecheck.js           기준선과 비교 (새 오류가 있으면 exit 1)
 *   node scripts/typecheck.js --update  현재 결과로 기준선을 다시 쓴다
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASELINE_PATH = path.join(__dirname, 'tsc-baseline.json');
// file(line,col): error TS1234: message
const ERROR_LINE = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/;

function runTsc() {
    const tsc = require.resolve('typescript/bin/tsc', { paths: [ROOT] });
    const result = spawnSync(process.execPath, [tsc, '--noEmit', '-p', ROOT, '--pretty', 'false'], {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
    });
    if (result.error) {
        throw result.error;
    }
    const errors = [];
    const unparsed = [];
    for (const line of result.stdout.split('\n')) {
        // 들여쓰기된 줄은 바로 앞 오류의 상세 설명이다.
        if (!line.trim() || /^\s/.test(line)) {
            continue;
        }
        const match = ERROR_LINE.exec(line);
        if (!match) {
            unparsed.push(line);
            continue;
        }
        const [, file, row, col, code, message] = match;
        const relative = path.relative(ROOT, path.resolve(ROOT, file)).split(path.sep).join('/');
        // TS7016 처럼 메시지에 절대 경로가 들어가면 로컬과 CI 의 키가 달라지므로 상대 경로로 바꾼다.
        // node_modules 는 심볼릭 링크를 따라가 ROOT 밖 경로로 찍히기도 해서 따로 잘라낸다.
        const portableMessage = message
            .replace(/(['"])[^'"]*?[\\/]node_modules[\\/]/g, '$1node_modules/')
            .split(`${ROOT}${path.sep}`)
            .join('');
        errors.push({
            key: `${relative} ${code}: ${portableMessage}`,
            location: `${relative}:${row}:${col}`,
        });
    }
    // 설정 오류처럼 파일 위치가 없는 출력은 기준선으로 덮지 않고 그대로 실패시킨다.
    if (result.status !== 0 && !errors.length) {
        unparsed.push(result.stderr || `tsc 가 오류 없이 exit ${result.status} 로 끝났습니다.`);
    }
    return { errors, unparsed: unparsed.filter(Boolean) };
}

function countByKey(errors) {
    const counts = {};
    for (const { key } of errors) {
        counts[key] = (counts[key] || 0) + 1;
    }
    return Object.keys(counts)
        .sort()
        .reduce((sorted, key) => {
            sorted[key] = counts[key];
            return sorted;
        }, {});
}

function main() {
    const { errors, unparsed } = runTsc();
    if (unparsed.length) {
        console.error(`tsc 출력 중 해석하지 못한 줄이 있습니다:\n${unparsed.join('\n')}`);
        process.exit(1);
    }

    const current = countByKey(errors);
    if (process.argv.includes('--update')) {
        fs.writeFileSync(BASELINE_PATH, `${JSON.stringify(current, null, 4)}\n`);
        console.log(
            `기준선을 갱신했습니다: 오류 ${errors.length}건 (${path.relative(ROOT, BASELINE_PATH)})`
        );
        return;
    }

    const baseline = fs.existsSync(BASELINE_PATH)
        ? JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'))
        : {};
    const added = Object.keys(current).filter((key) => current[key] > (baseline[key] || 0));
    const fixedCount = Object.keys(baseline).reduce(
        (sum, key) => sum + Math.max(baseline[key] - (current[key] || 0), 0),
        0
    );

    if (added.length) {
        console.error('기준선에 없는 타입 오류가 생겼습니다.\n');
        for (const key of added) {
            const locations = errors.filter((error) => error.key === key).map((e) => e.location);
            console.error(`${key}\n    기준선 ${baseline[key] || 0}건 → 현재 ${current[key]}건`);
            console.error(`    위치: ${locations.join(', ')}\n`);
        }
        process.exit(1);
    }

    console.log(`새 타입 오류 없음 (현재 ${errors.length}건, 모두 기준선에 있는 오류)`);
    if (fixedCount) {
        console.log(
            `기준선보다 ${fixedCount}건 줄었습니다. pnpm typecheck:update 로 기준선을 갱신해 주세요.`
        );
    }
}

main();
