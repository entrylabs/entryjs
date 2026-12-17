import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PAGE = '/test/browser/bench/index.html';
const TIMEOUT_MS = 20 * 60 * 1000;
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

async function runBench(serverPort, query) {
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'entryjs-bench-'));
    const { chrome, port } = await launchChrome(userDataDir);
    try {
        const { ws, send, exceptions } = await connect(port);
        await send('Runtime.enable');
        await send('Page.enable');
        await send('Network.enable');
        // BENCH_PROFILE=경로: 페이지가 측정 구간에서 console.profile()/profileEnd() 를 부르면 그 구간만 저장한다
        const profile = process.env.BENCH_PROFILE;
        if (profile) {
            await send('Profiler.enable');
            await send('Profiler.setSamplingInterval', { interval: 200 });
            ws.addEventListener('message', (event) => {
                const message = JSON.parse(event.data);
                if (message.method === 'Profiler.consoleProfileFinished') {
                    const name = message.params.title || 'profile';
                    fs.writeFileSync(
                        profile.replace(/(\.cpuprofile)?$/, `.${name}.cpuprofile`),
                        JSON.stringify(message.params.profile)
                    );
                }
            });
        }
        const profileQuery = profile ? '&profile=1' : '';
        await send('Page.navigate', {
            url: `http://127.0.0.1:${serverPort}${PAGE}?${query}${profileQuery}`,
        });
        const startedAt = Date.now();
        while (Date.now() - startedAt < TIMEOUT_MS) {
            await sleep(2000);
            const response = await send('Runtime.evaluate', {
                expression: 'window.__benchResult',
                returnByValue: true,
            });
            const value = response.result && response.result.result && response.result.result.value;
            if (value) {
                ws.close();
                return { result: value, exceptions };
            }
        }
        throw new Error(
            `벤치마크가 끝나지 않았습니다. 페이지 예외: ${exceptions.join(' / ') || '없음'}`
        );
    } finally {
        const exited = new Promise((resolve) => chrome.once('exit', resolve));
        chrome.kill();
        await Promise.race([exited, sleep(5000)]);
        fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
}

/**
 * 실제 Entry 작업 화면(headless Chrome)에서 실행 모드별 속도를 잰다.
 *   node test/browser/run-bench.mjs [modes=turbo,interpreter] [n=300000] [clones=300] [scenarios=hidden,visible,clones]
 * 먼저 pnpm prod 로 dist/entry.min.js 를 만들어야 한다.
 */
async function main() {
    const query = new URLSearchParams(
        process.argv.slice(2).map((arg) => arg.split('='))
    ).toString();
    const server = await startServer();
    try {
        const { result, exceptions } = await runBench(server.address().port, query);
        console.log(JSON.stringify(result, null, 2));
        if (exceptions.length) {
            console.log(
                `페이지 예외 ${exceptions.length}개: ${exceptions.slice(0, 5).join(' / ')}`
            );
        }
    } finally {
        server.close();
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
