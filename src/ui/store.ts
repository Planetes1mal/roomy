import { SITES, get as getSite, getContentScript } from '../shared/sites.ts';
import {
    getSiteDotsTimelinePatch, getSiteEnabledPatch, getSiteNavigationPatch, getSiteReadingPatch, getSiteStorageKeys, getSiteWidthStoragePayload,
    normalizeSiteSettings, normalizeSiteWidthSettings, type Patch, type SiteSettings
} from '../shared/codecs.ts';
import { normalizeDensity, normalizeUiLanguage, normalizeUiTheme, type Stored, type UiLanguage, type UiTheme } from '../shared/settings.ts';
import { PROTOCOL_VERSION, type LayoutStatus, type RestoreReply, type SiteMessage } from '../shared/protocol.ts';

export const store = {
    stored: {} as Record<string, unknown>,
    settings: {} as Record<string, SiteSettings>,
    granted: {} as Record<string, boolean>,
    uiLanguage: 'auto' as UiLanguage,
    uiTheme: 'auto' as UiTheme
};

const STORAGE_KEYS = [...new Set(SITES.flatMap(site => getSiteStorageKeys(site.id))), 'uiLanguage', 'uiTheme'];
const SAVE_GAP_MS = 1000;
const PREVIEW_GAP_MS = 50;
type Draft = { width: boolean; reading: Stored | null };
const drafts = new Map<string, Draft>();
const previews = new Map<string, ReturnType<typeof setTimeout>>();
let writes: Promise<unknown> = Promise.resolve();
let lastSave = -Infinity;
let timer: ReturnType<typeof setTimeout> | undefined;
let next: { promise: Promise<boolean>; resolve: (ok: boolean) => void } | null = null;
let failure: (site: string) => void = () => {};

export function onSaveFailure(listener: (site: string) => void) {
    failure = listener;
}

export async function loadSettings() {
    store.stored = await chrome.storage.sync.get(STORAGE_KEYS);
    for (const site of SITES) store.settings[site.id] = normalizeSiteSettings(store.stored, site.id);
    store.uiLanguage = normalizeUiLanguage(store.stored.uiLanguage);
    store.uiTheme = normalizeUiTheme(store.stored.uiTheme);
}

export async function loadGranted() {
    const entries = await Promise.all(SITES.map(async site =>
        [site.id, await chrome.permissions.contains({ origins: site.matches })] as const));
    store.granted = Object.fromEntries(entries);
}

export function requestAccess(sites: readonly string[] = SITES.map(site => site.id)): Promise<boolean> {
    const origins = sites.filter(site => !store.granted[site]).flatMap(site => getSite(site)!.matches);
    return chrome.permissions.request({ origins });
}

function track(run: Promise<unknown>) {
    writes = Promise.all([writes, run.catch(() => {})]);
}

export function flush(): Promise<unknown> {
    saveDrafts();
    return writes;
}

async function readSite(site: string): Promise<Record<string, unknown>> {
    const keys = getSiteStorageKeys(site);
    const stored = await chrome.storage.sync.get(keys);
    for (const key of keys) delete store.stored[key];
    Object.assign(store.stored, stored);
    return stored;
}

function write(site: string, patch: Patch, messages: SiteMessage[]): Promise<boolean> {
    Object.assign(store.stored, patch);
    const run = chrome.storage.sync.set(patch).then(() => {
        for (const message of messages) void notifySiteTabs(site, message);
        return true;
    }, async error => {
        console.error('[Roomy] Settings could not be saved:', error);
        await readSite(site).catch(() => {});
        store.settings[site] = normalizeSiteSettings(store.stored, site);
        void notifySiteTabs(site, { action: 'refreshSettings' });
        failure(site);
        return false;
    });
    track(run);
    return run;
}

function draftOf(site: string): Draft {
    let draft = drafts.get(site);
    if (!draft) drafts.set(site, draft = { width: false, reading: null });
    return draft;
}

function draftPatch(site: string, draft: Draft): Patch {
    return {
        ...draft.width ? getSiteWidthStoragePayload(store.settings[site], site) : {},
        ...draft.reading ? getSiteReadingPatch(store.stored, site, draft.reading) : {}
    };
}

function saveDraft(site: string): Promise<boolean> {
    const draft = drafts.get(site);
    clearTimeout(previews.get(site));
    previews.delete(site);
    if (!draft) return Promise.resolve(true);
    drafts.delete(site);
    const messages: SiteMessage[] = [];
    if (draft.width) {
        const width = store.settings[site]!;
        messages.push({
            action: 'updateWidthSetting',
            setting: width.chatWidthSetting,
            ranges: { widthMin: width.widthMin, widthMax: width.widthMax, widthPercentMin: width.widthPercentMin, widthPercentMax: width.widthPercentMax },
            enabled: width.widthEnabled
        });
    }
    if (draft.reading) messages.push({ action: 'updateReadingSettings' });
    return write(site, draftPatch(site, draft), messages);
}

function saveDrafts() {
    clearTimeout(timer);
    const waiting = next;
    next = null;
    if (drafts.size) lastSave = performance.now();
    void Promise.all([...drafts.keys()].map(saveDraft)).then(results => waiting?.resolve(results.every(Boolean)));
}

function preview(site: string) {
    if (previews.has(site)) return;
    previews.set(site, setTimeout(async () => {
        previews.delete(site);
        const draft = drafts.get(site);
        if (!draft) return;
        const message: SiteMessage = { action: 'previewSettings', values: draftPatch(site, draft) };
        const tabs = await siteTabs(site).catch(() => []);
        for (const tab of tabs) {
            if (!tab.discarded && tab.id !== undefined) chrome.tabs.sendMessage(tab.id, message).catch(() => {});
        }
    }, PREVIEW_GAP_MS));
}

export function saveSoon(): Promise<boolean> {
    const wait = lastSave + SAVE_GAP_MS - performance.now();
    if (wait > 0) for (const site of drafts.keys()) preview(site);
    if (!next) {
        let resolve!: (ok: boolean) => void;
        next = { promise: new Promise<boolean>(done => { resolve = done; }), resolve };
        timer = setTimeout(saveDrafts, Math.max(0, wait));
    }
    return next.promise;
}

export function applyWidth(site: string, edit: Stored): () => Promise<boolean> {
    const patch = getSiteWidthStoragePayload({ ...store.settings[site], ...edit }, site);
    Object.assign(store.settings[site]!, normalizeSiteWidthSettings(patch, site));
    draftOf(site).width = true;
    return () => saveDraft(site);
}

export function applyReading(site: string, edit: Stored): () => Promise<boolean> {
    const settings = store.settings[site]!;
    Object.assign(settings, edit, normalizeDensity({ ...settings, ...edit }));
    const draft = draftOf(site);
    draft.reading = { ...draft.reading, ...edit };
    return () => saveDraft(site);
}

export function saveEnabled(site: string, enabled: boolean): Promise<boolean> {
    store.settings[site]!.siteEnabled = enabled;
    return write(site, getSiteEnabledPatch(site, enabled), [{ action: 'updateSiteEnabled' }]);
}

export function saveNavigation(site: string, enabled: boolean): Promise<boolean> {
    store.settings[site]!.navigationEnabled = enabled;
    return write(site, getSiteNavigationPatch(site, enabled), [{ action: 'refreshSettings' }]);
}

export function saveDotsTimeline(site: string, enabled: boolean): Promise<boolean> {
    store.settings[site]!.dotsTimeline = enabled;
    return write(site, getSiteDotsTimelinePatch(site, enabled), [{ action: 'refreshSettings' }]);
}

export function saveLanguage(language: UiLanguage): Promise<void> {
    store.uiLanguage = language;
    const run = chrome.storage.sync.set({ uiLanguage: language });
    track(run);
    return run;
}

export function saveTheme(theme: UiTheme): Promise<void> {
    store.uiTheme = theme;
    const run = chrome.storage.sync.set({ uiTheme: theme });
    track(run);
    return run;
}

function isNoReceiver(error: unknown): boolean {
    return /Receiving end does not exist/i.test(String((error as Error | undefined)?.message ?? error));
}

const restores = new Map<string, Promise<RestoreReply | undefined>>();
function restoreSiteScript(site: string): Promise<RestoreReply | undefined> {
    let request = restores.get(site);
    if (!request) {
        request = chrome.runtime.sendMessage<unknown, RestoreReply | undefined>({ action: 'restoreSiteScript', site })
            .finally(() => restores.delete(site));
        restores.set(site, request);
    }
    return request;
}

export async function readLayoutStatus(site: string, tabId: number): Promise<LayoutStatus | undefined> {
    const message: SiteMessage = { action: 'getLayoutStatus' };
    try {
        return await chrome.tabs.sendMessage<SiteMessage, LayoutStatus | undefined>(tabId, message);
    } catch (error) {
        if (!isNoReceiver(error)) throw error;
        const restored = await restoreSiteScript(site);
        if (!restored?.ok) throw error;
        return chrome.tabs.sendMessage<SiteMessage, LayoutStatus | undefined>(tabId, message);
    }
}

async function siteTabs(site: string): Promise<chrome.tabs.Tab[]> {
    const record = getSite(site);
    if (!record || !await chrome.permissions.contains({ origins: record.matches })) return [];
    return chrome.tabs.query({ url: getContentScript(site)!.matches });
}

const latest = new Map<string, SiteMessage>();
let outdated: (tabId: number) => void = () => {};

export function onOutdatedTab(listener: (tabId: number) => void) {
    outdated = listener;
}

export async function notifySiteTabs(site: string, message: SiteMessage): Promise<void> {
    if (getSite(site)!.modeUrl && message.action === 'updateWidthSetting') message = { action: 'refreshSettings' };
    const versioned = message.action !== 'updateWidthSetting';
    const key = `${site}:${message.action}`;
    latest.set(key, message);
    try {
        const tabs = await siteTabs(site);
        if (latest.get(key) !== message) return;
        await Promise.all(tabs.filter(tab => !tab.discarded && tab.id !== undefined).map(async tab => {
            try {
                const reply = await chrome.tabs.sendMessage<SiteMessage, LayoutStatus | undefined>(tab.id!, message);
                if (versioned && !((reply?.protocolVersion ?? 0) >= PROTOCOL_VERSION)) outdated(tab.id!);
            } catch (error) {
                if (isNoReceiver(error)) await restoreSiteScript(site);
                else if (versioned) outdated(tab.id!);
            }
        }));
    } catch (error) {
        console.error('[Roomy] Could not query site tabs:', error);
    }
}
