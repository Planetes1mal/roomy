const assert = require('assert');
const model = require('../src/ui/model.ts');
const { normalizeSiteSettings } = require('../src/shared/codecs.ts');
const { SITES } = require('../src/shared/sites.ts');

const ids = SITES.map(site => site.id);
const settingsFrom = stored => Object.fromEntries(ids.map(id => [id, normalizeSiteSettings(stored, id)]));
const allGranted = Object.fromEntries(ids.map(id => [id, true]));
const onlyGemini = Object.fromEntries(ids.map(id => [id, id === 'gemini']));
const inputs = patch => ({ tabSite: 'chatgpt', page: 'ok', settings: settingsFrom({}), granted: allGranted,
    fresh: [], reloaded: false, ...patch });

let view = model.popupView(inputs({ tabSite: null, granted: onlyGemini,
    settings: settingsFrom({ claudeEnabled: false }) }));
assert.strictEqual(view.kind, 'unsupportedPage');
assert.deepStrictEqual(view.sites.map(row => row.site), ids, 'the unsupported page lists every site in registry order');
assert.deepStrictEqual(Object.fromEntries(view.sites.map(row => [row.site, row.status])),
    { gemini: 'on', chatgpt: 'needsAccess', claude: 'needsAccess', deepseek: 'needsAccess', googleaimode: 'needsAccess', notebooklm: 'needsAccess', grok: 'needsAccess' });
assert.deepStrictEqual(view.missing, ids.slice(1));

view = model.popupView(inputs({ tabSite: null, settings: settingsFrom({ claudeEnabled: false }) }));
assert.strictEqual(view.sites.find(row => row.site === 'claude').status, 'off', 'a granted, paused site reads off');
assert.deepStrictEqual(view.missing, [], 'nothing is missing once every site is granted');

view = model.popupView(inputs({ granted: onlyGemini, settings: settingsFrom({ chatgptEnabled: false }), page: 'outdated' }));
assert.deepStrictEqual(view, { kind: 'needsAccess', site: 'chatgpt' },
    'missing access wins over a paused site and an outdated page');

const withheld = { ...allGranted, gemini: false };
view = model.popupView(inputs({ tabSite: 'gemini', granted: withheld }));
assert.deepStrictEqual(view, { kind: 'needsAccess', site: 'gemini' },
    'a required site whose access the user withheld needs access again');

view = model.popupView(inputs({ settings: settingsFrom({ chatgptEnabled: false }), page: 'widthUnknown' }));
assert.deepStrictEqual(view, { kind: 'off', site: 'chatgpt' }, 'a paused site reads off before page conditions');

view = model.popupView(inputs({}));
assert.strictEqual(view.kind, 'ready');
assert.strictEqual(view.panel.site, 'chatgpt');
assert.strictEqual(view.panel.reading, true);
assert.strictEqual(view.reloaded, false);

view = model.popupView(inputs({ page: 'outdated' }));
assert.deepStrictEqual([view.kind, view.cause], ['pageOutdated', 'outdated']);
view = model.popupView(inputs({ page: 'unavailable' }));
assert.deepStrictEqual([view.kind, view.cause], ['pageOutdated', 'unavailable'], 'an unreachable page also asks for a reload');
for (const page of ['widthUnknown', 'readingUnknown', 'notApplicable', 'loading']) {
    view = model.popupView(inputs({ page }));
    assert.deepStrictEqual([view.kind, view.reason], ['layoutUnknown', page], `${page} keeps its reason`);
}

view = model.popupView(inputs({ fresh: ['claude', 'deepseek'], granted: { ...allGranted, deepseek: false }, reloaded: true }));
assert.deepStrictEqual([view.kind, view.fresh, view.reloaded], ['ready', ['deepseek'], true],
    'the new-site line keeps only sites that still lack access');

view = model.popupView(inputs({ tabSite: 'googleaimode' }));
assert.strictEqual(view.panel.reading, false, 'width-only sites have no text controls');

const width = stored => model.widthChoice(normalizeSiteSettings(stored, 'chatgpt'));
assert.strictEqual(width({}), 1, 'the default 1000 px width is the second shortcut');
assert.strictEqual(width({ chatgptWidthSettings: { widthEnabled: false } }), 'original');
assert.strictEqual(width({ chatgptWidthSettings: { chatWidthSetting: { value: 2000, unit: 'px' } } }), 4);
assert.strictEqual(width({ chatgptWidthSettings: { chatWidthSetting: { value: 1500, unit: 'px' } } }), null);
assert.strictEqual(width({ chatgptWidthSettings: { chatWidthSetting: { value: 80, unit: 'percent' } } }), 2);

const spacing = reading => model.spacingStep(normalizeSiteSettings({ chatgptReadingSettings: reading }, 'chatgpt'));
assert.strictEqual(spacing({}), 'original');
assert.strictEqual(spacing({ messageCompactness: 50 }), 'compact');
assert.strictEqual(spacing({ messageCompactness: 100 }), 'tighter');
assert.strictEqual(spacing({ messageCompactness: 30 }), null, 'an in-between compactness matches no step');
assert.strictEqual(spacing({ messageCompactness: 50, messageSpacingCustom: true }), 'custom');

for (const [hash, section] of [
    ['', { kind: 'site', site: 'gemini', widths: false }],
    ['#chatgpt', { kind: 'site', site: 'chatgpt', widths: false }],
    ['#claude/widths', { kind: 'site', site: 'claude', widths: true }],
    ['#nowhere/widths', { kind: 'site', site: 'gemini', widths: false }],
    ['#general', { kind: 'general' }],
    ['#diagnostics', { kind: 'diagnostics' }]
]) {
    assert.deepStrictEqual(model.parseSection(hash), section, `parse ${hash || '(empty)'}`);
}
for (const hash of ['#chatgpt', '#claude/widths', '#general', '#diagnostics']) {
    assert.strictEqual(model.sectionHash(model.parseSection(hash)), hash, `${hash} round-trips`);
}

let settings = model.settingsView(model.parseSection('#gemini'), settingsFrom({}), onlyGemini);
assert.deepStrictEqual(settings.page.rows, ['siteEnabled', 'timeline', 'userFullWidth', 'codeWrap']);
assert.deepStrictEqual(settings.page.popup, ['width', 'textSize', 'spacing']);
assert.deepStrictEqual(settings.missing, ids.slice(1));
assert.deepStrictEqual(settings.nav.map(row => row.status), ['on', ...ids.slice(1).map(() => 'needsAccess')]);
settings = model.settingsView(model.parseSection('#deepseek'), settingsFrom({}), allGranted);
assert.deepStrictEqual(settings.page.rows, ['siteEnabled', 'userFullWidth'], 'DeepSeek has its own message navigation, so Roomy adds no Timeline');
settings = model.settingsView(model.parseSection('#notebooklm'), settingsFrom({ notebooklmEnabled: false }), allGranted);
assert.deepStrictEqual([settings.page.rows, settings.page.popup, settings.page.status],
    [['siteEnabled', 'timeline'], ['width'], 'off']);
settings = model.settingsView(model.parseSection('#general'), settingsFrom({}), allGranted);
assert.deepStrictEqual([settings.page, settings.missing], [null, []]);

const chatgpt = normalizeSiteSettings({}, 'chatgpt');
const styled = normalizeSiteSettings({ chatgptReadingSettings: { messageFontSize: 120 } }, 'chatgpt');
const status = patch => ({ site: 'chatgpt', protocolVersion: 2, siteEnabled: true, widthEnabled: true, status: 'active', ...patch });
for (const [read, settings, expected, label] of [
    [undefined, chatgpt, 'ok', 'no reply'],
    ['failed', chatgpt, 'unavailable', 'the page did not answer'],
    [status({ site: 'claude' }), chatgpt, 'ok', 'another site answered'],
    [status({ protocolVersion: 1 }), chatgpt, 'outdated', 'an older protocol'],
    [status({ status: 'unsupported' }), chatgpt, 'widthUnknown', 'unknown width layout'],
    [status({ status: 'unsupported', widthEnabled: false }), chatgpt, 'ok', 'Original width hides the width layout state'],
    [status({ status: 'loading' }), chatgpt, 'loading', 'loading'],
    [status({ status: 'notApplicable' }), chatgpt, 'notApplicable', 'not a conversation'],
    [status({ reading: { status: 'unsupported' } }), chatgpt, 'ok', 'unknown reading layout without reading changes'],
    [status({ reading: { status: 'unsupported' } }), styled, 'readingUnknown', 'unknown reading layout with a larger text size'],
    [status({}), chatgpt, 'ok', 'a healthy page']
]) {
    assert.strictEqual(model.pageCondition('chatgpt', read, settings), expected, label);
}

console.log('ui model tests passed');

{
    const { names } = require('../src/ui/text.ts');
    assert.strictEqual(names(['ChatGPT', 'DeepSeek', 'NotebookLM'], 'zh-CN'), 'ChatGPT、DeepSeek 和 NotebookLM', 'Chinese lists space Latin names from Han text');
    assert.strictEqual(names(['DeepSeek', 'NotebookLM'], 'zh-TW'), 'DeepSeek 和 NotebookLM');
    assert.strictEqual(names(['DeepSeek', 'NotebookLM'], 'ja'), 'DeepSeek、NotebookLM', 'other languages keep the list as formatted');
}
