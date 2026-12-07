(async function () {
    'use strict';

    const assert = require('assert');
    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    const http = require('http');
    const { pathToFileURL } = require('url');
    const { withChrome, contrastRatio } = require('./browser.js');
    const { bundleScriptWith, bundleStyle, runtimeEntry } = require('../../scripts/build.ts');
    const registry = require('../../src/shared/sites.ts');

    const repo = path.resolve(__dirname, '../..');
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-timeline-'));
    const screenshots = process.env.WG_SCREENSHOTS || path.join(temp, 'shots');
    const axePath = process.env.WG_AXE;
    const read = name => fs.readFileSync(path.join(repo, name), 'utf8');
    const tag = source => `<script>${source.replace(/<\/script/gi, '<\\/script')}</script>`;
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    const entry = runtimeEntry('tests/e2e/fixtures/reference/adapter.js', 'boot(adapter);');
    const bundle = await bundleScriptWith({ contents: `import ${JSON.stringify(path.join(repo, 'src/content/globals.ts').split(path.sep).join('/'))};\n${entry.contents}` },
        'iife', { 'src/shared/sites.ts': read('src/shared/sites.ts').replace('export const SITES: Site[] = [',
            "export const SITES: Site[] = [{ id:'reference', matches:[], capabilities:['width','navigation','reading','userFullWidth'], tasks:[] },") });
    const style = bundleStyle(['src/content/timeline.css', ...registry.CORE_CSS]);

    const ask = i => i === 3 ? 'Compare these two drafts\nand list what changed in the second one'
        : i === 5 ? '' : `Question ${i + 1}: ${['how wide should a reading column be', 'which colour pairs pass contrast', 'why does the line height matter'][i % 3]}`;
    const files = i => i === 2 ? ['notes.pdf', 'budget.xlsx'] : i === 5 ? ['diagram.png'] : [];
    function page(count, { dark = false, answer = 520, font = 'sans-serif', unloaded = 0, lead = false, historyPage = 0 } = {}) {
        const turns = Array.from({ length: count }, (_, i) => `
            <div data-role="user" data-turn-key="t${i}"><div class="bubble">${files(i).map(name => `<span class="file">${name}</span>`).join('')}<span class="ask">${ask(i)}</span></div></div>
            <div data-role="assistant"><div class="markdown"><p style="min-height:${answer}px">Answer ${i + 1}.</p></div></div>`).join('');
        return `<!doctype html><html><head><meta charset="utf-8"><style>
            *, ::before, ::after { box-sizing: border-box; }
            body { margin: 0; font: 16px/26px ${font}; color: ${dark ? 'rgb(236, 236, 236)' : 'rgb(29, 32, 37)'}; background: ${dark ? 'rgb(24, 24, 27)' : '#ffffff'}; }
            main { display: flex; flex-direction: column; height: 100vh; }
            .topbar { height: 56px; flex: none; }
            .scroll { flex: 1; min-height: 0; overflow-y: auto; scrollbar-gutter: stable both-edges; }
            .column { max-width: 768px; width: 100%; margin: 0 auto; padding: 0 16px; }
            .composer-wrap { flex: none; padding: 8px 0 16px; }
            .composer { max-width: 768px; width: 100%; margin: 0 auto; padding: 0 16px; }
            [data-role="user"] { display: flex; justify-content: flex-end; margin: 16px 0; }
            .bubble { max-width: 70%; padding: 10px 16px; border-radius: 18px; background: ${dark ? '#2f2f33' : '#eeeeee'}; white-space: pre-wrap; }
            .file { display: inline-block; margin-right: 6px; font-size: 13px; }
            .markdown p { margin: 0 0 16px; }
        </style><style>${style}</style></head><body>
            <main><div class="topbar"><button id="before">Before</button></div>
            <div class="scroll"><div class="column" data-conversation${historyPage ? ` data-history-page="${historyPage}"` : ''}>${unloaded ? `<div ${lead ? 'data-lead ' : ''}style="height:${unloaded}px"></div>` : ''}${turns}</div></div>
            <div class="composer-wrap"><div class="composer"><div contenteditable="true" aria-label="Message"></div></div></div></main>
            ${tag(`window.store = { referenceWidthSettings: { widthEnabled: true, chatWidthSetting: { value: 1000, unit: 'px' } } };
                window.chrome = { runtime: { id: 'timeline', onMessage: { addListener() {} } }, i18n: { getMessage: () => '' },
                    storage: { sync: { get(keys, cb) { cb(JSON.parse(JSON.stringify(window.store))); } }, onChanged: { addListener() {} } } };`)}
            ${tag(bundle)}
        </body></html>`;
    }
    function write(name, html) {
        const file = path.join(temp, `${name}.html`);
        fs.writeFileSync(file, html);
        return pathToFileURL(file).href;
    }

    const dotsRow = (id, self, text) => `<article class="message-row ${self ? 'self' : ''}" data-message-id="${id}">
        <div class="message-bubble-wrap"><div class="message-content-line"><div class="message-content-stack"><div class="message-content">
        <div class="message-body" data-message-id="${id}"><div class="message-surface"><div class="message-bubble"><div class="message-text">
        <div data-markdown-text-style="assistant-message"><p style="min-height:200px">${text}</p></div></div></div></div></div></div></div></div></div></article>`;
    const dots = `<!doctype html><html><head><meta charset="utf-8"><style>
        *, ::before, ::after { box-sizing: border-box; }
        body { margin: 0; font: 16px/26px sans-serif; }
        .thread-pane { --thread-content-responsive-max-width: 640px; display: flex; flex-direction: column; height: 100vh; }
        .messages-scroll { overflow-y: auto; flex: 1; scrollbar-gutter: stable both-edges; }
        .max-w-\\(--thread-body-max-width\\) { --thread-body-inline-padding: 16px; --thread-content-max-width: var(--thread-content-responsive-max-width, 640px);
            --thread-body-max-width: calc(var(--thread-content-max-width) + var(--thread-body-inline-padding) * 2);
            max-width: var(--thread-body-max-width); width: 100%; margin: auto; padding-inline: 16px; }
        .message-row { display: flex; margin: 4px 0; }
        .message-row.self { justify-content: flex-end; }
    </style><style>${read('dist/content/chatgpt.css')}</style></head><body>
        <div class="messaging-root messaging-embedded"><div class="workspace"><main class="thread-pane">
            <div class="conversation-viewport"><div class="messages-scroll" data-role="messages-scroll">
                <div class="message-list max-w-(--thread-body-max-width)">
                    ${[1, 2, 3, 4].map(i => dotsRow('u' + i, true, 'Dots question ' + i) + dotsRow('a' + i, false, 'Dots answer ' + i)).join('')}
                </div></div></div>
            <div class="conversation-footer"><div data-role="composer"><div data-codex-composer-root>
                <div class="relative max-w-(--thread-body-max-width)"><div role="textbox" contenteditable="true"></div></div></div></div></div>
        </main></div></div>
        ${tag(`window.store = { chatgptWidthSettings: { widthEnabled: true, chatWidthSetting: { value: 1000, unit: 'px' } } };
            window.chrome = { runtime: { id: 'timeline', onMessage: { addListener(fn) { window.deliver = fn; } } }, i18n: { getMessage: () => '' },
                storage: { sync: { get(keys, cb) { cb(JSON.parse(JSON.stringify(window.store))); } }, onChanged: { addListener(fn) { window.deliverStorage = fn; } } } };
            window.save = (key, value) => { window.store[key] = value; window.deliverStorage({ [key]: { newValue: value } }, 'sync'); };`)}
        ${tag(read('dist/content/chatgpt.js'))}
    </body></html>`;
    const served = new Map();
    const server = http.createServer((request, response) => {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(served.get(request.url) ?? dots);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;

    const results = [];
    async function check(name, run) {
        try {
            await run();
            results.push({ name, ok: true });
        } catch (error) {
            results.push({ name, ok: false, error: String(error.message || error).split('\n')[0].slice(0, 300) });
        }
    }

    await withChrome({ screenshots }, async ({ open, send }) => {
        async function tab(name, html, { reduced = true, width = 1280, height = 800, overHttp = false } = {}) {
            if (overHttp) served.set(`/${name}`, html);
            const view = await open(overHttp ? `${origin}/${name}` : write(name, html), { width, height });
            await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] }, view.sessionId);
            await view.ready(`document.querySelector('.wg-nav:not([hidden]) .wg-nav-tick')`, `${name}: the Timeline appears`);
            await sleep(200);
            const mouse = async (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...extra }, view.sessionId);
            const state = () => view.evaluate(`document.querySelector('.wg-nav').dataset.state`);
            const tick = index => view.evaluate(`(() => {
                const nav = document.querySelector('.wg-nav').getBoundingClientRect();
                const row = document.querySelector('.wg-nav-row[aria-posinset="${index + 1}"]');
                if (!row) return null;
                const box = row.getBoundingClientRect();
                return { x: nav.right - 10, y: box.top + box.height / 2, left: nav.right - 200 };
            })()`);
            const key = async (name, code) => {
                const text = name === 'Enter' ? '\r' : undefined;
                await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: name, code: name, windowsVirtualKeyCode: code, text }, view.sessionId);
                await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code }, view.sessionId);
            };
            return { ...view, mouse, state, tick, key };
        }

        const view = await tab('eight', page(8));
        const total = await view.evaluate(`document.querySelectorAll('.wg-nav-tick').length`);

        await check('collapsed rail stays 24 px wide inside the reserved gutter', async () => {
            const box = await view.evaluate(`(() => { const nav = document.querySelector('.wg-nav').getBoundingClientRect();
                const scroll = document.querySelector('.scroll'); const s = scroll.getBoundingClientRect();
                const bubbles = [...document.querySelectorAll('.bubble, .markdown')].map(el => el.getBoundingClientRect().right);
                return { width: nav.width, right: nav.right, edge: s.left + scroll.clientLeft + scroll.clientWidth, content: Math.max(...bubbles), left: nav.left,
                    state: document.querySelector('.wg-nav').dataset.state }; })()`);
            assert.strictEqual(total, 8, 'one row per question');
            assert.deepStrictEqual([box.width, box.state], [24, 'closed'], JSON.stringify(box));
            assert(box.right <= box.edge + 0.5 && box.left >= box.content - 0.5, `rail sits between the content and the pane edge: ${JSON.stringify(box)}`);
        });

        await check('hover intent: a quick pass does not open, a 90 ms rest opens', async () => {
            await view.evaluate(`window.stateChanges = 0; new MutationObserver(r => { window.stateChanges += r.length; })
                .observe(document.querySelector('.wg-nav'), { attributes: true, attributeFilter: ['data-state'] })`);
            const point = await view.tick(4);
            await Promise.all([view.mouse('mouseMoved', point.x - 60, point.y), view.mouse('mouseMoved', point.x, point.y),
                view.mouse('mouseMoved', point.x + 40, point.y)]);
            await sleep(300);
            assert.deepStrictEqual([await view.state(), await view.evaluate('window.stateChanges')], ['closed', 0], 'a pointer crossing the rail leaves it closed');
            await view.mouse('mouseMoved', point.x, point.y);
            const early = await view.state();
            await sleep(250);
            assert.deepStrictEqual([early, await view.state()], ['closed', 'open'], 'opens only after the pointer rests');
            await view.capture('timeline-open-light', false);
        });

        await check('panel lists the first line of each question, attachments and the current one', async () => {
            const rows = await view.evaluate(`[...document.querySelectorAll('.wg-nav-tick')].map(b => ({ name: [...b.querySelectorAll('.wg-nav-sr, .wg-nav-line')].map(n => n.textContent).join('').trim(),
                visible: b.querySelector('.wg-nav-line').textContent, clip: !b.querySelector('.wg-nav-files').hidden,
                width: b.getBoundingClientRect().width, current: b.getAttribute('aria-current') }))`);
            assert.strictEqual(rows[3].visible, 'Compare these two drafts', 'a multi-line question shows its first line');
            assert.strictEqual(rows[2].name, 'Attachments: 2 Question 3: why does the line height matter', 'the name carries the attachment count');
            assert.deepStrictEqual([rows[5].visible, rows[5].clip], ['diagram.png', true], 'an attachment-only question shows the file name');
            assert(rows[0].width > 200, `rows widen into a panel: ${rows[0].width}`);
            assert.strictEqual(rows.filter(r => r.current === 'location').length, 1, 'one current question');
        });

        await check('moving from the rail into the panel keeps it open; leaving closes after a delay', async () => {
            const point = await view.tick(4);
            for (let x = point.x; x >= point.x - 220; x -= 20) await view.mouse('mouseMoved', x, point.y + (x % 40 ? 6 : -6));
            await sleep(400);
            assert.strictEqual(await view.state(), 'open', 'still open over the panel');
            await view.mouse('mouseMoved', point.x - 600, point.y);
            await sleep(120);
            const during = await view.state();
            await sleep(400);
            assert.deepStrictEqual([during, await view.state()], ['open', 'closed'], 'closes 260 ms after the pointer leaves');
        });

        await check('click jumps to the question and marks it current', async () => {
            const point = await view.tick(4);
            await view.mouse('mouseMoved', point.x, point.y);
            await sleep(250);
            const row = await view.tick(6);
            await view.mouse('mouseMoved', row.left, row.y);
            await view.mouse('mousePressed', row.left, row.y, { button: 'left', clickCount: 1 });
            await view.mouse('mouseReleased', row.left, row.y, { button: 'left', clickCount: 1 });
            await sleep(500);
            const out = await view.evaluate(`({ top: document.querySelectorAll('[data-role="user"]')[6].getBoundingClientRect().top - document.querySelector('.scroll').getBoundingClientRect().top,
                current: document.querySelector('.wg-nav-tick[aria-current]').closest('li').getAttribute('aria-posinset') })`);
            assert(Math.abs(out.top - 72) <= 2 && out.current === '7', JSON.stringify(out));
            await view.mouse('mouseMoved', 20, 400);
            await sleep(450);
        });

        await check('current question follows the page scroll', async () => {
            const current = await view.evaluate(`(async () => {
                const scroll = document.querySelector('.scroll');
                scroll.scrollTop = document.querySelectorAll('[data-role="user"]')[2].offsetTop - 40;
                await new Promise(r => setTimeout(r, 300));
                return document.querySelector('.wg-nav-tick[aria-current]').closest('li').getAttribute('aria-posinset');
            })()`);
            assert.strictEqual(current, '3');
        });

        const quietScroll = target => `(async () => {
            const scroll = document.querySelector('${target}');
            const current = () => [...document.querySelectorAll('.wg-nav-tick')].findIndex(b => b.hasAttribute('aria-current'));
            const records = [];
            const observer = new MutationObserver(list => records.push(...list.map(r => r.type + ':' + (r.attributeName || ''))));
            observer.observe(document.querySelector('.wg-nav'), { attributes: true, childList: true, subtree: true, characterData: true });
            const before = current();
            for (let step = 0; step < 6; step++) {
                scroll.scrollTop += 20;
                scroll.dispatchEvent(new Event('scroll'));
                await new Promise(r => setTimeout(r, 160));
            }
            observer.disconnect();
            records.push(...observer.takeRecords().map(r => r.type + ':' + (r.attributeName || '')));
            return { records, same: before >= 0 && before === current() };
        })()`;
        await check('a scroll that keeps the same current question writes no attribute', async () => {
            const out = await view.evaluate(quietScroll('.scroll'));
            assert(out.same, 'fixture: the current question did not change');
            assert.deepStrictEqual(out.records, [], `runtime Timeline writes during a scroll: ${out.records.slice(0, 6).join(', ')}`);
            const chatgpt = await open(`${origin}/c/quiet`, { width: 1280, height: 800 });
            await chatgpt.ready(`document.querySelectorAll('.wg-nav:not([hidden]) .wg-nav-tick').length === 4`, 'the ChatGPT Timeline appears');
            await sleep(300);
            const legacy = await chatgpt.evaluate(quietScroll('.messages-scroll'));
            await chatgpt.close();
            assert(legacy.same, 'fixture: the current ChatGPT question did not change');
            assert.deepStrictEqual(legacy.records, [], `ChatGPT Timeline writes during a scroll: ${legacy.records.length} records, ${legacy.records.slice(0, 6).join(', ')}`);
        });

        await check('keyboard: Tab opens, arrows move, Enter jumps, Escape closes and keeps focus', async () => {
            await view.evaluate(`document.querySelector('[contenteditable]').focus()`);
            await view.key('Tab', 9);
            await sleep(100);
            const entered = await view.evaluate(`({ state: document.querySelector('.wg-nav').dataset.state, focus: document.activeElement.closest('li')?.getAttribute('aria-posinset'),
                tabbable: document.querySelectorAll('.wg-nav-tick[tabindex="0"]').length })`);
            assert.deepStrictEqual(entered, { state: 'open', focus: '3', tabbable: 1 }, `Tab lands on the current question and opens the panel: ${JSON.stringify(entered)}`);
            for (let i = 0; i < 3; i++) await view.key('ArrowDown', 40);
            await view.key('Enter', 13);
            await sleep(500);
            const jumped = await view.evaluate(`({ focus: document.activeElement.closest('li')?.getAttribute('aria-posinset'),
                top: document.querySelectorAll('[data-role="user"]')[5].getBoundingClientRect().top - document.querySelector('.scroll').getBoundingClientRect().top })`);
            assert(jumped.focus === '6' && Math.abs(jumped.top - 72) <= 2, `ArrowDown x3 then Enter: ${JSON.stringify(jumped)}`);
            await view.key('Escape', 27);
            const escaped = await view.evaluate(`({ state: document.querySelector('.wg-nav').dataset.state, inside: !!document.activeElement.closest('.wg-nav') })`);
            assert.deepStrictEqual(escaped, { state: 'closed', inside: true }, 'Escape closes and keeps focus');
            await view.key('ArrowUp', 38);
            const again = await view.evaluate(`({ state: document.querySelector('.wg-nav').dataset.state, focus: document.activeElement.closest('li')?.getAttribute('aria-posinset') })`);
            assert.deepStrictEqual(again, { state: 'open', focus: '5' }, 'an arrow key reopens it');
            if (axePath) {
                await view.evaluate(fs.readFileSync(axePath, 'utf8'));
                const violations = await view.evaluate(`axe.run(document.querySelector('.wg-nav'), { resultTypes: ['violations'] })
                    .then(r => r.violations.map(v => v.id + ': ' + v.nodes.length))`);
                assert.deepStrictEqual(violations, [], 'axe on the expanded Timeline');
            }
            await view.capture('timeline-keyboard', false);
            await view.evaluate(`document.activeElement.blur()`);
        });

        await check('Tab skips the earlier-messages button; ArrowUp from the first question reaches it', async () => {
            const tall = await tab('tab-older', page(8, { unloaded: 1200 }));
            await tall.evaluate(`document.querySelector('.scroll').scrollTop = 2000`);
            await sleep(300);
            await tall.evaluate(`document.querySelector('[contenteditable]').focus()`);
            await tall.key('Tab', 9);
            await sleep(100);
            const focus = () => tall.evaluate(`({ older: !document.querySelector('.wg-nav-older').hidden,
                on: document.activeElement.classList.contains('wg-nav-older') ? 'older' : document.activeElement.closest('li')?.getAttribute('aria-posinset') ?? null })`);
            const entered = await focus();
            assert(entered.older, `fixture: the earlier-messages button shows away from the top: ${JSON.stringify(entered)}`);
            assert(entered.on !== 'older' && entered.on !== null, `the first Tab lands on a question: ${JSON.stringify(entered)}`);
            await tall.key('Home', 36);
            await tall.key('ArrowUp', 38);
            const up = await focus();
            await tall.key('ArrowDown', 40);
            const down = await focus();
            assert.deepStrictEqual([up.on, down.on], ['older', '1'], 'ArrowUp from the first question, then ArrowDown');
            await tall.close();
        });

        await check('the earlier-messages button shows only when content sits above the first known question', async () => {
            const shown = async (name, options) => {
                const view = await tab(name, page(6, options));
                await view.evaluate(`document.querySelector('.scroll').scrollTop = 1500`);
                await sleep(300);
                const older = await view.evaluate(`!document.querySelector('.wg-nav-older').hidden`);
                await view.close();
                return older;
            };
            assert.deepStrictEqual([await shown('older-loaded', {}), await shown('older-unloaded', { unloaded: 1200 }),
                await shown('older-lead', { unloaded: 1200, lead: true }), await shown('older-page', { historyPage: 6 })], [false, true, false, true],
                'hidden when all six questions are loaded, shown when earlier content sits above them, hidden when that content is the page lead, ' +
                'shown when a site that loads history in pages of six has six mounted');
        });

        await check('reduced motion keeps only the fade', async () => {
            const transition = await view.evaluate(`getComputedStyle(document.querySelector('.wg-nav-surface')).transitionProperty`);
            assert.strictEqual(transition, 'opacity');
            const lively = await tab('lively', page(8), { reduced: false });
            const point = await lively.tick(2);
            await lively.mouse('mouseMoved', point.x, point.y);
            await sleep(40 + 90);
            const frames = await lively.evaluate(`(async () => { const s = document.querySelector('.wg-nav-surface'); const out = [];
                for (let i = 0; i < 6; i++) { out.push(getComputedStyle(s).transform); await new Promise(r => requestAnimationFrame(r)); } return out; })()`);
            const full = await lively.evaluate(`getComputedStyle(document.querySelector('.wg-nav-surface')).transitionProperty`);
            assert(full.includes('transform') && frames.some(t => t !== 'none'), `full motion scales the panel in: ${full} ${frames.join(' | ')}`);
            await lively.close();
        });

        await check('follows a dark host theme', async () => {
            const dark = await tab('dark', page(8, { dark: true }));
            const point = await dark.tick(1);
            await dark.mouse('mouseMoved', point.x, point.y);
            await sleep(300);
            const out = await dark.evaluate(`(() => { const nav = document.querySelector('.wg-nav'); const row = document.querySelector('.wg-nav-tick:not([aria-current])');
                const current = document.querySelector('.wg-nav-tick[aria-current]');
                return { tone: nav.dataset.tone, surface: nav.style.getPropertyValue('--wg-nav-surface'), panel: getComputedStyle(document.querySelector('.wg-nav-surface')).backgroundColor,
                    text: getComputedStyle(row).color, current: getComputedStyle(current).color }; })()`);
            assert.deepStrictEqual([out.tone, out.surface], ['dark', 'rgb(24, 24, 27)'], JSON.stringify(out));
            const flat = color => color.replace(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+).*\)/, (_, r, g, b) => `rgb(${r * 255}, ${g * 255}, ${b * 255})`);
            const mix = (fg, bg) => { const f = flat(fg).match(/[\d.]+/g).map(Number); const b = flat(bg).match(/[\d.]+/g).map(Number); const a = f[3] ?? 1;
                return `rgb(${[0, 1, 2].map(i => f[i] * a + b[i] * (1 - a)).join(', ')})`; };
            for (const color of [out.text, out.current]) {
                const ratio = contrastRatio(mix(color, out.panel), flat(out.panel));
                assert(ratio >= 4.5, `text contrast on the dark panel: ${ratio.toFixed(2)} (${color} on ${out.panel})`);
            }
            await dark.capture('timeline-open-dark', false);
            await dark.close();
        });

        await check('uses the system UI font when the host text is serif', async () => {
            const serif = await tab('serif', page(8, { font: 'serif' }));
            const out = await serif.evaluate(`[getComputedStyle(document.querySelector('.scroll')).fontFamily,
                getComputedStyle(document.querySelector('.wg-nav-tick')).fontFamily]`);
            assert.deepStrictEqual(out, ['serif', 'system-ui, sans-serif'], `host font, then Timeline font: ${JSON.stringify(out)}`);
            await serif.close();
        });

        await check('ends at the pane edge after the page slides the conversation into place', async () => {
            const slide = await tab('slide', page(8));
            const out = await slide.evaluate(`new Promise(resolve => {
                const edge = () => { const scroll = document.querySelector('.scroll');
                    return scroll.getBoundingClientRect().left + scroll.clientLeft + scroll.clientWidth; };
                const before = edge();
                document.querySelector('main').animate([{ transform: 'translateX(-300px)' }, { transform: 'none' }], { duration: 600 });
                document.querySelector('[data-role="assistant"]:last-of-type .markdown').append(document.createElement('p'));
                setTimeout(() => resolve({ before, after: edge(), rail: document.querySelector('.wg-nav').getBoundingClientRect().right }), 900);
            })`);
            assert(Math.abs(out.before - out.after) <= 0.5, `fixture: the pane ends where it started: ${JSON.stringify(out)}`);
            assert(Math.abs(out.rail - out.after) <= 1, `the rail's right edge meets the pane edge: ${JSON.stringify(out)}`);
            await slide.close();
        });

        async function measureScrolling(attempt) {
            const big = await tab('five-hundred', page(500, { answer: 120 }), { overHttp: true });
            const out = await big.evaluate(`(async () => {
                const frame = () => new Promise(r => requestAnimationFrame(r));
                const scroll = document.querySelector('.scroll');
                scroll.scrollTop = scroll.scrollHeight;
                await frame();
                await frame();
                window.questionReads = 0;
                const rect = Element.prototype.getBoundingClientRect;
                for (const turn of scroll.querySelectorAll('[data-role="user"]')) {
                    turn.getBoundingClientRect = function () { window.questionReads++; return rect.call(this); };
                }
                const started = performance.now();
                window.longFrames = [];
                const record = frames => {
                    for (const frame of frames) {
                        if (frame.startTime < started) continue;
                        const roomy = frame.scripts.filter(s => s.sourceURL === location.href).reduce((sum, s) => sum + s.duration, 0);
                        window.longFrames.push({ frame: frame.duration, roomy });
                    }
                };
                const observer = new PerformanceObserver(list => record(list.getEntries()));
                observer.observe({ type: 'long-animation-frame' });
                window.finishScroll = () => { record(observer.takeRecords()); observer.disconnect(); };
                let worst = 0;
                for (let i = 0; i < 60; i++) {
                    const t = performance.now();
                    scroll.scrollTop -= 400;
                    await frame();
                    worst = Math.max(worst, performance.now() - t);
                }
                return { rows: document.querySelectorAll('.wg-nav-row').length, size: document.querySelector('.wg-nav-row').getAttribute('aria-setsize'),
                    current: document.querySelector('.wg-nav-tick[aria-current]')?.closest('li').getAttribute('aria-posinset'),
                    worstFrame: Math.round(worst), ms: Math.round(performance.now() - started) };
            })()`);
            const point = await big.tick(Number(out.current) - 1);
            await big.mouse('mouseMoved', point.x, point.y);
            await sleep(250);
            for (let i = 0; i < 20; i++) await big.mouse('mouseWheel', point.left, point.y, { deltaX: 0, deltaY: -120 });
            await sleep(100);
            const panel = await big.evaluate(`(window.finishScroll(), { rows: document.querySelectorAll('.wg-nav-row').length,
                questionReads: window.questionReads, longFrames: window.longFrames,
                first: Math.min(...[...document.querySelectorAll('.wg-nav-row')].map(r => +r.getAttribute('aria-posinset'))) })`);
            await big.close();
            fs.writeFileSync(path.join(temp, `five-hundred-${attempt}.json`), JSON.stringify({ out, panel }, null, 4));
            console.log(`500 questions: ${out.rows} rows while closed, ${panel.rows} rows after 20 wheel steps in the panel; ` +
                `page scroll 60 steps in ${out.ms} ms, worst step ${out.worstFrame} ms; ${panel.questionReads} question bounds read; long frames ${JSON.stringify(panel.longFrames)}`);
            assert.strictEqual(out.size, '500');
            assert(out.rows <= 40 && panel.rows <= 40, `rendered rows: ${out.rows}, ${panel.rows}`);
            assert(Number(panel.first) < Number(out.current) - 30, `the wheel scrolls the panel list: ${JSON.stringify(panel)}`);
            assert.strictEqual(panel.questionReads, 0, 'scrolling a fixed layout reuses the cached question positions');
            return panel.longFrames.filter(f => f.roomy >= 50);
        }

        await check('500 questions: scrolling reuses positions, renders only visible rows and checks for slow script', async () => {
            const slow = await measureScrolling(1);
            if (slow.length) {
                console.warn(`Roomy reached 50 ms during scrolling: ${JSON.stringify(slow)}. Repeating the measurement on a fresh page.`);
                const repeated = await measureScrolling(2);
                assert.deepStrictEqual(repeated, [], 'Roomy spent at least 50 ms in a frame in both scroll measurements');
            }
        });

        await check('ChatGPT Dots pages hide the Timeline until the Dots setting is on', async () => {
            const visible = view => view.evaluate(`document.querySelectorAll('.wg-nav:not([hidden])').length`);
            const status = view => view.evaluate(`(() => { let r; window.deliver({ action: 'getLayoutStatus' }, {}, v => { r = v; }); return r.navigation; })()`);
            const conversation = await open(`${origin}/c/abc`, { width: 1280, height: 800 });
            await conversation.ready(`document.querySelectorAll('.wg-nav:not([hidden]) .wg-nav-tick').length === 4`, 'a Dots-style list outside /dots/ shows the Timeline');
            await conversation.close();
            for (const page of ['/dots/', '/dots/abc~def']) {
                const dotsView = await open(origin + page, { width: 1280, height: 800 });
                await dotsView.ready(`document.querySelector('[data-wgx-width]')`, `${page}: Roomy widens the Dots page`);
                await sleep(400);
                const hidden = { rails: await visible(dotsView), turns: (await status(dotsView)).turns };
                await dotsView.evaluate(`window.save('chatgptDotsTimelineEnabled', true)`);
                await dotsView.ready(`document.querySelectorAll('.wg-nav:not([hidden]) .wg-nav-tick').length === 4`, `${page}: the Dots setting shows the Timeline`);
                await dotsView.evaluate(`window.save('chatgptDotsTimelineEnabled', false)`);
                await sleep(300);
                const off = await visible(dotsView);
                await dotsView.close();
                assert.deepStrictEqual([hidden.rails, hidden.turns, off], [0, 4, 0], `${page}: hidden by default, shown with the setting, hidden again`);
            }
        });
    });
    server.close();

    for (const result of results) console.log(`${result.ok ? 'pass' : 'FAIL'}  ${result.name}${result.ok ? '' : `\n      ${result.error}`}`);
    if (!axePath) console.log('skip  axe on the expanded Timeline: set WG_AXE to the path of axe.min.js, which this repository does not ship');
    console.log(`Screenshots and data: ${temp}`);
    const failed = results.filter(result => !result.ok);
    if (failed.length) {
        console.error(`${failed.length} of ${results.length} Timeline checks failed`);
        process.exit(1);
    }
    console.log(`Passed ${results.length} Timeline checks.`);
})().catch(error => {
    console.error(error);
    process.exit(1);
});
