import { SITES, addedSince, forUrl, getContentScript, getStorageKeys, optional, type Site, type SiteContentScript } from './shared/sites.ts';
import type { BackgroundMessage, RestoreReply } from './shared/protocol.ts';

type Registration = Omit<SiteContentScript, 'loadedFlag'>;

const EXTENSION_PAGES = ['popup/popup.html', 'options/options.html'];
const STALE_LOCAL_KEYS = SITES.map(site => site.storage === 'gemini-legacy' ? 'taskPresetUndo' : `${site.id}TaskPresetUndo`);
const ENABLED_KEYS = new Map(SITES.map(site => [getStorageKeys(site.id).enabled, site]));
let greyIcon: Promise<Record<number, ImageData>> | null = null;

let permissionUpdate: Promise<unknown> = Promise.resolve();

async function isContentScriptLoaded(tabId: number, loadedFlag: string): Promise<boolean> {
    const results = await chrome.scripting.executeScript({
        target: { tabId },
        injectImmediately: true,
        func: (flag: string) => (window as unknown as Record<string, unknown>)[flag] === true,
        args: [loadedFlag]
    });
    return Boolean(results && results[0] && results[0].result);
}

async function injectContentScript(tab: chrome.tabs.Tab, contentScript: SiteContentScript) {
    if (tab.id === undefined || tab.discarded) return;
    if (await isContentScriptLoaded(tab.id, contentScript.loadedFlag)) return;

    await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: contentScript.css
    });
    await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        injectImmediately: true,
        files: contentScript.js
    });
    console.log('[Roomy] Injected content script into tab', tab.id);
}

async function injectIntoOpenTabs(contentScript: SiteContentScript) {
    try {
        const tabs = await chrome.tabs.query({ url: contentScript.matches });
        await Promise.all(tabs.map(async tab => {
            try {
                await injectContentScript(tab, contentScript);
            } catch (e) {
                console.log('[Roomy] Skipped tab', tab.id, (e as Error).message);
            }
        }));
    } catch (e) {
        console.log('[Roomy] Could not query site tabs', (e as Error).message);
    }
}

function isGranted(site: Site): Promise<boolean> {
    return chrome.permissions.contains({ origins: site.matches });
}

function isCurrent(registered: chrome.scripting.RegisteredContentScript, wanted: Registration): boolean {
    return (Object.keys(wanted) as (keyof Registration)[])
        .every(key => JSON.stringify(registered[key]) === JSON.stringify(wanted[key]));
}

async function reconcile(site: Site) {
    const contentScript = getContentScript(site.id)!;
    if (site.access === 'required') {
        await injectIntoOpenTabs(contentScript);
        return;
    }
    const { loadedFlag, ...wanted } = contentScript;
    const granted = await isGranted(site);
    const [registered] = await chrome.scripting.getRegisteredContentScripts({ ids: [wanted.id] });
    if (!granted) {
        if (registered) await chrome.scripting.unregisterContentScripts({ ids: [wanted.id] });
        return;
    }
    if (!registered) await chrome.scripting.registerContentScripts([wanted]);
    else if (!isCurrent(registered, wanted)) await chrome.scripting.updateContentScripts([wanted]);
    await injectIntoOpenTabs(contentScript);
}

function queuePermissionUpdate<T>(operation: () => Promise<T>): Promise<T> {
    const run = permissionUpdate.then(operation);
    permissionUpdate = run.catch(() => {});
    return run;
}

function reconcileAll(sites: Site[]) {
    return queuePermissionUpdate(async () => {
        for (const site of sites) {
            try {
                await reconcile(site);
            } catch (error) {
                console.error(`[Roomy] Could not update ${site.name} permission:`, error);
            }
        }
    });
}

async function greyImage(file: string, size: number): Promise<ImageData> {
    const bitmap = await createImageBitmap(await (await fetch(chrome.runtime.getURL(file))).blob());
    const context = new OffscreenCanvas(size, size).getContext('2d')!;
    context.drawImage(bitmap, 0, 0, size, size);
    const image = context.getImageData(0, 0, size, size);
    const pixels = image.data;
    for (let i = 0; i < pixels.length; i += 4) {
        const grey = Math.round(0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!);
        const soft = Math.round(grey * 0.55 + 140 * 0.45);
        pixels[i] = soft;
        pixels[i + 1] = soft;
        pixels[i + 2] = soft;
    }
    return image;
}

function greyIcons(): Promise<Record<number, ImageData>> {
    greyIcon ??= Promise.all([greyImage('icons/icon16.png', 16), greyImage('icons/icon48.png', 32)])
        .then(([small, large]) => ({ 16: small, 32: large }));
    return greyIcon;
}

async function paintTab(tabId: number, off: boolean) {
    try {
        if (off) await chrome.action.setIcon({ tabId, imageData: await greyIcons() });
        else await chrome.action.setIcon({ tabId, path: chrome.runtime.getManifest().action!.default_icon as Record<string, string> });
    } catch (e) {
        console.log('[Roomy] Could not update the toolbar icon', tabId, (e as Error).message);
    }
}

async function isOff(site: Site): Promise<boolean> {
    const key = getStorageKeys(site.id).enabled;
    return (await chrome.storage.sync.get(key))[key] === false;
}

async function paintSite(site: Site, off: boolean) {
    const tabs = await chrome.tabs.query({ url: getContentScript(site.id)!.matches });
    await Promise.all(tabs.filter(tab => tab.id !== undefined && forUrl(tab.url) === site)
        .map(tab => paintTab(tab.id!, off)));
}

async function paintAll() {
    try {
        const stored = await chrome.storage.sync.get([...ENABLED_KEYS.keys()]);
        await Promise.all([...ENABLED_KEYS].filter(([key]) => stored[key] === false).map(([, site]) => paintSite(site, true)));
    } catch (e) {
        console.log('[Roomy] Could not update toolbar icons', (e as Error).message);
    }
}

const SHARED_SEARCH_HOSTS = new Set(['googleaimode']);

async function askForAccess(tabId?: number) {
    if (!chrome.permissions.addHostAccessRequest) return;
    try {
        const asked = optional().filter(site => !SHARED_SEARCH_HOSTS.has(site.id));
        const missing = (await Promise.all(asked.map(async site => (await isGranted(site)) ? [] : site.matches))).flat();
        if (!missing.length) return;
        const tabIds = tabId === undefined ? (await chrome.tabs.query({})).flatMap(tab => tab.id ?? []) : [tabId];
        for (const id of tabIds) {
            for (const pattern of missing) await chrome.permissions.addHostAccessRequest({ tabId: id, pattern }).catch(() => {});
        }
    } catch (e) {
        console.log('[Roomy] Could not ask for site access', (e as Error).message);
    }
}

async function onTabUpdated(tabId: number, change: chrome.tabs.OnUpdatedInfo, tab: chrome.tabs.Tab) {
    if (change.status === 'complete') void askForAccess(tabId);
    if (!change.url && change.status !== 'complete') return;
    const site = forUrl(tab.url);
    if (site) await paintTab(tabId, await isOff(site).catch(() => false));
}

function onStorageChanged(changes: Record<string, chrome.storage.StorageChange>, area: string) {
    if (area !== 'sync') return;
    for (const key of Object.keys(changes)) {
        const site = ENABLED_KEYS.get(key);
        if (site) void paintSite(site, changes[key]!.newValue === false).catch(() => {});
    }
}

async function removeStaleKeys() {
    try {
        await chrome.storage.local.remove(STALE_LOCAL_KEYS);
    } catch (e) {
        console.log('[Roomy] Could not remove old task preset records', (e as Error).message);
    }
}

async function onStart() {
    await Promise.all([reconcileAll(SITES), refreshIntro(), paintAll(), askForAccess()]);
}

function introSitesFor(details: Partial<chrome.runtime.InstalledDetails>): Site[] {
    if (details.reason === 'install') return optional();
    if (details.reason !== 'update' || !details.previousVersion) return [];
    return addedSince(details.previousVersion);
}

async function showIntroBadge() {
    await chrome.action.setBadgeBackgroundColor({ color: '#006C9C' });
    await chrome.action.setBadgeText({ text: chrome.i18n.getMessage('badgeNew') || 'NEW' });
}

async function ungrantedWithIntro(stored: Record<string, unknown>) {
    const pending: Site[] = [];
    const cleared: string[] = [];
    for (const site of optional()) {
        const key = getStorageKeys(site.id).intro;
        if (!stored[key]) continue;
        if (await isGranted(site)) cleared.push(key);
        else pending.push(site);
    }
    return { pending, cleared };
}

async function refreshIntro() {
    try {
        const keys = optional().map(site => getStorageKeys(site.id).intro);
        const stored = await chrome.storage.local.get(keys);
        const { pending, cleared } = await ungrantedWithIntro(stored);
        if (cleared.length) await chrome.storage.local.remove(cleared);
        if (pending.length) await showIntroBadge();
        else if (cleared.length) await chrome.action.setBadgeText({ text: '' });
    } catch (e) {
        console.log('[Roomy] Could not update the new-site notice', (e as Error).message);
    }
}

async function startIntro(details: Partial<chrome.runtime.InstalledDetails>) {
    const candidates = introSitesFor(details);
    if (!candidates.length) return;
    try {
        const flags: Record<string, string> = {};
        for (const site of candidates) {
            if (await isGranted(site)) continue;
            flags[getStorageKeys(site.id).intro] = details.reason === 'install' ? 'install' : 'update';
        }
        if (!Object.keys(flags).length) return;
        await chrome.storage.local.set(flags);
        await showIntroBadge();
        if (details.reason === 'install') await chrome.action.openPopup();
    } catch (e) {
        console.log('[Roomy] Could not show the new-site notice', (e as Error).message);
    }
}

async function onInstalled(details: Partial<chrome.runtime.InstalledDetails> = {}) {
    await Promise.all([onStart(), startIntro(details), details.reason === 'update' ? removeStaleKeys() : null]);
}

async function onPermissionsChanged(change: chrome.permissions.Permissions = {}) {
    const restored = SITES.filter(site => site.access === 'required' && site.matches.some(match => change.origins?.includes(match)));
    await Promise.all([reconcileAll([...restored, ...optional()]), refreshIntro()]);
}

chrome.runtime.onStartup.addListener(onStart);
chrome.runtime.onInstalled.addListener(onInstalled);
chrome.permissions.onAdded.addListener(onPermissionsChanged);
chrome.permissions.onRemoved.addListener(() => Promise.all([onPermissionsChanged(), askForAccess()]));
chrome.tabs.onUpdated.addListener(onTabUpdated);
chrome.storage.onChanged.addListener(onStorageChanged);
chrome.runtime.onMessage.addListener((message: BackgroundMessage, sender, sendResponse: (reply: RestoreReply) => void) => {
    const page = sender.url?.split(/[?#]/)[0];
    if (message.action !== 'restoreSiteScript' || !EXTENSION_PAGES.some(file => chrome.runtime.getURL(file) === page)) return;
    const site = SITES.find(site => site.id === message.site);
    if (!site) return;
    queuePermissionUpdate(() => reconcile(site)).then(() => sendResponse({ ok: true }), error => {
        console.error(`[Roomy] Could not restore ${site.name} content script:`, error);
        sendResponse({ ok: false });
    });
    return true;
});
