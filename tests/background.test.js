const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, 'dist', file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const backgroundSource = read(manifest.background.service_worker);
const declared = manifest.content_scripts[0];
const plain = value => JSON.parse(JSON.stringify(value));

assert.strictEqual(manifest.background.service_worker, 'background.js');
assert.deepStrictEqual(manifest.host_permissions, manifest.content_scripts.flatMap(script => script.matches),
    'host permissions must match the declared sites');
assert.deepStrictEqual(manifest.host_permissions, ['https://gemini.google.com/*']);
assert.strictEqual(manifest.content_scripts.length, 1, 'optional sites must not have a static content script');

const registry = require('../src/shared/sites.ts');
const optional = registry.optional();
assert.ok(optional.length >= 1 && optional[0].id === 'chatgpt', 'ChatGPT is the first optional site');
const scriptFor = site => plain(registry.getContentScript(site.id));
const introKey = site => registry.getStorageKeys(site.id).intro;

const tabs = [
    { id: 1, url: 'https://gemini.google.com/app', loaded: false },
    { id: 2, url: 'https://gemini.google.com/app/abc123', loaded: true },
    { id: 3, url: 'https://gemini.google.com/app', loaded: false, discarded: true },
    { id: 4, url: 'https://gemini.google.com/app', loaded: false, fails: true },
    { id: 7, url: 'https://example.com/', loaded: false }
];
const siteTabs = {};
let nextId = 10;
for (const site of optional) {
    siteTabs[site.id] = [nextId, nextId + 1];
    tabs.push({ id: nextId++, url: site.paths ? site.url + 'search?udm=50' : `${site.url}c/example`, loaded: false, site: site.id });
    tabs.push({ id: nextId++, url: site.url, loaded: true, site: site.id });
}
const tabsById = new Map(tabs.map(tab => [tab.id, tab]));
const initiallyLoaded = new Map(tabs.map(tab => [tab.id, tab.loaded]));
const listeners = {};
const calls = [];
const queries = [];
const granted = Object.fromEntries(optional.map(site => [site.id, false]));
let registered = [];
let registrations = 0;
let updates = 0;
let unregistrations = 0;
const localStore = {};
let badgeText = '';
let popupOpens = 0;
let popupFails = false;
const syncStore = {};
const icons = new Map();

function siteOf(origins) {
    const site = optional.find(site => plain(site.matches).join() === Array.from(origins).join());
    assert.ok(site, `permissions are checked per site: ${Array.from(origins)}`);
    return site;
}

class FakeCanvas {
    constructor(width, height) { this.size = width * height; }
    getContext() {
        const size = this.size;
        return { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(size * 4).fill(200) }) };
    }
}

const sandbox = {
    console: { log() {}, error() {} },
    URL,
    fetch: async () => ({ blob: async () => ({}) }),
    createImageBitmap: async () => ({}),
    OffscreenCanvas: FakeCanvas,
    importScripts(file) {
        assert.fail(`the worker bundle carries the registry instead of importing ${file}`);
    },
    chrome: {
        permissions: {
            async contains(request) { return granted[siteOf(request.origins).id]; },
            onAdded: { addListener(listener) { listeners.onAdded = listener; } },
            onRemoved: { addListener(listener) { listeners.onRemoved = listener; } }
        },
        runtime: {
            getManifest() { return manifest; },
            getURL(file) { return 'chrome-extension://roomy/' + file; },
            onMessage: { addListener(listener) { listeners.onMessage = listener; } },
            onStartup: { addListener(listener) { listeners.onStartup = listener; } },
            onInstalled: { addListener(listener) { listeners.onInstalled = listener; } }
        },
        i18n: { getMessage: key => (key === 'badgeNew' ? 'NEW' : '') },
        storage: {
            onChanged: { addListener(listener) { listeners.onStorageChanged = listener; } },
            sync: {
                async get(keys) {
                    const list = Array.isArray(keys) ? keys : [keys];
                    return Object.fromEntries(list.filter(key => key in syncStore).map(key => [key, syncStore[key]]));
                }
            },
            local: {
                async get(keys) {
                    const list = Array.isArray(keys) ? keys : [keys];
                    return Object.fromEntries(list.filter(key => key in localStore).map(key => [key, localStore[key]]));
                },
                async set(values) { Object.assign(localStore, values); },
                async remove(keys) { for (const key of Array.isArray(keys) ? keys : [keys]) delete localStore[key]; }
            }
        },
        action: {
            async setBadgeBackgroundColor() {},
            async setBadgeText(details) { badgeText = details.text; },
            async setIcon(details) { icons.set(details.tabId, details.imageData ? 'grey' : 'normal'); },
            async openPopup() {
                if (popupFails) throw new Error('Browser window is not active.');
                popupOpens++;
            }
        },
        tabs: {
            onUpdated: { addListener(listener) { listeners.onTabUpdated = listener; } },
            async query(queryInfo) {
                queries.push(queryInfo);
                if (!queryInfo.url) return tabs.map(({ id }) => ({ id }));
                return tabs.filter(tab => queryInfo.url.some(pattern => pattern.endsWith('*')
                    ? tab.url.startsWith(pattern.slice(0, -1)) : tab.url === pattern))
                    .map(({ id, url, discarded }) => ({ id, url, discarded }));
            }
        },
        scripting: {
            async getRegisteredContentScripts({ ids }) { return registered.filter(script => ids.includes(script.id)); },
            async registerContentScripts(scripts) {
                registrations++;
                registered = registered.concat(scripts);
            },
            async updateContentScripts(scripts) {
                updates++;
                registered = registered.map(script => {
                    const update = scripts.find(next => next.id === script.id);
                    return update ? { ...script, ...update } : script;
                });
            },
            async unregisterContentScripts({ ids }) {
                unregistrations++;
                registered = registered.filter(script => !ids.includes(script.id));
            },
            async executeScript(injection) {
                const tab = tabsById.get(injection.target.tabId);

                if (injection.func) {
                    const flags = { widerGeminiContentLoaded: tab.site ? true : tab.loaded };
                    for (const site of optional) {
                        const flag = scriptFor(site).loadedFlag;
                        if (tab.site === site.id) flags[flag] = tab.loaded;
                        else if (!(flag in flags)) flags[flag] = true;
                    }
                    sandbox.window = flags;
                    const result = injection.func(...injection.args);
                    delete sandbox.window;
                    calls.push({ tabId: tab.id, type: 'check', immediate: injection.injectImmediately });
                    return [{ result }];
                }

                if (tab.fails) throw new Error('Frame with ID 0 was removed.');
                calls.push({ tabId: tab.id, type: 'js', files: injection.files, immediate: injection.injectImmediately });
                tab.loaded = true;
                return [{ result: undefined }];
            },
            async insertCSS(injection) {
                const tab = tabsById.get(injection.target.tabId);
                if (tab.fails) throw new Error('Frame with ID 0 was removed.');
                calls.push({ tabId: tab.id, type: 'css', files: injection.files });
            }
        }
    }
};
sandbox.globalThis = sandbox;
sandbox.self = sandbox;

const context = vm.createContext(sandbox);
vm.runInContext(backgroundSource, context, { filename: 'background.js' });

assert.ok(listeners.onStartup, 'browser startup must trigger re-injection');
assert.ok(listeners.onInstalled, 'install/update must trigger re-injection');

function typesFor(tabId) {
    return calls.filter(call => call.tabId === tabId).map(call => call.type);
}

function filesFor(tabId, type) {
    return plain(calls.find(call => call.tabId === tabId && call.type === type).files);
}

async function checkPermissionSequences(popup) {
    const events = ['grant', 'revoke', 'startup', 'recover'];
    const pairs = events.flatMap(first => events.map(second => [first, second]));
    const sequences = pairs.flatMap(pair => events.map(third => [...pair, third]));
    for (const site of optional) {
        const tab = tabsById.get(siteTabs[site.id][0]);
        const scriptId = scriptFor(site).id;
        const restore = () => new Promise(resolve => {
            assert.strictEqual(listeners.onMessage({ action: 'restoreSiteScript', site: site.id }, popup, resolve), true);
        });
        for (const sequence of sequences) {
            granted[site.id] = false;
            await listeners.onRemoved();
            tab.loaded = false;
            const trace = [site.id];
            for (const event of sequence) {
                trace.push(event);
                calls.length = 0;
                if (event === 'grant' || event === 'revoke') {
                    granted[site.id] = event === 'grant';
                    await listeners[event === 'grant' ? 'onAdded' : 'onRemoved']();
                } else if (event === 'startup') {
                    await listeners.onStartup();
                } else {
                    tab.loaded = false;
                    registered = registered.filter(script => script.id !== scriptId);
                    const replies = await Promise.all([restore(), restore()]);
                    assert.ok(replies.every(reply => reply.ok), trace.join(' → '));
                }
                const label = trace.join(' → ');
                assert.strictEqual(registered.filter(script => script.id === scriptId).length, Number(granted[site.id]), label);
                const injections = typesFor(tab.id).filter(type => type === 'js');
                assert.ok(injections.length <= 1, label);
                if (granted[site.id]) assert.ok(tab.loaded, label);
                else assert.deepStrictEqual(typesFor(tab.id), [], label);
            }
        }
        granted[site.id] = false;
        await listeners.onRemoved();
    }
}

async function checkReconcile() {
    const legacyRegistration = (id, js, css) => ({ id: `wider-${id}`, matches: plain(registry.get(id).matches),
        js, css, runAt: 'document_start', persistAcrossSessions: true });
    const shared342 = ['src/shared/sites.js', 'src/shared/settings-utils.js', 'src/content/message-navigation.js'];
    const core342 = ['src/content/core/runtime.js', 'src/content/core/width.js', 'src/content/core/reading.js', 'src/content/core/navigation.js'];
    registered = [
        legacyRegistration('chatgpt', [...shared342, 'src/content/chatgpt-content.js'],
            ['src/content/message-navigation.css', 'src/content/chatgpt-content.css']),
        legacyRegistration('claude', [...shared342, ...core342, 'src/content/sites/claude.js'],
            ['src/content/message-navigation.css', 'src/content/core/core.css', 'src/content/sites/claude.css'])
    ];
    granted.chatgpt = true;
    granted.claude = true;
    for (const id of ['chatgpt', 'claude']) tabsById.get(siteTabs[id][0]).loaded = false;
    calls.length = 0;
    const counts = () => ({ registrations, updates, unregistrations });
    let baseline = counts();
    await listeners.onInstalled({ reason: 'update', previousVersion: '3.4.2' });
    assert.deepStrictEqual(counts(), { ...baseline, updates: baseline.updates + 2 },
        'an update from 3.4.2 rewrites both stale registrations in place');
    for (const id of ['chatgpt', 'claude']) {
        const own = plain(registered.find(script => script.id === `wider-${id}`));
        assert.deepStrictEqual(own.js, [`content/${id}.js`], `${id}: the 3.4.2 registration now names the bundle`);
        assert.deepStrictEqual(own.css, [`content/${id}.css`], `${id}: the 3.4.2 registration now names the stylesheet bundle`);
        assert.deepStrictEqual(own.matches, plain(registry.get(id).matches));
        assert.strictEqual(own.runAt, 'document_start');
        assert.strictEqual(own.persistAcrossSessions, true);
        assert.deepStrictEqual(filesFor(siteTabs[id][0], 'js'), [`content/${id}.js`], `${id}: the open tab gets the bundle`);
    }
    assert.strictEqual(registered.length, 2);

    baseline = counts();
    calls.length = 0;
    await listeners.onStartup();
    await listeners.onInstalled({ reason: 'update', previousVersion: manifest.version });
    assert.deepStrictEqual(counts(), baseline, 'a matching registration is neither registered nor updated again');
    assert.deepStrictEqual(typesFor(siteTabs.claude[0]), ['check', 'check'], 'loaded tabs are only checked');

    granted.claude = false;
    baseline = counts();
    calls.length = 0;
    await listeners.onStartup();
    assert.ok(!registered.some(script => script.id === 'wider-claude'), 'a registration for a revoked host is removed at startup');
    assert.ok(registered.some(script => script.id === 'wider-chatgpt'), 'a granted registration stays');
    assert.deepStrictEqual(counts(), { ...baseline, unregistrations: baseline.unregistrations + 1 });
    assert.deepStrictEqual(typesFor(siteTabs.claude[0]), [], 'a revoked host is not injected');
    for (const site of optional) granted[site.id] = false;
    registered = [];
    registrations = 0;
    for (const tab of tabs) tab.loaded = initiallyLoaded.get(tab.id);
    calls.length = 0;
    queries.length = 0;
}

(async () => {
    await checkReconcile();
    await listeners.onStartup();

    assert.strictEqual(queries.length, 1, 'ungranted optional sites are not queried or injected');
    queries.forEach(query => assert.deepStrictEqual(Object.keys(query), ['url']));
    assert.deepStrictEqual(plain(queries[0].url), declared.matches);
    assert.strictEqual(registered.length, 0);
    for (const site of optional) assert.deepStrictEqual(typesFor(siteTabs[site.id][0]), [], `${site.id} stays native`);

    assert.deepStrictEqual(typesFor(1), ['check', 'css', 'js']);
    const css = calls.find(call => call.tabId === 1 && call.type === 'css');
    const js = calls.find(call => call.tabId === 1 && call.type === 'js');
    assert.deepStrictEqual(plain(css.files), declared.css);
    assert.deepStrictEqual(plain(js.files), declared.js);
    assert.strictEqual(js.immediate, true, 'injection must not wait for document_idle');

    assert.deepStrictEqual(typesFor(2), ['check']);

    assert.deepStrictEqual(typesFor(3), []);

    assert.deepStrictEqual(typesFor(4), ['check']);

    for (const site of optional) {
        calls.length = 0;
        granted[site.id] = true;
        await listeners.onAdded();
        const expected = scriptFor(site);
        const own = plain(registered.find(script => script.id === expected.id));
        assert.ok(own, `${site.id} is registered`);
        assert.deepStrictEqual(own.matches, plain(scriptFor(site).matches));
        assert.strictEqual(own.runAt, 'document_start');
        assert.strictEqual(own.persistAcrossSessions, true);
        assert.deepStrictEqual(own.js, expected.js);
        assert.deepStrictEqual(own.css, expected.css);
        assert.strictEqual(own.loadedFlag, undefined, 'registry-only fields are not passed to Chrome');
        assert.deepStrictEqual(own.js, [`content/${site.id}.js`]);
        assert.deepStrictEqual(own.css, [`content/${site.id}.css`]);
        for (const file of [...own.js, ...own.css]) assert.ok(fs.existsSync(path.join(root, 'dist', file)), `${file} is built`);
        const [fresh, loaded] = siteTabs[site.id];
        assert.deepStrictEqual(typesFor(fresh), ['check', 'css', 'js']);
        assert.deepStrictEqual(filesFor(fresh, 'css'), expected.css);
        assert.deepStrictEqual(filesFor(fresh, 'js'), expected.js);
        assert.deepStrictEqual(typesFor(loaded), ['check']);
        assert.deepStrictEqual(typesFor(7), [], 'unrelated sites must not be injected');
        assert.deepStrictEqual(typesFor(1), [], `${site.id} grant does not touch Gemini`);
        for (const other of optional.filter(other => other !== site && !granted[other.id])) {
            assert.deepStrictEqual(typesFor(siteTabs[other.id][0]), [], `${site.id} grant does not touch ${other.id}`);
            assert.ok(!registered.some(script => script.id === scriptFor(other).id), `${other.id} stays unregistered`);
        }
        granted[site.id] = false;
        await listeners.onRemoved();
        assert.ok(!registered.some(script => script.id === expected.id), `${site.id} revoke unregisters it`);
    }
    granted.chatgpt = true;
    await listeners.onAdded();
    assert.strictEqual(registered.length, 1);

    calls.length = 0;
    const before = registrations;
    await listeners.onInstalled();
    assert.deepStrictEqual(typesFor(1), ['check']);
    assert.deepStrictEqual(typesFor(siteTabs.chatgpt[0]), ['check']);
    await listeners.onStartup();
    assert.strictEqual(registrations, before, 'startup and install registration must be idempotent');

    registered = [];
    await listeners.onStartup();
    assert.strictEqual(registrations, before + 1);
    calls.length = 0;
    granted.chatgpt = false;
    await listeners.onRemoved();
    assert.strictEqual(registered.length, 0);
    assert.strictEqual(calls.length, 0);
    await listeners.onInstalled();
    assert.deepStrictEqual(typesFor(siteTabs.chatgpt[0]), [], 'revoked ChatGPT access must remain native');
    assert.strictEqual(popupOpens, 0, 'restoring scripts alone must not open the popup');
    assert.strictEqual(badgeText, '');

    assert.strictEqual(require('../src/shared/codecs.ts').CHATGPT_INTRO_KEY, introKey(optional[0]));
    assert.strictEqual(introKey(optional[0]), 'chatgptIntroPending', 'ChatGPT keeps the 3.0 intro key');

    const flagged = () => plain(optional.filter(site => localStore[introKey(site)]).map(site => site.id));
    const clearFlags = () => optional.forEach(site => delete localStore[introKey(site)]);
    const since = version => plain(registry.addedSince(version).map(site => site.id));
    await listeners.onInstalled({ reason: 'update', previousVersion: '2.8.0' });
    assert.deepStrictEqual(flagged(), plain(optional.map(site => site.id)), 'updating from 2.x flags every optional site');
    assert.ok(flagged().every(id => localStore[introKey({ id })] === 'update'));
    assert.strictEqual(badgeText, 'NEW');
    assert.strictEqual(popupOpens, 0, 'updates must not open the popup');

    badgeText = '';
    await listeners.onStartup();
    assert.strictEqual(badgeText, 'NEW');
    granted.chatgpt = true;
    await listeners.onAdded();
    assert.ok(!(introKey(optional[0]) in localStore), 'granting ChatGPT clears its flag');
    assert.deepStrictEqual(flagged(), since('3.0.0').filter(id => id !== 'chatgpt'));
    assert.strictEqual(badgeText, flagged().length ? 'NEW' : '', 'badge stays only while another ungranted site is flagged');
    for (const site of optional) granted[site.id] = true;
    await listeners.onAdded();
    assert.deepStrictEqual(flagged(), [], 'granting every site clears every flag');
    assert.strictEqual(badgeText, '');

    await listeners.onInstalled({ reason: 'install' });
    assert.strictEqual(popupOpens, 0);
    assert.strictEqual(badgeText, '');
    for (const site of optional) granted[site.id] = false;
    await listeners.onRemoved();

    await listeners.onInstalled({ reason: 'update', previousVersion: '3.0.1' });
    assert.deepStrictEqual(flagged(), since('3.0.1'), 'updating from 3.0.1 flags only sites added later');
    assert.strictEqual(badgeText, flagged().length ? 'NEW' : '');
    assert.strictEqual(popupOpens, 0);
    clearFlags();
    badgeText = '';
    const current = optional.reduce((latest, site) => registry.compareVersions(site.since, latest) > 0 ? site.since : latest, manifest.version);
    for (const details of [{ reason: 'update', previousVersion: current },
        { reason: 'update', previousVersion: '99.0.0' }, { reason: 'update' }, { reason: 'chrome_update' }]) {
        await listeners.onInstalled(details);
    }
    assert.deepStrictEqual(flagged(), []);
    assert.strictEqual(badgeText, '');

    await listeners.onInstalled({ reason: 'install' });
    assert.strictEqual(popupOpens, 1);
    assert.deepStrictEqual(flagged(), plain(optional.map(site => site.id)));
    assert.ok(flagged().every(id => localStore[introKey({ id })] === 'install'));
    assert.strictEqual(badgeText, 'NEW');

    clearFlags();
    badgeText = '';
    popupFails = true;
    calls.length = 0;
    await listeners.onInstalled({ reason: 'install' });
    assert.strictEqual(popupOpens, 1);
    assert.deepStrictEqual(flagged(), plain(optional.map(site => site.id)));
    assert.strictEqual(badgeText, 'NEW');
    assert.deepStrictEqual(typesFor(1), ['check']);

    const request = { action: 'restoreSiteScript', site: 'notebooklm' };
    const popup = { url: sandbox.chrome.runtime.getURL('popup/popup.html?site=notebooklm') };
    const restore = () => new Promise(resolve => {
        assert.strictEqual(listeners.onMessage(request, popup, resolve), true);
    });
    assert.strictEqual(listeners.onMessage(request, { url: registry.get('notebooklm').url }, () => {}), undefined);
    const notebook = tabsById.get(siteTabs.notebooklm[0]);
    notebook.loaded = false;
    calls.length = 0;
    await restore();
    assert.deepStrictEqual(calls, [], 'popup recovery cannot inject without site permission');
    granted.notebooklm = true;
    const registrationsBeforeRestore = registrations;
    const replies = await Promise.all([restore(), restore()]);
    assert(replies.every(reply => reply.ok));
    assert.strictEqual(registrations, registrationsBeforeRestore + 1);
    assert.deepStrictEqual(typesFor(notebook.id), ['check', 'css', 'js', 'check']);
    assert(registered.some(script => script.id === 'wider-notebooklm'));
    assert(calls.every(call => siteTabs.notebooklm.includes(call.tabId)));
    calls.length = 0;
    notebook.loaded = false;
    await restore();
    assert.strictEqual(registrations, registrationsBeforeRestore + 1, 'existing registration is reused');
    assert.deepStrictEqual(typesFor(notebook.id), ['check', 'css', 'js'], 'the already open tab still gets its receiver');

    await checkPermissionSequences(popup);
    const scripting = sandbox.chrome.scripting;
    const register = scripting.registerContentScripts;
    let revoked;
    scripting.registerContentScripts = async scripts => {
        granted.notebooklm = false;
        revoked = listeners.onRemoved();
        return register(scripts);
    };
    try {
        granted.notebooklm = true;
        assert.ok((await restore()).ok);
        assert.ok(revoked, 'the permission was revoked during registration');
        await revoked;
        assert.ok(!registered.some(script => script.id === 'wider-notebooklm'), 'revocation outlasts an in-flight registration');
        calls.length = 0;
        await restore();
        assert.deepStrictEqual(calls, [], 'a retry after revocation cannot inject');
    } finally {
        scripting.registerContentScripts = register;
    }
    const options = { url: sandbox.chrome.runtime.getURL('options/options.html#notebooklm/widths') };
    assert.strictEqual(listeners.onMessage(request, options, () => {}), true, 'the settings page may restore a site script');
    assert.strictEqual(listeners.onMessage(request, { url: sandbox.chrome.runtime.getURL('other.html') }, () => {}), undefined);

    const stale = registry.SITES.map(site => site.id === 'gemini' ? 'taskPresetUndo' : `${site.id}TaskPresetUndo`);
    for (const key of stale) localStore[key] = { state: 'ready', snapshot: {} };
    localStore.chatgptIntroPending = 'update';
    await listeners.onInstalled({ reason: 'install' });
    assert.ok(stale.every(key => key in localStore), 'a fresh install leaves local records alone');
    await listeners.onInstalled({ reason: 'update', previousVersion: manifest.version });
    assert.deepStrictEqual(stale.filter(key => key in localStore), [], 'an update removes every task preset undo record');
    assert.ok('chatgptIntroPending' in localStore, 'the cleanup keeps other local records');
    await listeners.onInstalled({ reason: 'update', previousVersion: manifest.version });
    assert.deepStrictEqual(stale.filter(key => key in localStore), [], 'running the cleanup again changes nothing');

    icons.clear();
    syncStore.chatgptEnabled = false;
    listeners.onStorageChanged({ chatgptEnabled: { newValue: false } }, 'sync');
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepStrictEqual(siteTabs.chatgpt.map(id => icons.get(id)), ['grey', 'grey'], 'turning a site off greys its tabs');
    assert.strictEqual(icons.get(1), undefined, 'other sites keep their icon');
    const googleTabs = siteTabs.googleaimode.map(id => tabsById.get(id));
    syncStore.googleaimodeEnabled = false;
    listeners.onStorageChanged({ googleaimodeEnabled: { newValue: false } }, 'local');
    listeners.onStorageChanged({ googleaimodeEnabled: { newValue: false } }, 'sync');
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepStrictEqual(googleTabs.map(tab => icons.get(tab.id)), ['grey', undefined], 'Google only greys AI Mode pages');
    delete syncStore.chatgptEnabled;
    listeners.onStorageChanged({ chatgptEnabled: { newValue: true } }, 'sync');
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepStrictEqual(siteTabs.chatgpt.map(id => icons.get(id)), ['normal', 'normal'], 'turning it back on restores the icon');
    icons.clear();
    await listeners.onTabUpdated(7, { url: 'https://example.com/' }, { id: 7, url: 'https://example.com/' });
    await listeners.onTabUpdated(12, { status: 'loading' }, { id: 12, url: 'https://claude.ai/' });
    assert.deepStrictEqual([...icons.keys()], [], 'unsupported pages and in-progress loads are left alone');
    await listeners.onTabUpdated(siteTabs.googleaimode[0], { status: 'complete' }, googleTabs[0]);
    assert.strictEqual(icons.get(siteTabs.googleaimode[0]), 'grey', 'a reloaded tab of a site that is off turns grey');
    const asked = [];
    let refuse = true;
    sandbox.chrome.permissions.addHostAccessRequest = async request => {
        if (refuse) {
            refuse = false;
            throw new Error('Extension cannot add a host access request due to rate limiting.');
        }
        asked.push(request);
    };
    for (const site of optional) granted[site.id] = site.id !== 'deepseek';
    await listeners.onTabUpdated(7, { status: 'loading' }, { id: 7 });
    await listeners.onTabUpdated(7, { status: 'complete' }, { id: 7 });
    await listeners.onTabUpdated(7, { status: 'complete' }, { id: 7 });
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepStrictEqual(plain(asked), [{ tabId: 7, pattern: registry.get('deepseek').matches[0] }], 'a finished load asks Chrome to show the access request for the missing site; a refused request is ignored');
    asked.length = 0;
    await listeners.onStartup();
    assert.deepStrictEqual(asked.map(request => request.tabId), tabs.map(tab => tab.id), 'startup asks in every open tab, whose URL Roomy cannot read');
    asked.length = 0;
    granted.deepseek = true;
    await listeners.onTabUpdated(7, { status: 'complete' }, { id: 7 });
    await listeners.onStartup();
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepStrictEqual(plain(asked), [], 'with every site granted Roomy asks for nothing');
    granted.googleaimode = false;
    await listeners.onTabUpdated(7, { status: 'complete' }, { id: 7 });
    await listeners.onStartup();
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepStrictEqual(plain(asked), [], 'a missing Google grant asks for nothing, so ordinary Google searches stay quiet');
    granted.googleaimode = true;
    granted.deepseek = false;
    await listeners.onRemoved({ origins: registry.get('deepseek').matches });
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.strictEqual(asked.length, tabs.length, 'removing a site asks again in open tabs');
    console.log(`background tests passed (${optional.length} optional sites)`);
})().catch(error => {
    console.error(error);
    process.exit(1);
});
