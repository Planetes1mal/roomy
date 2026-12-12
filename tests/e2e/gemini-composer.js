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

const extension = path.resolve(process.argv[2] || 'dist');
withChrome({ extension, args: ['--host-resolver-rules=MAP * ~NOTFOUND'] }, async ({ open, send, nextEvent }) => {
    const settings = await open('options/options.html', { width: 1280, height: 800 });
    await settings.ready('document.querySelector(".settings__panel")');
    await settings.evaluate(`chrome.storage.sync.set({ chatWidthSetting: { value: 100, unit: 'percent' }, uiLanguage: 'en' })`);
    await settings.close();

    const page = await open('about:blank', { width: 2048, height: 1000 });
    const { sessionId } = page;
    const url = 'https://gemini.google.com/app';
    await send('Page.enable', {}, sessionId);
    await send('Fetch.enable', { patterns: [{ urlPattern: url, resourceType: 'Document' }] }, sessionId);
    async function load(documentHtml) {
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
}).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
