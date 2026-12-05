import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export type Bundle = { js: string; css: string };

const script = (source: string) => `<script>${source.replace(/<\/script/gi, '<\\/script')}</script>`;

const fakeChrome = (settings: Record<string, unknown>) => script(`
    window.__store = ${JSON.stringify(settings)};
    window.__changes = [];
    window.chrome = {
        runtime: { id: 'spike', onMessage: { addListener(fn) { window.__deliver = fn; } } },
        i18n: { getMessage: () => '' },
        storage: { sync: { get(keys, callback) { queueMicrotask(() => callback({ ...window.__store })); } },
            onChanged: { addListener(fn) { window.__changes.push(fn); } } }
    };
    window.__save = (key, value) => {
        window.__store[key] = value;
        for (const fn of window.__changes) fn({ [key]: { newValue: value } }, 'sync');
    };
    window.__send = message => window.__deliver(message, {}, () => {});
`);

const turn = (index: number) => `<article><user-query><user-query-content>Question ${index}</user-query-content></user-query>
    <model-response><response-container><div class="response-container-content"><message-content>
    <div class="markdown"><p>Example ${index}. ${'A synthetic sentence for comparable reading layout. '.repeat(8)}</p>
    <pre><code>${'const example = syntheticValue; '.repeat(12)}</code></pre>
    <table><tbody><tr><td>Input ${index}</td><td>Output ${index}</td><td>Explanation</td></tr></tbody></table>
    </div></message-content></div></response-container></model-response></article>`;

export function chatPage(bundle: Bundle, count: number): string {
    return `<!doctype html><html><head><meta charset="utf-8"><style>
        body{margin:0;font:17px/1.5 Arial,sans-serif}.chat-container{width:1400px;margin:auto}
        .conversation-container{max-width:1000px;margin:auto}article{margin-bottom:24px}
        user-query,user-query-content,model-response,response-container,message-content,input-container,input-area-v2{display:block}
        input-area-v2{height:60px}p{margin:8px 0}pre{overflow:auto}table{border-collapse:collapse}td{padding:4px 16px}
        single-image{display:block}.image-button img{display:block;width:240px;height:100px;margin:auto}
        .hero-caption-row{box-sizing:border-box;width:100%}.caption{display:inline-block}
        </style><style>${bundle.css}</style></head><body>
        <div class="chat-container"><div class="conversation-container" id="conversation">
        ${Array.from({ length: count }, (_, index) => turn(index)).join('')}
        <model-response><single-image><div class="image-button"><img alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='100'/%3E"></div>
        <div class="hero-caption-row"><span class="caption">Synthetic caption</span></div></single-image></model-response>
        </div><input-container><input-area-v2>Input<div class="upload-card">Attachment</div></input-area-v2></input-container></div>
        ${fakeChrome({ chatWidthSetting: { value: 1000, unit: 'px' }, codeWrap: false, userFullWidth: false })}
        ${script(bundle.js)}
        ${script(`addEventListener('load', () => setTimeout(() => { window.__ready = true; }, 300));`)}
        </body></html>`;
}

const railTurn = (index: number) => `<div class="conversation-container" id="c${index}"><user-query><span class="user-query-container">
    <user-query-content><div class="user-query-container"><span class="user-query-bubble-with-background">
    <p class="query-text-line">Gemini question ${index}</p></span></div></user-query-content></span></user-query>
    <model-response><div class="markdown"><p>${'Answer text. '.repeat(200)}</p></div></model-response></div>`;

export function railPage(bundle: Bundle, settings: Record<string, unknown>, chatWidth: string): string {
    return `<!doctype html><html><head><meta charset="utf-8"><style>
        body { margin:0; font:16px/26px sans-serif; }
        chat-window, user-query, user-query-content, model-response, infinite-scroller, input-container, input-area-v2 { display:block; }
        chat-window { height:700px; display:flex; flex-direction:column; width:${chatWidth}; }
        .chat-container { display:flex; flex-direction:column; width:100%; flex:1; min-height:0; }
        infinite-scroller.chat-history { overflow-y:scroll; flex:1; }
        .conversation-container { max-width:760px; margin:auto; }
        </style><style>${bundle.css}</style></head><body>
        <chat-window><div class="chat-container"><infinite-scroller class="chat-history">
            ${railTurn(1)}${railTurn(2)}${railTurn(3)}
        </infinite-scroller><input-container><div class="input-area-container"><input-area-v2>Composer</input-area-v2></div></input-container></div></chat-window>
        ${fakeChrome(settings)}
        ${script(bundle.js)}
        ${script(`addEventListener('load', () => setTimeout(() => { window.__ready = true; }, 300));`)}
        </body></html>`;
}

export function writePage(directory: string, name: string, html: string): string {
    mkdirSync(directory, { recursive: true });
    const file = join(directory, name);
    writeFileSync(file, html);
    return file;
}

export const COUNTER = `(() => {
    const counts = { records: 0, style: 0, class: 0, otherAttributes: 0, childList: 0, characterData: 0, animationFrames: 0, targets: {} };
    const take = records => {
        for (const record of records) {
            counts.records++;
            if (record.type === 'attributes') {
                if (record.attributeName === 'style') counts.style++;
                else if (record.attributeName === 'class') counts.class++;
                else counts.otherAttributes++;
            } else if (record.type === 'childList') counts.childList++;
            else counts.characterData++;
            const node = record.target;
            const key = (node.nodeName || '?') + (node.className && typeof node.className === 'string' ? '.' + node.className.split(' ')[0] : '') + ':' + (record.attributeName || record.type);
            counts.targets[key] = (counts.targets[key] || 0) + 1;
        }
    };
    const observer = new MutationObserver(take);
    observer.observe(document, { subtree: true, attributes: true, childList: true, characterData: true });
    const frame = window.requestAnimationFrame;
    window.requestAnimationFrame = callback => { counts.animationFrames++; return frame.call(window, callback); };
    window.__stopCounting = () => {
        take(observer.takeRecords());
        observer.disconnect();
        window.requestAnimationFrame = frame;
        return counts;
    };
    return true;
})()`;
