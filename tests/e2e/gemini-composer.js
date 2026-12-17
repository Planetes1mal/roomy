const assert = require('node:assert/strict');
const path = require('node:path');
const { withChrome } = require('./browser.js');

const html = `<!doctype html><style>
    body { margin: 0; padding-left: 288px; }
    input-container { position: relative; display: block; height: 80px; }
    .input-area-container { position: absolute; inset-inline: 28px; }
    .input-area-container, input-area-v2 { max-width: 660px; margin-inline: auto; }
    input-area-v2 { display: flex; align-items: center; height: 64px; }
    button { margin-left: auto; margin-right: 16px; width: 40px; height: 40px; }
</style><body><chat-window><input-container><div class="input-area-container">
    <input-area-v2><textarea></textarea><button type="button">Go</button></input-area-v2>
</div></input-container></chat-window><script>
    document.querySelector('button').onclick = e => { window.clicked = e.isTrusted; };
</script>`;

const exchange = `<section data-test-id="user-query"><div><div data-testid="user-prompt-bubble">
    <div data-testid="user-prompt-content"><p>Question</p></div>
</div></div></section>
<section data-test-id="model-response"><div data-model-response-turn-id>
    <p><span>Answer</span></p><ol><li><div><span>Item</span></div></li></ol>
    <div class="table-wrap"><div role="presentation"><div role="group"><div role="presentation">
        <table><tbody><tr><td>Cell</td></tr></tbody></table>
    </div></div></div></div>
    <div data-testid="image-media-container"></div>
    <button><span>Copy</span></button>
</div></section>`;
const splitChat = `<!doctype html><style>
    * { box-sizing: border-box; }
    body { margin: 0 0 0 52px; font: 17px/24px sans-serif; }
    [data-panel-open=true] { display: grid; grid-template-columns: 592px 1fr; }
    [data-panel-open=false] aside { display: none; }
    [data-chat-scrollport] { height: 600px; overflow: auto; }
    article, [data-chat-composer-dock] { padding-inline: 24px; }
    article > div { width: 100%; max-width: 708px; margin: auto; }
    .table-wrap { width: fit-content; min-width: min(708px, 100%); max-width: 100%; margin: auto; }
    [role=group] { overflow-x: auto; }
    table { width: 100%; }
    [data-testid=image-media-container] { width: min(100%, 708px); aspect-ratio: 16 / 9; }
    [data-chat-composer-dock] > div { width: 100%; max-width: 660px; margin: auto; }
    [data-test-id=user-query] { display: flex; justify-content: end; }
    [data-test-id=user-query] > div { max-width: 85%; }
    [data-testid=user-prompt-bubble] { max-width: 508px; }
    [data-model-response-turn-id] { font: 16px sans-serif; }
    [data-model-response-turn-id] span { font: 17px/24px sans-serif; }
    [data-test-id=prompt-input] { height: 64px; }
</style><div data-panel-open="false"><main data-chat-container>
    <div data-chat-scrollport></div>
    <div data-chat-composer-dock><div><form><div data-test-id="prompt-input" contenteditable="true"></div></form></div></div>
</main><aside><article><div><section data-test-id="model-response"><p>Panel</p></section></div></article></aside></div>`;

const extension = path.resolve(process.argv[2] || 'dist');
withChrome({ extension, args: ['--host-resolver-rules=MAP * ~NOTFOUND'] }, async ({ open, send, nextEvent }) => {
    const settings = await open('options/options.html', { width: 1280, height: 800 });
    await settings.ready('document.querySelector(".settings__panel")');
    await settings.evaluate(`chrome.storage.sync.set({ chatWidthSetting: { value: 100, unit: 'percent' }, uiLanguage: 'en' })`);
    await settings.close();

    const page = await open('about:blank', { width: 2048, height: 1000 });
    const { sessionId } = page;
    await send('Page.enable', {}, sessionId);
    await send('Fetch.enable', { patterns: [{ urlPattern: 'https://gemini.google.com/*', resourceType: 'Document' }] }, sessionId);
    async function load(documentHtml, url = 'https://gemini.google.com/app') {
        const [, navigation] = await Promise.all([
            nextEvent('Fetch.requestPaused', sessionId).then(request => send('Fetch.fulfillRequest', {
                requestId: request.requestId, responseCode: 200, body: Buffer.from(documentHtml).toString('base64'),
                responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }]
            }, sessionId)),
            send('Page.navigate', { url }, sessionId),
            nextEvent('Page.loadEventFired', sessionId)
        ]);
        assert(!navigation.errorText, navigation.errorText);
    }
    await load(html);
    for (const [width, sidebar] of [[2048, 288], [1024, 288], [1024, 0]]) {
        await page.resize(width, 900);
        const box = await page.evaluate(`(async () => {
            document.body.style.paddingLeft = '${sidebar}px';
            window.clicked = false;
            const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
            while (!document.documentElement.classList.contains('wider-width-active')) await frame();
            await frame();
            const composer = document.querySelector('input-area-v2').getBoundingClientRect();
            const button = document.querySelector('button');
            const b = button.getBoundingClientRect();
            const x = b.left + b.width / 2, y = b.top + b.height / 2;
            return { viewport: innerWidth, left: composer.left, right: composer.right, button: b.right,
                visible: b.width > 0 && b.height > 0 && b.left >= composer.left && b.right <= Math.min(innerWidth, composer.right) &&
                    b.top >= 0 && b.bottom <= innerHeight && document.elementFromPoint(x, y) === button,
                overflow: document.documentElement.scrollWidth - innerWidth, x, y };
        })()`);
        console.log('Gemini 100%', { width, sidebar, ...box });
        assert.deepEqual([box.viewport, box.left, box.right, box.overflow], [width, sidebar + 28, width - 28, 0]);
        assert(box.visible, 'the rightmost button is visible and uncovered before scrolling');
        for (const type of ['mousePressed', 'mouseReleased']) {
            await send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 }, sessionId);
        }
        assert.equal(await page.evaluate('window.clicked'), true, 'a real click reaches the rightmost button');
    }
    await load('<!doctype html><main>Library</main>');
    const popup = await open('popup/popup.html', { background: true });
    const notice = require(path.join(extension, '_locales/en/messages.json')).layoutNotApplicable.message;
    await popup.ready(`document.querySelector('#body .notice')?.innerText === ${JSON.stringify(notice)}`, 'a page with no composer keeps its native layout');
    await popup.evaluate(`document.querySelector('[data-control="width"] .slider').focus()`);
    await page.evaluate(`document.body.innerHTML = '<chat-window><input-container><input-area-v2>Message</input-area-v2></input-container></chat-window>'`);
    await popup.ready(`document.getElementById('popup').dataset.view === 'ready'`, 'a late composer clears the notice without reopening the popup');
    assert.equal(await popup.evaluate(`document.querySelectorAll('#body .notice').length`), 0);
    assert(await popup.evaluate(`document.activeElement.matches('[data-control="width"] .slider')`), 'the slider keeps focus');
    console.log('PASS: Gemini responds to a late composer without a save or reopening the popup');

    await popup.evaluate(`chrome.storage.sync.set({ messageFontSize: 140, userFullWidth: true, geminiMessageNavigationEnabled: true })`);
    await popup.close();
    await page.resize(1600, 900);
    await load(splitChat, 'https://gemini.google.com/u/2/app');
    const measure = (enabled = true) => page.evaluate(`(async () => {
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
        while (document.documentElement.classList.contains('wider-core-active') !== ${enabled}) await frame();
        await frame();
        await frame();
        const width = selector => document.querySelector(selector)?.getBoundingClientRect().width;
        const font = selector => {
            const node = document.querySelector(selector);
            return node && parseFloat(getComputedStyle(node).fontSize);
        };
        return {
            available: document.querySelector('[data-chat-scrollport]').clientWidth - 48,
            composer: width('form'), body: width('[data-model-response-turn-id] p'), table: width('table'),
            bubble: width('[data-testid=user-prompt-bubble]'), font: font('[data-model-response-turn-id] p span'),
            item: font('li span'), control: font('button span'), image: width('[data-testid=image-media-container]'),
            panel: width('aside article > div'), overflow: document.documentElement.scrollWidth - innerWidth
        };
    })()`);
    const home = await measure();
    await page.evaluate(`document.querySelector('[data-chat-scrollport]').innerHTML = ${JSON.stringify(
        '<article><div>' + exchange + '</div><div data-scroll-anchor></div></article>')}`);
    const chat = await measure();
    console.log('Gemini split layout', { home, chat });
    assert.equal(home.composer, 1500, 'the new chat uses the space between the 24 px insets');
    const { available } = chat;
    assert.deepEqual(chat, { available, composer: 1500, body: available, table: available, bubble: available,
        font: 23.8, item: 23.8, control: 17, image: 708, panel: 0, overflow: 0 });
    await page.evaluate(`document.querySelector('[data-panel-open]').dataset.panelOpen = 'true'`);
    const narrow = await measure();
    assert.deepEqual([narrow.composer, narrow.body, narrow.table, narrow.image, narrow.panel, narrow.overflow],
        [544, narrow.available, narrow.available, narrow.available, 708, 0], 'the chat fits beside an open panel without resizing the panel');
    const rail = await page.evaluate(`(async () => {
        const article = document.querySelector('article');
        article.after(article.cloneNode(true));
        const timeline = '.wg-nav:not([hidden])';
        while (document.querySelectorAll(timeline + ' .wg-nav-tick').length !== 2) {
            await new Promise(resolve => requestAnimationFrame(resolve));
        }
        const box = selector => document.querySelector(selector).getBoundingClientRect();
        return { left: box(timeline).left, right: box(timeline).right,
            text: box('[data-model-response-turn-id] p').right, panel: box('aside').left };
    })()`);
    assert(rail.text <= rail.left && rail.right <= rail.panel,
        `the Timeline fits between the second turn and the panel: ${JSON.stringify(rail)}`);
    await page.evaluate(`document.querySelector('[data-panel-open]').dataset.panelOpen = 'false'`);
    const controls = await open('popup/popup.html', { background: true });
    await controls.ready(`document.getElementById('popup').dataset.view === 'ready'`, 'the split layout is recognized');
    await controls.evaluate(`chrome.storage.sync.set({ geminiEnabled: false })`);
    const paused = await measure(false);
    assert.deepEqual([paused.composer, paused.body, paused.table, paused.font], [660, 708, 708, 17]);
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
