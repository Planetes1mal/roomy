const assert = require('node:assert/strict');
const path = require('node:path');
const { measurePage, pageSetup, read, script, testFolder, withPages } = require('./browser.js');
const registry = require('../../src/shared/sites.ts');

function page(site, reverse = false) {
    let html;
    if (site === 'gemini') {
        html = '<!doctype html><html><head></head><body><chat-window><infinite-scroller class="chat-history" data-scroll>' +
            '<div class="conversation-container"><model-response><message-content><div class="markdown" data-answer></div>' +
            '</message-content></model-response></div></infinite-scroller></chat-window></body></html>';
    } else if (site === 'chatgpt') {
        html = '<!doctype html><html><head></head><body><main><div data-app-action-timeline-scroll data-scroll>' +
            '<div data-thread-user-message-navigation-content class="max-w-(--thread-body-max-width)">' +
            '<section data-turn="assistant"><div data-markdown-text-style="assistant-message" data-answer><p>Seed</p></div>' +
            '</section></div></div></main></body></html>';
    } else {
        html = read('tests/e2e/fixtures/' + site + '/page.html');
    }
    const store = site === 'gemini' ? { messageFontSize: 200, messageCompactness: 100 }
        : { [registry.getStorageKeys(site).reading]: { messageFontSize: 200, messageCompactness: 100 } };
    const extension = registry.getContentScript(registry.get(site));
    const styles = extension.css.map(file => '<style>' + read('dist/' + file) + '</style>').join('');
    const layout = '<style>body{margin:0}chat-window,model-response,message-content{display:block}' +
        '[data-scroll]{display:flex;flex-direction:' + (reverse ? 'column-reverse' : 'column') +
        ';height:80vh;overflow:auto}[data-scroll]>div{flex:none;width:min(900px,100%)}' +
        '[data-answer] p,[data-probe="markdown"] p{font:16px/24px sans-serif;margin:8px 0}</style>';
    const sources = extension.js.map(file => script(read('dist/' + file))).join('');
    const run = 'window.addEventListener("load",()=>(' + scenario.toString() + ')(' + reverse + '));';
    return html.replace('</head>', () => layout + styles + '</head>')
        .replace('</body>', () => pageSetup(store) + sources + script(run) + '</body>');
}

async function scenario(reverse) {
    const scroller = document.querySelector('[data-scroll],[data-probe="scroll"]');
    const answer = document.querySelector('[data-answer],[data-probe="markdown"]');
    const wait = () => new Promise(resolve => setTimeout(resolve, 40));
    const paragraph = () => {
        const p = document.createElement('p');
        p.textContent = 'A synthetic sentence for testing reading position. '.repeat(6);
        return p;
    };
    answer.append(...Array.from({ length: 160 }, paragraph));
    const slot = document.createElement('div');
    slot.style.cssText = 'height:240px;overflow:hidden';
    answer.append(slot);
    await wait();
    const oldParagraphs = [...scroller.querySelectorAll('p')];
    const rows = [];
    for (const [anchor, behavior] of [['none', 'auto'], ['auto', 'auto'], ['none', 'smooth']]) {
        scroller.style.overflowAnchor = anchor;
        scroller.style.scrollBehavior = behavior;
        for (const fraction of [0.8, 1]) {
            const distance = (scroller.scrollHeight - scroller.clientHeight) * fraction;
            scroller.scrollTo({ top: reverse ? -distance : distance, behavior: 'instant' });
            await wait();
            const viewport = scroller.getBoundingClientRect();
            const readingAnchor = oldParagraphs.find(node => {
                const rect = node.getBoundingClientRect();
                const top = Math.max(rect.top, viewport.top);
                const bottom = Math.min(rect.bottom, viewport.bottom);
                return top < bottom && node.contains(document.elementFromPoint(
                    rect.left + rect.width / 2, (top + bottom) / 2));
            });
            if (!readingAnchor) throw new Error('No previously rendered paragraph is visible at offset ' + scroller.scrollTop);
            const anchorY = () => {
                if (!scroller.contains(readingAnchor)) throw new Error('The visible paragraph was removed');
                return readingAnchor.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
            };
            const before = scroller.scrollTop;
            const yBefore = anchorY();
            const p = paragraph();
            slot.replaceChildren(p);
            await new Promise(resolve => setTimeout(resolve, 0));
            const after = scroller.scrollTop;
            const yAfter = anchorY();
            await wait();
            rows.push({ anchor, behavior, fraction, before, delta: after - before, settled: scroller.scrollTop - before,
                anchorDelta: yAfter - yBefore, anchorSettled: anchorY() - yBefore,
                font: parseFloat(getComputedStyle(p).fontSize) });
        }
    }
    report({ rows });
}

async function main(load) {
    const dir = testFolder('reading-scroll');
    for (const name of ['gemini', 'chatgpt', 'chatgpt-reverse', 'claude', 'deepseek', 'grok']) {
        const reverse = name === 'chatgpt-reverse';
        const data = await measurePage(load, path.join(dir, name + '.html'), page(reverse ? 'chatgpt' : name, reverse), 2560, 1440);
        for (const row of data.rows) {
            const context = name + ' ' + JSON.stringify(row);
            assert.ok((reverse ? -row.before : row.before) > 1500, context);
            assert.equal(row.font, 32, context);
            assert.ok(Math.abs(row.delta) <= 1 && Math.abs(row.settled) <= 1, context);
            assert.ok(Math.abs(row.anchorDelta) <= 1 && Math.abs(row.anchorSettled) <= 1, context);
        }
        console.log(name + ': ' + data.rows.length + ' scroll positions passed');
    }
}

withPages({}, main).catch(error => { console.error(error); process.exitCode = 1; });
