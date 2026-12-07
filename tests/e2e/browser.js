'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const RETRY = /Execution context was destroyed|Cannot find context|Inspected target navigated/;

async function withChrome({ extension, args = [], screenshots }, check) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-chrome-'));
    const child = spawn(process.env.WG_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
        '--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
        `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-sync',
        '--disable-background-networking', ...args, ...(args.some(arg => arg.startsWith('-AppleLanguages')) ? [] : ['about:blank'])
    ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
    const pending = new Map();
    const closed = new Promise(resolve => child.once('close', resolve));
    let buffer = '';
    let serial = 0;
    child.stdio[4].on('data', chunk => {
        buffer += chunk.toString();
        let separator;
        while ((separator = buffer.indexOf('\0')) >= 0) {
            const message = JSON.parse(buffer.slice(0, separator));
            buffer = buffer.slice(separator + 1);
            const job = pending.get(message.id);
            if (job) {
                clearTimeout(job.timer);
                pending.delete(message.id);
                message.error ? job.reject(new Error(JSON.stringify(message.error))) : job.resolve(message.result);
            }
        }
    });
    function send(method, params = {}, sessionId, timeout = 10000) {
        return new Promise((resolve, reject) => {
            const id = ++serial;
            const timer = setTimeout(() => {
                pending.delete(id);
                reject(new Error(`Timeout: ${method}`));
            }, timeout);
            pending.set(id, { resolve, reject, timer });
            child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
        });
    }
    try {
        const id = extension ? (await send('Extensions.loadUnpacked', { path: extension }, undefined, 90000)).id : null;
        assert(id || !extension, 'Chrome accepts the extension source');
        async function open(file, { width = 400, height = 600 } = {}) {
            const url = /^[a-z]+:/.test(file) ? file : `chrome-extension://${id}/${file}`;
            const { targetId } = await send('Target.createTarget', { url });
            const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
            await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
            await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId);
            let scheme = 'light';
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
                for (const type of ['keyDown', 'keyUp']) {
                    await send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code, modifiers }, sessionId);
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
                scheme = value;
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
            return { sessionId, evaluate, ready, click, key, selectAll, type, drag, theme, capture, resize, close, get scheme() { return scheme; } };
        }
        await check({ id, send, open });
    } finally {
        await send('Browser.close').catch(() => child.kill());
        await closed;
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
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

module.exports = { withChrome, contrastRatio };
