const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { withChrome } = require('../../browser.js');

module.exports.runMotion = async function (chrome, temp, page) {
    const file = path.join(temp, 'deepseek-home.html');
    fs.writeFileSync(file, page);
    await withChrome({}, async ({ open }) => {
        const view = await open(pathToFileURL(file).href, { width: 1103, height: 900 });
        await view.ready('!!window.deliverStorage');
        await view.evaluate(`
            document.querySelector('.chat').hidden = true;
            document.querySelector('#home').hidden = false;
            window.setWidth = widthEnabled => window.deliverStorage({ deepseekWidthSettings: {
                newValue: { widthEnabled, chatWidthSetting: { value: 50, unit: 'percent' } }
            } }, 'sync');
            window.measure = () => {
                const width = selector => document.querySelector(selector).getBoundingClientRect().width;
                return { input: width('#home textarea'), button: width('#home button'), sidebar: width('.sider'),
                    shell: width('#home'), main: width('.main'), card: width('#home .composer-card') };
            };
            setWidth(false);
        `);
        const native = await view.evaluate('measure()');
        await view.evaluate('setWidth(true)');
        for (const width of [1103, 1102, 1024, 1103]) {
            await view.resize(width, 900);
            const sample = await view.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(measure()))))');
            assert.equal(sample.card, width / 2, `the new-chat composer tracks 50% of a ${width}px window`);
            assert.equal(sample.input, sample.card - 2, 'the editor fills the bordered composer');
            assert.equal(sample.shell, sample.main, 'the outer 100% wrapper fills the main pane');
            assert.equal(sample.sidebar, native.sidebar);
            assert.equal(sample.button, native.button);
        }
        await view.evaluate('setWidth(false)');
        assert.deepEqual(await view.evaluate('measure()'), native, 'Original restores the native composer');
    });
};
