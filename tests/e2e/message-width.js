require('./browser.js').withPages({}, async function (load) {
    'use strict';

    const assert = require('assert');
    const path = require('path');
    const { measurePage, pageSetup, read, script, testFolder } = require('./browser.js');
    const temp = testFolder('message-width');
    const loadGemini = settings => pageSetup(settings) + script(read('dist/content/gemini.js'));
    const cases = ['baseline', 'response-content', 'anonymous', 'message-content', 'markdown',
        'tag-only', 'limited-parent', 'padded-body'];
    const fixture = name => {
        const limit = node => name === node ? 'style="max-width:760px"' : '';
        const tag = name === 'tag-only' ? 'conversation-container' : 'div';
        return `<section data-case="${name}" style="width:${name === 'limited-parent' ? 900 : 1800}px">
            <${tag} ${tag === 'div' ? 'class="conversation-container"' : ''}
                ${name === 'baseline' ? 'style="max-width:755px !important;color:rgb(1, 2, 3)"' : ''}>
                <user-query><div class="user-query-container"><user-query-content>
                    <div class="user-query-bubble-with-background">A short question</div>
                </user-query-content></div></user-query>
                <model-response><div><response-container><div class="response-container">
                <div class="presented-response-container"><div class="response-container-content">
                <div class="response-content" ${limit('response-content')}>
                <structured-content-container class="model-response-text"><div class="container">
                <div ${limit('anonymous')}><message-content class="message-content" ${limit('message-content')}>
                <div class="markdown markdown-main-panel" ${name === 'padded-body' ? 'style="padding:0 16px"' : limit('markdown')}>
                    <p data-text>Ordinary response text</p>
                    <img data-image width="2400" height="1" alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='2400' height='1'/%3E">
                    <pre><code>${'long_code_without_spaces_'.repeat(150)}</code></pre>
                    <table-block><div class="table-block"><div class="table-content">
                        <table><tbody><tr><td>${'wide_table_cell_'.repeat(250)}</td></tr></tbody></table>
                    </div></div></table-block>
                    <div class="cdk-overlay-pane protected"><div role="dialog" class="protected">
                        <message-content class="overlay-body"><div class="markdown overlay-body">Nested dialog</div></message-content>
                    </div></div><div class="mat-menu-panel protected">
                        <div><div class="message-content overlay-body">Nested menu</div></div>
                    </div>
                </div></message-content></div></div></structured-content-container>
                </div></div></div></div></response-container></div></model-response>
            </${tag}>
            <input-container><button data-sources>Sources</button><input-area-v2>Composer
                <div class="upload-card" style="max-width:321px !important;width:500px">Attachment</div></input-area-v2>
            </input-container></section>`;
    };
    const generatedFixture = `<div class="conversation-container" data-generated>
        <model-response><response-container><message-content><div class="markdown">
            <div class="attachment-container generated-images"><response-element>
                <generated-image><single-image class="generated-image large luminous-layout">
                    <div class="image-container"><div class="overlay-container"><button class="image-button">
                        <img width="1024" height="572" alt=""
                            src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1024' height='572'/%3E">
                    </button><div class="generated-image-controls"><button></button><button></button><button></button></div></div></div>
                </single-image></generated-image>
            </response-element></div>
            <div class="attachment-container"><response-element><pre><code>${'x'.repeat(300)}</code></pre></response-element></div>
            <table-block><div class="table-content"><table><tr><td></td></tr></table></div></table-block>
        </div></message-content></response-container></model-response>
    </div>`;
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>
        body { margin:0; }
        section { margin:auto; }
        conversation-container, user-query, user-query-content, model-response, response-container,
        structured-content-container, message-content, input-container, input-area-v2, table-block { display:block; }
        .conversation-container, conversation-container { max-width:760px; margin:auto; }
        .user-query-bubble-with-background { width:280px; max-width:280px; }
        .protected { width:600px; max-width:300px; }
        .overlay-body { width:600px; max-width:120px; }
        [data-sources] { width:280px; max-width:140px; }
        img { display:block; max-width:100%; }
        pre { margin:0; }
        table { min-width:3000px; }
        [data-generated] .attachment-container, [data-generated] generated-image { max-width:708px; }
        [data-generated] .generated-images { margin-inline:auto; }
        [data-generated] response-element { max-width:740px; }
        [data-generated] generated-image { display:block; }
        [data-generated] .image-button { display:block; width:100%; padding:0; border:0; }
        [data-generated] img { width:100%; height:auto; }
        [data-generated] .overlay-container { position:relative; }
        [data-generated] .generated-image-controls { position:absolute; top:12px; right:12px; display:flex; gap:8px; }
        [data-generated] .generated-image-controls button { width:36px; height:36px; padding:0; border:0; }
        [data-components] [data-capped] { display:block; max-width:240px; }
        [data-components] :is(message-actions, .response-container-header, thinking-overlay) { margin-inline:12px; }
        [data-components] thinking-overlay[data-capped] { display:flex; }
        [data-components] thinking-dots-animation { display:block; width:100%; }
        [data-components] :is(spark-thinking-steps, remy-goal-status-footer) { margin-inline:auto; }
        [data-components] spark-thinking-steps[data-capped] { display:flex; }
        [data-components] .horizontal-scroll-wrapper { margin-inline:-30px; padding-inline:10px; }
        [data-components] ::-webkit-scrollbar-track { margin-inline:20px; }
        [data-components] .horizontal-scroll-wrapper:has(> table) { margin-inline:0; padding-inline:max(12px, calc(50% - 132px)); box-sizing:border-box; overflow-x:auto; }
        [data-components] :is(.horizontal-scroll-wrapper, .table-content) > table { width:max-content; min-width:min(264px, 100%); max-width:max(100%, 264px); margin-inline:auto; }
        immersive-panel, deep-research-immersive-panel { display:block; width:1100px; }
        [data-panel] :is(response-container, .response-container, .presented-response-container, message-content, .markdown) { display:block; max-width:1010px; margin:0; }
        [data-panel] p { max-width:994px; }
        [data-components] [data-control] { box-sizing:border-box; width:120px; max-width:60px; }
        [data-components] p { font-size:20px; line-height:32px; margin:16px 0 8px; }
        .hero-caption-row .caption { margin-left:24px; }
    </style><style>${read('dist/content/gemini.css')}</style></head><body>
        ${cases.map(fixture).join('')}
        <div class="conversation-container" data-components>
            <user-query><div class="user-query-bubble-container"><p data-capped>Question</p></div></user-query>
            <model-response>
                <div class="response-container-header" data-capped>Answer</div>
                <thinking-overlay data-capped><thinking-dots-animation>...</thinking-dots-animation></thinking-overlay>
                <response-element data-capped><div class="markdown">
                    <p data-capped>First</p><p data-reading>Second</p>
                    ${['img','video','svg','canvas','iframe','button','input','select','textarea'].map(tag =>
                        ['img','input'].includes(tag) ? `<${tag} data-control>` : `<${tag} data-control></${tag}>`).join('')}
                    <div class="horizontal-scroll-wrapper"><table data-compact><tr><td>A</td><td>B</td></tr></table></div>
                    <div class="horizontal-scroll-wrapper"><div class="table-block-component"><response-element><table-block>
                        <div class="table-block"><div class="table-content-wrapper"><div class="table-content">
                            <table data-compact><tr><td>A</td><td>B</td></tr></table>
                        </div></div></div>
                    </table-block></response-element></div></div>
                </div></response-element>
                <div class="horizontal-scroll-wrapper"><table-block><div class="table-content"></div></table-block></div>
                <div><div class="response-container-content has-thoughts">
                    <div class="response-content"><spark-thinking-steps data-capped><div class="spark-thinking-container">Thinking</div></spark-thinking-steps></div>
                    <remy-goal-status-footer data-capped><div class="status-container">Done</div></remy-goal-status-footer>
                </div></div>
                <message-actions data-capped>Copy</message-actions>
            </model-response>
            <pending-request><thinking-dots-animation data-capped>...</thinking-dots-animation></pending-request>
        </div>
        <div class="conversation-container" data-captions style="width:100%;margin:auto">
            <model-response><single-image style="display:block"><div class="image-button">
                <img width="240" height="1" alt="" style="display:block;margin:auto"
                    src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='1'/%3E">
            </div><div class="hero-caption-row" style="width:100%;box-sizing:border-box;padding-left:13px !important">
                <span class="caption">Image caption</span>
            </div></single-image></model-response>
        </div>
        <div class="cdk-overlay-pane protected"><div role="dialog" class="protected">
            <message-content class="overlay-body"><div class="markdown overlay-body">Drive picker</div></message-content>
        </div></div>
        <div class="mat-menu-panel protected">Page menu</div>
        <immersive-panel data-panel><deep-research-immersive-panel><response-container><div class="response-container">
            <div class="presented-response-container"><message-content class="message-content"><div class="markdown markdown-main-panel">
                <p data-panel-text>Report</p>
            </div></message-content></div>
        </div></response-container></deep-research-immersive-panel></immersive-panel>
        ${loadGemini({ chatWidthSetting:{value:700,unit:'px'}, userFullWidth:false, codeWrap:false })}
        ${script(`
            window.addEventListener('load', async () => {
                const width = node => node.getBoundingClientRect().width;
                const send = message => window.deliver(message, {}, () => {});
                const rows = [];
                const take = (setting, fullWidth, wrap) => {
                    for (const section of document.querySelectorAll('[data-case]')) {
                        const get = selector => section.querySelector(selector);
                        const table = get('.table-content');
                        const code = get('pre');
                        rows.push({name:section.dataset.case, setting, fullWidth, wrap,
                            viewport:innerWidth, parent:width(section), response:width(get('[data-text]')),
                            body:width(get('.markdown')),
                            user:width(get('user-query')), bubble:width(get('.user-query-bubble-with-background')),
                            input:width(get('input-area-v2')), outerInput:width(get('input-container')),
                            sources:width(get('[data-sources]')), image:width(get('img')),
                            table:width(table), tableScroll:table.scrollWidth, tableOverflow:getComputedStyle(table).overflowX,
                            code:width(code), codeScroll:code.scrollWidth, codeWhiteSpace:getComputedStyle(code).whiteSpace,
                            protected:[...section.querySelectorAll('.protected')].map(width),
                            overlayContent:[...section.querySelectorAll('.overlay-body')].map(width)
                        });
                    }
                };
                for (const setting of [{value:700,unit:'px'}, {value:1600,unit:'px'},
                    {value:50,unit:'percent'}, {value:100,unit:'percent'}]) {
                    window.store.chatWidthSetting = setting;
                    send({action:'updateWidthSetting',setting});
                    for (const enabled of [false,true]) {
                        window.store.userFullWidth = enabled;
                        window.store.codeWrap = enabled;
                        send({action:'previewSettings',values:{userFullWidth:enabled}});
                        send({action:'previewSettings',values:{codeWrap:enabled}});
                        take(setting, enabled, enabled);
                    }
                }
                const late = document.createElement('div');
                late.innerHTML = ${JSON.stringify(fixture('tag-only'))};
                const lateSection = late.firstElementChild;
                lateSection.dataset.case = 'late-tag-wrapper';
                lateSection.querySelector('.response-content').style.maxWidth = '760px';
                document.body.appendChild(lateSection);
                await new Promise(resolve => setTimeout(resolve, 0));
                take(window.store.chatWidthSetting, true, true);
                const pageProtected = [...document.querySelectorAll('body > .protected, body > .protected .protected')].map(width);
                const pageOverlayContent = [...document.querySelectorAll('body > .protected .overlay-body')].map(width);
                const captions = [];
                const host = document.querySelector('[data-captions]');
                const measure = (value, via) => captions.push({value,via,width:width(host),
                    image:host.querySelector('img').getBoundingClientRect().left,
                    caption:host.querySelector('.caption').getBoundingClientRect().left});
                for (const value of [1000, 1400]) {
                    const setting = {value,unit:'px'};
                    send({action:'previewSettings',values:{chatWidthSetting:setting}});
                    measure(value, 'preview');
                    send({action:'updateWidthSetting',setting});
                    measure(value, 'message');
                    window.deliverStorage({chatWidthSetting:{newValue:setting}},'sync');
                    measure(value, 'duplicate-storage');
                }
                window.deliverStorage({chatWidthSetting:{newValue:{value:1200,unit:'px'}}},'sync');
                measure(1200, 'storage-only');
                const baseline = document.querySelector('[data-case="baseline"]');
                const conversation = baseline.querySelector('.conversation-container');
                const drop = baseline.querySelector('.upload-card');
                const captionRow = host.querySelector('.hero-caption-row');
                const components = document.querySelector('[data-components]');
                const get = selector => components.querySelector(selector);
                const bounds = node => {
                    const {left, right} = node.getBoundingClientRect();
                    return [left, right];
                };
                const layout = {
                    column:bounds(components),
                    children:[...components.querySelectorAll('[data-capped], .horizontal-scroll-wrapper, table-block')].map(bounds),
                    controls:[...components.querySelectorAll('[data-control]')].map(el => getComputedStyle(el).maxWidth),
                    dots:width(get('thinking-overlay > thinking-dots-animation')),
                    compact:[...components.querySelectorAll('.markdown > .horizontal-scroll-wrapper, [data-compact]')].map(bounds),
                    scrollbar:getComputedStyle(get('.table-content'), '::-webkit-scrollbar-track').marginInline,
                    bubbleAlign:getComputedStyle(get('.user-query-bubble-container')).alignItems
                };
                const readingStyle = () => {
                    const s = getComputedStyle(get('[data-reading]'));
                    return [s.fontSize, s.lineHeight, s.marginTop, s.marginBottom].map(parseFloat);
                };
                const reading = {native:readingStyle()};
                send({action:'previewSettings',values:{messageCompactness:50,messageFontSize:125}});
                reading.compact = readingStyle();
                for (const space of [8, 0]) {
                    send({action:'previewSettings',values:{messageSpacingCustom:true, messageLineHeight:1.5,
                        messageParagraphSpacing:space, messageFontSize:125}});
                    reading['spacing' + space] = readingStyle();
                }
                const panel = document.querySelector('[data-panel]');
                const panelBoxes = () => ['response-container', '.presented-response-container', '[data-panel-text]']
                    .map(selector => bounds(panel.querySelector(selector)));
                const panelReport = {open:panelBoxes()};
                panel.querySelector('message-content').id = 'extended-response-message-content';
                send({action:'updateWidthSetting',setting:{value:1200,unit:'px'}});
                panelReport.chat = width(document.querySelector('[data-case="markdown"] .markdown'));
                send({action:'previewSettings',values:{widthEnabled:false}});
                panelReport.native = panelBoxes();
                const paused = {
                    conversation:width(conversation), max:conversation.style.getPropertyValue('max-width'),
                    priority:conversation.style.getPropertyPriority('max-width'), color:conversation.style.color,
                    drop:drop.style.getPropertyValue('max-width'), dropPriority:drop.style.getPropertyPriority('max-width'),
                    captionPadding:captionRow.style.getPropertyValue('padding-left'),
                    captionPriority:captionRow.style.getPropertyPriority('padding-left'),
                    overflowX:getComputedStyle(document.documentElement).overflowX,
                    bubble:width(baseline.querySelector('.user-query-bubble-with-background')),
                    codeWrap:document.documentElement.hasAttribute('data-wgx-code-wrap'),
                    density:document.documentElement.matches('[data-wgx-reading~="space"], [data-wgx-reading~="custom"]'),
                    font:document.documentElement.matches('[data-wgx-reading~="font"]')
                };
                send({action:'updateWidthSetting',enabled:true,setting:{value:900,unit:'px'}});
                const resumed = {conversation:width(conversation),
                    bubble:width(baseline.querySelector('.user-query-bubble-with-background'))};
                const widths = () => [width(conversation), width(baseline.querySelector('input-area-v2')), width(drop)];
                const drag = {before:widths()};
                const pane = document.createElement('div');
                pane.className = 'chat-container';
                baseline.before(pane);
                pane.append(baseline);
                pane.classList.add('xap-drag-in-progress');
                pane.dispatchEvent(new Event('dragenter', {bubbles:true}));
                await new Promise(resolve => setTimeout(resolve, 100));
                drag.during = widths();
                pane.classList.remove('xap-drag-in-progress');
                pane.dispatchEvent(new Event('drop', {bubbles:true}));
                await new Promise(resolve => setTimeout(resolve, 300));
                drag.after = widths();
                pane.replaceWith(baseline);
                conversation.style.setProperty('max-width','810px','important');
                send({action:'previewSettings',values:{widthEnabled:false}});
                const siteOwned = conversation.style.getPropertyValue('max-width');
                send({action:'previewSettings',values:{codeWrap:false}});
                const imageHost = document.createElement('section');
                imageHost.innerHTML = ${JSON.stringify(generatedFixture)};
                document.body.appendChild(imageHost);
                const generated = [];
                const measureImage = setting => {
                    const image = imageHost.querySelector('img');
                    const code = imageHost.querySelector('pre');
                    const table = imageHost.querySelector('.table-content');
                    generated.push({setting, viewport:innerWidth, available:width(imageHost),
                        image:width(image), height:image.getBoundingClientRect().height,
                        imageLeft:image.getBoundingClientRect().left,
                        bodyLeft:imageHost.querySelector('.markdown').getBoundingClientRect().left,
                        controls:[...imageHost.querySelectorAll('.generated-image-controls button')].map(button => {
                            const r=button.getBoundingClientRect();
                            const imageRect=image.getBoundingClientRect();
                            return [r.left-imageRect.left,r.top-imageRect.top,r.width,r.height];
                        }),
                        attachment:width(imageHost.querySelector('.generated-images')),
                        component:width(imageHost.querySelector('generated-image')),
                        body:width(imageHost.querySelector('.markdown')), code:width(code),
                        codeScroll:code.scrollWidth, table:width(table), tableScroll:table.scrollWidth});
                };
                await imageHost.querySelector('img').decode();
                measureImage('native');
                for (const setting of [{value:1000,unit:'px'}, {value:2000,unit:'px'}, {value:90,unit:'percent'}]) {
                    send({action:'updateWidthSetting',enabled:true,setting});
                    measureImage(setting);
                }
                send({action:'previewSettings',values:{widthEnabled:false}});
                measureImage('paused');
                report({rows,pageProtected,pageOverlayContent,captions,layout,reading,panel:panelReport,paused,resumed,drag,siteOwned,generated});
            });
        `)}</body></html>`;
    const {insets, rtlInsets, ...startupSizes} = await measurePage(load, path.join(temp, 'startup.html'), `<!doctype html><style>
        input-container, input-area-v2, share-viewer, share-turn-viewer { display:block; }
        input-container { position:relative; }
        .input-area-container { position:absolute; inset-inline:28px; }
        input-area-v2, .input-area-container, .share-turn-viewer { max-width:660px; }
        p { font-size:20px; }
    </style><style>${read('dist/content/gemini.css')}</style><body>
        <input-container></input-container><share-viewer></share-viewer>
        ${loadGemini({ chatWidthSetting:{value:1200,unit:'px'}, messageFontSize:140 })}
        <model-response><div class="markdown"><p>First reply</p></div></model-response>
        ${script(`
            window.addEventListener('load', async () => {
                const waitForWidth = active => new Promise(resolve => {
                    const root = document.documentElement;
                    const observer = new MutationObserver(check);
                    function check() {
                        if (root.classList.contains('wider-width-active') !== active) return;
                        observer.disconnect();
                        resolve();
                    }
                    observer.observe(root, { attributes:true, attributeFilter:['class'] });
                    check();
                });
                const measure = async (selector, markup) => {
                    const host = document.querySelector(selector);
                    host.innerHTML = markup;
                    await waitForWidth(true);
                    const width = host.querySelector('input-area-v2, .share-turn-viewer').getBoundingClientRect().width;
                    host.replaceChildren();
                    await waitForWidth(false);
                    return width;
                };
                const input = '<input-area-v2>Composer</input-area-v2>';
                const wrapped = '<div class="input-area-container">' + input + '</div>';
                const result = {
                    font: parseFloat(getComputedStyle(document.querySelector('p')).fontSize),
                    composer: await measure('input-container', input),
                    wrapped: await measure('input-container', wrapped),
                    shared: await measure('share-viewer', '<share-turn-viewer><div class="share-turn-viewer">Shared reply</div></share-turn-viewer>')
                };
                window.deliver({action:'updateWidthSetting',setting:{value:100,unit:'percent'}}, {}, () => {});
                const host = document.querySelector('input-container');
                host.innerHTML = wrapped;
                await waitForWidth(true);
                const container = host.getBoundingClientRect();
                const composer = host.querySelector('input-area-v2').getBoundingClientRect();
                result.insets = [composer.left - container.left, container.right - composer.right];
                window.deliver({action:'previewSettings',values:{userFullWidth:true}}, {}, () => {});
                document.body.insertAdjacentHTML('beforeend', ['rtl', 'ltr'].map(dir =>
                    '<div class="conversation-container" dir="' + dir + '"><user-query><div class="user-query-container"><user-query-content>' +
                    '<div class="user-query-bubble-with-background"><p dir="auto"><span>&#1513;&#1500;&#1493;&#1501;</span></p></div>' +
                    '</user-query-content></div></user-query></div>').join(''));
                result.rtlInsets = [...document.querySelectorAll('.conversation-container')].map(row =>
                    row.getBoundingClientRect().right - row.querySelector('span').getBoundingClientRect().right);
                report(result);
            });
        `)}`, 2000, 1200);
    assert.deepStrictEqual(insets, [28, 28], 'the 100% new-chat composer stays inside both Gemini insets');
    assert.deepStrictEqual(startupSizes, {font:28, composer:1200, wrapped:1200, shared:1200},
        'Gemini scales the initial reply and widens late composers and shared turns without opening the popup');
    assert.deepStrictEqual(rtlInsets, [0, 0],
        'a full-width right-to-left question starts at the right edge on a right-to-left page and on a left-to-right page');

    const picture = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='1'/%3E";
    const reply = (dir, overlay = '') => `<div class="conversation-container" dir="${dir}"><model-response>
        <thinking-overlay ${overlay}><div class="thinking-container">Thinking</div></thinking-overlay>
        <div class="attachment-container"><generated-image></generated-image></div>
        <single-image><div class="image-button"><img width="240" height="1" alt="" src="${picture}"></div>
            <div class="hero-caption-row"><span class="caption">Caption</span></div></single-image>
    </model-response></div>`;
    const {starts} = await measurePage(load, path.join(temp, 'direction.html'), `<!doctype html><style>
        model-response, generated-image, single-image { display:block; }
        thinking-overlay { display:flex; }
        .conversation-container { max-width:760px; margin:auto; }
        .attachment-container { width:708px; margin-inline:auto; }
        img { display:block; margin:auto; }
    </style><style>${read('dist/content/gemini.css')}</style><body>
        ${reply('ltr')}${reply('ltr', 'style="direction:rtl"')}${reply('rtl')}
        ${loadGemini({ chatWidthSetting:{value:1200,unit:'px'} })}
        ${script(`
            window.addEventListener('load', async () => {
                await wait();
                report({starts:qa('.conversation-container').map(column => {
                    const start = (inner, outer) => {
                        const [a, b] = [inner, outer].map(node => node.getBoundingClientRect());
                        return column.dir === 'rtl' ? b.right - a.right : a.left - b.left;
                    };
                    const get = selector => column.querySelector(selector);
                    return {thinking:start(get('.thinking-container'), column), generated:start(get('.attachment-container'), column),
                        image:start(get('img'), column), caption:start(get('.caption'), column)};
                })});
            });
        `)}`, 2000, 1200);
    assert.deepStrictEqual(starts, Array(3).fill({thinking:0, generated:0, image:480, caption:480}),
        'thinking text, generated images and captions start with the prose on left-to-right and right-to-left pages');

    const measure = (width, height) => measurePage(load, path.join(temp, 'fixture.html'), html, width, height);
    const report = await measure(2000, 1200);
    const failures = [];
    const check = (row, key, expected) => {
        if (Math.abs(row[key] - expected) > 1) {
            failures.push(`${row.name} ${row.setting.value}${row.setting.unit} full=${row.fullWidth}: ` +
                `${key}=${row[key]}, expected ${expected}`);
        }
    };
    for (const row of report.rows) {
        const requested = row.setting.unit === 'px' ? row.setting.value : row.viewport * row.setting.value / 100;
        const expected = Math.min(requested, row.parent);
        for (const key of ['body', 'user', 'input']) check(row, key, expected);
        const content = expected - (row.name === 'padded-body' ? 32 : 0);
        for (const key of ['response', 'image', 'table', 'code']) check(row, key, content);
        check(row, 'bubble', row.fullWidth ? expected : 280);
        check(row, 'outerInput', row.parent);
        check(row, 'sources', 140);
        assert.deepStrictEqual(row.protected, [300,300,300], `${row.name}: nested overlay/menu changed`);
        assert.deepStrictEqual(row.overlayContent, [120,120,120], `${row.name}: overlay content changed`);
        assert(row.tableScroll > row.table && row.tableOverflow === 'auto', `${row.name}: table lost scrolling`);
        assert.strictEqual(row.codeWhiteSpace, row.wrap ? 'pre-wrap' : 'pre');
        assert(row.wrap ? row.codeScroll <= row.code + 1 : row.codeScroll > row.code,
            `${row.name}: code wrapping/scrolling behavior changed`);
    }
    assert.deepStrictEqual(report.pageProtected, [300,300,300], 'Page overlay/menu changed');
    assert.deepStrictEqual(report.pageOverlayContent, [120,120], 'Page overlay content changed');
    const {layout, reading} = report;
    assert(layout.children.every(box => box.every((edge, i) => Math.abs(edge - layout.column[i]) <= 1)),
        `Text, actions, thinking, task status and table wrappers align with the column: ${JSON.stringify(layout)}`);
    assert(layout.compact.every(box => box.every((edge, i) => Math.abs(edge - layout.column[i]) <= 1)),
        `tables and their scroll wrappers span the widened column: ${JSON.stringify(layout.compact)}`);
    assert.deepStrictEqual(report.panel.open, report.panel.native, 'Roomy leaves the Deep Research report panel at its native layout');
    assert.strictEqual(report.panel.chat, 1200, 'an open Deep Research report keeps the chosen chat width');
    assert(layout.dots > 0 && layout.dots < 60, 'dots inside a thinking overlay keep their content width');
    assert.deepStrictEqual(layout.controls, Array(9).fill('60px'), 'media and form controls keep their native cap');
    assert.strictEqual(layout.scrollbar, '0px', 'the table scrollbar track reaches both edges');
    assert.strictEqual(layout.bubbleAlign, 'stretch', 'full-width user query wrapper stretches its contents');
    assert.deepStrictEqual(reading.native, [20, 32, 16, 8]);
    assert.deepStrictEqual(reading.compact, [25, 36.4, 9, 4.5], 'font, line height and margins follow native metrics');
    assert.deepStrictEqual(reading.spacing8, [25, 37.5, 8, 0]);
    assert.deepStrictEqual(reading.spacing0, [25, 37.5, 0, 0], 'manual paragraph spacing accepts zero');
    for (const caption of report.captions) {
        assert.strictEqual(caption.width, caption.value, `${caption.via} applies ${caption.value}px`);
        assert(Math.abs(caption.image - caption.caption) <= 1,
            `Image caption misaligned after ${caption.via} at ${caption.value}px`);
    }
    assert.deepStrictEqual(report.paused, {
        conversation:755, max:'755px', priority:'important', color:'rgb(1, 2, 3)',
        drop:'321px', dropPriority:'important', captionPadding:'13px', captionPriority:'important',
        overflowX:'visible', bubble:280, codeWrap:true, density:true, font:true
    }, 'pause must restore native styles and priorities while retaining reading settings');
    assert.deepStrictEqual(report.resumed, {conversation:900,bubble:900}, 'resume restores width and bubble preference');
    assert.strictEqual(report.drag.before[0], 900);
    assert.deepStrictEqual(report.drag.during, report.drag.before, 'dragging a file over the chat keeps the width of the conversation, the composer and the upload card');
    assert.deepStrictEqual(report.drag.after, report.drag.before, 'dropping the file keeps those widths');
    assert.strictEqual(report.siteOwned, '810px', 'pause must not overwrite a newer native inline value');
    assert.strictEqual(failures.length, 0, `Width regressions:\n${failures.join('\n')}`);
    const imageReports = [report];
    for (const size of [[1470, 956], [2560, 1440]]) {
        const measured = await measure(...size);
        assert(Math.abs(measured.generated[0].viewport - size[0]) <= 40,
            `actual image test viewport ${measured.generated[0].viewport} for window ${size}`);
        imageReports.push(measured);
    }
    for (const {generated} of imageReports) {
        const nativeImage = generated[0];
        assert.strictEqual(nativeImage.image, 708, 'captured native generated image width');
        assert(Math.abs(nativeImage.imageLeft-nativeImage.bodyLeft-(nativeImage.body-nativeImage.image)/2) <= 1,
            'native generated image is centered');
        for (const row of generated.slice(1)) {
            for (const key of ['image', 'height', 'attachment', 'component']) {
                assert(Math.abs(row[key] - nativeImage[key]) <= 1,
                    `Generated image ${JSON.stringify(row.setting)} at ${row.viewport}px: ${key}=${row[key]}, native=${nativeImage[key]}`);
            }
            assert.deepStrictEqual(row.controls, nativeImage.controls, 'image controls must keep their size and position relative to the image');
            if (row.setting === 'paused') {
                assert(Math.abs(row.imageLeft-nativeImage.imageLeft) <= 1, 'pause restores native image centering');
                continue;
            }
            assert(Math.abs(row.imageLeft-row.bodyLeft) <= 1,
                `Generated image must align with prose: imageLeft=${row.imageLeft}, bodyLeft=${row.bodyLeft}`);
            const requested = row.setting.unit === 'px' ? row.setting.value : row.viewport * row.setting.value / 100;
            const expected = Math.min(requested, row.available);
            for (const key of ['body', 'code', 'table']) {
                assert(Math.abs(row[key] - expected) <= 1, `Generated image sibling ${key} did not widen`);
            }
            assert(row.codeScroll > row.code && row.tableScroll > row.table, 'wide siblings must retain scrolling');
        }
    }
    console.log(`Passed ${report.rows.length} message-width scenarios, plus pause/resume and inline restoration.`);
    console.log('Passed generated-image native size, wide code/table siblings, and pause restoration.');
}).catch(error => { console.error(error); process.exitCode = 1; });
