(function () {
    'use strict';

    const assert = require('assert');
    const path = require('path');
    const { withChrome } = require('./browser.js');
    assert(process.argv[2], 'Provide the extension directory');
    const extension = path.resolve(process.argv[2]);
    const screenshots = process.argv[3];
    const FIRST_FRAME = `requestAnimationFrame(() => {
        window.firstFrame = { theme: document.documentElement.dataset.theme || 'none', scheme: getComputedStyle(document.documentElement).colorScheme };
    });`;
    const PAGES = { settings: ['options/options.html#general', { width: 1280, height: 800 }], popup: ['popup/popup.html'] };

    (async () => {
        await withChrome({ extension, screenshots }, async ({ open, send }) => {
            async function load(name, system) {
                const [file, size] = PAGES[name];
                const page = await open(file, size);
                await page.theme(system);
                await send('Page.enable', {}, page.sessionId);
                await send('Page.addScriptToEvaluateOnNewDocument', { source: FIRST_FRAME }, page.sessionId);
                await send('Page.reload', {}, page.sessionId);
                await page.ready(`window.firstFrame && (document.getElementById('popup')?.dataset.view || document.querySelector('[data-control="theme"]'))`, `${name} loads`);
                return page;
            }
            async function shows(page, theme, label) {
                const seen = await page.evaluate(`({
                    first: firstFrame.theme, firstScheme: firstFrame.scheme, theme: document.documentElement.dataset.theme,
                    scheme: getComputedStyle(document.documentElement).colorScheme, background: getComputedStyle(document.body).backgroundColor
                })`);
                assert.deepStrictEqual([seen.first, seen.firstScheme, seen.theme, seen.scheme], [theme, theme, theme, theme], `${label}: ${JSON.stringify(seen)}`);
                return seen.background;
            }
            async function stored(page) {
                return page.evaluate(`chrome.storage.sync.get('uiTheme').then(result => result.uiTheme ?? 'unset')`);
            }
            async function expectBoth(choice, system, theme, capture) {
                const backgrounds = [];
                for (const name of ['settings', 'popup']) {
                    const page = await load(name, system);
                    backgrounds.push(await shows(page, theme, `${name} with ${choice} on a ${system} system`));
                    if (name === 'settings') {
                        assert.strictEqual(await page.evaluate(`document.querySelector('input[name="uiTheme"]:checked').value`), choice, `the ${choice} choice is checked`);
                    }
                    if (capture) await page.capture(`${name}-${capture}-${theme}`, false);
                    await page.close();
                }
                return backgrounds;
            }

            const light = await expectBoth('auto', 'light', 'light');
            const dark = await expectBoth('auto', 'dark', 'dark');
            assert.notDeepStrictEqual(light, dark, 'the two themes paint different backgrounds');
            let settings = await load('settings', 'light');
            assert.strictEqual(await stored(settings), 'unset', 'a new install stores nothing and follows the system');
            await settings.theme('dark');
            await settings.ready(`document.documentElement.dataset.theme === 'dark'`, 'auto follows a live system change');
            await settings.theme('light');
            await settings.ready(`document.documentElement.dataset.theme === 'light'`, 'auto follows the system back');
            console.log('PASS: Same as system is the default, follows the system at first paint and live');

            for (const [locale, prefix] of [['en', 'en'], ['zh_CN', 'zh-CN']]) {
                await settings.click(`input[value="${locale}"]`);
                await settings.ready(`document.documentElement.lang === '${prefix}' &&
                    chrome.storage.sync.get('uiLanguage').then(s => s.uiLanguage === '${locale}')`, `${locale} is shown and saved`);
                await settings.close();
                settings = await load('settings', 'light');
                for (const [choice, system, theme] of [['dark', 'light', 'dark'], ['light', 'dark', 'light'], ['auto', 'dark', 'dark'], ['auto', 'light', 'light']]) {
                    await settings.theme(system);
                    await settings.click(`input[name="uiTheme"][value="${choice}"]`);
                    await settings.ready(`document.documentElement.dataset.theme === '${theme}' &&
                        document.querySelector('input[name="uiTheme"]:checked')?.value === '${choice}' &&
                        chrome.storage.sync.get('uiTheme').then(s => s.uiTheme === '${choice}')`, `${choice} is applied and saved`);
                    await expectBoth(choice, system, theme, `${prefix}-${choice}`);
                }
                console.log(`PASS: ${locale}: Light, Dark and Same as system apply at once, are saved, and survive reopening without a flash`);
            }

            await settings.click('input[name="uiTheme"][value="dark"]');
            await settings.ready(`document.documentElement.dataset.theme === 'dark'`);
            await settings.evaluate(`localStorage.setItem('uiTheme', 'light')`);
            const popup = await load('popup', 'light');
            await popup.ready(`document.documentElement.dataset.theme === 'dark'`, 'the synced choice wins over a stale local copy');
            await popup.close();
            await settings.close();
            console.log('PASS: a choice synced from another device replaces the local copy');
            console.log('PASS: appearance choice');
        });
    })().catch(error => {
        console.error(error.stack);
        process.exitCode = 1;
    });
})();
