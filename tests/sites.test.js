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
const exists = file => fs.existsSync(path.join(root, file));
const packaged = file => fs.existsSync(path.join(root, 'dist', file));

const ids = sites.map(site => site.id);
assert.deepStrictEqual([...new Set(ids)], ids, 'site ids are unique');
const minorReleases = new Set();
for (const site of sites) {
    assert.match(site.id, /^[a-z][a-z0-9]*$/, `${site.id}: id is lowercase ASCII`);
    assert.ok(site.name.trim(), `${site.id}: name`);
    assert.match(site.url, /^https:\/\/[^/]+\/$/, `${site.id}: url is an https origin`);
    for (const pattern of site.matches) assert.match(pattern, /^https:\/\/[^/*]+\/\*$/, `${site.id}: match pattern ${pattern}`);
    assert.ok(site.matches.includes(`${site.url}*`), `${site.id}: url matches its own pattern`);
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
    assert.ok(site.capabilities.includes('width'), `${site.id}: conversation width is required`);
    const module = require(`../${site.adapter.ts}`);
    const adapter = module.default;
    assert.strictEqual(adapter.id, site.id, `${site.id}: the adapter module imports in Node without a DOM and exports its definition`);
    assert.ok(Object.keys(adapter.selectors).length, `${site.id}: adapter names its selectors`);
    if (site.id === 'deepseek') {
        const names = Object.values(adapter.selectors).join(' ').match(/\.[\w-]+/g);
        assert.deepStrictEqual(names.filter(name => !/^\.(ds|md)-/.test(name)), [], 'other DeepSeek class names are build hashes that change with each build');
    }
    const fixtures = `tests/e2e/fixtures/${site.id}`;
    if (['chatgpt', 'gemini'].includes(site.id)) {
        assert.ok(!exists(fixtures), `${site.id}: a site with dedicated suites has no generic fixture`);
    } else {
        assert.ok(exists(`${fixtures}/page.html`) && exists(`${fixtures}/expected.json`), `${site.id}: fixture page and expected values`);
        JSON.parse(read(`${fixtures}/expected.json`));
    }
    const script = registry.getContentScript(site);
    assert.strictEqual(script.id, `wider-${site.id}`);
    assert.deepStrictEqual(script.js, [`content/${site.id}.js`], `${site.id}: one script bundle`);
    assert.deepStrictEqual(script.css, [`content/${site.id}.css`], `${site.id}: one stylesheet bundle`);
    for (const file of [...script.js, ...script.css]) assert.ok(packaged(file), `${site.id}: ${file} is built`);
    const bundle = built(`content/${site.id}.js`);
    const modules = [...bundle.matchAll(/^ {2}\/\/ (\S+)$/gm)].map(match => match[1]);
    assert.ok(modules.includes(site.adapter.ts) && modules.includes('src/content/runtime/boot.ts'), `${site.id}: the bundle boots the runtime with its adapter`);
    assert.deepStrictEqual(modules.filter(module => module.startsWith('src/content/sites/')), [site.adapter.ts], `${site.id}: one site module per bundle`);
    assert.ok(!modules.includes('src/content/globals.ts'), `${site.id}: the bundle does not load the page globals`);
    assert.ok(bundle.includes(`"${registry.CORE_LOADED_FLAG}"`) && bundle.includes(`"${registry.CORE_TAKEOVER_EVENT}"`) &&
        registry.LEGACY_TAKEOVER_EVENTS.every(event => bundle.includes(`"${event}"`)),
        `${site.id}: the runtime keeps the 3.4.2 core loaded flag and dispatches every 3.4.2 takeover event`);
}

assert.deepStrictEqual([registry.CORE_LOADED_FLAG, registry.CORE_TAKEOVER_EVENT, ...registry.LEGACY_TAKEOVER_EVENTS],
    ['widerCoreContentLoaded', 'wider-core-takeover', 'wider-gemini-takeover', 'wider-chatgpt-takeover'],
    '3.4.2 scripts in open tabs listen for these names, so they never change');
assert.deepStrictEqual(manifest.host_permissions, ['https://gemini.google.com/*'],
    'new hosts must use optional_host_permissions so updates keep the existing install warnings');
assert.deepStrictEqual(manifest.optional_host_permissions, registry.optional().flatMap(site => site.matches), 'optional hosts');
assert.deepStrictEqual(manifest.permissions, ['storage', 'scripting', 'activeTab'],
    'storage, injection and toolbar access must keep the existing install warnings');
assert.strictEqual(manifest.minimum_chrome_version, '123',
    'the popup uses CSS and APIs up to Chrome 123 (field-sizing); older Chrome keeps the previous release');
assert.deepStrictEqual(manifest.content_scripts, sites.filter(site => site.access === 'required').map(site => {
    const script = registry.getContentScript(site);
    return { matches: script.matches, js: script.js, css: script.css, run_at: script.runAt };
}), 'static content scripts come from the registry');
assert.deepStrictEqual(sites.filter(site => site.access === 'required').map(site => site.id), ['gemini'], 'only Gemini is a required site');

for (const site of sites) {
    if (site.modeUrl) continue;
    assert.strictEqual(registry.forUrl(site.url), site);
    assert.strictEqual(registry.forUrl(`${site.url}chat/abc?x=1#y`), site);
}
const google = registry.get('googleaimode');
const notebook = registry.forUrl('https://notebook.google.com/notebook/example');
assert.strictEqual(notebook.id, 'notebooklm');
assert.strictEqual(notebook.access, 'optional');
assert.deepStrictEqual(notebook.capabilities, ['width', 'navigation']);
assert.ok(registry.addedSince('3.3.2').includes(notebook), 'offer NotebookLM to users upgrading from 3.3.2');
const grokSite = registry.forUrl('https://grok.com/c/example?rid=1');
assert.strictEqual(grokSite.id, 'grok');
assert.strictEqual(grokSite.access, 'optional');
assert.ok(registry.addedSince('3.4.2').includes(grokSite), 'offer Grok to users upgrading from 3.4.2');
const grokAdapter = require('../src/content/sites/grok.ts').default;
for (const pathname of ['/automations', '/automations/', '/tasks']) {
    globalThis.location = { pathname };
    assert.deepStrictEqual(grokAdapter.discover(null, null), { kind: 'notApplicable' }, `Grok ${pathname} stays native`);
}
delete globalThis.location;
assert.strictEqual(registry.forUrl('https://www.google.com/search?q=test&udm=50'), google);
for (const url of ['https://www.google.com/', 'https://www.google.com/search?q=test']) {
    assert.strictEqual(registry.candidateForUrl(url), google);
    assert.strictEqual(registry.forUrl(url), null, 'a search surface needs a positive mode signal');
}
assert.strictEqual(registry.candidateForUrl('https://www.google.com/maps'), null);
assert.strictEqual(registry.forUrl('http://gemini.google.com/'), null, 'only https matches');
assert.strictEqual(registry.forUrl('https://gemini.google.com.evil.example/'), null, 'host must match exactly');
assert.strictEqual(registry.forUrl(undefined), null);
assert.strictEqual(registry.forUrl('blob:https://gemini.google.com/x'), null, 'a blob tab is not a site page');

for (const site of sites) {
    const keys = registry.getStorageKeys(site.id);
    const gemini = site.id === 'gemini';
    assert.deepStrictEqual(keys, {
        enabled: `${site.id}Enabled`,
        navigation: `${site.id}MessageNavigationEnabled`,
        width: gemini ? null : `${site.id}WidthSettings`,
        reading: gemini ? null : `${site.id}ReadingSettings`,
        intro: `${site.id}IntroPending`
    }, `${site.id}: keep the storage keys used by existing installations`);
    const own = utils.getSiteStorageKeys(site.id);
    assert.ok(own.includes(keys.enabled) && own.includes(keys.navigation), `${site.id}: storage keys include the switches`);
}
for (const site of sites.filter(site => site.storage !== 'gemini-legacy')) {
    for (const other of sites.filter(other => other !== site)) {
        const overlap = utils.getSiteStorageKeys(site.id).filter(key => utils.getSiteStorageKeys(other.id).includes(key));
        assert.deepStrictEqual(overlap, [], `${site.id} and ${other.id} share no storage keys`);
    }
}

for (const site of sites) {
    const defaults = utils.normalizeSiteSettings({}, site.id);
    assert.strictEqual(defaults.siteEnabled, true);
    assert.strictEqual(defaults.navigationEnabled, site.capabilities.includes('navigation') ? true : undefined);
    assert.deepStrictEqual(defaults.chatWidthSetting, { value: 1000, unit: 'px' });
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
    assert.strictEqual(utils.normalizeSiteSettings({ ...reading, ...width }, site.id).messageFontSize, 130,
        `${site.id}: width writes keep reading values`);
}

assert.ok(registry.compareVersions('3.1.0', '3.0.1') > 0);
assert.ok(registry.compareVersions('3.0.1', '3.1.0') < 0);
assert.strictEqual(registry.compareVersions('3.1', '3.1.0'), 0);
assert.ok(registry.compareVersions('10.0.0', '9.9.9') > 0);

console.log(`sites tests passed (${sites.length} sites: ${ids.join(', ')})`);
