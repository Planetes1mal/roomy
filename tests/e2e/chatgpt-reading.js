require('./browser.js').withPages({}, async function (load) {
    'use strict';

    const assert = require('assert');
    const path = require('path');
    const { checkReading, measurePage, near, pageSetup, read, script, testFolder } = require('./browser.js');

    const html = `<!doctype html><html><head><meta charset="utf-8"><style>
        *, ::before, ::after { box-sizing:border-box; }
        body { margin:0; font:16px/26px sans-serif; }
        .max-w-\\(--thread-body-max-width\\) {
            --thread-body-inline-padding:16px; --thread-content-responsive-max-width:768px;
            --thread-body-max-width:calc(var(--thread-content-responsive-max-width) + var(--thread-body-inline-padding) * 2);
            max-width:var(--thread-body-max-width); margin:auto; padding-inline:var(--thread-body-inline-padding);
            box-sizing:border-box;
        }
        .contents { display:contents; }
        .uflex { display:flex; width:100%; flex-direction:column; align-items:flex-end; }
        .max-w-\\(--user-chat-width\\,70\\%\\) { max-width:70%; }
        .user-message-bubble-color, [data-user-message-bubble] { padding:10px 16px; background:#eee; line-height:24px; }
        [data-markdown-text-style] p { margin:0 0 16px; }
        [data-md] > :last-child { margin-bottom:0; }
        [data-markdown-text-style] pre { margin:0; font-size:12px; line-height:20px; }
        .markdown p { margin:0 0 16px; }
        .markdown h3 { font-size:20px; line-height:28px; margin:16px 0 8px; }
        .markdown li { margin:4px 0; }
        .markdown ul { margin:0 0 16px; padding-left:24px; }
        .markdown code { font-size:.875em; }
        .markdown pre { margin:0; font-size:12px; line-height:20px; white-space:pre; }
        .markdown pre.whitespace-pre-wrap { white-space:pre-wrap; overflow-wrap:anywhere; }
        .markdown pre code { font-size:inherit; }
        .markdown td { font-size:14px; }
        [data-d-component="table"] { width:calc(100% + 100px); margin-inline:-50px; }
        [data-d-table-viewport] { overflow-x:auto; padding-inline:12px; }
        .markdown table { min-width:2400px; }
        button { font:inherit; }
        [data-wb-header] { font-size:14px; }
        .ProseMirror { line-height:1.625; }
        [data-copy], [data-table-btn], [data-toolbar] { font-size:13px; }
    </style><style>${read('dist/content/chatgpt.css')}</style></head><body>
        <main><div data-app-action-timeline-scroll style="width:1600px">
            <div data-thread-user-message-navigation-content class="max-w-(--thread-body-max-width)">
                <article data-testid="conversation-turn-1"><div data-message-author-role="user" class="uflex">
                    <div class="uflex"><div class="contents max-w-(--user-chat-width,70%)" data-user-wrapper>
                        <div class="user-message-bubble-color max-w-(--user-chat-width,70%)" data-bubble>
                            <div class="whitespace-pre-wrap" data-user>Short user question</div>
                        </div>
                    </div></div>
                    <div data-toolbar><button>Edit</button></div>
                </div></article>
                <article data-testid="conversation-turn-2"><div data-message-author-role="assistant">
                    <div class="markdown prose" data-md>
                        <h3 data-h>Heading</h3>
                        <p data-p1>First paragraph <code data-inline>inline</code>
                            <span class="katex" data-katex style="font-size:1.21em;line-height:1.2">x</span></p>
                        <p data-p2>Second paragraph</p>
                        <ul data-ul><li data-li>Item</li></ul>
                        <div data-code-block><div><button data-copy>Copy</button></div>
                            <div class="chatgpt-code-scrollport" style="overflow-x:auto" data-scrollport>
                                <pre data-pre><code data-code>${'long_code_without_spaces_'.repeat(60)}</code></pre>
                            </div></div>
                        <div data-table-block data-d-component="table"><div data-d-table-viewport data-scroller><div><table><tbody>
                            <tr><td data-td>${'wide cell '.repeat(40)}</td></tr></tbody></table></div></div>
                            <button data-table-btn>Copy table</button></div>
                    </div>
                    <div data-toolbar><button>Copy</button></div>
                </div></article>
                <section data-turn="user"><div class="uflex"><div class="uflex">
                    <div data-user-message-bubble class="max-w-(--user-chat-width,70%)" data-new-bubble>
                        <span data-new-user>New structure question</span></div>
                </div></div></section>
                <section data-turn="assistant"><div data-markdown-text-style="assistant-message" data-new-md>
                    <p data-new-p>New structure answer</p>
                    <div><button data-new-copy>Copy</button></div>
                    <pre><code data-new-code>const x = 1;</code></pre>
                    <div data-testid="chatgpt-writing-block" data-oai-writing-block-surface>
                        <header data-wb-header><span>Email</span></header>
                        <div class="writing-block-editor"><div class="ProseMirror" contenteditable="true" role="textbox" data-wb-editor>
                            <p data-wb-p>Writing block paragraph</p><p>Second writing block paragraph</p>
                        </div></div>
                    </div>
                    <div data-testid="chatgpt-writing-block" data-oai-writing-block-surface>
                        <div inert class="wb-preview"><div class="writing-block-editor">
                            <div class="ProseMirror" contenteditable="false" role="textbox"><p data-wb-preview>Collapsed preview paragraph</p></div>
                        </div></div>
                    </div>
                </div></section>
            </div>
            <div data-pip-obstacle="thread-footer" class="max-w-(--thread-body-max-width)">
                <form data-chatgpt-composer><textarea data-composer style="font-size:16px"></textarea></form>
            </div>
        </div></main>
        ${pageSetup({ chatgptWidthSettings: { widthEnabled: true, chatWidthSetting: { value: 1000, unit: 'px' } } })}
        ${script(read('dist/content/chatgpt.js'))}
        ${script(`
            const px = (selector, property) => parseFloat(getComputedStyle(q(selector))[property]);
            const reading = value => save('chatgptReadingSettings', value);
            const snapshot = () => ({
                p:px('[data-p1]','fontSize'), pLine:px('[data-p1]','lineHeight'), pBottom:px('[data-p1]','marginBottom'),
                p2Top:px('[data-p2]','marginTop'), h:px('[data-h]','fontSize'), hLine:px('[data-h]','lineHeight'),
                inline:px('[data-inline]','fontSize'), katex:px('[data-katex]','fontSize'),
                code:px('[data-code]','fontSize'), preLine:px('[data-pre]','lineHeight'),
                td:px('[data-td]','fontSize'), tdLine:px('[data-td]','lineHeight'),
                user:px('[data-user]','fontSize'), li:px('[data-li]','fontSize'),
                copy:px('[data-copy]','fontSize'), tableBtn:px('[data-table-btn]','fontSize'),
                toolbar:px('[data-toolbar] button','fontSize'), composer:px('[data-composer]','fontSize'),
                bubble:q('[data-bubble]').getBoundingClientRect().width,
                newP:px('[data-new-p]','fontSize'), newUser:px('[data-new-user]','fontSize'),
                newCode:px('[data-new-code]','fontSize'), newCopy:px('[data-new-copy]','fontSize'),
                newBubble:q('[data-new-bubble]').getBoundingClientRect().width,
                wbP:px('[data-wb-p]','fontSize'), wbLine:px('[data-wb-p]','lineHeight'), wbPreview:px('[data-wb-preview]','fontSize'),
                wbHeader:px('[data-wb-header] span','fontSize'),
                column:q('[data-md]').getBoundingClientRect().width
            });
            window.editorRedraws = 0;
            new MutationObserver(records => {
                for (const record of records) {
                    const node = record.target;
                    if (record.type !== 'attributes' || !node.isConnected || node.matches('[data-wb-editor]')) continue;
                    window.editorRedraws++;
                    const fresh = document.createElement(node.localName);
                    for (const attr of node.attributes) if (!attr.name.startsWith('data-wgx') && attr.name !== 'style') fresh.setAttribute(attr.name, attr.value);
                    fresh.append(...node.childNodes);
                    node.replaceWith(fresh);
                }
            }).observe(document.querySelector('[data-wb-editor]'), { attributes:true, subtree:true });
            window.addEventListener('load', async () => {
                await wait();
                const out = {};
                out.native = snapshot();
                out.defaultAttrs = document.querySelectorAll('html[data-wgx-reading]').length;
                out.defaultMarkers = document.querySelectorAll('[data-wgx-font],[data-wgx-line],[data-wgx-space]').length;
                await reading({ messageFontSize:125 });
                out.font = snapshot();
                await reading({ messageCompactness:100 });
                out.dense = snapshot();
                await reading({ messageSpacingCustom:true, messageLineHeight:1.3, messageParagraphSpacing:0, messageCompactness:100 });
                out.custom = snapshot();
                await reading({ userFullWidth:true, messageFontSize:125 });
                out.full = snapshot();
                await save('chatgptWidthSettings', { ...window.store.chatgptWidthSettings, widthEnabled:false });
                out.fullWidthOff = snapshot();
                await save('chatgptWidthSettings', { ...window.store.chatgptWidthSettings, widthEnabled:true });

                const scroller = q('[data-scroller]');
                const scrollport = q('[data-scrollport]');
                scroller.scrollLeft = 150;
                out.geometry = { tableInset:q('[data-table-block]').getBoundingClientRect().left - q('[data-md]').getBoundingClientRect().left,
                    viewportWidth:scroller.getBoundingClientRect().width, bodyWidth:q('[data-md]').getBoundingClientRect().width,
                    scrollLeft:scroller.scrollLeft, tableScroll:scroller.scrollWidth > scroller.clientWidth,
                    tableOverflow:getComputedStyle(scroller).overflowX, codeScroll:scrollport.scrollWidth > scrollport.clientWidth,
                    pageOverflow:document.documentElement.scrollWidth - innerWidth };
                q('[data-pre]').classList.add('whitespace-pre-wrap');
                out.nativeWrapOn = { whiteSpace:getComputedStyle(q('[data-pre]')).whiteSpace,
                    codeScroll:scrollport.scrollWidth > scrollport.clientWidth + 1 };
                q('[data-pre]').classList.remove('whitespace-pre-wrap');

                const late = document.createElement('p');
                late.dataset.late = '';
                late.textContent = 'Streamed paragraph';
                q('[data-md]').insertBefore(late, q('[data-ul]'));
                await wait();
                out.late = px('[data-late]','fontSize');

                const addParagraph = () => {
                    const node = document.createElement('p');
                    node.textContent = 'Growing answer';
                    q('[data-md]').append(node);
                    return node;
                };
                const last = addParagraph();
                await reading({ messageCompactness:20 });
                out.grown = [parseFloat(getComputedStyle(last).marginBottom)];
                await reading({});
                addParagraph();
                await wait();
                await reading({ messageCompactness:20 });
                out.grown.push(parseFloat(getComputedStyle(last).marginBottom));
                await reading({ userFullWidth:true, messageFontSize:125 });

                await save('chatgptEnabled', false);
                out.paused = snapshot();
                out.pausedMarkers = document.querySelectorAll('[data-wgx-font],[data-wgx-line],[data-wgx-space]').length;
                out.pausedRoot = [document.documentElement.getAttribute('data-wgx-reading'),
                    document.documentElement.style.getPropertyValue('--wgx-font-scale'),
                    document.documentElement.classList.contains('wider-width-active')];
                await save('chatgptEnabled', true);
                out.editorRedraws = window.editorRedraws;
                q('[data-thread-user-message-navigation-content]').innerHTML = '<div><div>Unknown message layout</div></div>';
                out.unknownStatus = status();
                report(out);
            });
        `)}</body></html>`;
    const r = await measurePage(load, path.join(testFolder('chatgpt-reading'), 'fixture.html'), html, 1700, 1000);
    const n = r.native;

    assert.strictEqual(r.defaultAttrs, 0, 'defaults add no typography override');
    for (const key of ['p', 'pLine', 'pBottom', 'h', 'code', 'preLine', 'td', 'user', 'wbP']) near(r.paused[key], n[key], `pause restores ${key}`);

    checkReading(r);
    for (const key of ['newP', 'newUser', 'newCode']) near(r.font[key], n[key] * 1.25, `font ${key}`);
    near(r.font.newCopy, n.newCopy, 'new-structure copy button stays native');
    near(r.font.wbP, n.wbP * 1.25, 'writing block text follows the text size');
    near(r.font.wbLine, n.wbLine * 1.25, 'writing block lines keep their native ratio');
    near(r.font.wbPreview, n.wbPreview * 1.25, 'collapsed writing block preview follows the text size');
    near(r.font.wbHeader, n.wbHeader, 'writing block title stays native');
    assert.strictEqual(r.editorRedraws, 0, 'Roomy never touches nodes inside an editor, so the editor never redraws them');
    for (const key of ['copy', 'tableBtn', 'toolbar', 'composer']) near(r.font[key], n[key], `${key} stays native`);
    near(r.full.bubble, r.full.column, 'user bubble fills the conversation column');
    near(r.full.newBubble, r.full.column, 'new-structure user bubble fills the conversation column');
    assert(r.fullWidthOff.newBubble < r.fullWidthOff.column - 100, 'new-structure full width is gated by effective width');

    near(r.geometry.tableInset, 0, 'table starts at the message edge');
    near(r.geometry.viewportWidth, r.geometry.bodyWidth, 'table viewport stays in the message');
    assert(r.geometry.tableScroll && r.geometry.tableOverflow === 'auto', 'table keeps native inner scroll');
    assert.strictEqual(r.nativeWrapOn.whiteSpace, 'pre-wrap', 'native wrap state stays authoritative');
    assert.strictEqual(r.nativeWrapOn.codeScroll, false, 'native wrap removes code overflow');

    assert.deepStrictEqual(r.grown, [0, 13.2], 'a paragraph that stopped being the last one while the settings were off gets its spacing back');
    assert.strictEqual(r.pausedMarkers, 0, 'pause removes node markers');
    assert.deepStrictEqual(r.pausedRoot, [null, '', false], 'pause removes root attributes, variables and width');
    assert.strictEqual(r.unknownStatus.reading.status, 'unsupported', 'unrecognized messages are reported');
    assert.strictEqual(r.unknownStatus.status, 'active', 'width recognition is reported separately');
    console.log('Passed ChatGPT reading regression.');
}).catch(error => { console.error(error); process.exitCode = 1; });
