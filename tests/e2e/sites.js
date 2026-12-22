(async function () {
    'use strict';

    const assert = require('assert');
    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    const { pathToFileURL } = require('url');
    const { execFile, spawnSync } = require('child_process');
    const repo = path.resolve(__dirname, '../..');
    const chrome = process.env.WG_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-sites-'));
    const read = name => fs.readFileSync(path.join(repo, name), 'utf8');
    const script = source => `<script>${source.replace(/<\/script/gi, '<\\/script')}</script>`;
    const near = (actual, expected, label, tolerance = 0.6) => assert(Math.abs(actual - expected) <= tolerance,
        `${label}: ${actual}, expected ${expected}`);

    const registry = require('../../src/shared/sites.ts');
    const fixturesRoot = 'tests/e2e/fixtures';
    const targets = [
        { id: 'reference', adapter: `${fixturesRoot}/reference/adapter.js` },
        ...registry.SITES.filter(site => fs.existsSync(path.join(repo, fixturesRoot, site.id)))
            .map(site => ({ id: site.id, adapter: site.adapter.ts }))
    ];
    const requested = new Set(process.argv.slice(2));
    for (const id of requested) assert(targets.some(target => target.id === id), `no fixture for ${id}`);
    const selected = requested.size ? targets.filter(target => requested.has(target.id)) : targets;

    const sharedScripts = ['src/content/globals.ts'];
    const sharedStyles = ['src/content/timeline.css', ...registry.CORE_CSS];
    const { bundleScript, bundleScriptWith, bundleStyle, runtimeEntry } = require('../../scripts/build.ts');

    const harness = id => `
        window.store = {};
        window.contexts = [];
        window.chrome = {
            runtime:{ id:'sites-${id}', onMessage:{ addListener(fn){ window.deliver = fn; } } },
            i18n:{ getMessage: () => '' },
            storage:{ sync:{ get(keys, cb){ cb(JSON.parse(JSON.stringify(window.store))); } },
                onChanged:{ addListener(fn){ window.deliverStorage = fn; } } }
        };
        window.addEventListener('unhandledrejection', event => report({ error:String(event.reason && event.reason.stack || event.reason) }));
        window.addEventListener('error', event => { window.pageErrors = (window.pageErrors || []).concat(event.message + ' @' + event.filename + ':' + event.lineno); });
        function report(value) {
            const pre = document.createElement('pre');
            pre.id = 'results';
            pre.textContent = JSON.stringify(value);
            document.body.appendChild(pre);
        }
    `;
    assert.strictEqual(sharedScripts.length, 1, 'one globals entry gives the page the storage keys');
    const testEntry = adapter => {
        const { contents } = runtimeEntry(adapter, 'window.breakSelector?.(adapter.selectors);\nconst handle = boot(adapter);\nif (handle) window.contexts.push(handle);');
        return { contents: `import ${JSON.stringify(path.join(repo, sharedScripts[0]).split(path.sep).join('/'))};\n${contents}` };
    };
    const referenceSources = await bundleScriptWith(testEntry(`${fixturesRoot}/reference/adapter.js`), 'iife', {
        'src/shared/sites.ts': read('src/shared/sites.ts').replace('export const SITES: Site[] = [',
            "export const SITES: Site[] = [{ id:'reference', matches:[], capabilities:['width','navigation','reading','userFullWidth'], tasks:[] },")
    });

    const scenario = (id, expected) => `
        const ID = ${JSON.stringify(id)};
        const EXPECTED = ${JSON.stringify(expected)};
        const K = widerGeminiSettings.getSiteKeys(ID);
        const wait = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms));
        const q = selector => document.querySelector(selector);
        const qa = selector => [...document.querySelectorAll(selector)];
        const probe = name => q('[data-probe="' + name + '"]');
        const px = (name, property) => probe(name) ? parseFloat(getComputedStyle(probe(name))[property]) : null;
        const rect = name => probe(name).getBoundingClientRect();
        const contentWidth = name => { const el = probe(name); const s = getComputedStyle(el);
            return el.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); };
        const contentLeft = name => rect(name).left + parseFloat(getComputedStyle(probe(name)).paddingLeft);
        const root = document.documentElement;
        const status = () => { let r; window.deliver({ action:'getLayoutStatus' }, {}, v => { r = v; }); return r; };
        async function save(key, value) {
            window.store[key] = value;
            window.deliverStorage({ [key]:{ newValue:value } }, 'sync');
            await wait();
        }
        const width = patch => save(K.width, { ...window.store[K.width], ...patch });
        const reading = value => save(K.reading, value);
        const markers = () => qa('[data-wgx-font],[data-wgx-line],[data-wgx-space],[data-wgx-full-path]').length;
        const rails = () => qa('.wg-nav').filter(el => !el.hidden).length;
        const scrollEl = () => probe('scroll');
        const paneRight = () => { const el = scrollEl(); return el.getBoundingClientRect().left + el.clientLeft + el.clientWidth; };
        const snapshot = () => ({
            p:px('p1','fontSize'), pLine:px('p1','lineHeight'), pBottom:px('p1','marginBottom'), p2Top:px('p2','marginTop'),
            h:px('h','fontSize'), hLine:px('h','lineHeight'), inline:px('inline','fontSize'), katex:px('katex','fontSize'),
            code:px('code','fontSize'), preLine:px('pre','lineHeight'), td:px('td','fontSize'), tdLine:px('td','lineHeight'),
            user:px('user','fontSize'), li:px('li','fontSize'), copy:px('copy','fontSize'), composerInput:px('composer-input','fontSize'),
            bubble:rect('bubble').width, column:contentWidth('column'), composer:contentWidth('composer'),
            columnOuter:rect('column').width, composerOuter:rect('composer').width,
            columnLeft:rect('column').left, composerLeft:rect('composer').left,
            pageOverflow:root.scrollWidth - innerWidth, paneRight:paneRight()
        });
        window.addEventListener('load', async () => {
            await wait(150);
            const out = { errors:window.pageErrors || [] };
            try {
                out.native = snapshot();
                out.nativeStatus = status();
                out.nativeMarkers = { owners:qa('[data-wgx-width]').length, attrs:root.hasAttribute('data-wgx-reading'), markers:markers(),
                    site:root.getAttribute('data-wgx-site'), active:root.classList.contains('wider-core-active') };
                await width({ widthEnabled:true });
                out.px1000 = snapshot();
                out.px1000Status = status();
                out.owners = qa('[data-wgx-width]').map(el => el.getAttribute('data-probe') || el.tagName.toLowerCase());
                await width({ chatWidthSetting:{ value:90, unit:'percent' } });
                out.pct90 = snapshot();
                await width({ chatWidthSetting:{ value:2000, unit:'px' } });
                out.capped = snapshot();
                out.cappedGutter = root.style.getPropertyValue('--wgx-gutter');
                await width({ chatWidthSetting:{ value:1000, unit:'px' } });
                out.defaultMarkers = markers();
                await reading({ messageFontSize:125 });
                out.font = snapshot();
                window.deliver({ action:'updateReadingSettings' }, {}, r => { out.ack = r; });
                window.deliverStorage({ [K.reading]:{ newValue:window.store[K.reading] } }, 'sync');
                await wait();
                out.duplicate = snapshot();
                const fontReading = window.store[K.reading];
                await reading({ messageCompactness:100 });
                out.dense = snapshot();
                window.deliver({ action:'previewSettings', values:{ [K.reading]:fontReading } }, {}, r => { out.previewAck = r; });
                await wait();
                out.preview = snapshot();
                window.deliver({ action:'previewSettings', values:{ [K.reading]:window.store[K.reading] } }, {}, () => {});
                await wait();
                out.previewBack = snapshot();
                await reading({ messageSpacingCustom:true, messageLineHeight:1.3, messageParagraphSpacing:0, messageCompactness:100 });
                out.custom = snapshot();
                await reading({ userFullWidth:true, messageFontSize:125 });
                out.full = snapshot();
                out.fullStatus = status().capabilities.fullWidth;
                await width({ widthEnabled:false });
                out.fullWidthOff = snapshot();
                await width({ widthEnabled:true });
                const tableScroll = probe('table-scroll');
                const pre = probe('pre');
                tableScroll.scrollLeft = 150;
                out.geometry = { tableLeft:rect('table-scroll').left, tableRight:rect('table-scroll').right,
                    messageLeft:rect('markdown').left, messageRight:rect('markdown').right, scrollLeft:tableScroll.scrollLeft,
                    tableScroll:tableScroll.scrollWidth > tableScroll.clientWidth, codeScroll:pre.scrollWidth > pre.clientWidth,
                    pageOverflow:root.scrollWidth - innerWidth };
                const late = document.createElement('p');
                late.dataset.probe = 'late';
                late.textContent = 'Streamed paragraph';
                probe('markdown').insertBefore(late, probe('ul'));
                await wait();
                out.late = px('late','fontSize');
                out.nav = { ticks:qa('.wg-nav-tick').length, rails:rails(), status:status().capabilities.navigation };
                if (EXPECTED.turns) {
                    const scroller = scrollEl();
                    const turns = window.contexts[0].navigation.turns();
                    qa('.wg-nav-tick')[1].click();
                    await wait(400);
                    out.jump = { targetTop:turns[1].element.getBoundingClientRect().top - scroller.getBoundingClientRect().top,
                        current:qa('.wg-nav-tick').findIndex(b => b.getAttribute('aria-current') === 'location') };
                    qa('.wg-nav-tick')[0].focus();
                    q('.wg-nav-list').dispatchEvent(new KeyboardEvent('keydown', { key:'ArrowDown', bubbles:true }));
                    out.keyboard = { focused:qa('.wg-nav-tick').indexOf(document.activeElement), tabbable:qa('.wg-nav-tick').filter(b => b.tabIndex === 0).length,
                        open:q('.wg-nav').dataset.state === 'open' };
                    document.activeElement.blur();
                    await width({ chatWidthSetting:{ value:100, unit:'percent' } });
                    status();
                    await wait();
                    const navRect = q('.wg-nav').getBoundingClientRect();
                    out.gutter = { value:root.style.getPropertyValue('--wgx-gutter'), railLeft:navRect.left, railRight:navRect.right,
                        paneRight:paneRight(), contentRight:window.contexts[0].navigation.contentRight(), visible:rails(),
                        column:rect('column').width, composer:rect('composer').width };
                    await save(K.navigation, false);
                    out.navOff = { gutter:root.style.getPropertyValue('--wgx-gutter'), rails:qa('.wg-nav').length, width:status().capabilities.width };
                    await save(K.navigation, true);
                    await width({ chatWidthSetting:{ value:1000, unit:'px' } });
                    const narrow = q(EXPECTED.narrowPane.selector);
                    const narrowBefore = narrow.style.cssText;
                    narrow.style.cssText = EXPECTED.narrowPane.style;
                    await width({ widthEnabled:false });
                    await save(K.navigation, false);
                    out.widthOffNative = { free:paneRight() - window.contexts[0].navigation.contentRight(), columnLeft:rect('column').left, composerLeft:rect('composer').left,
                        column:contentWidth('column'), composer:rect('composer').width };
                    await save(K.navigation, true);
                    status();
                    await wait(100);
                    const offNav = q('.wg-nav') && !q('.wg-nav').hidden ? q('.wg-nav').getBoundingClientRect() : null;
                    out.widthOff = { gutterClass:root.classList.contains('wider-nav-gutter'), activeClass:root.classList.contains('wider-width-active'),
                        rail:!!offNav, railLeft:offNav && offNav.left, paneRight:paneRight(), contentRight:window.contexts[0].navigation.contentRight(),
                        column:contentWidth('column'), composer:rect('composer').width, columnLeft:rect('column').left, composerLeft:rect('composer').left,
                        width:status().capabilities.width };
                    const classRecords = new MutationObserver(() => {});
                    classRecords.observe(root, { attributes:true, attributeFilter:['class'] });
                    status();
                    out.widthOff.classMutations = classRecords.takeRecords().length;
                    classRecords.disconnect();
                    await save(K.navigation, false);
                    out.widthOffNavOff = { gutterClass:root.classList.contains('wider-nav-gutter'), owners:qa('[data-wgx-width]').length };
                    await save(K.navigation, true);
                    narrow.style.cssText = narrowBefore;
                    await width({ widthEnabled:true });
                } else {
                    await save(K.navigation, true);
                    await width({ chatWidthSetting:{ value:100, unit:'percent' } });
                    out.nativeNavigation = { rails:qa('.wg-nav, .wg-nav-preview').length, gutter:root.style.getPropertyValue('--wgx-gutter'),
                        turns:status().navigation.turns, status:status().capabilities.navigation };
                    await width({ chatWidthSetting:{ value:1000, unit:'px' } });
                }
                const unknownEl = q(EXPECTED.unknown.selector);
                const unknownValue = unknownEl.getAttribute(EXPECTED.unknown.attribute);
                unknownEl.removeAttribute(EXPECTED.unknown.attribute);
                let s = status();
                await wait();
                out.unknown = { surface:s.surface.kind, status:s.status, owners:qa('[data-wgx-width]').length, markers:markers(), rails:rails(),
                    column:contentWidth('column') };
                unknownEl.setAttribute(EXPECTED.unknown.attribute, unknownValue || '');
                s = status();
                await wait();
                out.recovered = { surface:s.surface.kind, owners:qa('[data-wgx-width]').length, font:px('p1','fontSize'), column:contentWidth('column') };
                const applyState = state => {
                    const undo = [];
                    for (const el of state.hide ? qa(state.hide) : []) { undo.push(() => { el.hidden = false; }); el.hidden = true; }
                    for (const el of state.show ? qa(state.show) : []) { undo.push(() => { el.hidden = true; }); el.hidden = false; }
                    for (const change of state.attributes || []) {
                        const el = q(change.selector);
                        const previous = el.getAttribute(change.attribute);
                        undo.push(() => previous === null ? el.removeAttribute(change.attribute) : el.setAttribute(change.attribute, previous));
                        el.setAttribute(change.attribute, change.value);
                    }
                    return () => undo.reverse().forEach(fn => fn());
                };
                let restoreState = applyState(EXPECTED.home);
                s = status();
                await wait();
                out.home = { surface:s.surface.kind, status:s.status, owners:qa('[data-wgx-width]').map(el => el.getAttribute('data-probe')),
                    composer:contentWidth(EXPECTED.home.composerProbe || 'composer'), rails:rails(), reading:s.capabilities.reading };
                restoreState();
                restoreState = applyState(EXPECTED.notApplicable);
                s = status();
                await wait();
                out.notApplicable = { surface:s.surface.kind, status:s.status, width:s.capabilities.width, owners:qa('[data-wgx-width]').length };
                restoreState();
                s = status();
                await wait();
                out.back = { surface:s.surface.kind, column:contentWidth('column') };
                await save(K.enabled, false);
                out.paused = snapshot();
                out.pausedState = { markers:markers(), owners:qa('[data-wgx-width]').length, rails:qa('.wg-nav, .wg-nav-preview').length,
                    attrs:[root.getAttribute('data-wgx-reading'), root.style.getPropertyValue('--wgx-font-scale'), root.classList.contains('wider-width-active'),
                        root.classList.contains('wider-core-active'), root.style.getPropertyValue('--wgx-gutter')],
                    status:status() };
                const pausedNew = document.createElement('p');
                pausedNew.dataset.probe = 'paused-new';
                pausedNew.textContent = 'Added while paused';
                probe('markdown').appendChild(pausedNew);
                await wait();
                out.pausedNew = [px('paused-new','fontSize'), pausedNew.hasAttribute('data-wgx-font')];
                const nativeChange = document.createElement('style');
                nativeChange.textContent = '[data-probe="markdown"] p { font-size:18px; }';
                document.head.appendChild(nativeChange);
                await save(K.enabled, true);
                out.resumed = snapshot();
                out.resumedStatus = status();
                nativeChange.remove();
                await wait();
                const railsBefore = rails();
                delete window.widerCoreContentLoaded;
                new Function(window.coreSources)();
                await wait(200);
                status();
                await wait(200);
                out.takeover = { railsBefore, rails:rails(), contexts:window.contexts.length, oldRetired:window.contexts[0].retired,
                    newRetired:window.contexts[1] && window.contexts[1].retired, font:px('p1','fontSize'), column:contentWidth('column'),
                    owners:qa('[data-wgx-width]').length };
                await reading({ userFullWidth:true });
                const conversation = window.contexts[window.contexts.length - 1].surface.root;
                const fresh = conversation.cloneNode(true);
                for (const el of [fresh, ...fresh.querySelectorAll('*')]) {
                    [...el.attributes].filter(attr => attr.name.startsWith('data-wgx')).forEach(attr => el.removeAttribute(attr.name));
                    Array.from(el.style).filter(name => name.startsWith('--wgx')).forEach(name => el.style.removeProperty(name));
                }
                conversation.replaceWith(fresh);
                s = status();
                out.switched = { root:window.contexts[window.contexts.length - 1].surface.root === fresh, bubble:rect('bubble').width,
                    column:contentWidth('column'), fullWidth:s.capabilities.fullWidth };
                ${expected.extraScenario || ''}
                report(out);
            } catch (error) {
                report({ error:String(error && error.stack || error), partial:out });
            }
        });
    `;

    function fixture(target) {
        const fixtureDir = `${fixturesRoot}/${target.id}`;
        const expected = JSON.parse(read(`${fixtureDir}/expected.json`));
        const extraPath = path.join(repo, fixtureDir, 'extra.js');
        const extra = fs.existsSync(extraPath) ? require(extraPath) : null;
        const page = read(`${fixtureDir}/page.html`);
        assert(page.includes('</head>') && page.includes('</body>'), `${target.id}: fixture page has head and body`);
        const builtIn = target.id !== 'reference';
        if (builtIn) assert.strictEqual(registry.getBundleSources(target.id).adapter, target.adapter, `${target.id}: test build follows the site bundle`);
        const coreSources = builtIn ? bundleScript(testEntry(target.adapter)) : referenceSources;
        const stylesheet = builtIn ? `content/${target.id}.css` : 'reference';
        const styles = `<style data-extension="${stylesheet}">${builtIn ? read(`dist/${stylesheet}`) : bundleStyle(sharedStyles)}</style>`;
        const widthKey = JSON.stringify(registry.getStorageKeys(target.id).width);
        const install = widthEnabled => [
            script(harness(target.id)),
            script(`window.store = { [${widthKey}]:
                { widthEnabled:${widthEnabled}, chatWidthSetting:{ value:1000, unit:'px' } } };
                window.coreSources = ${JSON.stringify(coreSources)};`),
            script(coreSources)
        ].join('');
        return { expected, extra, page, styles, install };
    }

    const chromeArgs = (file, [w, h], profile) => ['--headless=new', '--no-first-run', '--no-default-browser-check',
        '--disable-extensions', '--force-prefers-reduced-motion', `--window-size=${w},${h}`,
        `--user-data-dir=${path.join(temp, profile)}`, '--dump-dom', '--virtual-time-budget=10000', pathToFileURL(file).href];
    const chromeOptions = { encoding: 'utf8', windowsHide: true, timeout: 120000, maxBuffer: 16 * 1024 * 1024 };
    function parseReport(label, result) {
        const match = result.stdout?.match(/<pre id="results">([^<]+)<\/pre>/);
        assert(match, `${label}: no browser report (${result.status}): ${result.stderr?.slice(0, 800)}`);
        return JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
    }

    function run(target, windowWidth) {
        const { expected, extra, page, styles, install } = fixture(target);
        if (extra && extra.scenario) expected.extraScenario = extra.scenario;
        const tests = script(extra?.pageScenario || scenario(target.id, expected));
        const html = page.replace('</head>', `${styles}</head>`).replace('</body>', `${install(false)}${tests}</body>`);
        const file = path.join(temp, `${target.id}.html`);
        fs.writeFileSync(file, html);
        const [defaultWidth, h] = expected.viewport || [1600, 1000];
        const w = windowWidth || defaultWidth;
        const result = spawnSync(chrome, chromeArgs(file, [w, h], `profile-${target.id}`), chromeOptions);
        if (result.error) throw result.error;
        const report = parseReport(target.id, result);
        fs.writeFileSync(path.join(temp, `${target.id}${windowWidth ? '-' + w : ''}.json`), JSON.stringify(report, null, 4));
        assert(!report.error, `${target.id}: ${report.error}`);
        const motionPage = extra?.runMotion && page.replace('</head>', styles + install(true) + '</head>');
        return { report, expected, extra, motionPage };
    }

    function check(id, r, expected) {
        const label = text => `${id}: ${text}`;
        const n = r.native;
        assert.deepStrictEqual(r.errors, [], label('no page errors'));
        assert.strictEqual(r.nativeStatus.site, id);
        assert.strictEqual(r.nativeStatus.status, 'paused', label('width off is reported as paused'));
        assert.strictEqual(r.nativeStatus.capabilities.width, 'off');
        assert.deepStrictEqual([r.nativeMarkers.owners, r.nativeMarkers.attrs, r.nativeMarkers.markers], [0, false, 0], label('width off leaves no markers'));
        assert.strictEqual(r.nativeMarkers.site, id, label('html carries the site id'));
        assert.strictEqual(r.nativeMarkers.active, true, label('site-active class is set'));
        assert(n.column < 900, label(`fixture: native column is narrow (${n.column})`));

        near(r.px1000.column, 1000, label('1000px widens the column'), 1);
        near(r.px1000.composerOuter - r.px1000.columnOuter, n.composerOuter - n.columnOuter, label('composer keeps its native width relative to the column'), 1);
        near(r.px1000.composerLeft - r.px1000.columnLeft, n.composerLeft - n.columnLeft, label('composer keeps its native alignment at 1000px'), 1);
        assert.strictEqual(r.px1000Status.status, 'active');
        assert.strictEqual(r.px1000Status.capabilities.width, 'active');
        assert.deepStrictEqual([...r.owners].sort(), [...(expected.widthOwners || ['column', 'composer'])].sort(), label('width owners'));
        assert(r.pct90.column > r.px1000.column + 100 && r.pct90.column <= r.pct90.paneRight, label(`90% is wider and inside the pane: ${JSON.stringify(r.pct90)}`));
        near(r.pct90.composerOuter - r.pct90.columnOuter, n.composerOuter - n.columnOuter, label('composer follows the % width'), 1);
        assert(r.capped.column > r.pct90.column - 1 && r.capped.column <= r.capped.paneRight - r.capped.columnLeft + 1,
            label(`a width beyond the pane is capped to the available width: ${JSON.stringify(r.capped)}`));
        assert(r.capped.pageOverflow <= 0 && r.px1000.pageOverflow <= 0, label('no page horizontal overflow'));

        assert.strictEqual(r.defaultMarkers, 0, label('default reading settings do not sample text metrics'));
        for (const key of ['p', 'h', 'code', 'td', 'user', 'li']) near(r.font[key], n[key] * 1.25, label(`font ${key}`));
        near(r.font.inline, r.font.p * 0.875, label('inline code keeps its em ratio'));
        if (n.katex !== null) near(r.font.katex, r.font.p * 1.21, label('math scales only through its text context'));
        near(r.font.preLine, n.preLine * 1.25, label('code line height scales with font only'));
        near(r.font.pLine, n.pLine * 1.25, label('prose line height keeps its native ratio'));
        for (const key of ['copy', 'composerInput']) near(r.font[key], n[key], label(`${key} stays native`));
        assert.deepStrictEqual(r.duplicate, r.font, label('duplicate storage/message delivery does not compound'));
        assert.deepStrictEqual(r.previewAck, { success: true }, label('the runtime answers a preview'));
        assert.deepStrictEqual(r.preview, r.font, label('a preview applies unsaved reading values like a storage change'));
        assert.deepStrictEqual(r.previewBack, r.dense, label('a preview of the saved values restores the saved layout'));
        assert.strictEqual(r.ack.protocolVersion, 2);
        near(r.dense.pLine, Math.min(n.pLine, Math.max(n.p * 1.15, n.pLine * 0.82)), label('dense prose line'));
        near(r.dense.pBottom, n.pBottom * 0.125, label('dense paragraph spacing'));
        near(r.dense.preLine, n.preLine, label('density leaves code lines'));
        near(r.dense.tdLine, n.tdLine, label('density leaves table rows'));
        near(r.custom.pLine, 1.3 * n.p, label('manual line height'));
        near(r.custom.p2Top, 0, label('manual zero paragraph spacing'));
        near(r.custom.pBottom, 0, label('manual spacing replaces native bottom margins of prose'));
        near(r.custom.preLine, n.preLine, label('manual line height does not leak into code'));
        near(r.custom.tdLine, n.tdLine, label('manual line height does not leak into tables'));
        near(r.full.bubble, r.full.column, label('user bubble fills the conversation column'), 1);
        assert.strictEqual(r.fullStatus, 'active');
        assert(r.fullWidthOff.bubble < r.full.column - 100, label('full width is gated by effective width'));
        near(r.fullWidthOff.p, n.p * 1.25, label('reading stays active with width off'));
        assert(r.geometry.tableLeft >= r.geometry.messageLeft - 1 && r.geometry.tableRight <= r.geometry.messageRight + 1,
            label(`table viewport fits its message: ${JSON.stringify(r.geometry)}`));
        assert(r.geometry.scrollLeft > 0, label('wide table scrolls inside its viewport'));
        assert(r.geometry.tableScroll, label('table keeps native inner scroll'));
        assert(r.geometry.codeScroll, label('code keeps native horizontal scroll'));
        assert(r.geometry.pageOverflow <= 0, label('no page horizontal overflow with reading'));
        near(r.late, n.p * 1.25, label('streamed paragraph receives settings'));

        assert.strictEqual(r.nav.ticks, expected.turns, label('one tick per user message'));
        if (expected.turns) {
            assert.strictEqual(r.nav.rails, 1);
            assert.strictEqual(r.nav.status, 'active');
            near(r.jump.targetTop, expected.scrollInset, label('jump places the target below the top inset'), 2);
            assert.strictEqual(r.jump.current, 1);
            assert.strictEqual(r.keyboard.focused, 1, label('ArrowDown moves focus within the rail'));
            assert.strictEqual(r.keyboard.tabbable, 1, label('one Tab stop'));
            assert.strictEqual(r.keyboard.open, true, label('keyboard focus opens the Timeline panel'));
            assert(parseFloat(r.gutter.value) > 0, label(`100% width reserves a gutter: ${JSON.stringify(r.gutter)}`));
            assert.strictEqual(r.gutter.visible, 1, label('rail stays visible at 100% width'));
            assert(r.gutter.railRight <= r.gutter.paneRight + 0.5 && r.gutter.railLeft >= r.gutter.contentRight - 0.5,
                label(`rail fits between column and pane edge: ${JSON.stringify(r.gutter)}`));
            near(r.gutter.composer - r.gutter.column, n.composerOuter - n.columnOuter, label('composer stays aligned with the gutter'), 1);
            assert.strictEqual(r.navOff.gutter, '', label('navigation off releases the gutter'));
            assert.strictEqual(r.navOff.rails, 0);
            if (r.widthOffNative.free < 23) {
                assert.deepStrictEqual([r.widthOff.gutterClass, r.widthOff.activeClass, r.widthOff.rail, r.widthOff.width], [true, false, true, 'off'],
                    label(`width off keeps a navigation-only gutter: ${JSON.stringify(r.widthOff)}`));
                near(r.widthOff.composerLeft - r.widthOff.columnLeft, r.widthOffNative.composerLeft - r.widthOffNative.columnLeft,
                    label('composer keeps its native alignment with the column'), 1);
            } else {
                assert.deepStrictEqual([r.widthOff.gutterClass, r.widthOff.activeClass, r.widthOff.rail, r.widthOff.width], [false, false, true, 'off'],
                    label(`width off needs no gutter when the native layout leaves room: ${JSON.stringify(r.widthOff)}`));
                near(r.widthOff.column, r.widthOffNative.column, label('native column width is kept'), 1);
                near(r.widthOff.composer, r.widthOffNative.composer, label('native composer width is kept'), 1);
            }
            assert(r.widthOff.railLeft >= r.widthOff.contentRight - 0.5 && r.widthOff.railLeft + 24 <= r.widthOff.paneRight + 0.5,
                label(`rail fits beside the native column: ${JSON.stringify(r.widthOff)}`));
            assert.strictEqual(r.widthOff.classMutations, 0, label('a settled layout sync with width off leaves html classes untouched'));
            assert.deepStrictEqual([r.widthOffNavOff.gutterClass, r.widthOffNavOff.owners], [false, 0], label('navigation off releases it'));
        } else {
            assert.deepStrictEqual(r.nativeNavigation, { rails:0, gutter:'', turns:0, status:'notApplicable' },
                label('legacy navigation preference leaves the site navigation native'));
        }

        assert.deepStrictEqual([r.unknown.surface, r.unknown.status, r.unknown.owners, r.unknown.markers, r.unknown.rails],
            ['unknown', 'unsupported', 0, 0, 0], label('unknown visible chat stays native'));
        near(r.unknown.column, n.column, label('unknown structure keeps the native column'), 1);
        assert.strictEqual(r.recovered.surface, 'chat');
        near(r.recovered.font, n.p * 1.25, label('recognition recovers when markers return'));
        near(r.recovered.column, 1000, label('width recovers when markers return'), 1);
        assert.deepStrictEqual([r.home.surface, r.home.status, r.home.owners, r.home.rails, r.home.reading],
            ['home', 'active', [expected.home.composerProbe || 'composer'], 0, 'notApplicable'], label(`home widens only the composer: ${JSON.stringify(r.home)}`));
        near(r.home.composer, 1000, label('home composer width'), 1);
        assert.deepStrictEqual([r.notApplicable.surface, r.notApplicable.status, r.notApplicable.width, r.notApplicable.owners],
            ['notApplicable', 'notApplicable', 'notApplicable', 0], label('native-only pages stay native'));
        assert.strictEqual(r.back.surface, 'chat');
        near(r.back.column, 1000, label('chat resumes after a native-only page'), 1);

        for (const key of ['p', 'pLine', 'pBottom', 'h', 'code', 'preLine', 'td', 'user']) near(r.paused[key], n[key], label(`pause restores ${key}`));
        near(r.paused.column, n.column, label('pause restores the native column'), 1);
        assert.deepStrictEqual([r.pausedState.markers, r.pausedState.owners, r.pausedState.rails], [0, 0, 0], label('pause removes markers, owners and the rail'));
        assert.deepStrictEqual(r.pausedState.attrs, [null, '', false, false, ''], label('pause removes root attributes, variables, classes and gutter'));
        assert.strictEqual(r.pausedState.status.status, 'sitePaused');
        assert.strictEqual(r.pausedState.status.pauseReason, 'site');
        assert.strictEqual(r.pausedState.status.capabilities.navigation, expected.turns ? 'paused' : 'notApplicable');
        assert.deepStrictEqual(r.pausedNew, [n.p, false], label('content added while paused stays native'));
        near(r.resumed.p, 18 * 1.25, label('resume samples the new native size'));
        near(r.resumed.h, n.h * 1.25, label('resume does not compound scaling'));
        assert.strictEqual(r.resumedStatus.status, 'active');
        assert.strictEqual(r.resumedStatus.reading.status, 'active');
        assert.deepStrictEqual([r.takeover.railsBefore, r.takeover.rails, r.takeover.contexts, r.takeover.oldRetired, r.takeover.newRetired],
            [expected.turns ? 1 : 0, expected.turns ? 1 : 0, 2, true, false], label(`a new instance retires the old one and keeps one rail: ${JSON.stringify(r.takeover)}`));
        near(r.takeover.font, n.p * 1.25, label('the new instance reapplies reading'));
        near(r.takeover.column, 1000, label('the new instance reapplies width'), 1);

        assert.strictEqual(r.switched.root, true, label('the replaced conversation is recognized'));
        near(r.switched.bubble, r.switched.column, label(`user bubble fills a replaced conversation at default text settings: ${JSON.stringify(r.switched)}`), 1);
        assert.strictEqual(r.switched.fullWidth, 'active');
    }

    // The new script takes over the marks of the old one, as in a tab that was open during an extension update.
    const update = {
        edits: [],
        measure: async ({ q, wait }, id) => {
            const { reading } = widerGeminiSettings.getSiteKeys(id);
            const bubble = () => q('[data-probe="bubble"]').getBoundingClientRect().width;
            const native = bubble();
            window.store[reading] = { ...window.store[reading], userFullWidth: true };
            window.deliverStorage({ [reading]: { newValue: window.store[reading] } }, 'sync');
            await wait();
            const before = bubble();
            delete window.widerCoreContentLoaded;
            new Function(window.coreSources)();
            await wait();
            return { native, before, after: bubble() };
        },
        check({ native, before, after }) {
            assert(before > native, `fixture: full-width messages are wider than ${native}px: ${before}`);
            assert.strictEqual(after, before, 'full-width messages keep their width after an extension update');
        }
    };
    const variants = {
        claude: [update],
        deepseek: [update],
        googleaimode: [{
            // The fixture mirrored for a right-to-left page.
            edits: [['<html lang="en">', '<html lang="ar" dir="rtl">'], ['padding-left', 'padding-inline-start'],
                ['margin-left', 'margin-inline-start'], ['inset: 0 auto 0 0', 'inset: 0 0 0 auto'],
                ['translateX(-216px)', 'translateX(216px)'], ['translateX(90px)', 'translateX(-90px)'],
                ['padding: 16px 80px 16px 20px', 'padding: 16px 20px 16px 80px']],
            measure: async ({ q, wait, width }) => {
                document.body.append(q('template').content.cloneNode(true));
                const samples = [];
                for (const action of ['open', 'close']) {
                    q(`button[data-sidebar="${action}"]`).click();
                    await wait();
                    for (const value of [1000, 2000]) {
                        await width(value, 'px');
                        const [page, panel, answer, sources] = ['body', '[aria-hidden="false"]', '.mZJni', '.oRipZb']
                            .map(selector => q(selector).getBoundingClientRect());
                        samples.push({ action, value, free: panel.left - page.left, answer: answer.width,
                            start: panel.left - answer.right, end: sources.left - page.left });
                    }
                }
                return samples;
            },
            check(samples, expected) {
                for (const sample of samples) {
                    const label = text => `right-to-left page, sidebar ${sample.action}, ${sample.value}px: ${text}: ${JSON.stringify(sample)}`;
                    near(sample.answer, Math.min(sample.value, sample.free - expected.sourceWidth - expected.sourceGap - 48),
                        label('the width stops at the space beside the sidebar'));
                    near(sample.start, sample.end, label('the answer and sources are centered beside the sidebar'));
                }
            }
        }],
        grok: [update, {
            edits: [['data-probe="chat-body"', 'data-probe="chat-body" hidden'], ['<div id="home" class="grok-body" hidden>', '<div id="home" class="grok-body">']],
            measure: async ({ q, width }) => {
                const samples = [];
                for (const [value, unit] of [[2000, 'px'], [100, 'percent']]) {
                    await width(value, unit);
                    const pane = q('[data-empty-chat-hero]').getBoundingClientRect();
                    const column = q('.grok-hero').getBoundingClientRect();
                    samples.push([column.left - pane.left, pane.right - column.right]);
                }
                return samples;
            },
            check(samples) {
                assert.deepStrictEqual(samples, [[24, 24], [24, 24]], 'the Grok new-chat column keeps 24px margins at 2000px and at 100%');
            }
        }]
    };

    function checkVariant(target, { edits, measure, check }, index) {
        const { expected, page, styles, install } = fixture(target);
        const html = edits.reduce((text, [from, to]) => {
            assert(text.includes(from), `${target.id}: the fixture still has ${from}`);
            return text.replaceAll(from, to);
        }, page);
        const measureVariant = async (id, run) => {
            const wait = () => new Promise(resolve => setTimeout(resolve, 100));
            const { width: key } = widerGeminiSettings.getSiteKeys(id);
            const width = async (value, unit) => {
                window.store[key] = { widthEnabled: true, chatWidthSetting: { value, unit } };
                window.deliverStorage({ [key]: { newValue: window.store[key] } }, 'sync');
                await wait();
            };
            try {
                await wait();
                report({ samples: await run({ q: selector => document.querySelector(selector), wait, width }, id), errors: window.pageErrors || [] });
            } catch (error) {
                report({ error: String(error && error.stack || error) });
            }
        };
        const file = path.join(temp, `variant-${target.id}-${index}.html`);
        const tests = script(`window.addEventListener('load', () => (${measureVariant})(${JSON.stringify(target.id)}, ${measure}));`);
        fs.writeFileSync(file, html.replace('</head>', () => `${styles}</head>`).replace('</body>', () => `${install(true)}${tests}</body>`));
        const result = spawnSync(chrome, chromeArgs(file, expected.viewport, `profile-variant-${target.id}-${index}`), chromeOptions);
        if (result.error) throw result.error;
        const { error, errors, samples } = parseReport(`${target.id} variant`, result);
        assert(!error, `${target.id} variant: ${error}`);
        assert.deepStrictEqual(errors, [], `${target.id} variant: no page errors`);
        check(samples, expected);
    }

    function breakSelector(selectors, name) {
        const visible = element => {
            const box = element.getBoundingClientRect();
            return !element.closest('[inert], [hidden]') && box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== 'hidden';
        };
        const items = selector => {
            const parts = [];
            let depth = 0, quote = '', start = 0;
            for (let i = 0; i < selector.length; i++) {
                const c = selector[i];
                if (quote) quote = c === quote ? '' : quote;
                else if (c === '"' || c === "'") quote = c;
                else if (c === '(' || c === '[') depth++;
                else if (c === ')' || c === ']') depth--;
                else if (c === ',' && !depth) {
                    parts.push(selector.slice(start, i).trim());
                    start = i + 1;
                }
            }
            return [...parts, selector.slice(start).trim()];
        };
        const tokens = item => [...item.replace(/"[^"]*"|'[^']*'/g, '').matchAll(/\.(-?[_a-z][\w-]*)|\[\s*([\w-]+)|#-?[_a-z][\w-]*/gi)]
            .map(([, className, attribute]) => className ? { className } : { attribute: attribute || 'id' });
        const query = item => [...document.querySelectorAll(item.replace(/:scope\b/g, '*'))];
        const rename = list => element => {
            for (const { className, attribute } of list) {
                if (className && element.classList.contains(className)) element.classList.replace(className, `broken-${className}`);
                if (attribute && element.hasAttribute(attribute)) {
                    element.setAttribute(`broken-${attribute}`, element.getAttribute(attribute));
                    element.removeAttribute(attribute);
                }
            }
        };
        const elements = [...document.body.querySelectorAll('*')];
        const plan = Object.entries(selectors).map(([key, selector]) => ({ name: key, items: items(selector)
            .map(item => ({ item, visible: query(item).filter(visible).length, tagOnly: !tokens(item).length })) }));
        const kept = [];
        for (const item of name ? items(selectors[name]) : []) {
            const list = tokens(item);
            query(item).forEach(rename(list));
            for (const element of query(item)) {
                for (let up = element; up; up = up.parentElement) rename(list)(up);
                element.querySelectorAll('*').forEach(rename(list));
            }
            if (query(item).length) kept.push(item);
        }
        window.brokenRun = { elements, plan, kept };
    }

    function brokenScenario(id) {
        window.addEventListener('load', async () => {
            const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
            const keys = widerGeminiSettings.getSiteKeys(id);
            const box = element => [element.getBoundingClientRect().left, element.getBoundingClientRect().width];
            const label = element => element.tagName.toLowerCase() + (element.dataset.probe ? `[data-probe="${element.dataset.probe}"]` : '') +
                [...element.classList].map(name => `.${name}`).join('');
            try {
                await wait(150);
                const { elements, plan, kept } = window.brokenRun;
                let status;
                window.deliver({ action: 'getLayoutStatus' }, {}, value => { status = value; });
                const out = { errors: window.pageErrors || [], plan, kept, status: status.status, surface: status.surface.kind,
                    owners: document.querySelectorAll('[data-wgx-width]').length, roomy: elements.map(box) };
                window.store[keys.enabled] = false;
                window.deliverStorage({ [keys.enabled]: { newValue: false } }, 'sync');
                await wait(60);
                out.native = elements.map(box);
                out.labels = elements.map(label);
                report(out);
            } catch (error) {
                report({ error: String(error && error.stack || error) });
            }
        });
    }

    async function inParallel(jobs) {
        const results = [];
        let next = 0;
        await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, async (_, slot) => {
            while (next < jobs.length) {
                const index = next++;
                results[index] = await jobs[index](`profile-broken-${slot}`);
            }
        }));
        return results;
    }

    async function checkBrokenSelectors() {
        const started = Date.now();
        const fixtures = selected.map(target => ({ target, ...fixture(target) }));
        const load = (fx, name) => async profile => {
            const label = `${fx.target.id}: broken ${name || 'control'}`;
            const file = path.join(temp, `broken-${fx.target.id}-${name || 'control'}.html`);
            const tests = [fx.extra?.brokenSetup || '', `window.breakSelector = selectors => (${breakSelector})(selectors, ${JSON.stringify(name)});`]
                .map(script).join('');
            fs.writeFileSync(file, fx.page.replace('</head>', () => `${fx.styles}</head>`)
                .replace('</body>', () => `${tests}${fx.install(true)}${script(`(${brokenScenario})(${JSON.stringify(fx.target.id)});`)}</body>`));
            const result = await new Promise(resolve => execFile(chrome, chromeArgs(file, fx.expected.viewport || [1600, 1000], profile), chromeOptions,
                (error, stdout, stderr) => resolve({ stdout, stderr, status: error ? error.code : 0 })));
            const report = parseReport(label, result);
            assert(!report.error, `${label}: ${report.error}`);
            assert.deepStrictEqual(report.errors, [], `${label}: no page errors`);
            return report;
        };
        const controls = await inParallel(fixtures.map(fx => load(fx, null)));
        const runs = [];
        fixtures.forEach((fx, index) => {
            const control = controls[index];
            assert.deepStrictEqual([control.status, control.owners > 0], ['active', true], `${fx.target.id}: the unbroken fixture is widened`);
            assert(control.roomy.some(([, width], i) => Math.abs(width - control.native[i][1]) > 1), `${fx.target.id}: widening changes a measured width`);
            fx.optional = fx.expected.optionalSelectors || {};
            for (const name of Object.keys(fx.optional)) {
                assert(control.plan.some(entry => entry.name === name), `${fx.target.id}: optional selector ${name} is an adapter selector`);
            }
            fx.skipped = [];
            for (const entry of control.plan) {
                const visible = entry.items.filter(item => item.visible);
                if (!visible.length) fx.skipped.push(`${entry.name} (no visible match)`);
                else if (visible.every(item => item.tagOnly)) fx.skipped.push(`${entry.name} (tag names only)`);
                else runs.push({ fx, entry });
            }
        });
        const reports = await inParallel(runs.map(({ fx, entry }) => load(fx, entry.name)));
        runs.forEach(({ fx, entry }, index) => {
            const r = reports[index];
            const label = text => `${fx.target.id}: broken ${entry.name}: ${text}`;
            const tagOnly = entry.items.filter(item => item.tagOnly).map(item => item.item);
            assert.deepStrictEqual(r.kept.filter(item => !tagOnly.includes(item)), [], label('every class and attribute item stops matching'));
            if (entry.name in fx.optional) return;
            assert(['unsupported', 'notApplicable'].includes(r.status), label(`status is ${r.status} on a ${r.surface} surface, expected native`));
            assert.strictEqual(r.owners, 0, label('no element carries data-wgx-width'));
            r.native.forEach(([left, width], i) => {
                near(r.roomy[i][1], width, label(`${r.labels[i]} keeps its native width`));
                near(r.roomy[i][0], left, label(`${r.labels[i]} keeps its native position`));
            });
        });
        for (const fx of fixtures) {
            const own = runs.filter(run => run.fx === fx);
            const optional = own.filter(run => run.entry.name in fx.optional).length;
            console.log(`Broken selectors for ${fx.target.id}: ${own.length - optional} fall back to native, ${optional} optional` +
                (fx.skipped.length ? `; skipped ${fx.skipped.join(', ')}` : ''));
        }
        console.log(`Checked ${runs.length} broken selectors in ${((Date.now() - started) / 1000).toFixed(1)} s`);
    }

    for (const target of selected) {
        const { report, expected, extra, motionPage } = run(target);
        if (!extra?.pageScenario) check(target.id, report, expected);
        if (extra && extra.check) extra.check(report, expected, { assert, near });
        for (const viewport of expected.sidebarViewports || []) {
            const overhead = expected.viewport[0] - report.capped.viewport;
            const desktop = run(target, viewport + overhead);
            assert.strictEqual(desktop.report.capped.viewport, viewport, 'actual CSS layout viewport');
            extra.check(desktop.report, expected, { assert, near });
        }
        variants[target.id]?.forEach((variant, index) => checkVariant(target, variant, index));
        if (motionPage) await extra.runMotion(chrome, temp, motionPage, report, expected);
        console.log(`Passed generic site checks for ${target.id}`);
    }
    await checkBrokenSelectors();
    console.log(`Passed site regression for ${selected.map(target => target.id).join(', ')} (${temp}).`);
})().catch(error => { console.error(error); process.exitCode = 1; });
