const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { withChrome } = require('../../browser.js');

async function exercise() {
    const q = selector => document.querySelector(selector);
    const qa = selector => [...document.querySelectorAll(selector)];
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const keys = widerGeminiSettings.getSiteKeys('grok');
    const scroller = q('[data-probe="scroll"]');
    const bottom = () => scroller.scrollHeight - scroller.clientHeight;
    window.store[keys.navigation] = true;
    window.deliverStorage({ [keys.navigation]: { newValue:true } }, 'sync');
    for (let i = 0; i < 50 && !qa('.wg-nav-tick').length; i++) await wait(100);
    let pinned = true;
    scroller.addEventListener('scroll', () => {
        const gap = bottom() - scroller.scrollTop;
        if (pinned && gap > 0 && gap < 4) scroller.scrollTop = bottom();
        else pinned = gap < 4;
    });
    const turns = window.contexts.at(-1).navigation.turns();
    const out = {};
    for (const [name, from] of [['fromBottom', bottom], ['fromTop', () => 0]]) {
        scroller.scrollTop = from();
        await wait(300);
        const start = scroller.scrollTop;
        qa('.wg-nav-tick')[1].click();
        await wait(1500);
        out[name] = { start, range:bottom(), top:scroller.scrollTop,
            targetTop:turns[1].element.getBoundingClientRect().top - scroller.getBoundingClientRect().top };
    }
    return out;
}

module.exports = async function (chrome, temp, page, report, expected) {
    const file = path.join(temp, 'grok-motion.html');
    fs.writeFileSync(file, page);
    const [width, height] = expected.viewport;
    let data;
    await withChrome({}, async ({ open, send }) => {
        const view = await open(pathToFileURL(file).href, { width, height });
        await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }, view.sessionId);
        await view.ready('!!window.deliverStorage', 'the Grok fixture loads');
        data = await view.evaluate(`(${exercise.toString()})()`);
    });
    fs.writeFileSync(path.join(temp, 'grok-motion.json'), JSON.stringify(data, null, 4));
    for (const name of ['fromBottom', 'fromTop']) {
        assert(data[name].range > 100 && Math.abs(data[name].targetTop - expected.scrollInset) <= 2,
            `${name}: a Timeline jump reaches its turn in a transcript that Grok keeps pinned to the bottom: ${JSON.stringify(data[name])}`);
    }
    console.log('Grok Timeline jumps reach their turn from the bottom and from the top');
};
