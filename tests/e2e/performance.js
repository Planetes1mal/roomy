(function () {
    'use strict';

    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    const { pathToFileURL } = require('url');
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-performance-'));
    const samples = Number(process.argv[3] || 5);
    const output = path.resolve(process.argv[2] || path.join(temporary, 'results.json'));
    const { read, script, withChrome } = require('./browser.js');
    const SAMPLES_PER_CHROME = 5;

    const turn = index => `<article><user-query><user-query-content>Question ${index}</user-query-content></user-query>
        <model-response><response-container><div class="response-container-content"><message-content>
        <div class="markdown"><p>Example ${index}. ${'A synthetic sentence for comparable reading layout. '.repeat(8)}</p>
        <pre><code>${'const example = syntheticValue; '.repeat(12)}</code></pre>
        <table><tbody><tr><td>Input ${index}</td><td>Output ${index}</td><td>Explanation</td></tr></tbody></table>
        </div></message-content></div></response-container></model-response></article>`;

    function fixture(count, enabled) {
        return `<!doctype html><html><head><meta charset="utf-8"><style>
            body{margin:0;font:17px/1.5 Arial,sans-serif}.chat-container{width:1400px;margin:auto}
            .conversation-container{max-width:1000px;margin:auto}article{margin-bottom:24px}
            user-query,user-query-content,model-response,response-container,message-content,input-container,input-area-v2{display:block}
            input-area-v2{height:60px}p{margin:8px 0}pre{overflow:auto}table{border-collapse:collapse}td{padding:4px 16px}
            single-image{display:block}.image-button img{display:block;width:240px;height:100px;margin:auto}
            .hero-caption-row{box-sizing:border-box;width:100%}.caption{display:inline-block}
        </style>${enabled ? `<style>${read('dist/content/gemini.css')}</style>` : ''}</head><body>
        <div class="chat-container"><div class="conversation-container" id="conversation">
        ${Array.from({ length: count }, (_, index) => turn(index)).join('')}
        <model-response><single-image><div class="image-button"><img alt="Synthetic image" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='100'/%3E"></div>
        <div class="hero-caption-row"><span class="caption">Synthetic caption</span></div></single-image></model-response>
        </div><input-container><input-area-v2>Input</input-area-v2></input-container></div>
        ${script(`
            window.__counts={storageReads:0,observerCallbacks:0};
            const NativeObserver=window.MutationObserver;
            window.MutationObserver=class extends NativeObserver {
                constructor(callback){super((...args)=>{window.__counts.observerCallbacks++;callback(...args);});}
            };
            window.__settings={chatWidthSetting:{value:1000,unit:'px'},codeWrap:false,userFullWidth:false};
            window.chrome={runtime:{id:'synthetic-baseline',onMessage:{addListener(){}}},
                storage:{sync:{get(keys,callback){window.__counts.storageReads++;queueMicrotask(()=>callback(window.__settings));}},
                onChanged:{addListener(){}}}};
            window.__frames=async count=>{for(let i=0;i<count;i++)await new Promise(requestAnimationFrame);};
        `)}${enabled ? script(read('dist/content/gemini.js')) : ''}
        ${script(`
            addEventListener('load',async()=>{await window.__frames(2);window.__firstSettledMs=performance.now();window.__ready=true;});
            window.__append=async()=>{
                document.getElementById('conversation').insertAdjacentHTML('beforeend',${JSON.stringify(Array.from({ length: 20 }, (_, index) => turn(1000 + index)).join(''))});
                await window.__frames(2);
            };
            window.__drag=async()=>{
                const chat=document.querySelector('.chat-container');chat.classList.add('xap-drag-in-progress');
                document.dispatchEvent(new Event('dragenter',{bubbles:true}));
                await window.__frames(30);
                chat.classList.remove('xap-drag-in-progress');document.dispatchEvent(new Event('drop',{bubbles:true}));
                await new Promise(resolve=>setTimeout(resolve,250));await window.__frames(2);
            };
        `)}</body></html>`;
    }

    async function metrics(send, sessionId) {
        const result = await send('Performance.getMetrics', {}, sessionId);
        return Object.fromEntries(result.metrics.map(metric => [metric.name, metric.value]));
    }
    function delta(before, after) {
        return Object.fromEntries(['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration']
            .map(key => [key + 'Ms', Number(((after[key] - (before[key] || 0)) * 1000).toFixed(3))]));
    }

    async function measure({ open, send }, count, enabled, sample) {
        const file = path.join(temporary, `${count}-${enabled}.html`);
        fs.writeFileSync(file, fixture(count, enabled));
        const page = await open('about:blank', { width: 1600, height: 1000 });
        await send('Performance.enable', {}, page.sessionId);
        await send('Page.navigate', { url: pathToFileURL(file).href }, page.sessionId);
        await page.ready('window.__ready', 'the fixture settles');
        const ready = await metrics(send, page.sessionId);
        const initial = await page.evaluate('({settledMs:window.__firstSettledMs,counts:{...window.__counts},nodes:document.querySelectorAll("*").length})');
        await page.evaluate('window.__append()');
        const appended = await metrics(send, page.sessionId);
        const appendCounts = await page.evaluate('({...window.__counts})');
        await page.evaluate('window.__drag()');
        const dragged = await metrics(send, page.sessionId);
        const dragCounts = await page.evaluate('({...window.__counts})');
        await page.close();
        return { count, enabled, sample: sample + 1,
            initial: { ...delta({}, ready), ...initial, heapMiB: Number((ready.JSHeapUsedSize / 1048576).toFixed(2)) },
            append: { ...delta(ready, appended), storageReads: appendCounts.storageReads - initial.counts.storageReads,
                observerCallbacks: appendCounts.observerCallbacks - initial.counts.observerCallbacks },
            drag: { ...delta(appended, dragged), storageReads: dragCounts.storageReads - appendCounts.storageReads,
                observerCallbacks: dragCounts.observerCallbacks - appendCounts.observerCallbacks } };
    }

    (async () => {
        const results = { browser: null, node: process.version,
            platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0].model, samples,
            conditions: '1600x1000; 100/500 turns; +20 turns in one batch; drag class active for 30 animation frames; no network or extension installation',
            rows: [] };
        try {
            for (const count of [100, 500]) {
                for (let first = 0; first < samples; first += SAMPLES_PER_CHROME) {
                    await withChrome({ args: ['--disable-extensions'] }, async chrome => {
                        results.browser ??= await chrome.send('Browser.getVersion');
                        for (let sample = first - 1; sample < Math.min(samples, first + SAMPLES_PER_CHROME); sample++) {
                            for (const enabled of sample % 2 ? [true, false] : [false, true]) {
                                const row = await measure(chrome, count, enabled, sample);
                                if (sample >= first) results.rows.push(row);
                            }
                        }
                    });
                }
            }
            fs.mkdirSync(path.dirname(output), { recursive: true });
            fs.writeFileSync(output, JSON.stringify(results, null, 2));
            console.log(`Saved ${results.rows.length} measured pages to ${output}`);
        } finally {
            if (process.argv[2]) fs.rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
        }
    })().catch(error => { console.error(error.stack); process.exitCode = 1; });
})();
