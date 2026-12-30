const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { read, script, testFolder, withPages } = require('./browser.js');

const harness = (store, defer) => `
window.store = ${JSON.stringify(store)};
window.deferStorage = ${defer};
window.listeners = { message: [], storage: [] };
window.pendingGets = [];
window.chrome = {
    runtime: { id: 'takeover', onMessage: { addListener(fn) { window.listeners.message.push(fn); } } },
    i18n: { getMessage: () => '' },
    storage: {
        sync: { get(keys, callback) {
            const done = () => callback(JSON.parse(JSON.stringify(window.store)));
            if (window.deferStorage) window.pendingGets.push(done);
            else done();
        } },
        onChanged: { addListener(fn) { window.listeners.storage.push(fn); } }
    }
};
window.send = message => {
    let reply;
    for (const listener of window.listeners.message) listener(message, {}, value => { reply = value; });
    return reply;
};
window.change = values => {
    const changes = Object.fromEntries(Object.entries(values).map(([key, newValue]) => [key, { newValue }]));
    for (const listener of window.listeners.storage) listener(changes, 'sync');
};
window.wait = (ms = 80) => new Promise(resolve => setTimeout(resolve, ms));
window.inject = () => new Function(window.bundle)();
window.root = document.documentElement;
window.fit = () => document.documentElement.style.getPropertyValue('--wgx-fit');
window.report = value => {
    const pre = document.createElement('pre');
    pre.id = 'report';
    pre.textContent = JSON.stringify(value);
    document.body.append(pre);
};`;

async function run(load, temp, name, { site, store, defer = false, head = false, html = '', body, scenario }) {
    const bundle = read(`dist/content/${site}.js`);
    const page = `<!doctype html><html${html}><head><style>${read(`dist/content/${site}.css`)}</style>` +
        `${script(harness(store, defer))}${script(`window.bundle = ${JSON.stringify(bundle)};`)}${head ? script(bundle) : ''}</head>` +
        `<body>${body}${script(`window.addEventListener('load', async () => {
            const out = {};
            try {
                ${scenario}
            } catch (error) {
                out.error = String(error && error.stack || error);
            }
            report(out);
        });`)}</body></html>`;
    const file = path.join(temp, `${name}.html`);
    fs.writeFileSync(file, page);
    const text = await load(file, { width: 1400, height: 900, budget: 5000, report: 'report' });
    assert.ok(text, `${name}: no report`);
    const out = JSON.parse(text);
    assert.ok(!out.error, `${name}: ${out.error}`);
    return out;
}

const geminiBody = '<chat-window><input-container><input-area-v2 id="composer">Composer</input-area-v2></input-container></chat-window>';
const geminiStore = { chatWidthSetting: { value: 1200, unit: 'px' }, codeWrap: true };

async function gemini(load, temp) {
    const page = (name, options) => run(load, temp, `gemini-${name}`, { site: 'gemini', body: geminiBody, ...options,
        store: { ...geminiStore, ...options.store } });

    const loading = await page('loading', { head: true, scenario: `
        await wait();
        out.applied = [fit(), root.hasAttribute('data-wgx-code-wrap')];
        inject();
        await wait();
        out.listeners = [listeners.message.length, listeners.storage.length];` });
    assert.deepEqual(loading.applied, ['1200px', true], 'an instance injected while the page loads applies the saved width and code wrap');
    assert.deepEqual(loading.listeners, [1, 1], 're-injection must not register duplicate message or storage listeners');

    const takeover = await page('takeover', { scenario: `
        inject();
        await wait();
        window.store.chatWidthSetting = { value:900, unit:'px' };
        delete window.widerCoreContentLoaded;
        inject();
        await wait();
        out.next = fit();
        window.store.chatWidthSetting = { value:1200, unit:'px' };
        dispatchEvent(new Event('resize'));
        document.querySelector('chat-window').append(document.createElement('user-query'));
        await wait();
        out.stale = fit();` });
    assert.equal(takeover.next, '900px', 'the new instance applies its own settings');
    assert.equal(takeover.stale, '900px', 'the old instance no longer writes its stale width');

    const orphan = await page('orphan', { scenario: `
        inject();
        await wait();
        chrome.runtime.id = undefined;
        const first = document.createElement('div');
        first.className = 'conversation-container';
        document.querySelector('chat-window').append(first);
        await wait();
        chrome.runtime.id = 'takeover';
        const second = document.createElement('div');
        second.className = 'conversation-container';
        document.querySelector('chat-window').append(second);
        await wait();
        out.inline = [first.style.maxWidth, second.style.maxWidth];` });
    assert.deepEqual(orphan.inline, ['', ''], 'an orphaned instance stops observing on its own');

    const sequence = await page('sequence', { scenario: `
        inject();
        await wait();
        const status = () => send({ action:'getLayoutStatus' });
        const stretched = () => root.matches('.wider-width-active[data-wgx-full]');
        out.active = status().status;
        send({ action:'previewSettings', values:{ userFullWidth:true } });
        Object.assign(window.store, { widthEnabled:false, chatWidthSetting:{ value:1400, unit:'px' } });
        change({ widthEnabled:false, chatWidthSetting:{ value:1400, unit:'px' } });
        out.paused = [status().status, fit(), root.hasAttribute('data-wgx-code-wrap'), stretched()];
        send({ action:'updateWidthSetting', setting:{ value:1500, unit:'px' } });
        out.message = status().status;
        send({ action:'previewSettings', values:{ widthEnabled:true } });
        out.resumed = [fit(), stretched()];
        const input = document.querySelector('input-container');
        input.remove();
        out.unsupported = [status().status, fit()];
        document.querySelector('chat-window').append(input);
        out.supported = [status().status, fit()];` });
    assert.equal(sequence.active, 'active');
    assert.deepEqual(sequence.paused, ['paused', '', true, false],
        'pause removes the owned root width, retains code wrap and disables stretched bubbles');
    assert.equal(sequence.message, 'paused', 'legacy width messages do not re-enable');
    assert.deepEqual(sequence.resumed, ['1500px', true], 'resume uses the retained width and restores the bubble preference');
    assert.deepEqual(sequence.unsupported, ['unsupported', ''], 'unknown layouts keep native width');
    assert.deepEqual(sequence.supported, ['active', '1500px'], 'known layouts resume after SPA navigation');

    const deferred = await page('deferred', { defer: true, scenario: `
        inject();
        await wait();
        send({ action:'previewSettings', values:{ widthEnabled:false } });
        pendingGets.splice(0).forEach(done => done());
        out.loaded = [send({ action:'getLayoutStatus' }).status, fit(), root.hasAttribute('data-wgx-code-wrap')];
        send({ action:'previewSettings', values:{ widthEnabled:true } });
        out.resumed = fit();` });
    assert.deepEqual(deferred.loaded, ['paused', '', true], 'a width message before storage loads still applies, and storage loads unrelated preferences');
    assert.equal(deferred.resumed, '1200px', 'late storage retains the saved width');

    const sitePaused = await page('site-paused', { defer: true, store: { geminiEnabled: false }, scenario: `
        inject();
        await wait();
        send({ action:'previewSettings', values:{ chatWidthSetting:{ value:1400, unit:'px' }, widthEnabled:true } });
        out.early = root.classList.contains('wider-core-active');
        pendingGets.splice(0).forEach(done => done());
        const paused = send({ action:'getLayoutStatus' });
        out.paused = [paused.status, paused.pauseReason, paused.enabled, paused.protocolVersion,
            root.classList.contains('wider-core-active'), root.classList.contains('wider-width-active'),
            root.hasAttribute('data-wgx-code-wrap'), fit(), root.style.getPropertyValue('--wgx-font-scale')];
        window.store.geminiEnabled = true;
        change({ geminiEnabled:true });
        out.resumed = [root.classList.contains('wider-core-active'), fit(), root.hasAttribute('data-wgx-code-wrap')];
        change({ widthEnabled:false });
        out.widthOff = [root.classList.contains('wider-core-active'), root.style.getPropertyValue('--wgx-font-scale'),
            send({ action:'getLayoutStatus' }).pauseReason];
        out.refreshed = send({ action:'updateSiteEnabled' }).protocolVersion;` });
    assert.equal(sitePaused.early, false, 'a width message cannot activate before settings load');
    assert.deepEqual(sitePaused.paused, ['sitePaused', 'site', true, 2, false, false, false, '', ''],
        'a saved site pause keeps the page native and the legacy enabled field keeps its width-switch meaning');
    assert.deepEqual(sitePaused.resumed, [true, '1400px', true], 'resume applies the latest width');
    assert.deepEqual(sitePaused.widthOff, [true, '1', 'width']);
    assert.equal(sitePaused.refreshed, 2, 'v2 notifications report the protocol version');

    const turn = i => `<div class="conversation-container"><user-query><p class="query-text-line">Question ${i}</p></user-query>
        <model-response><div class="markdown"><p>${'Answer text. '.repeat(300)}</p></div></model-response></div>`;
    const conversation = `<style>
            chat-window, user-query, model-response, infinite-scroller, input-container, input-area-v2 { display:block; }
            chat-window { width:640px; height:700px; display:flex; flex-direction:column; }
            .chat-container { display:flex; width:100%; flex-direction:column; flex:1; min-height:0; }
            infinite-scroller.chat-history { overflow-y:scroll; flex:1; }
            .conversation-container { max-width:760px; margin:auto; }
        </style><chat-window><div class="chat-container"><infinite-scroller class="chat-history">${turn(1)}${turn(2)}${turn(3)}</infinite-scroller>
        <input-container><div class="input-area-container"><input-area-v2>Composer</input-area-v2></div></input-container></div></chat-window>`;
    const retire = await page('retire', { store: { widthEnabled: false }, body: conversation, scenario: `
        inject();
        await wait(200);
        const paddings = () => ['infinite-scroller', 'input-container'].map(name => document.querySelector(name).style.paddingInlineEnd);
        out.held = paddings();
        document.dispatchEvent(new Event('wider-core-takeover'));
        out.released = paddings();` });
    assert.ok(retire.held.every(value => parseFloat(value) > 0), `fixture: width off reserves a Timeline gutter: ${JSON.stringify(retire)}`);
    assert.deepEqual(retire.released, ['', ''], 'a retired instance releases the Timeline gutter it padded in');

    const replaced = await page('replaced', { body: conversation, scenario: `
        const styles = () => [...document.querySelectorAll('.conversation-container, .input-area-container')].map(node => node.style.cssText);
        inject();
        await wait(200);
        delete window.widerCoreContentLoaded;
        inject();
        await wait(200);
        const own = document.querySelector('.conversation-container').cloneNode(true);
        own.style.cssText = 'max-width: 700px !important;';
        document.querySelector('infinite-scroller').append(own);
        await wait(200);
        out.widened = styles();
        change({ widthEnabled:false, geminiMessageNavigationEnabled:false });
        await wait();
        out.original = [...styles(), fit()];` });
    assert.ok(replaced.widened.every(style => style.includes('--wgx-fit')), `fixture: the second instance holds every width: ${JSON.stringify(replaced)}`);
    assert.deepEqual(replaced.original, ['', '', '', 'max-width: 700px !important;', '', ''],
        'width off after a second injection leaves the inline widths of the site');

    const reinserted = await page('reinserted', { store: { messageFontSize: 140 }, body: conversation.replace('</chat-window>', '<hallucination-disclaimer></hallucination-disclaimer></chat-window>'), scenario: `
        inject();
        await wait(200);
        const nodes = [document.querySelectorAll('.conversation-container')[1], document.querySelector('hallucination-disclaimer')];
        const styles = () => nodes.map(node => node.style.cssText);
        const font = () => getComputedStyle(nodes[0].querySelector('.markdown p')).fontSize;
        out.fonts = [font()];
        out.widened = styles();
        const places = nodes.map(node => [node.parentNode, node.nextSibling]);
        nodes.forEach(node => node.remove());
        await wait(200);
        nodes.forEach((node, index) => places[index][0].insertBefore(node, places[index][1]));
        await wait(200);
        out.again = styles();
        out.fonts.push(font());
        change({ widthEnabled:false });
        await wait();
        out.native = styles();` });
    assert.deepEqual(reinserted.again, reinserted.widened, 'a turn that leaves the page and returns is widened again');
    assert.ok(reinserted.widened.every(Boolean), `fixture: the turn and the disclaimer hold inline styles: ${JSON.stringify(reinserted)}`);
    assert.deepEqual(reinserted.fonts, ['22.4px', '22.4px'], 'a turn that leaves the page and returns keeps its text size');
    assert.deepEqual(reinserted.native, ['', ''], 'width off clears the inline styles of a turn that left the page and returned');

    const rewritten = await page('rewritten', { store: { messageFontSize: 130 }, body: conversation, scenario: `
        const text = document.querySelector('.markdown p');
        const values = () => [root.style.getPropertyValue('--wgx-font-scale'), fit(), text.style.getPropertyValue('--wgx-font')];
        inject();
        await wait(200);
        out.before = values();
        root.setAttribute('style', 'color-scheme: dark');
        await wait(200);
        out.root = [...values(), root.style.colorScheme];
        text.setAttribute('style', 'text-align: left');
        await wait(200);
        out.text = [...values(), text.style.textAlign];` });
    assert.ok(rewritten.before[0] === '1.3' && rewritten.before[1] && rewritten.before[2], `fixture: width and font size are applied: ${JSON.stringify(rewritten)}`);
    assert.deepEqual(rewritten.root, [...rewritten.before, 'dark'], 'a site that rewrites the style of <html> gets the variables back');
    assert.deepEqual(rewritten.text, [...rewritten.before, 'left'], 'a site that rewrites the style of a paragraph gets its variables back');
}

async function chatgpt(load, temp) {
    const turn = i => `<div data-turn-key="${i}"><div data-user-message-bubble><span>Question ${i}</span></div></div>
        <div data-markdown-text-style="assistant-message"><p>${'Answer text. '.repeat(300)}</p></div>`;
    const replaced = await run(load, temp, 'chatgpt-replaced', {
        site: 'chatgpt', store: { chatgptWidthSettings: { widthEnabled: true, chatWidthSetting: { value: 100, unit: 'percent' } } },
        body: `<main><div data-app-action-timeline-scroll style="height:700px; overflow:auto">
            <div data-thread-user-message-navigation-content class="max-w-(--thread-body-max-width)">${[1, 2, 3].map(turn).join('')}</div>
            <div data-pip-obstacle="thread-footer" class="max-w-(--thread-body-max-width)"><form data-chatgpt-composer><div contenteditable="true"></div></form></div>
        </div></main>`,
        scenario: `
            const gutter = () => root.style.getPropertyValue('--wgx-gutter');
            inject();
            await wait(200);
            delete window.widerCoreContentLoaded;
            inject();
            await wait(200);
            out.held = gutter();
            change({ chatgptMessageNavigationEnabled:false });
            await wait();
            out.released = gutter();` });
    assert.ok(parseFloat(replaced.held) > 0, `fixture: the Timeline holds a gutter: ${JSON.stringify(replaced)}`);
    assert.equal(replaced.released, '', 'ChatGPT: Timeline off after a second injection leaves no gutter');
}

async function googleaimode(load, temp) {
    const [, head, template] = read('tests/e2e/fixtures/googleaimode/page.html').match(/<style>([\s\S]*?)<\/style>[\s\S]*<template>([\s\S]*?)<\/template>/);
    const layouts = { 'twenty-two': '', five: `document.body.classList.add('five');` };
    for (const [name, setup] of Object.entries(layouts)) {
        const out = await run(load, temp, `googleaimode-${name}`, {
            site: 'googleaimode', store: { googleaimodeWidthSettings: { widthEnabled: true, chatWidthSetting: { value: 800, unit: 'px' } } },
            body: `<style>${head} * { transition:none !important; }</style>${template}`,
            scenario: `
                ${setup}
                Object.assign(window, { requestAnimationFrame: run => setTimeout(run, 16), cancelAnimationFrame: clearTimeout });
                const answer = () => document.querySelector('.mZJni').getBoundingClientRect().width;
                const marks = () => [...document.querySelectorAll('*')].filter(node =>
                    [...node.attributes].some(({ name, value }) => name.startsWith('data-wg-aim') || value.includes('--wg-aim'))).length;
                const native = answer();
                inject();
                await wait(500);
                out.widened = [answer() > native, marks()];
                const before = answer();
                window.deferStorage = true;
                delete window.widerCoreContentLoaded;
                inject();
                const kept = [answer()];
                await wait(200);
                kept.push(answer());
                pendingGets.splice(0).forEach(done => done());
                kept.push(answer());
                await wait(500);
                kept.push(answer());
                out.kept = kept.map(width => width - before);
                change({ googleaimodeWidthSettings:{ widthEnabled:false } });
                await wait();
                out.native = [answer() - native, marks()];` });
        assert.deepEqual(out.widened, [true, 2], `fixture: Google AI Mode ${name} is widened: ${JSON.stringify(out)}`);
        assert.deepEqual(out.kept, [0, 0, 0, 0], `Google AI Mode ${name} keeps its width before and after the new script reads the settings`);
        assert.deepEqual(out.native, [0, 0], `Google AI Mode ${name}: width off after a takeover restores the native layout`);
    }
}

async function legacy(load, temp) {
    const chatgpt = await run(load, temp, 'legacy-chatgpt', {
        site: 'chatgpt',
        store: { chatgptWidthSettings: { widthEnabled: true, chatWidthSetting: { value: 1000, unit: 'px' } } },
        html: ' class="wider-chatgpt-width-active wider-chatgpt-nav-gutter" data-wgc-reading="font" data-wgc-full=""' +
            ' style="--wg-chatgpt-width:900px; --wg-chatgpt-nav-gutter:9px; --wgc-font-scale:1.25"',
        body: `<main><div data-app-action-timeline-scroll>
            <div data-thread-user-message-navigation-content class="max-w-(--thread-body-max-width)" id="transcript" data-wgc-width="">
                <div data-markdown-text-style="assistant-message"><p id="text" data-wgc-font="" style="--wgc-font:16px">Answer</p></div>
            </div>
            <div data-pip-obstacle="thread-footer" class="max-w-(--thread-body-max-width)" id="footer" data-wgc-width=""
                style="--wg-chatgpt-available-width:800px"><form data-chatgpt-composer><div contenteditable="true"></div></form></div>
        </div></main>`,
        scenario: `
            document.addEventListener('wider-chatgpt-takeover', () => { out.retired = true; });
            inject();
            await wait();
            out.leftovers = [...root.classList].filter(name => name.startsWith('wider-chatgpt')).length +
                ['--wg-chatgpt-width', '--wg-chatgpt-nav-gutter', '--wgc-font-scale'].filter(name => root.style.getPropertyValue(name)).length +
                document.querySelectorAll('[data-wgc-reading], [data-wgc-full], [data-wgc-width], [data-wgc-font]').length +
                ['#text', '#footer'].filter(id => /--wg-|--wgc-/.test(document.querySelector(id).getAttribute('style'))).length;
            out.owners = [...document.querySelectorAll('[data-wgx-width]')].map(element => element.id).sort();
            out.active = root.classList.contains('wider-width-active');` });
    assert.equal(chatgpt.retired, true, 'ChatGPT: the 3.4.2 script receives its takeover event');
    assert.equal(chatgpt.leftovers, 0, 'ChatGPT: the 3.4.2 classes, attributes and variables are swept');
    assert.deepEqual([chatgpt.owners, chatgpt.active], [['footer', 'transcript'], true], 'ChatGPT: the runtime takes over the layout');

    const gemini = await run(load, temp, 'legacy-gemini', {
        site: 'gemini', store: { chatWidthSetting: { value: 1000, unit: 'px' }, codeWrap: true },
        html: ' class="wider-gemini-active wider-gemini-width-enabled" style="--gemini-chat-width:900px; --gemini-font-scale:1.25"',
        body: `<div class="conversation-container"><model-response><div class="markdown">
            <p id="text" data-wg-typography="" data-wg-line="" style="--wg-native-font-size:16px; --wg-native-line-height:24px">Answer</p>
            </div></model-response></div>${geminiBody}`,
        scenario: `
            document.body.className = 'code-wrap-enabled wider-gemini-font-enabled wider-gemini-user-full-width';
            document.addEventListener('wider-gemini-takeover', () => { out.retired = true; });
            inject();
            await wait();
            out.leftovers = [...root.classList, ...document.body.classList].filter(name => /wider-gemini|code-wrap-enabled/.test(name)).length +
                ['--gemini-chat-width', '--gemini-font-scale'].filter(name => root.style.getPropertyValue(name)).length +
                document.querySelectorAll('[data-wg-typography], [data-wg-line]').length +
                (/--wg-/.test(document.querySelector('#text').getAttribute('style')) ? 1 : 0);
            out.applied = [fit(), root.classList.contains('wider-core-active'), root.classList.contains('wider-width-active'),
                root.hasAttribute('data-wgx-code-wrap')];` });
    assert.equal(gemini.retired, true, 'Gemini: the 3.4.2 script receives its takeover event');
    assert.equal(gemini.leftovers, 0, 'Gemini: the 3.4.2 classes, attributes and variables are swept');
    assert.deepEqual(gemini.applied, ['1000px', true, true, true], 'Gemini: the runtime takes over the layout');
}

withPages({}, async load => {
    const temp = testFolder('takeover');
    await gemini(load, temp);
    await chatgpt(load, temp);
    await googleaimode(load, temp);
    await legacy(load, temp);
    console.log('Gemini lifecycle and 3.4.2 takeover checks passed');
}).catch(error => { console.error(error); process.exitCode = 1; });
