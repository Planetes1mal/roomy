(function () {
    'use strict';

    const assert = require('assert');
    const fs = require('fs');
    const path = require('path');
    const { withChrome } = require('./browser.js');
    assert(process.argv[2] && process.argv[3], 'Provide the extension and screenshot directories');
    const extension = path.resolve(process.argv[2]);
    const screenshots = path.resolve(process.argv[3]);
    const dictionaries = Object.fromEntries(['en', 'zh_CN', 'zh_TW', 'ko', 'ja', 'es'].map(locale => [locale,
        JSON.parse(fs.readFileSync(path.join(extension, '_locales', locale, 'messages.json'), 'utf8'))]));

    async function checkBrowser(browserLanguage, check) {
        console.log(`Checking Chrome UI language: ${browserLanguage}`);
        const args = process.platform === 'darwin' ? ['--no-startup-window', '-AppleLanguages', `(${browserLanguage})`] : [`--lang=${browserLanguage}`];
        await withChrome({ extension, args, screenshots }, async ({ open }) => {
            const settings = await open('options/options.html#general', { width: 1280, height: 800 });
            async function expectLanguage(selection, locale) {
                const dictionary = dictionaries[locale];
                const state = await settings.ready(`(async () => {
                    const picked = document.querySelector('input[name="uiLanguage"]:checked');
                    const stored = (await chrome.storage.sync.get('uiLanguage')).uiLanguage ?? 'auto';
                    if (!picked || picked.value !== ${JSON.stringify(selection)} || stored !== picked.value ||
                        document.documentElement.lang !== ${JSON.stringify(dictionary.localeCode.message)} ||
                        document.title !== ${JSON.stringify(dictionary.settingsTitle.message)}) return null;
                    return { browser: chrome.i18n.getUILanguage(), legend: document.querySelector('[data-control="language"] legend').textContent,
                        auto: document.querySelector('input[value="auto"]').nextElementSibling.textContent,
                        title: document.querySelector('.settings__panel h1').textContent, nav: document.querySelector('.settings__group').textContent,
                        fits: document.documentElement.scrollWidth <= innerWidth };
                })()`, `${selection} shows ${locale}`);
                assert.strictEqual(state.browser.split('-')[0], browserLanguage.split('-')[0], 'Chrome runs in the test profile language');
                assert.deepStrictEqual([state.legend, state.auto, state.title, state.nav],
                    [dictionary.uiLanguageLabel.message, dictionary.uiLanguageAuto.message, dictionary.general.message, dictionary.sitesNav.message]);
                assert(state.fits, `${locale}: the settings page fits`);
                const popup = await open('popup/popup.html');
                const popupLang = await popup.ready(`document.getElementById('popup').dataset.view && document.documentElement.lang`);
                const footer = await popup.evaluate(`document.querySelector('[data-action="settings"]').textContent`);
                const help = await popup.evaluate(`document.querySelector('[data-action="help"]').href`);
                await popup.close();
                assert.deepStrictEqual([popupLang, footer], [dictionary.localeCode.message, dictionary.settings.message], 'the popup follows the language choice');
                const siteLang = ['zh-CN', 'zh-TW'].includes(dictionary.localeCode.message) ? dictionary.localeCode.message : 'en';
                assert.strictEqual(help, `https://planetes1mal.github.io/roomy/?lang=${siteLang}#/help`, `${locale}: Help opens the website in ${siteLang}`);
            }
            async function pick(selection, locale) {
                await settings.click(`input[value="${selection}"]`);
                await expectLanguage(selection, locale);
            }
            await check({ settings, expectLanguage, pick });
        });
    }

    (async () => {
        await checkBrowser('zh-TW', async ({ settings, expectLanguage, pick }) => {
            await expectLanguage('auto', 'zh_TW');
            for (const [selection, locale] of [['en', 'en'], ['zh_CN', 'zh_CN'], ['ko', 'ko'], ['ja', 'ja'], ['es', 'es'], ['zh_TW', 'zh_TW']]) {
                await pick(selection, locale);
            }
            await settings.capture('traditional-settings-general', false);
            await settings.click('input[value="zh_TW"]');
            await settings.key('ArrowUp', 38);
            await expectLanguage('zh_CN', 'zh_CN');
            await pick('auto', 'zh_TW');
            console.log('PASS: zh-TW browser auto; every manual choice persists and reaches the popup; keyboard choice; back to auto');
        });
        for (const [browserLanguage, locale, name] of [['ko', 'ko', 'korean'], ['ja', 'ja', 'japanese'], ['es-ES', 'es', 'spanish']]) {
            await checkBrowser(browserLanguage, async ({ settings, expectLanguage }) => {
                await expectLanguage('auto', locale);
                await settings.capture(`${name}-settings-general`, false);
                console.log(`PASS: ${name} browser auto`);
            });
        }
        await checkBrowser('fr', async ({ expectLanguage }) => {
            await expectLanguage('auto', 'en');
            console.log('PASS: an unsupported French browser falls back to English, including the document language');
        });
        console.log(`PASS: language choice and browser detection; screenshots: ${screenshots}`);
    })().catch(error => {
        console.error(error.stack);
        process.exitCode = 1;
    });
})();
