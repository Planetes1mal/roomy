'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { EventEmitter, once } = require('node:events');
const { pathToFileURL } = require('node:url');

const RETRY = /Execution context was destroyed|Cannot find context|Inspected target navigated/;

const VIRTUAL_STEP_MS = 1000;
const MOST_MS_PER_CHROME = 15000;

const CHROME = process.env.WG_CHROME || {
    win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
}[process.platform] || 'google-chrome';

class CommandTimeout extends Error {}

const repo = path.resolve(__dirname, '../..');
const read = name => fs.readFileSync(path.join(repo, name), 'utf8');
const script = source => `<script>${source.replace(/<\/script/gi, '<\\/script')}</script>`;
const near = (actual, expected, label, tolerance = 0.6) => assert(Math.abs(actual - expected) <= tolerance,
    `${label}: ${actual}, expected ${expected}`);

const pageSetup = store => script(`
    window.store = ${JSON.stringify(store)};
    window.chrome = {
        runtime: { id: 'roomy-test', onMessage: { addListener(listener) { window.deliver = listener; } } },
        i18n: { getMessage: () => '' },
        storage: {
            sync: { get(keys, callback) { callback(JSON.parse(JSON.stringify(window.store))); } },
            onChanged: { addListener(listener) { window.deliverStorage = listener; } }
        }
    };
    const wait = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms));
    const q = selector => document.querySelector(selector);
    const qa = selector => [...document.querySelectorAll(selector)];
    const status = () => { let layout; window.deliver({ action: 'getLayoutStatus' }, {}, value => { layout = value; }); return layout; };
    async function save(key, value) {
        window.store[key] = value;
        window.deliverStorage({ [key]: { newValue: value } }, 'sync');
        await wait();
    }
    const pageErrors = [];
    function report(value) {
        const pre = document.createElement('pre');
        pre.id = 'results';
        pre.textContent = JSON.stringify({ ...value, errors: pageErrors });
        document.body.append(pre);
    }
    addEventListener('error', event => pageErrors.push(event.message + ' @' + event.filename + ':' + event.lineno));
    addEventListener('unhandledrejection', event => report({ error: String(event.reason?.stack || event.reason) }));
`);

async function measurePage(load, file, html, width, height) {
    const name = path.basename(file, '.html');
    fs.writeFileSync(file, html);
    const text = await load(file, { width, height, budget: 10000, report: 'results' });
    assert(text, `${name}: no browser report`);
    const { errors, ...report } = JSON.parse(text);
    fs.writeFileSync(file.replace(/html$/, `${width}.json`), JSON.stringify({ errors, ...report }, null, 4));
    assert(!report.error, `${name}: ${report.error}`);
    assert.deepStrictEqual(errors, [], `${name}: no page errors`);
    return report;
}

function checkReading(r, label = text => text) {
    const n = r.native;
    assert.strictEqual(r.defaultMarkers, 0, label('default reading settings do not sample text metrics'));
    for (const key of ['p', 'h', 'code', 'td', 'user', 'li']) near(r.font[key], n[key] * 1.25, label(`font ${key}`));
    near(r.font.inline, r.font.p * 0.875, label('inline code keeps its em ratio'));
    near(r.font.katex, r.font.p * 1.21, label('math scales only through its text context'));
    near(r.font.preLine, n.preLine * 1.25, label('code line height scales with font only'));
    near(r.font.pLine, n.pLine * 1.25, label('prose line height keeps its native ratio'));
    near(r.dense.pLine, Math.min(n.pLine, Math.max(n.p * 1.15, n.pLine * 0.82)), label('dense prose line'));
    near(r.dense.pBottom, n.pBottom * 0.125, label('dense paragraph spacing'));
    near(r.dense.preLine, n.preLine, label('density leaves code lines'));
    near(r.dense.tdLine, n.tdLine, label('density leaves table rows'));
    near(r.custom.pLine, 1.3 * n.p, label('manual line height'));
    near(r.custom.p2Top, 0, label('manual zero paragraph spacing'));
    near(r.custom.pBottom, 0, label('manual spacing replaces native bottom margins of prose'));
    near(r.custom.preLine, n.preLine, label('manual line height does not leak into code'));
    near(r.custom.tdLine, n.tdLine, label('manual line height does not leak into tables'));
    assert(r.fullWidthOff.bubble < r.fullWidthOff.column - 100, label('full width is gated by effective width'));
    near(r.fullWidthOff.p, n.p * 1.25, label('reading stays active with width off'));
    assert(r.geometry.scrollLeft > 0, label('wide table scrolls inside its viewport'));
    assert(r.geometry.codeScroll, label('code keeps native horizontal scroll'));
    assert(r.geometry.pageOverflow <= 0, label('no page horizontal overflow with reading'));
    near(r.late, n.p * 1.25, label('streamed paragraph receives settings'));
}

function testFolder(name) {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), `wg-${name}-`));
    process.once('exit', code => {
        if (code) console.error(`The files of the failed test are in ${folder}`);
        else fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    });
    return folder;
}

function chromeProfile() {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-'));
    return {
        folder,
        env: { ...process.env, MAC_CHROMIUM_TMPDIR: folder },
        remove: () => fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    };
}

function launchChrome(args) {
    const profile = chromeProfile();
    const child = spawn(CHROME, [
        '--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
        `--user-data-dir=${profile.folder}`, '--no-first-run', '--no-default-browser-check', '--disable-sync',
        '--disable-background-networking', '--disable-component-update', ...args, ...(args.some(arg => arg.startsWith('-AppleLanguages')) ? [] : ['about:blank'])
    ], { env: profile.env, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
    const started = Date.now();
    const pending = new Map();
    const events = new EventEmitter();
    const disconnected = new AbortController();
    function disconnect(error) {
        disconnected.abort(error);
        for (const job of pending.values()) {
            clearTimeout(job.timer);
            job.reject(disconnected.signal.reason);
        }
        pending.clear();
    }
    const closed = new Promise(resolve => {
        child.once('exit', (code, signal) => {
            for (const pipe of [child.stdio[3], child.stdio[4]]) pipe.destroy();
            const quitByMacOS = process.platform === 'darwin' && code === 0 && Date.now() - started > 30000;
            disconnect(new Error(`Chrome exited (code ${code}, signal ${signal})` + (quitByMacOS
                ? '. macOS quits a headless Chrome after about 32 s. Split the check into shorter withChrome calls.' : '')));
            resolve();
        });
        child.once('error', error => {
            disconnect(error);
            resolve();
        });
    });
    child.stdio[3].on('error', disconnect);
    let buffer = '';
    let serial = 0;
    child.stdio[4].setEncoding('utf8').on('data', chunk => {
        buffer += chunk;
        let separator;
        while ((separator = buffer.indexOf('\0')) >= 0) {
            const message = JSON.parse(buffer.slice(0, separator));
            buffer = buffer.slice(separator + 1);
            if (message.method) {
                events.emit(message.sessionId + ':' + message.method, message.params);
                continue;
            }
            const job = pending.get(message.id);
            if (job) {
                clearTimeout(job.timer);
                pending.delete(message.id);
                message.error ? job.reject(new Error(JSON.stringify(message.error))) : job.resolve(message.result);
            }
        }
    });
    function send(method, params = {}, sessionId, timeout = 30000) {
        if (disconnected.signal.aborted) return Promise.reject(disconnected.signal.reason);
        return new Promise((resolve, reject) => {
            const id = ++serial;
            const timer = setTimeout(() => {
                pending.delete(id);
                reject(new CommandTimeout(`Timeout: ${method}`));
            }, timeout);
            pending.set(id, { resolve, reject, timer });
            child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
        });
    }
    async function close(force = false) {
        const deadline = setTimeout(() => child.kill('SIGKILL'), 10000);
        try {
            if (force) child.kill('SIGKILL');
            else await send('Browser.close').catch(() => child.kill('SIGKILL'));
            await closed;
        } finally {
            clearTimeout(deadline);
            profile.remove();
        }
    }
    async function nextEvent(method, sessionId) {
        const signal = AbortSignal.any([disconnected.signal, AbortSignal.timeout(30000)]);
        const [params] = await once(events, sessionId + ':' + method, { signal });
        return params;
    }
    return { send, close, nextEvent, get connected() { return !disconnected.signal.aborted; } };
}

async function withPages({ args = [] }, run) {
    let browser;
    let launched;
    function launch() {
        browser = launchChrome(['--disable-extensions', ...args]);
        launched = Date.now();
    }
    launch();
    async function load(file, { width, height, budget, report }) {
        if (Date.now() - launched > MOST_MS_PER_CHROME) {
            await browser.close();
            launch();
        }
        const { send, nextEvent } = browser;
        const { browserContextId } = await send('Target.createBrowserContext', {}, undefined, 90000);
        const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true, width, height });
        const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
        await send('Emulation.setVirtualTimePolicy', { policy: 'pause' }, sessionId);
        await send('Page.navigate', { url: pathToFileURL(file).href }, sessionId);
        let text = null;
        for (let spent = 0; spent < budget && text === null; spent += VIRTUAL_STEP_MS) {
            await Promise.all([nextEvent('Emulation.virtualTimeBudgetExpired', sessionId), send('Emulation.setVirtualTimePolicy',
                { policy: 'pauseIfNetworkFetchesPending', budget: VIRTUAL_STEP_MS, maxVirtualTimeTaskStarvationCount: 9999 }, sessionId)]);
            const { result } = await send('Runtime.evaluate', { returnByValue: true,
                expression: `document.getElementById(${JSON.stringify(report)})?.textContent ?? null` }, sessionId);
            text = result.value;
        }
        await send('Target.disposeBrowserContext', { browserContextId });
        return text;
    }
    try {
        return await run(load);
    } finally {
        await browser.close();
    }
}

async function withChrome({ extension, args = [], screenshots }, check) {
    let browser = launchChrome(args);
    async function load() {
        if (args.includes('--no-startup-window')) await browser.send('Target.createTarget', { url: 'about:blank' }, undefined, 90000);
        const { id } = await browser.send('Extensions.loadUnpacked', { path: extension }, undefined, 90000);
        assert(id, 'Chrome accepts the extension source');
        return id;
    }
    try {
        let id = null;
        if (extension) {
            try {
                id = await load();
            } catch (error) {
                if (browser.connected && !(error instanceof CommandTimeout)) throw error;
                console.warn(`${error.message} during startup. Starting Chrome once more with a fresh profile.`);
                await browser.close(true);
                browser = launchChrome(args);
                id = await load();
            }
        }
        const { send } = browser;
        async function open(file, { width = 400, height = 600, background = false } = {}) {
            const url = /^[a-z]+:/.test(file) ? file : `chrome-extension://${id}/${file}`;
            const { targetId } = await send('Target.createTarget', { url, background }, undefined, 90000);
            const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
            await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
            await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId);
            async function evaluate(expression, userGesture = false) {
                const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture }, sessionId);
                if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
                return result.result.value;
            }
            async function ready(condition, label = condition) {
                for (let attempt = 0; attempt < 100; attempt++) {
                    try {
                        const value = await evaluate(`(() => document.readyState === 'complete' && !!globalThis.chrome?.runtime?.id &&
                            !document.querySelector('[aria-busy="true"]') && (${condition}))()`);
                        if (value) return value;
                    } catch (error) {
                        if (!RETRY.test(error.message)) throw error;
                    }
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
                assert.fail(`page did not become ready: ${label}`);
            }
            async function point(selector) {
                return evaluate(`(() => {
                    const target = document.querySelector(${JSON.stringify(selector)});
                    if (!target) throw Error('No element: ${selector.replace(/'/g, "\\'")}');
                    target.scrollIntoView({ block: 'nearest' });
                    const r = target.getBoundingClientRect();
                    if (!r.width || !r.height) throw Error('Control is hidden: ' + target.outerHTML.slice(0, 200));
                    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
                })()`);
            }
            async function click(selector) {
                const { x, y } = await point(selector);
                await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, sessionId);
                for (const type of ['mousePressed', 'mouseReleased']) {
                    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, sessionId);
                }
            }
            async function key(name, code, modifiers = 0) {
                const native = process.platform === 'darwin' ? {} : { nativeVirtualKeyCode: code };
                for (const type of ['keyDown', 'keyUp']) {
                    await send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code, ...native, modifiers,
                        ...(type === 'keyDown' && name === 'Enter' && { text: '\r' }) }, sessionId);
                }
            }
            async function selectAll() {
                const modifiers = process.platform === 'darwin' ? 4 : 2;
                await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers, commands: ['selectAll'] }, sessionId);
                await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers }, sessionId);
            }
            async function type(text) {
                await send('Input.insertText', { text }, sessionId);
            }
            async function drag(selector, fraction) {
                const box = await evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
                    return { x: r.x, y: r.y + r.height / 2, w: r.width }; })()`);
                const thumb = await evaluate(`(() => { const s = document.querySelector(${JSON.stringify(selector)});
                    return (s.valueAsNumber - Number(s.min)) / (Number(s.max) - Number(s.min)); })()`);
                const at = f => box.x + 11 + f * (box.w - 22);
                await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at(thumb), y: box.y, button: 'left', clickCount: 1 }, sessionId);
                for (let step = 1; step <= 8; step++) {
                    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at(thumb + (fraction - thumb) * step / 8), y: box.y, button: 'left', buttons: 1 }, sessionId);
                }
                await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at(fraction), y: box.y, button: 'left', clickCount: 1 }, sessionId);
            }
            async function theme(value) {
                await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value },
                    { name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId);
            }
            async function capture(name, full = true) {
                if (!screenshots) return;
                fs.mkdirSync(screenshots, { recursive: true });
                const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full }, sessionId);
                fs.writeFileSync(path.join(screenshots, `${name}.png`), Buffer.from(data, 'base64'));
            }
            async function resize(nextWidth, nextHeight) {
                await send('Emulation.setDeviceMetricsOverride', { width: nextWidth, height: nextHeight, deviceScaleFactor: 1, mobile: false }, sessionId);
            }
            async function close() {
                await send('Target.closeTarget', { targetId }).catch(() => {});
            }
            return { sessionId, evaluate, ready, click, key, selectAll, type, drag, theme, capture, resize, close };
        }
        await check({ id, send, open, nextEvent: browser.nextEvent });
    } finally {
        await browser.close();
    }
}

function onlyOption() {
    const index = process.argv.indexOf('--only');
    return index < 0 ? null : process.argv.splice(index, 2)[1].toLowerCase();
}

async function runSections(options, sections, only, prepare) {
    const queue = sections.filter(({ name }) => !only || name.toLowerCase().includes(only));
    assert(queue.length, `No check contains "${only}". The checks are:\n${sections.map(({ name }) => name).join('\n')}`);
    async function runQueue() {
        while (queue.length) {
            await withChrome(options, async chrome => {
                const started = Date.now();
                while (queue.length && Date.now() - started < MOST_MS_PER_CHROME) {
                    const { name, run } = queue.shift();
                    try {
                        await prepare(chrome);
                        await run(chrome);
                    } catch (error) {
                        queue.length = 0;
                        console.error(`FAIL: ${name}`);
                        throw error;
                    }
                    console.log(`PASS: ${name}`);
                }
            });
        }
    }
    await Promise.all([runQueue(), runQueue()]);
}

function contrastRatio(foreground, background) {
    function luminance(rgb) {
        const [r, g, b] = rgb.match(/[\d.]+/g).slice(0, 3).map(channel => {
            const s = Number(channel) / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const light = luminance(foreground);
    const dark = luminance(background);
    return (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05);
}

module.exports = { repo, read, script, near, pageSetup, measurePage, checkReading, testFolder, withChrome, withPages, onlyOption, runSections, contrastRatio };
