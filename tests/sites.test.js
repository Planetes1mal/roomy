const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const built = file => read(`dist/${file}`);
const manifest = JSON.parse(built('manifest.json'));
const registry = require('../src/shared/sites.ts');
const utils = require('../src/shared/codecs.ts');
const sites = registry.SITES;
const plain = value => JSON.parse(JSON.stringify(value));
const exists = file => fs.existsSync(path.join(root, file));
const source = file => /^src\/.+\.(js|ts|css)$/.test(file) && exists(file);
const packaged = file => fs.existsSync(path.join(root, 'dist', file));

assert.ok(sites.length >= 2, 'the registry lists the supported sites');
assert.ok(sites.some(site => site.id === 'gemini') && sites.some(site => site.id === 'chatgpt'));

const ids = sites.map(site => site.id);
assert.deepStrictEqual([...new Set(ids)], plain(ids), 'site ids are unique');
const minorReleases = new Set();
for (const site of sites) {
    assert.match(site.id, /^[a-z][a-z0-9]*$/, `${site.id}: id is lowercase ASCII`);
    assert.ok(site.name.trim(), `${site.id}: name`);
    assert.match(site.url, /^https:\/\/[^/]+\/$/, `${site.id}: url is an https origin`);
    assert.ok(Array.isArray(site.matches) && site.matches.length, `${site.id}: matches`);
    for (const pattern of site.matches) assert.match(pattern, /^https:\/\/[^/*]+\/\*$/, `${site.id}: match pattern ${pattern}`);
    assert.ok(registry.matchesUrl(site.matches[0], site.url), `${site.id}: url matches its own pattern`);
    assert.ok(['required', 'optional'].includes(site.access), `${site.id}: access`);
    assert.match(site.since, /^\d+\.\d+\.\d+$/, `${site.id}: since`);
    const [sinceMajor, sinceMinor, sincePatch] = site.since.split('.').map(Number);
    assert.strictEqual(sincePatch, 0, `${site.id}: patch releases are for follow-up fixes`);
    if (sinceMinor > 0) {
        const release = `${sinceMajor}.${sinceMinor}`;
        assert.ok(!minorReleases.has(release), `${site.since}: a minor release adds at most one site`);
        minorReleases.add(release);
    }
    const [major, minor] = manifest.version.split('.').map(Number);
    assert.ok(site.since === `${major + 1}.0.0` || registry.compareVersions(site.since, `${major}.${minor + 1}.0`) <= 0,
        `${site.id}: since ${site.since} is later than the next minor release ${major}.${minor + 1}.0 and is not the next major ${major + 1}.0.0`);
    assert.ok(['core', 'legacy'].includes(site.runtime), `${site.id}: runtime`);
    assert.ok(['default', 'gemini-legacy'].includes(site.storage), `${site.id}: storage codec`);
    assert.ok(site.capabilities.length && site.capabilities.every(c => registry.CAPABILITIES.includes(c)), `${site.id}: capabilities`);
    assert.ok(site.capabilities.includes('width'), `${site.id}: conversation width is required`);
    if (site.runtime === 'core') {
        assert.ok(site.adapter && source(site.adapter.ts) && site.adapter.ts.endsWith('.ts'), `${site.id}: adapter module exists`);
        if (site.adapter.css) assert.ok(source(site.adapter.css), `${site.id}: adapter stylesheet`);
        const module = require(`../${site.adapter.ts}`);
        const adapter = module.default;
        assert.strictEqual(adapter.id, site.id, `${site.id}: the adapter module imports in Node without a DOM and exports its definition`);
        assert.ok(module.selectors === adapter.selectors && Object.keys(adapter.selectors).length, `${site.id}: adapter names its selectors`);
        assert.ok(typeof adapter.discover === 'function' && ['frame', 'beforePaint'].includes(adapter.watch.timing), `${site.id}: adapter discovers and watches`);
        const fixtures = `tests/e2e/fixtures/${site.id}`;
        assert.ok(exists(`${fixtures}/page.html`) && exists(`${fixtures}/expected.json`), `${site.id}: fixture page and expected values`);
        JSON.parse(read(`${fixtures}/expected.json`));
    } else {
        assert.ok(site.legacy && site.legacy.loadedFlag && site.legacy.takeoverEvent, `${site.id}: legacy markers`);
        for (const file of [...site.legacy.js, ...site.legacy.css]) {
            assert.ok(source(file), `${site.id}: legacy file ${file}`);
        }
        const content = built(`content/${site.id}.js`);
        assert.ok(content.includes(`window.${site.legacy.loadedFlag} = true`), `${site.id}: content script sets its loaded flag`);
        assert.ok(content.includes(`"${site.legacy.takeoverEvent}"`), `${site.id}: content script dispatches its takeover event`);
    }
    const script = registry.getContentScript(site.id);
    assert.strictEqual(script.id, `wider-${site.id}`);
    assert.deepStrictEqual(plain(script.js), [`content/${site.id}.js`], `${site.id}: one script bundle`);
    assert.deepStrictEqual(plain(script.css), [`content/${site.id}.css`], `${site.id}: one stylesheet bundle`);
    for (const file of [...script.js, ...script.css]) assert.ok(packaged(file), `${site.id}: ${file} is built`);
    const sources = registry.getBundleSources(site.id);
    for (const file of sources.css) assert.ok(source(file), `${site.id}: bundle stylesheet ${file} exists`);
    const bundle = built(`content/${site.id}.js`);
    const modules = [...bundle.matchAll(/^ {2}\/\/ (\S+)$/gm)].map(match => match[1]);
    if (sources.runtime === 'core') {
        assert.strictEqual(sources.adapter, site.adapter.ts, `${site.id}: the bundle entry is the adapter module`);
        assert.ok(modules.includes(site.adapter.ts) && modules.includes('src/content/runtime/boot.ts'), `${site.id}: the bundle boots the runtime with its adapter`);
        assert.deepStrictEqual(modules.filter(module => module.startsWith('src/content/sites/')), [site.adapter.ts], `${site.id}: one site module per bundle`);
        assert.ok(!modules.some(module => module.startsWith('src/content/core/') || module === 'src/content/globals.ts' ||
            module === 'src/content/timeline-bridge.ts'), `${site.id}: the bundle does not load the legacy core or its Timeline bridge`);
        assert.ok(bundle.includes(`"${registry.CORE_LOADED_FLAG}"`) && bundle.includes(`"${registry.CORE_TAKEOVER_EVENT}"`),
            `${site.id}: the runtime keeps the 3.4.2 core loaded flag and takeover event`);
    } else {
        assert.deepStrictEqual(plain(sources.js.slice(0, 1)), ['src/content/globals.ts'], `${site.id}: the registry and settings globals load first`);
        for (const file of sources.js) assert.ok(source(file), `${site.id}: bundle source ${file} exists`);
        const imported = module => module.startsWith('src/shared/') || module.startsWith('src/ui/') || module.startsWith('src/content/runtime/');
        assert.deepStrictEqual(modules.filter(module => !imported(module)), plain(sources.js), `${site.id}: the bundle runs its sources in registry order`);
        assert.ok(modules.slice(0, modules.indexOf('src/content/globals.ts')).every(module => module.startsWith('src/shared/')), `${site.id}: shared modules run before the globals entry`);
    }
}
for (const file of [...registry.CORE_JS, ...registry.CORE_CSS]) assert.ok(source(file), `core file ${file}`);

assert.deepStrictEqual(manifest.host_permissions, plain(registry.required().flatMap(site => site.matches)), 'required hosts');
assert.deepStrictEqual(manifest.host_permissions, ['https://gemini.google.com/*'],
    'new hosts must use optional_host_permissions so updates keep the existing install warnings');
assert.deepStrictEqual(manifest.optional_host_permissions, plain(registry.optional().flatMap(site => site.matches)), 'optional hosts');
assert.deepStrictEqual(manifest.permissions, ['storage', 'scripting', 'activeTab'],
    'storage, injection and toolbar access must keep the existing install warnings');
assert.strictEqual(manifest.minimum_chrome_version, '123',
    'the popup uses CSS and APIs up to Chrome 123 (field-sizing); older Chrome keeps the previous release');
assert.deepStrictEqual(manifest.content_scripts, plain(registry.required().map(site => {
    const script = registry.getContentScript(site.id);
    return { matches: script.matches, js: script.js, css: script.css, run_at: script.runAt };
})), 'static content scripts come from the registry');
assert.strictEqual(registry.required().length, 1, 'only Gemini is a required site');
assert.strictEqual(registry.required()[0].id, 'gemini');

for (const site of sites) {
    if (site.modeUrl) continue;
    assert.strictEqual(registry.forUrl(site.url), site);
    assert.strictEqual(registry.forUrl(`${site.url}chat/abc?x=1#y`), site);
}
const google = registry.get('googleaimode');
const notebook = registry.forUrl('https://notebook.google.com/notebook/example');
assert.strictEqual(notebook.id, 'notebooklm');
assert.strictEqual(notebook.access, 'optional');
assert.deepStrictEqual(plain(notebook.capabilities), ['width', 'navigation']);
assert.ok(registry.addedSince('3.3.2').includes(notebook), 'offer NotebookLM to users upgrading from 3.3.2');
assert.strictEqual(registry.forUrl('https://notebook.google.com.example.org/notebook/example'), null);
const grokSite = registry.forUrl('https://grok.com/c/example?rid=1');
assert.strictEqual(grokSite.id, 'grok');
assert.strictEqual(grokSite.access, 'optional');
assert.ok(registry.addedSince('3.4.2').includes(grokSite), 'offer Grok to users upgrading from 3.4.2');
assert.strictEqual(registry.forUrl('https://grok.com.example.org/c/example'), null);
const grokAdapter = require('../src/content/sites/grok.ts').default;
for (const pathname of ['/automations', '/automations/', '/tasks']) {
    globalThis.location = { pathname };
    assert.deepStrictEqual(plain(grokAdapter.discover(null, null)), { kind: 'notApplicable' }, `Grok ${pathname} stays native`);
}
delete globalThis.location;
assert.strictEqual(registry.forUrl('https://www.google.com/search?q=test&udm=50'), google);
for (const url of ['https://www.google.com/', 'https://www.google.com/search?q=test']) {
    assert.strictEqual(registry.candidateForUrl(url), google);
    assert.strictEqual(registry.forUrl(url), null, 'a search surface needs a positive mode signal');
}
assert.strictEqual(registry.candidateForUrl('https://www.google.com/maps'), null);
assert.strictEqual(registry.forUrl('https://example.com/'), null);
assert.strictEqual(registry.forUrl('http://gemini.google.com/'), null, 'only https matches');
assert.strictEqual(registry.forUrl('https://gemini.google.com.evil.example/'), null, 'host must match exactly');
assert.strictEqual(registry.forUrl(undefined), null);
assert.ok(registry.matchesUrl('https://*.example.com/*', 'https://a.b.example.com/x'));
assert.ok(!registry.matchesUrl('https://*.example.com/*', 'https://example.org/'));

const GLOBAL_KEYS = ['uiLanguage', 'uiTheme'];
const geminiTopLevel = utils.getSiteStorageKeys('gemini');
const syncKeys = [];
const localKeys = [];
for (const site of sites) {
    const keys = registry.getStorageKeys(site.id);
    const gemini = site.id === 'gemini';
    assert.deepStrictEqual(plain(keys), {
        enabled: `${site.id}Enabled`,
        navigation: `${site.id}MessageNavigationEnabled`,
        width: gemini ? null : `${site.id}WidthSettings`,
        reading: gemini ? null : `${site.id}ReadingSettings`,
        intro: `${site.id}IntroPending`
    }, `${site.id}: keep the storage keys used by existing installations`);
    for (const [name, key] of Object.entries(keys)) {
        if (key === null) {
            assert.strictEqual(site.storage, 'gemini-legacy', `${site.id}: only the Gemini codec uses top-level ${name} fields`);
            continue;
        }
        (name === 'intro' ? localKeys : syncKeys).push(key);
        assert.ok(!GLOBAL_KEYS.includes(key), `${site.id}: ${key} collides with a global key`);
        if (site.storage !== 'gemini-legacy') {
            assert.ok(!geminiTopLevel.includes(key), `${site.id}: ${key} collides with a Gemini top-level field`);
        }
    }
    assert.deepStrictEqual(plain(utils.getSiteKeys(site.id)), plain(keys), `${site.id}: settings layer exposes the same keys`);
    const own = utils.getSiteStorageKeys(site.id);
    assert.ok(own.includes(keys.enabled) && own.includes(keys.navigation), `${site.id}: storage keys include the switches`);
}
assert.deepStrictEqual([...new Set(syncKeys)], syncKeys, 'sync keys are unique');
assert.deepStrictEqual([...new Set(localKeys)], localKeys, 'local keys are unique');
for (const site of sites.filter(site => site.storage !== 'gemini-legacy')) {
    for (const other of sites.filter(other => other !== site)) {
        const overlap = utils.getSiteStorageKeys(site.id).filter(key => utils.getSiteStorageKeys(other.id).includes(key));
        assert.deepStrictEqual(plain(overlap), [], `${site.id} and ${other.id} share no storage keys`);
    }
}
assert.strictEqual(utils.CHATGPT_INTRO_KEY, 'chatgptIntroPending', 'ChatGPT keeps its 3.0 intro key');
assert.strictEqual(utils.CHATGPT_WIDTH_KEY, 'chatgptWidthSettings');
assert.strictEqual(utils.CHATGPT_READING_KEY, 'chatgptReadingSettings');

for (const site of sites) {
    const defaults = utils.normalizeSiteSettings({}, site.id);
    assert.strictEqual(defaults.siteEnabled, true);
    assert.strictEqual(defaults.navigationEnabled, site.capabilities.includes('navigation') ? true : undefined);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(defaults.chatWidthSetting)), { value: 1000, unit: 'px' });
    assert.strictEqual(defaults.messageFontSize, 100);
    assert.strictEqual(defaults.userFullWidth, false);
    assert.strictEqual('codeWrap' in defaults, site.capabilities.includes('codeWrap'), `${site.id}: codeWrap follows the capability`);
    const paused = utils.getSiteEnabledPatch(site.id, false);
    for (const other of sites) {
        assert.strictEqual(utils.normalizeSiteSettings(paused, other.id).siteEnabled, other === site ? false : true,
            `${site.id} pause does not pause ${other.id}`);
    }
    const reading = utils.getSiteReadingPatch({}, site.id, { messageFontSize: 130 });
    for (const other of sites.filter(other => other !== site)) {
        assert.strictEqual(utils.normalizeSiteSettings(reading, other.id).messageFontSize, 100,
            `${site.id} reading write does not reach ${other.id}`);
    }
    const width = utils.getSiteWidthStoragePayload({ chatWidthSetting: { value: 1200, unit: 'px' } }, site.id);
    for (const other of sites.filter(other => other !== site)) {
        assert.strictEqual(utils.normalizeSiteSettings(width, other.id).chatWidthSetting.value, 1000,
            `${site.id} width write does not reach ${other.id}`);
    }
    assert.strictEqual(utils.normalizeSiteSettings({ ...width, ...reading }, site.id).messageFontSize, 130,
        `${site.id}: width writes keep reading values`);
}

const longName = 'x'.repeat(40);
let total = 0;
for (const site of sites) {
    const settings = utils.normalizeSiteSettings({}, site.id);
    const presetsByUnit = Object.fromEntries(Object.entries(settings.presetsByUnit).map(([unit, presets]) =>
        [unit, presets.map(preset => ({ ...preset, name: longName }))]));
    const payload = {
        ...utils.getSiteWidthStoragePayload({ ...settings, presetsByUnit }, site.id),
        ...utils.getSiteReadingPatch({}, site.id, { messageFontSize: 150, messageCompactness: 50 }),
        ...utils.getSiteEnabledPatch(site.id, false),
        ...utils.getSiteNavigationPatch(site.id, false)
    };
    for (const [key, value] of Object.entries(payload)) {
        const size = key.length + JSON.stringify(value).length;
        assert.ok(size < 8192, `${site.id}: ${key} stays under the 8 KB per-item quota (${size})`);
        total += size;
    }
}
assert.ok(total < 80 * 1024, `storage.sync estimate ${total} bytes stays under 80 KB`);

assert.ok(registry.compareVersions('3.1.0', '3.0.1') > 0);
assert.ok(registry.compareVersions('3.0.1', '3.1.0') < 0);
assert.strictEqual(registry.compareVersions('3.1', '3.1.0'), 0);
assert.ok(registry.compareVersions('10.0.0', '9.9.9') > 0);
assert.deepStrictEqual(plain(registry.addedSince('2.8.0').map(site => site.id)), plain(registry.optional().map(site => site.id)));
assert.deepStrictEqual(plain(registry.addedSince('99.0.0')), []);
assert.strictEqual(registry.joinNames(['Gemini', 'ChatGPT', 'Claude'], 'en'), 'Gemini, ChatGPT, and Claude');
assert.strictEqual(registry.joinNames(['Gemini', 'ChatGPT'], 'zh-CN'), 'Gemini和ChatGPT');

console.log(`sites tests passed (${sites.length} sites: ${ids.join(', ')})`);
