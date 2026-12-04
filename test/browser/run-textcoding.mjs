/* eslint-env node */
/**
 * 텍스트코딩(블록 <-> Python) 변환 테스트를 실제 빌드 결과물(dist/entry.min.js)로 headless Chrome 에서 돌린다.
 *
 * 지금도 실패하는 테스트가 있어서 통과하는 테스트 목록을 기준선(textcoding/baseline.json)에 적어 두고,
 * 기준선에 있던 테스트가 실패하면 exit 1 로 끝낸다.
 *
 *   node test/browser/run-textcoding.mjs           기준선과 비교
 *   node test/browser/run-textcoding.mjs --update  현재 통과 목록으로 기준선을 다시 쓴다
 *   --json <경로>     테스트별 결과(실패 메시지, 스택 포함)를 JSON 으로 저장한다
 *   --unminified      dist/entry.js(압축하지 않은 번들)로 돌린다. 실패 원인을 볼 때 쓴다
 *   --hardware        하드웨어 블록 청크를 받은 뒤에 돌린다. 기준선은 같은 것을 쓴다
 *
 * 먼저 pnpm prod 로 dist/entry.min.js 를 만들어야 한다. Chrome 경로는 CHROME_PATH 로 정할 수 있다.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PAGE = '/test/browser/textcoding/index.html';
const BASELINE_PATH = path.join(ROOT, 'test/browser/textcoding/baseline.json');
const TIMEOUT_MS = 5 * 60 * 1000;
const CHROME_LAUNCH_TIMEOUT_MS = 30 * 1000;
const CHROME_STDERR_LIMIT = 4000;
const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.wasm': 'application/wasm',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function startServer() {
    const server = http.createServer((req, res) => {
        const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        const filePath = path.join(ROOT, pathname);
        if (!filePath.startsWith(ROOT + path.sep)) {
            res.writeHead(403);
            res.end();
            return;
        }
        fs.stat(filePath, (error, stat) => {
            if (error || !stat.isFile()) {
                res.writeHead(404);
                res.end();
                return;
            }
            res.writeHead(200, {
                'Content-Type': MIME_TYPES[path.extname(filePath)] || 'application/octet-stream',
                'Content-Length': stat.size,
            });
            fs.createReadStream(filePath).pipe(res);
        });
    });
    return new Promise((resolve) => {
        server.listen(0, '127.0.0.1', 511, () => resolve(server));
    });
}

function findChrome() {
    if (process.env.CHROME_PATH) {
        return process.env.CHROME_PATH;
    }
    const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    if (fs.existsSync(macChrome)) {
        return macChrome;
    }
    for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
        const found = spawnSync('which', [name], { encoding: 'utf8' });
        if (found.status === 0 && found.stdout.trim()) {
            return found.stdout.trim();
        }
    }
    throw new Error('Chrome 을 찾지 못했습니다. CHROME_PATH 로 실행 파일 경로를 지정해 주세요.');
}

async function launchChrome(userDataDir) {
    const args = [
        '--headless=new',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-dev-shm-usage',
        `--user-data-dir=${userDataDir}`,
        '--remote-debugging-port=0',
        'about:blank',
    ];
    if (process.env.CI) {
        args.unshift('--no-sandbox');
    }
    const chrome = spawn(findChrome(), args, { stdio: ['ignore', 'ignore', 'pipe'] });
    // 실패했을 때 원인을 보여 주려고 stderr 의 마지막 부분만 들고 있는다.
    let stderr = '';
    chrome.stderr.on('data', (chunk) => {
        stderr = (stderr + chunk).slice(-CHROME_STDERR_LIMIT);
    });
    let exited = null;
    chrome.on('exit', (code, signal) => {
        exited = { code, signal };
    });
    const fail = (reason) => {
        chrome.kill();
        const tail = stderr.trim() ? `\n--- Chrome stderr (마지막 부분) ---\n${stderr.trim()}` : '';
        return new Error(`${reason}${tail}`);
    };

    // 포트를 0 으로 주면 Chrome 이 고른 포트를 DevToolsActivePort 파일에 적는다.
    // CI 러너에서는 뜨는 데 10초 넘게 걸린 적이 있어 넉넉히 기다린다.
    const portFile = path.join(userDataDir, 'DevToolsActivePort');
    const deadline = Date.now() + CHROME_LAUNCH_TIMEOUT_MS;
    while (Date.now() < deadline) {
        if (fs.existsSync(portFile)) {
            const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
            if (port) {
                return { chrome, port };
            }
        }
        if (exited) {
            throw fail(
                `Chrome 이 원격 디버깅 포트를 열기 전에 종료됐습니다 (code ${exited.code}, signal ${exited.signal}).`
            );
        }
        await sleep(100);
    }
    throw fail(
        `Chrome 원격 디버깅 포트를 ${CHROME_LAUNCH_TIMEOUT_MS / 1000}초 안에 얻지 못했습니다.`
    );
}

async function connect(port) {
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const ws = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        ws.addEventListener('open', resolve);
        ws.addEventListener('error', reject);
    });
    let lastId = 0;
    const pending = new Map();
    const exceptions = [];
    // 받지 못한 스크립트. 테스트가 빠졌을 때 원인을 보여 주려고 모은다.
    // 예제 이미지나 소리는 404 가 나도 테스트 등록과 관계없어서 세지 않는다.
    const RESOURCE_TYPES = ['Document', 'Script'];
    const requestUrls = new Map();
    const failedRequestIds = new Set();
    const failedRequests = [];
    ws.addEventListener('message', (event) => {
        const message = JSON.parse(event.data);
        if (message.id && pending.has(message.id)) {
            pending.get(message.id)(message);
            pending.delete(message.id);
        } else if (message.method === 'Runtime.exceptionThrown') {
            const { exception, text } = message.params.exceptionDetails;
            exceptions.push(((exception && exception.description) || text).split('\n')[0]);
        } else if (message.method === 'Network.requestWillBeSent') {
            requestUrls.set(message.params.requestId, message.params.request.url);
        } else if (
            message.method === 'Network.responseReceived' &&
            RESOURCE_TYPES.includes(message.params.type)
        ) {
            const { url, status } = message.params.response;
            if (status >= 400) {
                failedRequestIds.add(message.params.requestId);
                failedRequests.push(`${url} (HTTP ${status})`);
            }
        } else if (
            message.method === 'Network.loadingFailed' &&
            RESOURCE_TYPES.includes(message.params.type) &&
            // 404 를 받은 요청은 ERR_ABORTED 로 한 번 더 온다.
            !failedRequestIds.has(message.params.requestId)
        ) {
            const url = requestUrls.get(message.params.requestId) || message.params.requestId;
            failedRequests.push(`${url} (${message.params.errorText})`);
        }
    });
    const send = (method, params = {}) =>
        new Promise((resolve) => {
            const id = ++lastId;
            pending.set(id, resolve);
            ws.send(JSON.stringify({ id, method, params }));
        });
    return { ws, send, exceptions, failedRequests };
}

async function runTests(serverPort) {
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'entryjs-textcoding-'));
    const { chrome, port } = await launchChrome(userDataDir);
    try {
        const { ws, send, exceptions, failedRequests } = await connect(port);
        await send('Runtime.enable');
        await send('Page.enable');
        await send('Network.enable');
        const params = new URLSearchParams();
        if (process.argv.includes('--unminified')) {
            params.set('bundle', 'entry.js');
        }
        if (process.argv.includes('--hardware')) {
            params.set('hardware', '1');
        }
        const query = params.toString() ? `?${params}` : '';
        await send('Page.navigate', { url: `http://127.0.0.1:${serverPort}${PAGE}${query}` });
        const startedAt = Date.now();
        while (Date.now() - startedAt < TIMEOUT_MS) {
            await sleep(1000);
            const response = await send('Runtime.evaluate', {
                expression: 'window.__textcodingResult',
                returnByValue: true,
            });
            const value = response.result && response.result.result && response.result.result.value;
            if (value) {
                ws.close();
                return { results: value, exceptions, failedRequests };
            }
        }
        throw new Error(
            `테스트가 끝나지 않았습니다. 페이지 예외: ${exceptions.join(' / ') || '없음'}. ` +
                `받지 못한 스크립트: ${failedRequests.join(' / ') || '없음'}`
        );
    } finally {
        // Chrome 이 프로필 파일을 다 닫은 뒤에 지워야 ENOTEMPTY 가 나지 않는다.
        const exited = new Promise((resolve) => chrome.once('exit', resolve));
        chrome.kill();
        await Promise.race([exited, sleep(5000)]);
        try {
            fs.rmSync(userDataDir, {
                recursive: true,
                force: true,
                maxRetries: 5,
                retryDelay: 200,
            });
        } catch (error) {
            console.warn(`임시 프로필을 지우지 못했습니다: ${userDataDir}`);
        }
    }
}

/**
 * 테스트가 결과에서 빠졌을 때 원인이 될 만한 것을 출력한다. describe 본문이 예외를 던지면
 * 그 안의 테스트는 등록되지 않고 '(describe 본문)' 항목만 남는다. 스크립트를 받지 못해도 빠진다.
 */
function printMissingCauses(results, baseline, exceptions, failedRequests) {
    const unexpected = results.filter(
        (result) => !result.ok && !result.skipped && !baseline.includes(result.name)
    );
    console.error('\n빠진 테스트의 원인 후보입니다.');
    console.error(`\n기준선에 없는 실패 ${unexpected.length}개`);
    for (const result of unexpected) {
        console.error(`- ${result.name}\n    ${String(result.error).replace(/\n/g, '\n    ')}`);
    }
    console.error(`\n페이지 예외 ${exceptions.length}개`);
    for (const exception of exceptions) {
        console.error(`- ${exception}`);
    }
    console.error(`\n받지 못한 스크립트 ${failedRequests.length}개`);
    for (const request of failedRequests) {
        console.error(`- ${request}`);
    }
}

async function main() {
    if (!fs.existsSync(path.join(ROOT, 'dist/entry.min.js'))) {
        console.error('dist/entry.min.js 가 없습니다. 먼저 pnpm prod 를 실행해 주세요.');
        process.exit(1);
    }
    const server = await startServer();
    let results;
    let exceptions;
    let failedRequests;
    try {
        ({ results, exceptions, failedRequests } = await runTests(server.address().port));
    } finally {
        server.close();
    }

    const jsonIndex = process.argv.indexOf('--json');
    if (jsonIndex > -1 && process.argv[jsonIndex + 1]) {
        fs.writeFileSync(process.argv[jsonIndex + 1], `${JSON.stringify(results, null, 2)}\n`);
    }

    const passing = results.filter((result) => result.ok).map((result) => result.name);
    const skipped = results.filter((result) => result.skipped).length;
    console.log(
        `텍스트코딩 테스트 ${results.length - skipped}개 중 ${passing.length}개 통과` +
            (skipped ? ` (건너뜀 ${skipped}개)` : '')
    );

    if (process.argv.includes('--update')) {
        fs.writeFileSync(
            BASELINE_PATH,
            `${JSON.stringify({ passing: passing.sort() }, null, 4)}\n`
        );
        console.log(`기준선을 갱신했습니다: ${path.relative(ROOT, BASELINE_PATH)}`);
        return;
    }

    const baseline = fs.existsSync(BASELINE_PATH)
        ? JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8')).passing
        : [];
    const byName = new Map(results.map((result) => [result.name, result]));
    const regressions = baseline.filter((name) => !(byName.get(name) && byName.get(name).ok));
    const newlyPassing = passing.filter((name) => !baseline.includes(name));

    if (newlyPassing.length) {
        console.log(
            `기준선에 없던 통과 ${newlyPassing.length}개. pnpm test:textcoding:update 로 기준선을 갱신해 주세요.`
        );
    }
    if (regressions.length) {
        console.error(`\n기준선에서 통과하던 테스트 ${regressions.length}개가 실패했습니다.\n`);
        for (const name of regressions) {
            const result = byName.get(name);
            console.error(
                `- ${name}\n    ${result ? (result.error || '건너뜀으로 바뀌었습니다').replace(/\n/g, '\n    ') : '테스트가 없어졌습니다'}`
            );
        }
        if (regressions.some((name) => !byName.has(name))) {
            printMissingCauses(results, baseline, exceptions, failedRequests);
        }
        process.exit(1);
    }
    console.log('기준선에서 통과하던 테스트는 모두 통과했습니다.');
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
