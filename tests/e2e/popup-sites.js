(function () {
    'use strict';

    const assert = require('assert');
    const fs = require('fs');
    const path = require('path');
    const { onlyOption, repo, runSections, testFolder } = require('./browser.js');
    const only = onlyOption();
    assert(process.argv[2], 'Provide the extension directory');
    const source = path.resolve(process.argv[2]);
    const { bundleScript } = require('../../scripts/build.ts');
    const registry = require('../../src/shared/sites.ts');
    const screenshots = process.argv[3];
    const LOCALES = ['en', 'zh_CN', 'zh_TW', 'ko', 'ja', 'es'];
    const dictionaries = Object.fromEntries(LOCALES.map(locale => [locale,
        JSON.parse(fs.readFileSync(path.join(source, '_locales', locale, 'messages.json'), 'utf8'))]));
    const en = key => dictionaries.en[key].message;
    const ids = registry.SITES.map(site => site.id);
    const optionalOrigins = registry.optional().flatMap(site => site.matches);

    const temp = testFolder('popup-sites');
    const extension = path.join(temp, 'extension');
    fs.mkdirSync(extension);
    for (const entry of ['manifest.json', 'popup', 'options', 'content', '_locales', 'icons', 'fonts', 'ui']) {
        fs.cpSync(path.join(source, entry), path.join(extension, entry), { recursive: true });
    }
    const manifestPath = path.join(extension, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    delete manifest.background;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 4));
    const module = file => JSON.stringify(path.join(repo, 'src', file).replaceAll('\\', '/'));
    const hooks = (page, file) => {
        const hook = path.join(temp, `${page}-hooks.ts`);
        fs.writeFileSync(hook, [
            `import { initialize } from ${module(file)};`,
            `import { flush, store } from ${module('ui/store.ts')};`,
            'Object.assign(globalThis, { initialize, flush, store });'
        ].join('\n'));
        fs.writeFileSync(path.join(extension, page, `${page}.js`), bundleScript([`src/${file}`, hook], 'esm'));
    };
    hooks('popup', 'popup/popup.ts');
    hooks('options', 'options/options.ts');

    const FAKE = `window.fake = async ({ url = null, granted = [], reply = () => ({}), tabId = 5 } = {}) => {
        const tab = url ? { id: tabId, url } : { id: 4, url: location.href };
        window.reloads = [];
        window.requests = [];
        window.allow = false;
        const owned = origins => origins.every(origin => granted.some(own => own === origin));
        chrome.permissions.contains = async ({ origins }) => owned(origins);
        chrome.permissions.request = async ({ origins }) => {
            window.requests.push({ origins, inClick: navigator.userActivation.isActive });
            if (window.allow) granted = [...granted, ...origins];
            return window.allow;
        };
        chrome.tabs.query = async query => query.active || url && query.url?.some(pattern => url.startsWith(pattern.replace('*', ''))) ? [tab] : [];
        window.messages = [];
        chrome.tabs.sendMessage = async (tabId, message) => { window.messages.push(message); return reply(message); };
        chrome.tabs.reload = async tabId => { window.reloads.push(tabId); };
        chrome.tabs.create = async details => { window.created = details.url; };
        window.close = () => { window.didClose = true; };
        await initialize();
    };`;
    const GRANTED_ALL = JSON.stringify(registry.SITES.flatMap(site => site.matches));
    const ONLY_GEMINI = JSON.stringify(registry.get('gemini').matches);
    const healthy = site => `() => ({ site: '${site}', protocolVersion: 2, capabilities: {}, siteEnabled: true, widthEnabled: true, status: 'active', surface: { kind: 'chat' } })`;
    const VIEW = `(() => ({
        view: document.getElementById('popup').dataset.view,
        header: [...document.getElementById('bar').children].filter(el => el.tagName !== 'H1').map(el => el.innerText).join(' ').replace(/\\s+/g, ' ').trim(),
        notices: [...document.querySelectorAll('#body .notice')].map(n => n.querySelector('span').firstChild.textContent.trim()),
        fits: document.documentElement.scrollWidth <= innerWidth && document.body.scrollHeight <= 600,
        scrolls: document.getElementById('body').scrollHeight > document.getElementById('body').clientHeight + 1,
        height: Math.round(document.getElementById('popup').getBoundingClientRect().height) + '/' + document.getElementById('body').scrollHeight + '/' + document.getElementById('body').clientHeight
    }))()`;

    async function popupState(page, locale, state, scheme) {
        await page.theme(scheme);
        await page.capture(`popup-${state}-${locale}-${scheme}`, false);
    }

    async function openFake(open, options, stored) {
        const popup = await open('popup/popup.html');
        await popup.ready('true');
        if (stored) await popup.evaluate(stored);
        await popup.evaluate(FAKE);
        if (options) await popup.evaluate(`fake(${options})`);
        return popup;
    }
    async function typeInto(page, selector, text) {
        await page.click(selector);
        await page.selectAll();
        await page.type(text);
    }

    const sections = [];
    const section = (name, run) => sections.push({ name, run });
    const setupPages = new WeakMap();
    async function resetStorage(chrome) {
        if (!setupPages.has(chrome)) {
            const page = await chrome.open('popup/popup.html');
            await page.ready('true');
            setupPages.set(chrome, page);
        }
        await setupPages.get(chrome).evaluate(`localStorage.clear(); Promise.all([chrome.storage.sync.clear(), chrome.storage.local.clear()])
            .then(() => chrome.storage.sync.set({ uiLanguage: 'en', claudeEnabled: false }))`);
    }

    (async () => {
        section('the popup opens in its final state', async ({ open, send }) => {
            let popup = await open('popup/popup.html');
            await popup.ready(`document.getElementById('popup').dataset.view === 'unsupportedPage'`);
            const blocked = await popup.evaluate(`new Promise(resolve => {
                const url = 'http://127.0.0.1:1/';
                const timer = setTimeout(() => resolve(false), 2000);
                document.addEventListener('securitypolicyviolation', event => {
                    if (event.effectiveDirective === 'connect-src' && event.blockedURI === url) { clearTimeout(timer); resolve(true); }
                });
                fetch(url).catch(() => {});
            })`);
            assert(blocked, 'Extension pages must restrict connections to bundled resources with connect-src');
            await popup.evaluate('chrome.storage.sync.clear()');
            await send('Page.enable', {}, popup.sessionId);
            const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
                const opening = window.opening = { shifts: 0 };
                const later = window.setTimeout.bind(window);
                window.setTimeout = (run, delay) => later(run, delay === 200 ? 10000 : delay);
                new PerformanceObserver(list => { for (const entry of list.getEntries()) opening.shifts += entry.value; }).observe({ type: 'layout-shift', buffered: true });
                requestAnimationFrame(() => {
                    const root = document.getElementById('popup');
                    opening.firstFrame = root.hasAttribute('aria-busy') ? getComputedStyle(root).visibility : 'rendered';
                });
                addEventListener('load', () => { opening.viewAtLoad = document.getElementById('popup').dataset.view ?? null; });
            })()` }, popup.sessionId);
            await send('Page.reload', {}, popup.sessionId);
            await popup.ready(`document.getElementById('popup').dataset.view === 'unsupportedPage'`);
            const opening = await popup.evaluate('window.opening');
            await send('Page.removeScriptToEvaluateOnNewDocument', { identifier }, popup.sessionId);
            assert.strictEqual(opening.viewAtLoad, 'unsupportedPage', 'the popup renders before its load event, when Chrome shows and sizes the popup window');
            assert.notStrictEqual(opening.firstFrame, 'visible', 'the empty popup frame is never painted before the first render');
            assert.strictEqual(opening.shifts, 0, 'nothing in the popup moves when its content arrives');
        });

        section('unsupported page lists sites, one grant request covers every missing origin, denial and success', async ({ open }) => {
            const popup = await open('popup/popup.html');
            await popup.ready(`document.getElementById('popup').dataset.view === 'unsupportedPage'`);
            await popup.evaluate(FAKE);
            await popup.evaluate(`fake({ granted: ${JSON.stringify([...registry.get('gemini').matches, ...registry.get('claude').matches])} })`);
            const list = await popup.evaluate(`[...document.querySelectorAll('.sitelink')].map(a => [a.dataset.site, a.querySelector('.sitelink__status').dataset.status, a.href])`);
            assert.deepStrictEqual(list.map(row => row[0]), ids, 'the unsupported page lists every site in registry order');
            assert.deepStrictEqual(Object.fromEntries(list.map(row => [row[0], row[1]])),
                { gemini: 'on', chatgpt: 'needsAccess', claude: 'off', deepseek: 'needsAccess', googleaimode: 'needsAccess', notebooklm: 'needsAccess', grok: 'needsAccess' });
            assert.strictEqual(list.find(row => row[0] === 'googleaimode')[2], 'https://www.google.com/search?udm=50', 'Google AI Mode opens in AI Mode');
            assert.strictEqual(await popup.evaluate(`document.querySelector('[data-control="access"] h2').textContent`), en('needCount').replace('{count}', '5'));
            let view = await popup.evaluate(VIEW);
            assert(view.fits && !view.scrolls, `the unsupported page fits without scrolling (${view.height} px)`);
            await popup.click('[data-action="grant"]');
            await popup.ready(`document.querySelector('#body .fielderror')`);
            let requests = await popup.evaluate('window.requests');
            assert.deepStrictEqual(requests, [{ origins: [...registry.get('chatgpt').matches, ...registry.get('deepseek').matches,
                ...registry.get('googleaimode').matches, ...registry.get('notebooklm').matches, ...registry.get('grok').matches], inClick: true }],
                'one request covers every missing origin, inside the click');
            assert.strictEqual(await popup.evaluate(`document.querySelector('#body .fielderror').textContent`), en('denied'));
            await popup.capture('flow-grant-denied-en');
            await popup.evaluate('window.allow = true');
            await popup.click('[data-action="grant"]');
            await popup.ready(`!document.querySelector('[data-control="access"]')`);
            assert.deepStrictEqual(await popup.evaluate(`[...document.querySelectorAll('.sitelink__status')].map(s => s.dataset.status)`),
                ['on', 'on', 'off', 'on', 'on', 'on', 'on'], 'after the grant every site reads on or off');
            await popup.capture('flow-unsupported-granted-en');
            await popup.evaluate(`fake({ granted: ${ONLY_GEMINI} })`);
            await popup.evaluate('window.allow = true');
            await popup.click('[data-action="grant"]');
            await popup.ready(`!document.querySelector('[data-control="access"], [data-status="needsAccess"]')`, 'a grant at the first try updates the list');
            await popup.close();
        });

        section('needs-access grant, focus after grant, new-site line', async ({ open }) => {
            let popup = await openFake(open, `{ url: 'https://chatgpt.com/c/1', granted: ${ONLY_GEMINI}, reply: ${healthy('chatgpt')} }`,
                `chrome.storage.local.set({ claudeIntroPending: 'update', deepseekIntroPending: 'install' })`);
            let view = await popup.evaluate(VIEW);
            assert.deepStrictEqual([view.view, view.header], ['needsAccess', 'ChatGPT chatgpt.com']);
            assert.deepStrictEqual(await popup.evaluate(`chrome.storage.local.get(['claudeIntroPending', 'deepseekIntroPending'])`), {},
                'opening the popup clears the new-site flags');
            assert.strictEqual(await popup.evaluate(`document.querySelector('#body h2').textContent`), en('accessTitle').replace('{site}', 'ChatGPT'));
            await popup.evaluate('window.allow = true');
            await popup.click('[data-action="grant"]');
            await popup.ready(`document.getElementById('popup').dataset.view === 'ready'`);
            assert.deepStrictEqual(await popup.evaluate('window.requests.map(r => r.origins)'), [optionalOrigins]);
            assert.strictEqual(await popup.evaluate(`document.activeElement.classList.contains('slider')`), true, 'focus lands on the width slider after the grant');
            assert(!await popup.evaluate(`document.querySelector('[data-control="access"]')`), 'the new-site line disappears once those sites are granted');
            await popup.capture('flow-grant-done-en');
            await popup.close();

            popup = await openFake(open, `{ url: 'https://gemini.google.com/app', granted: ${ONLY_GEMINI}, reply: ${healthy('gemini')} }`,
                `chrome.storage.local.set({ claudeIntroPending: 'update' })`);
            assert.strictEqual(await popup.evaluate(`document.querySelector('#body .notice[data-control="access"] span').firstChild.textContent`),
                en('siteIntroLine').replace('{sites}', 'Claude'), 'an update-introduced site gets a one-time line on another site');
            await popup.close();
        });

        section('Only this site grants the current site alone, en and zh_CN', async ({ open }) => {
            for (const locale of ['en', 'zh_CN']) {
                const say = key => dictionaries[locale][key].message;
                const popup = await openFake(open, `{ url: 'https://chat.deepseek.com/a/chat/s/1', granted: ${ONLY_GEMINI}, reply: ${healthy('deepseek')} }`,
                    `chrome.storage.sync.set({ uiLanguage: '${locale}' })`);
                assert.deepStrictEqual(await popup.evaluate(`[...document.querySelectorAll('[data-control="access"] button')].map(b => [b.dataset.action, b.textContent])`),
                    [['grant', say('grantAll')], ['grantSite', say('grantSite')]], 'the access card offers all sites first and this site as a quiet second choice');
                await popup.capture(`flow-grant-site-${locale}`);
                await popup.click('[data-action="grantSite"]');
                await popup.ready(`document.querySelector('#body .fielderror')`);
                assert.strictEqual(await popup.evaluate(`document.activeElement.dataset.action`), 'grant', 'after a denial focus returns to the main action');
                await popup.capture(`flow-grant-site-denied-${locale}`);
                await popup.evaluate('window.allow = true');
                await popup.click('[data-action="grantSite"]');
                await popup.ready(`document.getElementById('popup').dataset.view === 'ready'`);
                assert.deepStrictEqual(await popup.evaluate('window.requests'), [
                    { origins: registry.get('deepseek').matches, inClick: true }, { origins: registry.get('deepseek').matches, inClick: true }],
                    'Only this site asks for the current site alone, inside the click');
                assert.deepStrictEqual(await popup.evaluate(`Object.entries(store.granted).filter(([, on]) => on).map(([site]) => site)`), ['gemini', 'deepseek']);
                assert.strictEqual(await popup.evaluate(`new Promise(resolve => setTimeout(() => resolve(document.getElementById('announce').textContent), 100))`), say('siteOn').replace('{site}', 'DeepSeek'));
                await popup.capture(`flow-grant-site-done-${locale}`, false);
                await popup.close();
            }
        });

        section('width chips, Original, units, typed width, drag, text size, spacing, site switch, edit shortcuts link', async ({ open }) => {
            const popup = await openFake(open, `{ url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL}, reply: ${healthy('gemini')} }`);
            let view = await popup.evaluate(VIEW);
            assert.deepStrictEqual([view.view, view.header], ['ready', `${en('siteOn').replace('{site}', 'Gemini')} gemini.google.com`]);
            assert(view.fits && !view.scrolls, `Gemini ready fits 400 × 600 without scrolling (${view.height} px)`);
            const chips = await popup.evaluate(`[...document.querySelectorAll('[data-control="width"] .chip')].map(c => [c.textContent, c.title, c.getAttribute('aria-label'), c.getAttribute('aria-checked')])`);
            assert.deepStrictEqual(chips[0], [en('original'), '', null, 'false']);
            assert.deepStrictEqual(chips.slice(1).map(c => c[0]), ['800', '1000', '1200', '1350', '2000'], 'shortcuts show numbers only');
            assert.deepStrictEqual(chips.slice(1).map(c => c[1]), ['btnNarrow', 'btnDefault', 'btnWider', 'btnUltra', 'btnInsane'].map(en), 'names live in tooltips');
            assert.strictEqual(chips[2][3], 'true');
            await popup.click('[data-control="width"] .chip[data-value="3"]');
            await popup.evaluate('flush()');
            assert.deepStrictEqual(await popup.evaluate(`chrome.storage.sync.get('chatWidthSetting').then(s => s.chatWidthSetting)`), { value: 1350, unit: 'px' });
            await popup.click('[data-control="width"] .chip[data-value="original"]');
            await popup.evaluate('flush()');
            assert.strictEqual(await popup.evaluate(`chrome.storage.sync.get('widthEnabled').then(s => s.widthEnabled)`), false, 'Original turns widening off');
            assert(await popup.evaluate(`document.querySelector('.figure__off').checkVisibility() && !document.querySelector('[data-control="width"] .slider').checkVisibility()`));
            await popup.capture('flow-original-width-en', false);
            await popup.click('[data-control="width"] .units__item[data-value="percent"]');
            await popup.evaluate('flush()');
            assert.deepStrictEqual(await popup.evaluate(`chrome.storage.sync.get(['widthEnabled', 'chatWidthSetting'])`),
                { widthEnabled: true, chatWidthSetting: { value: 70, unit: 'percent' } }, 'picking a unit turns widening back on');
            await typeInto(popup, '.figure__input', '120');
            await popup.key('Enter', 13);
            assert.strictEqual(await popup.evaluate(`document.querySelector('[data-control="width"] .fielderror').textContent`),
                en('outside').replace('{min}', '50').replace('{max}', '100'));
            await popup.key('Escape', 27);
            await typeInto(popup, '.figure__input', '85');
            await popup.key('Enter', 13);
            await popup.evaluate('flush()');
            assert.deepStrictEqual(await popup.evaluate(`chrome.storage.sync.get('chatWidthSetting').then(s => s.chatWidthSetting)`), { value: 85, unit: 'percent' });
            await popup.drag('[data-control="width"] .slider', 1);
            await popup.evaluate('flush()');
            assert.strictEqual(await popup.evaluate(`chrome.storage.sync.get('chatWidthSetting').then(s => s.chatWidthSetting.value)`), 100, 'dragging to the end saves the maximum');
            await popup.click('[data-control="width"] .units__item[data-value="px"]');
            await popup.click('[data-control="textSize"] [aria-label="' + en('larger') + '"]');
            await popup.click('[data-control="textSize"] .chip[data-value="125"]');
            await popup.click('[data-control="textSize"] [aria-label="' + en('larger') + '"]');
            await popup.click('[data-control="spacing"] [data-value="tighter"]');
            await popup.evaluate('flush()');
            assert.deepStrictEqual(await popup.evaluate(`chrome.storage.sync.get(['messageFontSize', 'messageCompactness', 'messageSpacingCustom'])`),
                { messageFontSize: 130, messageCompactness: 100, messageSpacingCustom: false });
            await popup.click('[data-control="spacing"] [data-value="custom"]');
            assert(await popup.evaluate(`document.querySelector('.custom').checkVisibility()`), 'Custom shows line height and paragraph spacing');
            await popup.capture('flow-spacing-custom-en', false);
            await popup.key('ArrowLeft', 37);
            assert.strictEqual(await popup.evaluate(`document.activeElement.dataset.value`), 'tighter', 'arrow keys move within the spacing steps');
            await popup.click('[data-control="spacing"] [data-value="original"]');
            await popup.evaluate('flush()');
            assert.strictEqual(await popup.evaluate(`chrome.storage.sync.get('messageCompactness').then(s => s.messageCompactness)`), 0);
            await popup.click('[data-control="spacing"] [data-value="tighter"]');
            await popup.click('[data-control="spacing"] [data-value="custom"]');
            await popup.evaluate('flush()');
            assert.deepStrictEqual(await popup.evaluate(`chrome.storage.sync.get(['messageLineHeight', 'messageParagraphSpacing']).then(s => [
                [s.messageLineHeight.toFixed(2), s.messageParagraphSpacing + ' px'], [...document.querySelectorAll('.custom__value')].map(value => value.textContent)])`),
                [['1.24', '2 px'], ['1.24', '2 px']], 'Custom chosen before the previous step is saved starts from that step');
            assert(await popup.evaluate(`window.messages.some(message => message.action === 'refreshSettings')`), 'edits reach the open tab');
            await popup.click('input.switch[data-control="siteEnabled"]');
            await popup.ready(`document.getElementById('popup').dataset.view === 'off'`);
            assert.strictEqual(await popup.evaluate(`chrome.storage.sync.get('geminiEnabled').then(s => s.geminiEnabled)`), false);
            view = await popup.evaluate(VIEW);
            assert.strictEqual(await popup.evaluate(`document.querySelector('.offline').textContent`), en('offCollapsed').replace('{site}', 'Gemini'));
            assert.strictEqual(await popup.evaluate('document.activeElement.dataset.control'), 'siteEnabled', 'focus stays on the switch');
            await popup.capture('flow-turn-off-en', false);
            await popup.click('label.sitename');
            await popup.ready(`document.getElementById('popup').dataset.view === 'ready'`);
            assert.strictEqual(await popup.evaluate(`chrome.storage.sync.get('geminiEnabled').then(s => s.geminiEnabled)`), true, 'clicking the label turns Roomy back on');
            await popup.click('[data-action="editShortcuts"]');
            assert.deepStrictEqual(await popup.evaluate('[new URL(window.created).pathname + new URL(window.created).hash, window.didClose]'), ['/options/options.html#gemini/widths', true]);
            await popup.close();
        });

        section('each unit brings back the width last used in it, per site', async ({ open }) => {
            const popup = await openFake(open, `{ url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL}, reply: ${healthy('gemini')} }`);
            const widthKeys = { gemini: ['chatWidthSetting', 's => s.chatWidthSetting'], chatgpt: ['chatgptWidthSettings', 's => s.chatgptWidthSettings.chatWidthSetting'] };
            const widthShown = site => popup.evaluate(`flush().then(() => chrome.storage.sync.get('${widthKeys[site][0]}')).then(${widthKeys[site][1]}).then(stored => [
                document.querySelector('.figure__input').value + ' ' + document.querySelector('.figure__unit').textContent,
                document.querySelector('[data-control="width"] .units__item[aria-checked="true"]').dataset.value,
                stored.value + ' ' + stored.unit])`);
            const pickUnit = async (site, unit) => {
                await popup.click(`[data-control="width"] .units__item[data-value="${unit}"]`);
                return widthShown(site);
            };
            await popup.click('[data-control="width"] .chip[data-value="2"]');
            assert.deepStrictEqual(await widthShown('gemini'), ['1200 px', 'px', '1200 px']);
            assert.deepStrictEqual(await pickUnit('gemini', 'percent'), ['70 %', 'percent', '70 percent'], 'a unit with no remembered width starts at its default');
            await typeInto(popup, '.figure__input', '85');
            await popup.key('Enter', 13);
            assert.deepStrictEqual(await widthShown('gemini'), ['85 %', 'percent', '85 percent']);
            assert.deepStrictEqual(await pickUnit('gemini', 'px'), ['1200 px', 'px', '1200 px'], 'switching back to px brings back the last px width');
            await popup.capture('flow-unit-memory-px-en', false);
            assert.deepStrictEqual(await pickUnit('gemini', 'percent'), ['85 %', 'percent', '85 percent'], 'switching back to % brings back the last % width');
            await popup.capture('flow-unit-memory-percent-en', false);
            await popup.evaluate(`fake({ url: 'https://chatgpt.com/c/1', granted: ${GRANTED_ALL}, reply: ${healthy('chatgpt')} })`);
            assert.deepStrictEqual(await pickUnit('chatgpt', 'percent'), ['70 %', 'percent', '70 percent'], 'ChatGPT does not reuse the Gemini % width');
            assert.deepStrictEqual(await pickUnit('chatgpt', 'px'), ['1000 px', 'px', '1000 px'], 'ChatGPT brings back its own px width');
            await popup.evaluate(`fake({ url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL}, reply: ${healthy('gemini')} })`);
            assert.deepStrictEqual(await pickUnit('gemini', 'px'), ['1200 px', 'px', '1200 px'], 'Gemini keeps its own widths after ChatGPT edits');
            await popup.close();
        });

        section('a choice clicked right after typing a width wins over the typed width; an invalid width keeps its error', async ({ open }) => {
            const popup = await openFake(open);
            for (const [typed, choice, stored] of [['1300', '0', [true, 800]], ['1300', 'original', [false, 1300]], ['50', '2', [true, 1200]], ['50', 'original', [false, 1000]]]) {
                await popup.evaluate(`chrome.storage.sync.clear().then(() => chrome.storage.sync.set({ uiLanguage: 'en' }))`);
                await popup.evaluate(`fake({ url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL}, reply: ${healthy('gemini')} })`);
                await typeInto(popup, '.figure__input', typed);
                await popup.click(`[data-control="width"] .chip[data-value="${choice}"]`);
                await popup.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))).then(flush)');
                assert.deepStrictEqual(await popup.evaluate(`chrome.storage.sync.get({ widthEnabled: true, chatWidthSetting: { value: 1000 } }).then(s => ({
                    stored: [s.widthEnabled, s.chatWidthSetting.value],
                    checked: document.querySelector('[data-control="width"] .chip[aria-checked="true"]')?.dataset.value,
                    error: !document.querySelector('[data-control="width"] .fielderror').hidden
                }))`), { stored, checked: choice, error: false }, `typing ${typed} and then clicking the ${choice} choice applies the click and shows no error`);
            }
            const widthError = `[document.querySelector('.figure__input').value, !document.querySelector('[data-control="width"] .fielderror').hidden]`;
            const typeInvalid = async key => {
                await popup.selectAll();
                await popup.type('99999');
                await popup.key(...key);
            };
            await popup.click('[data-control="width"] .chip[data-value="2"]');
            await popup.click('[data-control="width"] .chip[data-value="3"]');
            await popup.click('.figure__input');
            await typeInvalid(['Tab', 9]);
            assert.deepStrictEqual(await popup.evaluate(widthError), ['99999', true], 'an invalid width shows its error');
            await popup.evaluate('flush().then(() => new Promise(resolve => setTimeout(resolve, 150)))');
            assert.deepStrictEqual(await popup.evaluate(widthError), ['99999', true], 'a save that finishes later keeps the error and the typed width');
            await popup.click('.figure__input');
            await popup.evaluate(`(async () => {
                const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                await frames();
                for (const type of ['pointerdown', 'contextmenu']) document.querySelector('.figure__input').dispatchEvent(new PointerEvent(type, { bubbles: true, button: 2 }));
                await frames();
            })()`);
            await typeInvalid(['Enter', 13]);
            await popup.ready(widthError + '[1]', 'an invalid width after a right click shows its error');
            for (const typed of ['1500', '99999']) {
                await popup.evaluate(`chrome.storage.sync.clear().then(() => chrome.storage.sync.set({ uiLanguage: 'en' }))`);
                await popup.evaluate(`fake({ url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL}, reply: ${healthy('gemini')} })`);
                await typeInto(popup, '.figure__input', typed);
                await popup.click('[data-control="width"] .slider');
                await popup.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))).then(flush)');
                assert.deepStrictEqual(await popup.evaluate(`chrome.storage.sync.get('chatWidthSetting').then(s => [s.chatWidthSetting.value, ...${widthError}])`),
                    [1350, '1350', false], `typing ${typed} and then clicking the slider applies the slider`);
            }
            await popup.close();
        });

        section('keyboard slider steps update the tab live, write storage at a bounded rate and save the last value on close', async ({ open }) => {
            let popup = await openFake(open, `{ url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL}, reply: ${healthy('gemini')} }`,
                `chrome.storage.sync.set({ messageSpacingCustom: true, messageLineHeight: 1.2 })`);
            await popup.evaluate(`(() => {
                window.writes = 0;
                const set = chrome.storage.sync.set.bind(chrome.storage.sync);
                chrome.storage.sync.set = (...args) => { window.writes++; return set(...args); };
                document.querySelector('.custom .slider').focus();
                window.started = performance.now();
                window.messages = [];
            })()`);
            for (let i = 0; i < 40; i++) await popup.key('ArrowRight', 39);
            const keyed = await popup.evaluate(`(async () => {
                const elapsed = performance.now() - window.started;
                const slider = document.querySelector('.custom .slider');
                await new Promise(resolve => setTimeout(resolve, 120));
                const last = window.messages.filter(m => m.action === 'previewSettings' || m.action === 'refreshSettings').at(-1);
                return { elapsed, writes: window.writes, value: slider.valueAsNumber, live: last?.action === 'previewSettings' ? last.values.messageLineHeight : (await chrome.storage.sync.get('messageLineHeight')).messageLineHeight,
                    failed: !!document.querySelector('#body .notice[data-kind="problem"]') };
            })()`);
            assert.strictEqual(keyed.value, 1.6, 'forty arrow presses move line height from 1.20 to 1.60');
            assert(keyed.writes <= Math.ceil(keyed.elapsed / 1000) + 1, `keyboard steps write sync storage at most once a second (${keyed.writes} writes in ${Math.round(keyed.elapsed)} ms)`);
            assert.strictEqual(keyed.live, 1.6, 'the open tab follows every step while writes are held back');
            assert(!keyed.failed, 'no save failure');
            await popup.close();
            popup = await open('popup/popup.html');
            await popup.ready(`document.getElementById('popup').dataset.view`);
            assert.strictEqual(await popup.evaluate(`chrome.storage.sync.get('messageLineHeight').then(s => s.messageLineHeight)`), 1.6, 'closing the popup saves the last step');
            await popup.close();
        });

        section('outdated page reload, unknown layout, receiver recovery, failed site switch', async ({ open }) => {
            const popup = await openFake(open, `{ url: 'https://chatgpt.com/c/1', granted: ${GRANTED_ALL}, reply: () => ({ site: 'chatgpt', protocolVersion: 1 }) }`);
            let view = await popup.evaluate(VIEW);
            assert.deepStrictEqual([view.view, view.notices[0].split('\n')[0]], ['pageOutdated', en('pageOutdated')]);
            await popup.click('[data-action="reload"]');
            await popup.ready(`document.getElementById('popup').dataset.view === 'ready'`);
            assert.deepStrictEqual(await popup.evaluate('window.reloads'), [5]);
            assert.deepStrictEqual((await popup.evaluate(VIEW)).notices, [en('reloaded')]);
            await popup.capture('flow-reload-en', false);
            await popup.evaluate(`fake({ url: 'https://chatgpt.com/c/1', granted: ${GRANTED_ALL}, reply: () => ({ site: 'chatgpt', protocolVersion: 2, capabilities: {}, siteEnabled: true, widthEnabled: true, status: 'unsupported' }) })`);
            view = await popup.evaluate(VIEW);
            assert.deepStrictEqual([view.view, view.notices[0].split('\n')[0]], ['layoutUnknown', en('layoutUnknown').replace('{site}', 'ChatGPT')]);
            assert.strictEqual(await popup.evaluate(`document.querySelector('[data-action="report"]').href`), 'https://planetes1mal.github.io/roomy/?lang=en#/help/report',
                'Report a problem opens the report section of the help page');
            const recovery = await popup.evaluate(`(async () => {
                let connected = false, restores = 0;
                await fake({ url: 'https://chatgpt.com/c/1', granted: ${GRANTED_ALL} });
                chrome.tabs.sendMessage = async () => {
                    if (!connected) throw Error('Could not establish connection. Receiving end does not exist.');
                    return { site: 'chatgpt', protocolVersion: 2, capabilities: {}, siteEnabled: true, widthEnabled: true, status: 'active' };
                };
                chrome.runtime.sendMessage = async request => {
                    if (request.action !== 'restoreSiteScript' || request.site !== 'chatgpt') throw Error('Unexpected request');
                    restores++;
                    connected = true;
                    return { ok: true };
                };
                await initialize();
                const recovered = document.getElementById('popup').dataset.view;
                chrome.runtime.sendMessage = async () => ({ ok: false });
                connected = false;
                await initialize();
                return { recovered, restores, failed: document.getElementById('popup').dataset.view, text: document.querySelector('#body .notice').innerText };
            })()`);
            assert.deepStrictEqual([recovery.recovered, recovery.restores, recovery.failed], ['ready', 1, 'pageOutdated'],
                'a missing receiver is restored without reloading; a failed restore asks for a reload');
            assert(recovery.text.startsWith(en('layoutUnavailable')));
            await popup.evaluate(`window.loaded = false; fake({ url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL},
                reply: () => window.loaded ? (${healthy('gemini')})() : { site: 'gemini', protocolVersion: 1 } })`);
            assert.strictEqual((await popup.evaluate(VIEW)).view, 'pageOutdated');
            await popup.evaluate(`window.loaded = true; document.querySelector('[data-control="width"] .slider').focus()`);
            await popup.key('ArrowRight', 39);
            await popup.ready(`document.getElementById('popup').dataset.view === 'ready'`, 'saving checks again a page that finished loading');

            assert.deepStrictEqual(await popup.evaluate(`(async () => {
                const slider = document.querySelector('[data-control="width"] .slider');
                const slide = value => { slider.value = value; slider.dispatchEvent(new Event('input')); };
                const { set } = chrome.storage.sync;
                chrome.storage.sync.set = async () => {
                    await new Promise(resolve => setTimeout(resolve, 50));
                    throw Error('Quota exceeded');
                };
                slide(1200);
                const failing = flush();
                chrome.storage.sync.set = set;
                slide(1500);
                document.querySelector('[data-control="textSize"] .chip[data-value="125"]').click();
                await failing;
                await flush();
                const { chatWidthSetting, messageFontSize } = await chrome.storage.sync.get(['chatWidthSetting', 'messageFontSize']);
                return [chatWidthSetting.value, messageFontSize, slider.value, document.querySelector('.stepper__value').textContent];
            })()`), [1500, 125, '1500', '125%'], 'an edit made while an earlier save fails is kept and saved');
            await popup.evaluate(`window.save = chrome.storage.sync.set; chrome.storage.sync.set = async () => { throw Error('Quota exceeded'); }`);
            await popup.click('input.switch[data-control="siteEnabled"]');
            await popup.ready(`document.querySelector('#body').innerText.includes(${JSON.stringify(en('saveFailed'))})`, 'a site switch that could not be saved says so');
            await popup.evaluate('chrome.storage.sync.set = window.save');
            await popup.click('input.switch[data-control="siteEnabled"]');
            await popup.ready(`!document.querySelector('#body').innerText.includes(${JSON.stringify(en('saveFailed'))})`, 'the next successful save clears the failure');
            await popup.close();
        });

        section('loading, native page, and late conversation update the open popup', async ({ open, send }) => {
            let popup = await open('popup/popup.html');
            await popup.ready('true');
            const loadingTab = await open('about:blank');
            const loadingTabId = await popup.evaluate('chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => tab.id)');
            await popup.evaluate(FAKE);
            await popup.evaluate(`(async () => {
                window.layout = 'loading';
                await fake({ tabId: ${loadingTabId}, url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL},
                    reply: () => ({ ...(${healthy('gemini')})(), status: window.layout }) });
            })()`);
            assert.deepStrictEqual((await popup.evaluate(VIEW)).notices, [en('layoutLoading')]);
            await popup.evaluate("window.layout = 'notApplicable'");
            await send('Page.navigate', { url: 'data:text/html,<p>Ready</p>' }, loadingTab.sessionId);
            await popup.ready(`document.querySelector('#body .notice')?.innerText === ${JSON.stringify(en('layoutNotApplicable'))}`,
                'a completed non-chat page replaces the loading message');
            await popup.evaluate(`window.layout = 'active'; document.querySelector('[data-control="width"] .slider').focus()`);
            await popup.key('ArrowRight', 39);
            await popup.ready(`document.getElementById('popup').dataset.view === 'ready'`, 'saving rechecks a late conversation');
            assert.deepStrictEqual((await popup.evaluate(VIEW)).notices, []);
            assert(await popup.evaluate(`document.activeElement.matches('[data-control="width"] .slider')`),
                'a layout update keeps the width slider focused');
            await loadingTab.close();
            await popup.close();
        });

        section('the layout notice appears after the first edit and after turning the site on', async ({ open }) => {
            const popup = await openFake(open);
            for (const [stored, control, action] of [[{ widthEnabled: false }, '[data-control="width"] .chip[data-value="2"]', 'the first width edit'],
                [{ geminiEnabled: false }, 'input.switch[data-control="siteEnabled"]', 'turning the site on']]) {
                await popup.evaluate(`chrome.storage.sync.clear().then(() => chrome.storage.sync.set(${JSON.stringify({ uiLanguage: 'en', ...stored })}))`);
                await popup.evaluate(`fake({ url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL}, reply: async () => ({ ...(${healthy('gemini')})(),
                    ...await chrome.storage.sync.get({ widthEnabled: true }), status: 'unsupported' }) })`);
                await popup.click(control);
                await popup.ready(`document.querySelector('#body .notice span')?.firstChild.textContent === ${JSON.stringify(en('layoutUnknown').replace('{site}', 'Gemini'))}`,
                    `the open popup shows the layout notice after ${action}`);
            }
            await popup.close();
        });

        section('Google width drag previews the tab live and writes sync storage at a bounded rate', async ({ open, send }) => {
            const popup = await openFake(open);
            const drag = await popup.evaluate(`(async () => {
                await fake({ url: 'https://www.google.com/search?udm=50', granted: ${GRANTED_ALL}, reply: ${healthy('googleaimode')} });
                const previews = [];
                let writes = 0;
                const send = chrome.tabs.sendMessage;
                chrome.tabs.sendMessage = (tabId, message) => {
                    if (message.action === 'previewSettings') previews.push({ tabId, value: message.values.googleaimodeWidthSettings.chatWidthSetting.value, time: performance.now() });
                    return send(tabId, message);
                };
                const set = chrome.storage.sync.set.bind(chrome.storage.sync);
                chrome.storage.sync.set = (...args) => { writes++; return set(...args); };
                const slider = document.querySelector('[data-control="width"] .slider');
                for (let i = 0; i < 12; i++) {
                    slider.value = 1050 + i * 50;
                    slider.dispatchEvent(new Event('input', { bubbles: true }));
                    await new Promise(resolve => setTimeout(resolve, 15));
                }
                await new Promise(resolve => setTimeout(resolve, 80));
                const read = async () => (await chrome.storage.sync.get('googleaimodeWidthSettings')).googleaimodeWidthSettings?.chatWidthSetting.value;
                const duringDrag = { writes, saved: await read() };
                slider.dispatchEvent(new Event('change', { bubbles: true }));
                await flush();
                return { previews, duringDrag, saved: await read(), text: !!document.querySelector('[data-control="text"]') };
            })()`);
            assert(drag.previews.length >= 2, 'the Google tab receives intermediate widths during a drag');
            assert(drag.previews.every((msg, i) => msg.tabId === 5 && (!i || msg.time - drag.previews[i - 1].time >= 45)), 'previews are throttled');
            assert.strictEqual(drag.previews.at(-1).value, 1600, 'the last preview carries the last slider value');
            assert.deepStrictEqual(drag.duringDrag, { writes: 1, saved: 1050 }, 'a drag writes sync storage once at its start, then holds writes back');
            assert.strictEqual(drag.saved, 1600);
            assert.strictEqual(drag.text, false, 'width-only sites have no text card');
            await popup.close();
        });

        section('choice marks slide, the site switch folds the body, reduced motion skips the fold', async ({ open, send }) => {
            let popup = await open('popup/popup.html');
            await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }, popup.sessionId);
            await popup.ready('true');
            await popup.evaluate(FAKE);
            await popup.evaluate(`fake({ url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL}, reply: ${healthy('gemini')} })`);
            const MOTION = `(() => ({
                running: document.getAnimations().length,
                marks: [...document.querySelectorAll('[role="radiogroup"]')].map(g => g.querySelectorAll('.choice__mark').length + ':' + (g.querySelector('.choice__mark')?.parentElement.getAttribute('aria-checked') ?? '-')),
                leaving: !!document.querySelector('.fold__out'),
                folding: document.getElementById('body').hasAttribute('data-folding')
            }))()`;
            let motion = await popup.evaluate(MOTION);
            assert(motion.running === 0 && !motion.leaving && !motion.folding && motion.marks.length === 4 && motion.marks.every(mark => mark === '1:true'),
                `the popup opens in its final state with one mark on each selected choice and no animation (${JSON.stringify(motion)})`);
            await popup.click('[data-control="width"] .chip[data-value="3"]');
            motion = await popup.evaluate(MOTION);
            assert(motion.marks.every(mark => mark === '1:true') && await popup.evaluate(`document.querySelector('[data-control="width"] .chip[data-value="3"] .choice__mark').getAnimations().length === 1`),
                `the width mark slides to the new choice (${JSON.stringify(motion)})`);
            await popup.click('input.switch[data-control="siteEnabled"]');
            await popup.ready(`document.getElementById('popup').dataset.view === 'off'`);
            motion = await popup.evaluate(MOTION);
            assert(motion.leaving && motion.folding, 'turning the site off folds the body while the controls fade out');
            assert(await popup.evaluate(`document.querySelector('.fold__out').inert && document.querySelectorAll('[data-control="width"]:not(.fold__out *)').length === 0`),
                'the outgoing controls cannot be focused');
            await popup.ready(`!document.querySelector('.fold__out') && !document.getElementById('body').hasAttribute('data-folding')`, 'the fold settles');
            motion = await popup.evaluate(MOTION);
            let view = await popup.evaluate(VIEW);
            assert(!motion.leaving && !motion.folding && view.fits && !view.scrolls, `the fold settles on the one-line message (${view.height} px)`);
            await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, popup.sessionId);
            await popup.click('input.switch[data-control="siteEnabled"]');
            await popup.ready(`document.getElementById('popup').dataset.view === 'ready'`);
            motion = await popup.evaluate(MOTION);
            assert(!motion.leaving && !motion.folding, 'with reduced motion the controls replace the message without a fold');
            await popup.close();
        });

        const states = [
            ['ready', `{ url: 'https://chatgpt.com/c/1', granted: ${GRANTED_ALL}, reply: ${healthy('chatgpt')} }`],
            ['gemini', `{ url: 'https://gemini.google.com/app', granted: ${GRANTED_ALL}, reply: ${healthy('gemini')} }`],
            ['needsAccess', `{ url: 'https://chatgpt.com/c/1', granted: ${ONLY_GEMINI} }`],
            ['off', `{ url: 'https://claude.ai/chat/1', granted: ${GRANTED_ALL} }`],
            ['unsupportedPage', `{ granted: ${ONLY_GEMINI} }`],
            ['pageOutdated', `{ url: 'https://chatgpt.com/c/1', granted: ${GRANTED_ALL}, reply: () => ({ site: 'chatgpt', protocolVersion: 1 }) }`],
            ['layoutUnknown', `{ url: 'https://chatgpt.com/c/1', granted: ${GRANTED_ALL}, reply: () => ({ site: 'chatgpt', protocolVersion: 2, capabilities: {}, siteEnabled: true, widthEnabled: true, status: 'unsupported' }) }`]
        ];
        const TALLEST_LOCALE = 'es';
        for (const locale of LOCALES) {
            section(`${locale} popup states fit 400 × 600`, async ({ open, send }) => {
                let view;
                const popup = await openFake(open, null, `chrome.storage.sync.set({ uiLanguage: '${locale}', chatgptReadingSettings: { messageFontSize: 110 } })`);
                for (const [state, options] of states) {
                    await popup.evaluate(`fake(${options})`);
                    view = await popup.evaluate(VIEW);
                    assert.strictEqual(await popup.evaluate('document.documentElement.lang'), dictionaries[locale].localeCode.message);
                    assert.strictEqual(view.view, state === 'gemini' ? 'ready' : state, `${locale}: ${state}`);
                    assert(view.fits, `${locale}: ${state} fits 400 × 600 (${view.height} px)`);
                    assert(!view.scrolls, `${locale}: ${state} needs no scrolling (${view.height} px)`);
                    if (state === 'pageOutdated' || state === 'layoutUnknown') {
                        await popup.click('[data-control="spacing"] [data-value="custom"]');
                        view = await popup.evaluate(VIEW);
                        assert(view.fits && !view.scrolls, `${locale}: ${state} with custom spacing fits without scrolling (${view.height} px)`);
                        await popup.click('[data-control="spacing"] [data-value="original"]');
                        await popup.evaluate('flush()');
                    }
                    for (const [zoom, height] of locale === TALLEST_LOCALE ? [[125, 480], [150, 400]] : []) {
                        await popup.resize(400, height);
                        await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 200, y: height / 2, deltaX: 0, deltaY: 2000 }, popup.sessionId);
                        await popup.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
                        const foot = await popup.evaluate(`(() => {
                            const foot = document.getElementById('foot');
                            const links = [...foot.querySelectorAll('a, button')].map(el => {
                                const r = el.getBoundingClientRect();
                                const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                                return r.top >= 0 && r.bottom <= innerHeight + 0.5 && !!hit && el.contains(hit);
                            });
                            const r = foot.getBoundingClientRect();
                            return { top: Math.round(r.top), bottom: Math.round(r.bottom), viewport: innerHeight, links };
                        })()`);
                        assert(foot.links.length && foot.links.every(Boolean),
                            `${locale}: ${state} keeps every footer control reachable at ${zoom}% browser zoom (${height} CSS px tall): ${JSON.stringify(foot)}`);
                        await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 200, y: height / 2, deltaX: 0, deltaY: -2000 }, popup.sessionId);
                    }
                    await popup.resize(400, 600);
                    const wrapped = await popup.evaluate(`[...document.querySelectorAll('.chip, .segment__item, .units__item')].filter(el => el.getClientRects()[0]?.height > 34).map(el => el.textContent)`);
                    assert.deepStrictEqual(wrapped, [], `${locale}: ${state} keeps every choice on one line`);
                    const overflow = await popup.evaluate(`[...document.querySelectorAll('#popup *:not(.visually-hidden)')].filter(el => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible').map(el => el.className)`);
                    assert.deepStrictEqual(overflow, [], `${locale}: ${state} has no clipped text`);
                    if (!screenshots) continue;
                    if (locale === 'en' || locale === 'zh_CN') {
                        for (const scheme of ['light', 'dark']) await popupState(popup, locale, state, scheme);
                        await popup.theme('light');
                    } else if (state === 'ready') {
                        await popup.capture(`popup-ready-${locale}-light`, false);
                    }
                }
                await popup.close();
            });
        }

        section('settings banner and grant, site rows by capability, shortcut validation, restore and undo, deep link, language, report', async ({ open }) => {
            let settings = await open('options/options.html', { width: 1280, height: 800 });
            await settings.ready('document.querySelector(".settings__panel")');
            await settings.evaluate(`chrome.storage.sync.clear().then(() => chrome.storage.sync.set({ uiLanguage: 'en', claudeEnabled: false, chatgptWidthSettings: { presetsByUnit: { px: [800, 1000, 1200, 1350, 2000].map((value, i) => ({ id: 'p' + (i + 1), nameKey: 'btnNarrow', name: i ? undefined : 'Desk & Notes', value, unit: 'px' })) } } }))`);
            await settings.evaluate(FAKE.replace('await initialize();', 'location.hash = "#chatgpt"; await initialize();'));
            await settings.evaluate(`fake({ granted: ${ONLY_GEMINI} })`);
            const SETTINGS = `(() => ({
                nav: [...document.querySelectorAll('.navitem')].map(b => [b.dataset.section, b.querySelector('.navitem__status')?.dataset.status ?? null, b.getAttribute('aria-current')]),
                banner: document.querySelector('.settings__banner')?.innerText.split('\\n')[0] ?? null,
                title: document.querySelector('.settings__panel h1').textContent,
                rows: [...document.querySelectorAll('.switchrow input')].map(i => [i.dataset.control, i.checked]),
                tags: [...document.querySelectorAll('.panel__popup .tag')].map(t => t.textContent),
                notice: document.querySelector('.settings__panel .notice')?.textContent ?? null
            }))()`;
            let page = await settings.evaluate(SETTINGS);
            assert.deepStrictEqual(page.nav.slice(0, ids.length).map(row => row[1]), ['on', 'needsAccess', 'needsAccess', 'needsAccess', 'needsAccess', 'needsAccess', 'needsAccess']);
            assert.deepStrictEqual(page.nav.find(row => row[2] === 'page')[0], 'chatgpt');
            assert.strictEqual(page.banner, en('banner').replace('{names}', 'ChatGPT, Claude, DeepSeek, Google AI Mode, Gemini Notebook, and Grok'));
            assert.deepStrictEqual(page.rows, [['siteEnabled', true], ['timeline', true], ['dotsTimeline', false], ['userFullWidth', false]],
                'ChatGPT has the Dots Timeline row, off by default, and no code wrap row');
            assert.deepStrictEqual(page.tags, [`${en('widthLabel')} 1000 px`, `${en('textSize')} 100%`, `${en('spacing')} ${en('spacingOriginal')}`]);
            assert.strictEqual(page.notice, en('needsAccessSite').replace('{site}', 'ChatGPT'));
            await settings.capture('settings-banner-en-light', false);
            await settings.evaluate('window.allow = true');
            await settings.click('[data-action="grant"]');
            await settings.ready(`document.querySelector('.settings__banner--done')`);
            assert.deepStrictEqual(await settings.evaluate('window.requests.map(r => [r.origins, r.inClick])'), [[optionalOrigins, true]]);
            page = await settings.evaluate(SETTINGS);
            assert.deepStrictEqual([page.banner, page.notice, page.nav[2][1]], [en('allOn'), null, 'off']);
            await settings.capture('flow-settings-granted-en-light', false);
            await settings.click('.switchrow input[data-control="timeline"]');
            await settings.evaluate('flush()');
            assert.strictEqual(await settings.evaluate(`chrome.storage.sync.get('chatgptMessageNavigationEnabled').then(s => s.chatgptMessageNavigationEnabled)`), false);
            await settings.click('.switchrow label[for]');
            await settings.ready(`document.querySelector('.navitem[data-section="chatgpt"] .navitem__status').dataset.status === 'off'`);
            await settings.click('.switchrow input[data-control="siteEnabled"]');
            await settings.ready(`document.querySelector('.navitem[data-section="chatgpt"] .navitem__status').dataset.status === 'on'`);
            const field = i => `[data-key="shortcut-px-${i}"]`;
            await settings.resize(740, 780);
            await settings.capture('settings-shortcuts-narrow', false);
            assert(await settings.evaluate(`[...document.querySelectorAll('.fields--five input')].every(input =>
                input.scrollWidth <= input.clientWidth)`), 'the whole width fits in each shortcut at 740 px');
            await settings.resize(1280, 800);
            await typeInto(settings, field(2), '1150');
            await settings.click('#tab-percent');
            await settings.evaluate('flush()');
            assert.strictEqual(await settings.evaluate(`document.querySelector('[role="tab"][aria-selected="true"]').id`),
                'tab-percent', 'a click on the unit tab also commits the edited shortcut');
            await settings.click('#tab-px');
            assert.strictEqual(await settings.evaluate(`document.querySelector('${field(2)}').value`), '1150');
            await typeInto(settings, field(2), '1110');
            await settings.key('Tab', 9);
            assert.strictEqual(await settings.evaluate(`document.querySelector('${field(2)}').getAttribute('aria-invalid')`), 'true');
            assert.strictEqual(await settings.evaluate(`document.querySelector('.field .fielderror').textContent`),
                en('rangeInvalid').replace('{step}', '50').replace('{min}', '700').replace('{max}', '2000'));
            await typeInto(settings, field(2), '1100');
            await settings.key('Tab', 9);
            await settings.evaluate('flush()');
            assert.strictEqual(await settings.evaluate(`chrome.storage.sync.get('chatgptWidthSettings').then(s => s.chatgptWidthSettings.presetsByUnit.px[2].value)`), 1100);
            assert.strictEqual(await settings.evaluate(`document.querySelector('#widths .inline-status').textContent`), en('saved'));
            await typeInto(settings, '[data-key="to-px"]', '900');
            await settings.key('Enter', 13);
            await settings.evaluate('flush()');
            await settings.click('[data-action="restore"]');
            await settings.ready(`document.querySelector('[data-action="undo"]')`);
            assert.strictEqual(await settings.evaluate(`document.querySelector('[data-key="to-px"]').value`), '2000');
            await settings.evaluate('flush()');
            await settings.click('[data-action="undo"]');
            await settings.evaluate('flush()');
            assert.deepStrictEqual(await settings.evaluate(`chrome.storage.sync.get('chatgptWidthSettings').then(s => [s.chatgptWidthSettings.widthMax, s.chatgptWidthSettings.presetsByUnit.px[0].name, s.chatgptWidthSettings.chatWidthSetting.value])`),
                [900, 'Desk & Notes', 900], 'limits, clamped width and shortcut names survive restore and undo');
            await settings.evaluate(`document.getElementById('tab-px').focus()`);
            await settings.key('ArrowRight', 39);
            assert.deepStrictEqual(await settings.evaluate(`[document.querySelector('[data-key="to-percent"]').value, document.querySelector('#widths .inline-status').textContent]`),
                ['100', ''], 'the other unit opens without the message of the last save');
            await settings.key('ArrowLeft', 37);
            assert.strictEqual(await settings.evaluate('document.activeElement.id'), 'tab-px', 'arrow keys move between unit tabs');
            await settings.click('.navitem[data-section="gemini"]');
            await settings.click('.switchrow input[data-control="codeWrap"]');
            await settings.evaluate('flush()');
            assert.strictEqual(await settings.evaluate(`chrome.storage.sync.get('codeWrap').then(s => s.codeWrap)`), true);
            await settings.evaluate(`location.hash = '#claude/widths'`);
            await settings.ready(`document.activeElement.id === 'tab-px' && document.querySelector('.settings__panel h1').textContent === 'Claude'`, 'deep link focuses the widths tabs');
            await settings.click('.navitem[data-section="diagnostics"]');
            await settings.click('[data-action="createReport"]');
            await settings.ready(`document.querySelector('textarea')`);
            const report = JSON.parse(await settings.evaluate(`document.querySelector('textarea').value`));
            assert.deepStrictEqual(Object.keys(report), ['extensionVersion', 'browser', 'platform', 'uiLanguage', 'access', 'sites']);
            assert.deepStrictEqual(Object.keys(report.sites), ids);
            assert.deepStrictEqual(Object.keys(report.sites.gemini.reading), ['messageCompactness', 'messageLineHeight', 'messageParagraphSpacing', 'messageSpacingCustom', 'messageFontSize', 'userFullWidth', 'codeWrap']);
            assert.strictEqual(report.access.gemini, 'required');
            assert.strictEqual(report.sites.chatgpt.dotsTimeline, false);
            const text = await settings.evaluate(`document.querySelector('textarea').value`);
            assert(!text.includes('https://') && !text.includes('presetsByUnit') && !text.includes('Desk'), 'the report excludes URLs and shortcut names');
            await settings.close();
        });

        section('settings keyboard focus, undo after a later width, failed saves', async ({ open }) => {
            let settings = await open('options/options.html#gemini', { width: 1280, height: 800 });
            await settings.ready('document.querySelector(".settings__panel")');
            const reset = stored => settings.evaluate(`chrome.storage.sync.clear().then(() => chrome.storage.sync.set(${JSON.stringify({ uiLanguage: 'en', ...stored })})).then(initialize)`);
            const shortcut = i => `[data-key="shortcut-px-${i}"]`;
            const typeShortcut = (i, text) => typeInto(settings, shortcut(i), text);
            await reset({});
            for (const [i, text, [name, code, modifiers], focus] of [[0, '850', ['Tab', 9], 1], [1, '1050', ['Tab', 9, 8], 0], [1, '1100', ['Enter', 13], 1],
                [2, '9999', ['Tab', 9], 3], [2, '9999', ['Enter', 13], 2]]) {
                await typeShortcut(i, text);
                await settings.key(name, code, modifiers);
                await settings.evaluate('flush()');
                assert.strictEqual(await settings.evaluate('document.activeElement.dataset.key'), `shortcut-px-${focus}`,
                    `${modifiers ? 'Shift+' : ''}${name} after typing ${text} in shortcut ${i + 1} leaves the focus on shortcut ${focus + 1}`);
            }

            await reset({});
            await settings.click(shortcut(0));
            await settings.evaluate(`for (const type of ['pointerdown', 'contextmenu'])
                document.querySelector('${shortcut(0)}').dispatchEvent(new PointerEvent(type, { bubbles: true, button: 2, pointerId: 1, isPrimary: true }))`);
            for (const text of ['850', '900']) {
                await settings.selectAll();
                await settings.type(text);
                await settings.key('Enter', 13);
                await settings.evaluate('flush()');
                assert.strictEqual(await settings.evaluate(`chrome.storage.sync.get('presetsByUnit').then(s => s.presetsByUnit.px[0].value)`), Number(text),
                    `${text} typed after a right click is saved`);
            }

            await reset({});
            await typeShortcut(0, '9');
            await settings.evaluate(`chrome.storage.sync.set({ chatWidthSetting: { value: 1200, unit: 'px' } })`);
            await settings.ready(`document.querySelector('.panel__popup .tag').textContent === ${JSON.stringify(`${en('widthLabel')} 1200 px`)}`);
            await settings.type('50');
            await settings.key('Enter', 13);
            await settings.evaluate('flush()');
            assert.strictEqual(await settings.evaluate(`chrome.storage.sync.get('presetsByUnit').then(s => s.presetsByUnit?.px[0].value)`), 950,
                'a setting that arrives from another device keeps the width being typed');

            await reset({ widthMax: 1500, chatWidthSetting: { value: 1000, unit: 'px' } });
            await settings.click('[data-action="restore"]');
            await settings.evaluate('flush()');
            await settings.click('[data-action="restore"]');
            await settings.evaluate('flush()');
            await settings.evaluate(`chrome.storage.sync.set({ chatWidthSetting: { value: 1200, unit: 'px' } })`);
            await settings.ready(`document.querySelector('.panel__popup .tag').textContent === ${JSON.stringify(`${en('widthLabel')} 1200 px`)}`);
            await settings.click('[data-action="undo"]');
            await settings.evaluate('flush()');
            assert.deepStrictEqual(await settings.evaluate(`chrome.storage.sync.get(['widthMax', 'chatWidthSetting']).then(s => [s.widthMax, s.chatWidthSetting.value])`),
                [1500, 1200], 'Undo brings back the slider range and keeps a width chosen elsewhere after the restore');
            await settings.ready(`document.getElementById('announce').textContent === ${JSON.stringify(en('saved'))}`);

            await reset({});
            await settings.evaluate(`(() => {
                window.said = [];
                new MutationObserver(() => { const text = document.getElementById('announce').textContent; if (text) said.push(text); })
                    .observe(document.getElementById('announce'), { childList: true });
                chrome.storage.sync.set = async () => { throw Error('Quota exceeded'); };
            })()`);
            const failedSave = value => settings.evaluate(`({ said: said.splice(0), notice: document.querySelector('.settings__panel .notice[data-kind="problem"]')?.textContent ?? null,
                status: document.querySelector('#widths .inline-status')?.textContent ?? '', value: ${value} })`);
            await typeShortcut(0, '950');
            await settings.key('Enter', 13);
            await settings.ready('said.length');
            assert.deepStrictEqual(await failedSave(`document.querySelector('${shortcut(0)}').value`),
                { said: [en('saveFailed')], notice: en('saveFailed'), status: '', value: '800' },
                'a shortcut that could not be saved shows the failure, never says Saved, and returns to its old width');
            await settings.click('.navitem[data-section="general"]');
            await settings.click('input[value="dark"]');
            await settings.ready('said.length', 'a theme that could not be saved is announced');
            assert.deepStrictEqual(await failedSave(`document.querySelector('input[name="uiTheme"]:checked').value`),
                { said: [en('saveFailed')], notice: en('saveFailed'), status: '', value: 'auto' }, 'a theme that could not be saved returns to the stored one');
            await settings.evaluate(`chrome.storage.sync.set = () => new Promise((_, reject) => setTimeout(() => reject(Error('Quota exceeded')), 100))`);
            for (const theme of ['light', 'dark']) await settings.click(`input[value="${theme}"]`);
            await settings.ready('said.length === 2', 'both failures are announced');
            assert.strictEqual(await settings.evaluate(`document.querySelector('input[name="uiTheme"]:checked').value`), 'auto',
                'two themes that could not be saved return to the stored one');
            await settings.close();

            settings = await open('options/options.html#gemini', { width: 1280, height: 720 });
            await settings.ready('document.querySelector(".settings__panel")');
            await settings.evaluate(`(() => {
                const set = chrome.storage.sync.set.bind(chrome.storage.sync);
                chrome.storage.sync.set = items => new Promise(resolve => { window.release = resolve; }).then(() => set(items));
            })()`);
            await typeShortcut(0, '950');
            await settings.click('.navitem[data-section="chatgpt"]');
            await settings.evaluate('release()');
            await settings.ready(`document.getElementById('announce').textContent === ${JSON.stringify(en('saved'))}`, 'the slow save finishes');
            assert.strictEqual(await settings.evaluate(`document.querySelector('#widths .inline-status').textContent`), '', 'a slow save shows no status on another site');
            await settings.close();

            settings = await open('options/options.html#gemini/widths', { width: 1280, height: 720 });
            await settings.ready('document.querySelector(".settings__panel")');
            await settings.evaluate(`chrome.storage.sync.set = async () => { throw Error('Quota exceeded'); }`);
            await typeShortcut(0, '900');
            await settings.key('Enter', 13);
            await settings.ready(`(() => { const notice = document.querySelector('.settings__panel .notice[data-kind="problem"]')?.getBoundingClientRect();
                return notice && notice.top >= 0 && notice.bottom <= innerHeight; })()`, 'the failure is visible beside the width fields');
            await settings.capture('settings-save-failed', false);
            await settings.evaluate(`location.hash = '#claude/widths'`);
            await settings.ready(`document.querySelector('.settings__panel h1').textContent === 'Claude' && !document.querySelector('.settings__panel .notice[data-kind="problem"]')`,
                'the failure stays with the section where it happened');
            await settings.close();
        });

        section('settings sections fit in en and zh-CN', async ({ open }) => {
            let settings;
            const sections = [['chatgpt', '#chatgpt'], ['gemini', '#gemini'], ['needsAccess', '#deepseek'], ['general', '#general'], ['diagnostics', '#diagnostics']];
            for (const locale of ['en', 'zh_CN']) {
                settings = await open('options/options.html', { width: 1280, height: 800 });
                await settings.ready('document.querySelector(".settings__panel")');
                await settings.evaluate(`chrome.storage.sync.clear().then(() => chrome.storage.sync.set({ uiLanguage: '${locale}', claudeEnabled: false, chatgptReadingSettings: { messageFontSize: 110 } }))`);
                await settings.evaluate(FAKE);
                for (const [name, hash] of sections) {
                    await settings.evaluate(`location.hash = '${hash}'`);
                    await settings.evaluate(`fake({ granted: ${JSON.stringify([...registry.get('gemini').matches, ...registry.get('chatgpt').matches, ...registry.get('claude').matches, ...registry.get('googleaimode').matches])} })`);
                    if (name === 'diagnostics') {
                        await settings.click('[data-action="createReport"]');
                        await settings.ready(`document.querySelector('textarea')`);
                    }
                    assert(await settings.evaluate('document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight'), `${locale}: ${name} fits 1280 × 800`);
                    if (!screenshots) continue;
                    for (const scheme of ['light', 'dark']) {
                        await settings.theme(scheme);
                        await settings.capture(`settings-${name}-${locale}-${scheme}`, false);
                    }
                    await settings.theme('light');
                }
                await settings.close();
            }
        });

        await runSections({ extension, screenshots }, sections, only, resetStorage);
        console.log('PASS: popup states and settings page');
    })().catch(error => {
        console.error(error.stack);
        process.exitCode = 1;
    });
})();
