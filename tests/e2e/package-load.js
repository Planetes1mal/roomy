(function () {
    'use strict';

    const assert = require('assert');
    const fs = require('fs');
    const path = require('path');
    const { withChrome } = require('./browser.js');
    const extension = path.resolve(process.argv[2]);
    const expected = JSON.parse(fs.readFileSync(path.join(extension, 'manifest.json'), 'utf8'));
    const registry = require('../../src/shared/sites.ts');
    const plain = value => JSON.parse(JSON.stringify(value));

    withChrome({ extension }, async ({ open, id }) => {
        const popup = await open(expected.action.default_popup);
        const state = await popup.ready(`document.getElementById('popup').dataset.view === 'unsupportedPage' && (() => {
            const manifest = chrome.runtime.getManifest();
            return { version: manifest.version, versionName: manifest.version_name, name: manifest.name,
                sites: [...document.querySelectorAll('.sitelink')].map(link => link.dataset.site),
                width: getComputedStyle(document.body).width,
                scripts: [...document.scripts].map(script => script.type),
                styles: [...document.styleSheets].some(sheet => sheet.href && sheet.cssRules.length > 0),
                helpUrl: document.querySelector('[data-action="help"]').href,
                options: manifest.options_ui };
        })()`, 'Packaged popup scripts should initialize');
        assert.strictEqual(state.version, expected.version);
        assert.strictEqual(state.versionName, expected.version_name);
        assert.deepStrictEqual(state.sites, plain(registry.SITES.map(site => site.id)), 'The site list follows the registry');
        assert.deepStrictEqual(state.scripts, ['', 'module'], 'The popup loads the theme script, then one module script');
        assert.strictEqual(state.width, '400px', 'Packaged popup CSS should apply');
        assert.strictEqual(state.styles, true, 'Packaged popup stylesheet should load');
        assert(!state.name.startsWith('__MSG_'), 'Manifest localization should resolve');
        assert(/^https:\/\/planetes1mal\.github\.io\/roomy\/\?lang=(en|zh-CN|zh-TW)#\/help$/.test(state.helpUrl), `Help opens the website: ${state.helpUrl}`);
        assert.deepStrictEqual(state.options, { page: 'options/options.html', open_in_tab: true }, 'Settings is the options page and opens in a tab');
        await popup.close();

        const settings = await open(`${state.options.page}#diagnostics`, { width: 1440, height: 900 });
        const page = await settings.ready(`document.querySelector('[data-action="createReport"]') && ({
            version: document.querySelector('.settings__meta .num').textContent,
            scripts: [...document.scripts].map(script => script.type),
            styles: [...document.styleSheets].some(sheet => sheet.href && sheet.cssRules.length > 0),
            nav: [...document.querySelectorAll('.navitem')].map(item => item.dataset.section)
        })`, 'Packaged settings page should initialize');
        assert(page.version.includes(expected.version_name || expected.version));
        assert.deepStrictEqual(page.scripts, ['', 'module'], 'Settings loads the theme script, then one module script');
        assert.strictEqual(page.styles, true, 'Packaged settings stylesheet should load');
        assert.deepStrictEqual(page.nav, [...registry.SITES.map(site => site.id), 'general', 'diagnostics']);
        await settings.click('[data-action="createReport"]');
        const report = await settings.ready(`document.querySelector('textarea')?.value`, 'Report generated');
        assert.deepStrictEqual(Object.keys(JSON.parse(report).sites), plain(registry.SITES.map(site => site.id)));
        assert(!report.includes('https://') && !report.includes('presetsByUnit'), 'Report excludes URLs and shortcut names');
        await settings.click('[data-action="copyReport"]');
        await settings.ready(`document.querySelector('.inline-status').textContent`, 'Copy report');
        const issue = await settings.evaluate(`document.querySelector('.report__actions a').href`);
        assert.strictEqual(issue, 'https://github.com/Planetes1mal/roomy/issues/new/choose');
        console.log('PASS: packaged popup, settings page, report generation, copy and GitHub issue link');
        console.log('Packaged extension loaded in Chrome:', JSON.stringify({ id, ...state }));
    }).catch(error => {
        console.error(error.stack);
        process.exitCode = 1;
    });
})();
