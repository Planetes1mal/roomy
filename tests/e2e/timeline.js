(async function () {
    'use strict';

    const assert = require('assert');
    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    const http = require('http');
    const { isDeepStrictEqual } = require('util');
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
    function page(count, { dark = false, answer = 520, font = 'sans-serif', unloaded = 0, lead = false, historyPage = 0, dir = 'ltr', setup = '' } = {}) {
        const turns = Array.from({ length: count }, (_, i) => `
            <div data-role="user" data-turn-key="t${i}"><div class="bubble">${files(i).map(name => `<span class="file">${name}</span>`).join('')}<span class="ask">${ask(i)}</span></div></div>
            <div data-role="assistant"><div class="markdown"><p style="min-height:${answer}px">Answer ${i + 1}.</p></div></div>`).join('');
        return `<!doctype html><html dir="${dir}"><head><meta charset="utf-8"><style>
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
            ${tag(`window.chatItems = ${chatItems}; window.mountList = ${mountList}; window.rail = ${rail}; ${setup}`)}
            ${tag(`window.store = { referenceWidthSettings: { widthEnabled: true, chatWidthSetting: { value: 1000, unit: 'px' } } };
                window.chrome = { runtime: { id: 'timeline', onMessage: { addListener() {} } }, i18n: { getMessage: () => '' },
                    storage: { sync: { get(keys, cb) { cb(JSON.parse(JSON.stringify(window.store))); } }, onChanged: { addListener() {} } } };`)}
            ${tag(bundle)}
        </body></html>`;
    }

    // These three run in the page. mountList is a site's message list: it mounts the rows near the viewport and estimates the others.
    function chatItems(count, name = 'q', answer = () => 500) {
        return Array.from({ length: count }, (_, i) => [
            { height: 80, html: `<div data-role="user"><div class="bubble" data-turn-key="${name}${i}"><span class="ask">${name}${i}</span></div></div>` },
            { height: answer(i), html: '<div data-role="assistant"><div class="markdown"><p>Answer</p></div></div>' }
        ]).flat();
    }
    function mountList(items, overscan = Infinity) {
        const scroll = document.querySelector('.scroll');
        const column = document.querySelector('.column');
        const [above, below] = [document.createElement('div'), document.createElement('div')];
        // A list that is mounted again remembers the heights it measured.
        const sizes = new Map(items.map(item => [item, mountList.sizes?.get(item) ?? 300]));
        mountList.sizes = sizes;
        const elements = new Map();
        const element = item => {
            if (!elements.has(item)) {
                const row = document.createElement('div');
                row.style.cssText = `display: flow-root; min-height: ${item.height}px`;
                row.innerHTML = item.html;
                elements.set(item, row);
            }
            return elements.get(item);
        };
        const render = () => {
            for (let pass = 0; pass < 4; pass++) {
                const top = scroll.scrollTop;
                const starts = new Map();
                let end = 0;
                for (const item of items) {
                    starts.set(item, end);
                    end += sizes.get(item);
                }
                const near = items.filter(item => starts.get(item) + sizes.get(item) > top - overscan &&
                    starts.get(item) < top + scroll.clientHeight + overscan);
                const last = near.at(-1);
                above.style.height = `${starts.get(near[0])}px`;
                below.style.height = `${end - starts.get(last) - sizes.get(last)}px`;
                const wanted = [above, ...near.map(element), below];
                if (wanted.length !== column.children.length || wanted.some((node, i) => node !== column.children[i])) column.replaceChildren(...wanted);
                const resized = near.filter(item => element(item).offsetHeight !== sizes.get(item));
                if (!resized.length) return;
                let moved = 0;
                for (const item of resized) {
                    const height = element(item).offsetHeight;
                    if (starts.get(item) < top) moved += height - sizes.get(item);
                    sizes.set(item, height);
                }
                scroll.scrollTop = top + moved;
            }
        };
        scroll.style.overflowAnchor = 'none';
        scroll.onscroll = render;
        window.onresize = render;
        render();
    }
    function rail() {
        const nav = document.querySelector('.wg-nav');
        const shown = Boolean(nav && !nav.hidden);
        return { rows: shown ? [...nav.querySelectorAll('.wg-nav-line')].map(line => line.textContent) : [],
            gutter: document.documentElement.style.getPropertyValue('--wgx-gutter') };
    }
    const names = (name, count) => Array.from({ length: count }, (_, i) => name + i);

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

    async function settles(view, expression, expected, message) {
        let value;
        for (let attempt = 0; attempt < 30; attempt++) {
            value = await view.evaluate(expression);
            if (isDeepStrictEqual(value, expected)) return;
            await sleep(100);
        }
        assert.fail(`${message}: ${JSON.stringify(value)}`);
    }

    const tabs = ({ open, send }) => async function tab(name, html, { reduced = true, width = 1280, height = 800, overHttp = false } = {}) {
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
    };

    await withChrome({ screenshots }, async chrome => {
        const { open, send } = chrome;
        const tab = tabs(chrome);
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
            // The page clock times every step: on a busy computer a mouse command alone can take longer than 90 ms.
            await view.evaluate(`(() => {
                const nav = document.querySelector('.wg-nav');
                window.at = {};
                for (const type of ['pointerenter', 'pointerleave']) nav.addEventListener(type, () => { at[type] = performance.now(); });
                new MutationObserver(() => { at[nav.dataset.state] = performance.now(); }).observe(nav, { attributes: true, attributeFilter: ['data-state'] });
            })()`);
            const passed = await view.evaluate(`(async () => {
                const nav = document.querySelector('.wg-nav');
                nav.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
                await new Promise(r => setTimeout(r, 40));
                nav.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
                await new Promise(r => setTimeout(r, 300));
                return [nav.dataset.state, 'open' in at];
            })()`);
            assert.deepStrictEqual(passed, ['closed', false], 'a pointer crossing the rail leaves it closed');
            const point = await view.tick(4);
            await view.mouse('mouseMoved', point.x, point.y);
            await view.ready(`document.querySelector('.wg-nav').dataset.state === 'open'`, 'a resting pointer opens the panel');
            const rest = await view.evaluate('at.open - at.pointerenter');
            assert(rest >= 89, `opens only after the pointer rests: ${rest} ms`);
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
            await view.ready(`document.querySelector('.wg-nav').dataset.state === 'closed'`, 'the panel closes after the pointer leaves');
            const delay = await view.evaluate('at.closed - at.pointerleave');
            assert(delay >= 259, `closes 260 ms after the pointer leaves: ${delay} ms`);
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
    });

    await withChrome({ screenshots }, async chrome => {
        const tab = tabs(chrome);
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

        await check('a long answer that unmounts every question keeps the rows and the gutter', async () => {
            const long = await tab('long-answer', page(0, { setup: `mountList(chatItems(6, 'q', i => i === 3 ? 6000 : 500), 300);` }), { width: 1000 });
            const out = await long.evaluate(`(async () => {
                const at = async top => {
                    document.querySelector('.scroll').scrollTop = top;
                    await new Promise(r => setTimeout(r, 100));
                    return { mounted: document.querySelectorAll('.bubble').length, ...rail() };
                };
                for (let top = 0; top < 1200; top += 400) await at(top);
                return { before: await at(1200), inside: await at(4500) };
            })()`);
            await long.close();
            assert(out.before.mounted > 0 && out.inside.mounted === 0 && parseFloat(out.before.gutter) > 0,
                `fixture: the list unmounts every question inside the long answer: ${JSON.stringify(out)}`);
            assert.deepStrictEqual([out.inside.rows, out.inside.gutter], [names('q', 4), out.before.gutter], `inside the long answer: ${JSON.stringify(out)}`);
        });

        await check('rows keep the conversation order while the page corrects its height estimates', async () => {
            const drift = await tab('drift', page(0, { setup: `mountList(chatItems(40, 'q', i => i ? 1200 : 100), 300);` }));
            const out = await drift.evaluate(`(async () => {
                const scroll = document.querySelector('.scroll');
                const out = { mixed: [], lost: [] };
                let known = [];
                const go = async top => {
                    scroll.scrollTop = top;
                    await new Promise(r => setTimeout(r, 50));
                    const rows = rail().rows.map(row => Number(row.slice(1)));
                    if (rows.some((row, i) => i && row <= rows[i - 1])) out.mixed.push(rows.join());
                    if (known.some(row => !rows.includes(row))) out.lost.push(rows.join());
                    known = rows;
                };
                await go(1e6);
                for (let i = 0; i < 14; i++) await go(scroll.scrollTop - 600);
                await go(0);
                for (let i = 0; i < 16; i++) await go(scroll.scrollTop + 3000);
                return out;
            })()`);
            await drift.close();
            assert.deepStrictEqual(out.mixed, [], `${out.mixed.length} positions list the questions out of order, first ${out.mixed[0]}`);
            assert.deepStrictEqual(out.lost, [], `${out.lost.length} positions lose a known question, first ${out.lost[0]}`);
        });

        await check('removed questions leave the Timeline and release the gutter', async () => {
            const edit = await tab('edit', page(0, { setup: 'window.items = chatItems(6); mountList(items);' }), { width: 1000 });
            await settles(edit, 'rail().rows', names('q', 6), 'fixture: six questions');
            await edit.evaluate(`window.items = [...items.slice(0, 2), ...chatItems(1, 'edited')], mountList(items)`);
            await settles(edit, 'rail().rows', ['q0', 'edited0'], 'editing the second question replaces it and drops the later ones');
            await edit.evaluate(`window.items = [...items, ...chatItems(4, 'new')], mountList(items), document.querySelector('.scroll').scrollTop = 1e6`);
            await settles(edit, 'rail().rows', ['q0', 'edited0', ...names('new', 4)], 'fixture: four more questions');
            await edit.evaluate(`mountList(items.slice(0, 6)), document.querySelector('.scroll').scrollTop = 1e6`);
            await settles(edit, 'rail().rows', ['q0', 'edited0', 'new0'], 'questions removed at the end of the page');
            await edit.evaluate(`mountList(items.slice(0, 2)), document.querySelector('.scroll').scrollTop = 1e6`);
            await settles(edit, 'rail()', { rows: [], gutter: '' }, 'one question left');
            await edit.close();
        });

        await check('the first question stays first and reachable while the user reads up from the end', async () => {
            const view = await tab('read-up', page(0, { setup: `mountList(chatItems(20, 'q', i => [900, 2400, 300, 1700][i % 4]), 500);` }));
            const out = await view.evaluate(`(async () => {
                const scroll = document.querySelector('.scroll');
                const rest = ms => new Promise(r => setTimeout(r, ms));
                await rest(100);
                scroll.scrollTop = 1e7;
                await rest(100);
                const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
                for (let i = 0; i < 400; i++) {
                    scroll.scrollTop -= 150;
                    await frame();
                    const first = document.querySelector('.ask');
                    if (first && Number(first.textContent.slice(1)) <= 8) break;
                }
                await rest(200);
                const read = rail().rows;
                [...document.querySelectorAll('.wg-nav-tick')].find(tick => tick.textContent === 'q0')?.click();
                await rest(1500);
                return { read, top: scroll.scrollTop, mounted: [...document.querySelectorAll('.ask')].map(ask => ask.textContent), rows: rail().rows };
            })()`);
            await view.close();
            const numbers = out.read.map(row => Number(row.slice(1)));
            assert(numbers.length > 5 && numbers[0] === 0, `fixture: the first question is known: ${JSON.stringify(out)}`);
            assert.deepStrictEqual(numbers, [...numbers].sort((a, b) => a - b), 'the questions keep their order');
            assert(out.mounted.includes('q0') && out.rows[0] === 'q0', `a click on the first question reaches it: ${JSON.stringify(out)}`);
        });
    });

    await withChrome({ screenshots }, async chrome => {
        const tab = tabs(chrome);
        await check('earlier messages that load above keep every known question', async () => {
            // Every answer has the same height, so a loaded question starts exactly where a known one started before.
            const view = await tab('history-above', page(0, { setup: `
                window.items = [];
                window.load = (count, name) => {
                    items = [...chatItems(count, name), ...items];
                    mountList.sizes ??= new Map();
                    for (const item of items) mountList.sizes.set(item, item.height);
                    mountList(items, 400);
                };
                load(8, 'q');
                document.querySelector('.scroll').scrollTop = 1e7;` }));
            const listed = await view.evaluate(`(async () => {
                const scroll = document.querySelector('.scroll');
                const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
                const rest = ms => new Promise(r => setTimeout(r, ms));
                const count = () => Number(document.querySelector('.wg-nav-row').getAttribute('aria-setsize'));
                const listed = [];
                await rest(100);
                // The page keeps its place after a load: at once, only after it mounted the first messages, or not at all.
                for (const place of ['at once', 'late', 'never']) {
                    while (scroll.scrollTop > 50) {
                        scroll.scrollTop -= 500;
                        await frame();
                    }
                    await rest(200);
                    const { scrollHeight, scrollTop } = scroll;
                    load(5, 'h' + listed.length + '-');
                    const render = scroll.onscroll;
                    if (place === 'late') scroll.onscroll = null;
                    if (place !== 'never') scroll.scrollTop = scrollTop + scroll.scrollHeight - scrollHeight;
                    const before = count();
                    await rest(200);
                    scroll.onscroll = render;
                    render();
                    listed.push([place, before, count() >= before]);
                    if (place === 'never') scroll.scrollTop = scroll.scrollHeight - scrollHeight;
                    await rest(100);
                }
                return listed;
            })()`);
            await view.close();
            assert.deepStrictEqual(listed, [['at once', 8, true], ['late', 13, true], ['never', 18, true]], `questions listed before each load, and kept after it: ${JSON.stringify(listed)}`);
        });

        await check('a dropped row passes the keyboard focus to the current one', async () => {
            const view = await tab('drop-focus', page(0, { setup: `window.failures = []; addEventListener('error', event => failures.push(event.message));
                window.items = chatItems(12, 'q', () => 900); mountList(items, 600);` }));
            await view.evaluate(`(async () => {
                const scroll = document.querySelector('.scroll');
                for (let top = 0; top < 20000; top += 700) { scroll.scrollTop = top; await new Promise(r => setTimeout(r, 25)); }
                scroll.scrollTop = 0;
                await new Promise(r => setTimeout(r, 200));
                mountList(items.filter(item => !/q[67]</.test(item.html)), 600);
                [...document.querySelectorAll('.wg-nav-tick')].find(tick => tick.textContent === 'q6').focus();
            })()`);
            await view.key('Enter', 13);
            await view.ready(`!rail().rows.includes('q6')`, 'the question that no longer exists leaves the Timeline');
            const focus = `({ failures, focused: Number(document.activeElement.closest('.wg-nav-row')?.getAttribute('aria-posinset') ?? 0) })`;
            const before = await view.evaluate(focus);
            await view.key('ArrowUp', 38);
            const after = await view.evaluate(focus);
            await view.close();
            assert.deepStrictEqual(before.failures, [], 'dropping the focused row raises no error');
            assert(before.focused > 1 && after.focused === before.focused - 1, `the arrow keys go on from the current row: ${JSON.stringify([before, after])}`);
        });

        await check('another conversation starts with its own rows and an earlier-messages button', async () => {
            const chat = await tab('conversation-a', page(0, { setup: `mountList(chatItems(8, 'a'));` }), { overHttp: true });
            // Resting at the top for 1.5 s tells the Timeline that conversation A has nothing earlier.
            await sleep(1700);
            await chat.evaluate(`history.pushState({}, '', '/conversation-b'); new Promise(r => setTimeout(() => {
                mountList([{ height: 1500, html: '' }, ...chatItems(8, 'b')]);
                document.querySelector('.scroll').scrollTop = 1e6;
                r();
            }, 300))`);
            await settles(chat, `({ rows: rail().rows, older: !document.querySelector('.wg-nav-older').hidden })`, { rows: names('b', 8), older: true },
                'conversation B, 300 ms after its URL');
            await chat.close();
        });

        await check('a new chat keeps its first question after its URL appears', async () => {
            const chat = await tab('new-chat', page(0, { setup: `mountList(chatItems(2, 'z'), 300);` }), { overHttp: true });
            const show = count => chat.evaluate(`(() => {
                mountList(items.slice(0, ${count}), 300);
                document.querySelector('.scroll').scrollTop = 1e6;
            })()`);
            await chat.evaluate(`window.items = [...chatItems(1, 'n', () => 900), ...chatItems(1, 'later')]`);
            await show(1);
            await settles(chat, 'rail().rows', [], 'fixture: one question has no Timeline');
            await chat.evaluate(`history.pushState({}, '', '/c/new'); new Promise(r => setTimeout(r, 200))`);
            await show(2);
            await sleep(200);
            await chat.evaluate(`document.querySelector('.markdown p').style.minHeight = '4000px'`);
            await chat.evaluate(`document.querySelector('.scroll').scrollTop += 1; new Promise(r => setTimeout(r, 200))`);
            await chat.evaluate(`document.querySelector('.scroll').scrollTop = 1e6; new Promise(r => setTimeout(r, 200))`);
            assert.strictEqual(await chat.evaluate(`document.querySelectorAll('.ask').length`), 0, 'fixture: the long answer unmounts the first question');
            await show(4);
            await settles(chat, 'rail().rows', ['n0', 'later0'], 'the second question of a new chat');
            await chat.close();
        });

        await check('editing a question below a long answer drops the replaced ones', async () => {
            const edit = await tab('edit-below', page(0, { setup: `window.items = chatItems(6, 'q', i => i === 1 ? 3000 : 500); mountList(items, 300);` }), { width: 1000 });
            const out = await edit.evaluate(`(async () => {
                const scroll = document.querySelector('.scroll');
                const rest = () => new Promise(r => setTimeout(r, 100));
                const wait = async top => { scroll.scrollTop = top; await rest(); };
                for (let top = 0; top < 8000; top += 400) await wait(top);
                const before = rail().rows;
                while (![...document.querySelectorAll('.ask')].every(ask => ask.textContent === 'q2') || !document.querySelector('.ask')) await wait(scroll.scrollTop - 100);
                const top = scroll.scrollTop;
                const heights = scroll.scrollHeight;
                mountList([...items.slice(0, 4), ...chatItems(1, 'edited')], 300);
                scroll.scrollTop = top;
                await rest(); await rest();
                return { before, shorter: scroll.scrollHeight < heights, mounted: [...document.querySelectorAll('.ask')].map(ask => ask.textContent), rows: rail().rows };
            })()`);
            await edit.close();
            assert(out.shorter && out.mounted.join() === 'edited0' && out.before.length === 6, `fixture: only the edited question is mounted: ${JSON.stringify(out)}`);
            assert.deepStrictEqual(out.rows, ['q0', 'q1', 'edited0'], JSON.stringify(out));
        });
    });

    await withChrome({ screenshots }, async chrome => {
        const { open } = chrome;
        const tab = tabs(chrome);
        await check('removed questions leave the Timeline when the user scrolls to the end', async () => {
            const gone = await tab('scroll-to-end', page(0, { setup: 'window.items = chatItems(6, "q", () => 1500); mountList(items);' }), { width: 1000 });
            await gone.evaluate(`mountList(items.slice(0, 4)); document.querySelector('.scroll').scrollTop = 0; new Promise(r => setTimeout(r, 700))`);
            await gone.evaluate(`document.querySelector('.scroll').scrollTop = 1e6`);
            await settles(gone, 'rail().rows', ['q0', 'q1'], 'after resting at the end');
            await gone.close();
        });

        await check('arrow keys keep the focus through 60 questions', async () => {
            const keys = await tab('sixty', page(60, { answer: 300 }));
            await keys.evaluate(`document.querySelector('[contenteditable]').focus()`);
            await keys.key('Tab', 9);
            const reached = [];
            for (const [name, code] of [['ArrowDown', 40], ['ArrowUp', 38]]) {
                for (let i = 0; i < 59; i++) await keys.key(name, code);
                reached.push(await keys.evaluate(`document.activeElement.closest('li')?.getAttribute('aria-posinset') ?? null`));
            }
            await keys.close();
            assert.deepStrictEqual(reached, ['60', '1'], `59 steps down, then 59 up: ${JSON.stringify(reached)}`);
        });

        await check('a right-to-left page keeps the rail geometry and each question its own direction', async () => {
            const setup = `mountList(chatItems(8)); document.querySelectorAll('.ask')[1].textContent = '\u0633\u0624\u0627\u0644 \u0639\u0646 \u0627\u0644\u0639\u0631\u0636';`;
            const read = async dir => {
                const view = await tab(`direction-${dir}`, page(0, { dir, setup }));
                const point = await view.tick(0);
                const box = `(selector => { const r = document.querySelector(selector).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })`;
                const closed = await view.evaluate(`['.wg-nav', '.wg-nav-mark'].map(${box})`);
                await view.mouse('mouseMoved', point.x, point.y);
                await view.ready(`document.querySelector('.wg-nav').dataset.state === 'open'`, 'the panel opens');
                const open = await view.evaluate(`['.wg-nav-surface', '.wg-nav-tick', '.wg-nav-mark'].map(${box})`);
                const directions = await view.evaluate(`[...document.querySelectorAll('.wg-nav-line')].slice(0, 2).map(line => getComputedStyle(line).direction)`);
                await view.close();
                return { closed, open, directions };
            };
            const [ltr, rtl] = [await read('ltr'), await read('rtl')];
            assert.deepStrictEqual(rtl, ltr, `right-to-left ${JSON.stringify(rtl)}, left-to-right ${JSON.stringify(ltr)}`);
            assert.deepStrictEqual(ltr.directions, ['ltr', 'rtl'], `an English and an Arabic question: ${JSON.stringify(ltr.directions)}`);
        });

        await check('a smaller window keeps the current tick in view', async () => {
            const small = await tab('resize', page(40, { answer: 300 }));
            const place = `(() => {
                const view = document.querySelector('.wg-nav-viewport').getBoundingClientRect();
                const tick = document.querySelector('.wg-nav-tick[aria-current]')?.getBoundingClientRect();
                return { short: view.height < 400, inside: Boolean(tick && tick.top >= view.top - 1 && tick.bottom <= view.bottom + 1) };
            })()`;
            await small.evaluate(`document.querySelector('.scroll').scrollTop = document.querySelectorAll('.bubble')[20].offsetTop - 40`);
            await settles(small, place, { short: false, inside: true }, 'fixture: a question in the middle is current');
            await small.resize(1280, 420);
            await settles(small, place, { short: true, inside: true }, 'after the window became 420 px high');
            await small.close();
        });

        await check('a click or key outside the conversation ends a jump', async () => {
            const jump = await tab('cancel', page(8));
            await jump.evaluate(`window.end = () => document.querySelector('.scroll').scrollTo({ top: 1e6, behavior: 'instant' });
                document.querySelector('#before').onclick = end;
                document.querySelector('[contenteditable]').onkeydown = event => { event.preventDefault(); end(); };`);
            const pull = async act => {
                await jump.evaluate('end()');
                const { x, y } = await jump.tick(2);
                for (const type of ['mousePressed', 'mouseReleased']) await jump.mouse(type, x, y, { button: 'left', clickCount: 1 });
                await settles(jump, `Math.round(document.querySelectorAll('[data-role="user"]')[2].getBoundingClientRect().top -
                    document.querySelector('.scroll').getBoundingClientRect().top)`, 72, 'fixture: the jump reaches the third question');
                await act();
                return jump.evaluate(`(async () => {
                    const scroll = document.querySelector('.scroll');
                    const chosen = scroll.scrollTop;
                    [...document.querySelectorAll('.markdown')].at(-1).insertAdjacentHTML('beforeend', '<p style="height:200px">More</p>');
                    await new Promise(r => setTimeout(r, 200));
                    return scroll.scrollTop - chosen;
                })()`);
            };
            const click = await pull(() => jump.click('#before'));
            const key = await pull(async () => {
                await jump.evaluate(`document.querySelector('[contenteditable]').focus()`);
                await jump.key('Enter', 13);
            });
            await jump.close();
            assert.deepStrictEqual({ click, key }, { click: 0, key: 0 }, `the page moved back while the answer grew: ${JSON.stringify({ click, key })}`);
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
