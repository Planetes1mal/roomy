import { getSiteStorageKeys, NAVIGATION_KEYS, SITE_ENABLED_KEYS } from '../../shared/codecs.ts';
import { PROTOCOL_VERSION } from '../../shared/protocol.ts';
import { normalizeDensity, normalizeFontSize, normalizeStorage, type Stored } from '../../shared/settings.ts';
import { createGeminiWidth, geminiIntake, WIDTH_LAYOUT_SELECTOR, type WidthContext } from './gemini-width.ts';
import { createScheduler, type Scheduler } from './scheduler.ts';

const SITE = 'gemini';
const STORAGE_KEYS = getSiteStorageKeys(SITE);
const ENABLED_KEY = SITE_ENABLED_KEYS[SITE] ?? 'geminiEnabled';
const NAVIGATION_KEY = NAVIGATION_KEYS[SITE] ?? 'geminiMessageNavigationEnabled';
const RANGE_KEYS = ['widthMin', 'widthMax', 'widthPercentMin', 'widthPercentMax'] as const;
const DROP_SETTLE_MS = 200;

function contextValid(): boolean {
    try {
        return Boolean(chrome.runtime?.id);
    } catch {
        return false;
    }
}

function record(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function boot() {
    let stored: Record<string, unknown> = {};
    let pending: Record<string, unknown> = {};
    let loaded = false;
    let readToken = 0;
    let scheduler: Scheduler | null = null;

    const context = (): WidthContext | null => {
        if (!loaded) return null;
        const settings = normalizeStorage(stored);
        return {
            siteActive: contextValid() && stored[ENABLED_KEY] !== false,
            widthEnabled: settings.widthEnabled,
            setting: settings.chatWidthSetting,
            userFullWidth: settings.userFullWidth,
            codeWrap: settings.codeWrap,
            navigationEnabled: stored[NAVIGATION_KEY] !== false
        };
    };
    const width = createGeminiWidth(context, elements => scheduler?.observeSize(elements));
    const apply = () => {
        if (loaded) scheduler?.flush('settings');
    };
    const readSettings = () => {
        if (!contextValid()) return;
        const token = ++readToken;
        chrome.storage.sync.get(STORAGE_KEYS, result => {
            if (!contextValid() || token !== readToken) return;
            stored = { ...result, ...pending };
            pending = {};
            loaded = true;
            apply();
        });
    };
    const merge = (values: Record<string, unknown>) => {
        if (!loaded) {
            Object.assign(pending, values);
            return;
        }
        Object.assign(stored, values);
        apply();
    };
    const status = () => {
        const settings = normalizeStorage(stored);
        const widthEnabled = settings.widthEnabled;
        const siteEnabled = stored[ENABLED_KEY] !== false;
        const navigationEnabled = stored[NAVIGATION_KEY] !== false;
        const supported = document.querySelector(WIDTH_LAYOUT_SELECTOR) !== null;
        const pauseReason = !siteEnabled ? 'site' : !widthEnabled ? 'width' : null;
        const state = width.state();
        return {
            site: SITE, protocolVersion: PROTOCOL_VERSION, siteEnabled, widthEnabled, enabled: widthEnabled, supported,
            status: !scheduler || !loaded ? (widthEnabled ? 'loading' : 'paused')
                : pauseReason === 'site' ? 'sitePaused' : pauseReason === 'width' ? 'paused' : supported ? 'active' : 'unsupported',
            pauseReason,
            width: { active: state.widthActive },
            reading: { active: state.siteActive },
            capabilities: { navigation: !siteEnabled ? 'paused' : !navigationEnabled ? 'off' : state.railShown ? 'active' : 'idle' }
        };
    };

    chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
        if (!contextValid()) return;
        const request = record(message);
        const action = request.action;
        if (action === 'getLayoutStatus') {
            sendResponse(status());
            return;
        }
        if (action === 'updateSiteEnabled' || action === 'updateReadingSettings' || action === 'refreshSettings') {
            if (loaded) readSettings();
            sendResponse({ success: true, protocolVersion: PROTOCOL_VERSION });
            return;
        }
        const values: Record<string, unknown> = {};
        if (action === 'updateWidthSetting') {
            values.chatWidthSetting = request.setting;
            const ranges = record(request.ranges);
            for (const key of RANGE_KEYS) if (Object.hasOwn(ranges, key)) values[key] = ranges[key];
            if (typeof request.enabled === 'boolean') values.widthEnabled = request.enabled;
        } else if (action === 'updateWidth') {
            values.chatWidthSetting = { value: request.width, unit: 'px' };
        } else if (action === 'updateWidthEnabled') {
            if (typeof request.enabled === 'boolean') values.widthEnabled = request.enabled;
        } else if (action === 'updateCodeWrap') {
            values.codeWrap = request.enabled === true;
        } else if (action === 'updateUserFullWidth') {
            values.userFullWidth = request.enabled === true;
        } else if (action === 'updateDensity') {
            const settings: Stored = record(request.settings);
            Object.assign(values, normalizeDensity(settings), { messageFontSize: normalizeFontSize(settings.messageFontSize) });
        } else {
            return;
        }
        merge(values);
        sendResponse({ success: true });
    });

    chrome.storage.onChanged.addListener((changes, area) => {
        if (!contextValid() || area !== 'sync') return;
        const values: Record<string, unknown> = {};
        for (const key of STORAGE_KEYS) if (Object.hasOwn(changes, key)) values[key] = changes[key]?.newValue;
        if (!Object.keys(values).length) return;
        if (changes.chatWidth && !changes.chatWidthSetting) values.chatWidthSetting = { value: changes.chatWidth.newValue, unit: 'px' };
        ++readToken;
        if (!loaded) readSettings();
        merge(values);
    });

    const start = () => {
        if (scheduler) return;
        scheduler = createScheduler(width.first, width.second, geminiIntake);
        scheduler.observe(document.documentElement, []);
        const active = scheduler;
        const event = () => active.request('event');
        document.addEventListener('dragenter', event, { capture: true });
        document.addEventListener('dragover', event, { capture: true });
        document.addEventListener('drop', () => setTimeout(event, DROP_SETTLE_MS), { capture: true });
        document.addEventListener('load', loadEvent => {
            if (loadEvent.target instanceof Element && loadEvent.target.matches('single-image img')) event();
        }, { capture: true });
        addEventListener('resize', () => active.request('resize'));
        addEventListener('popstate', () => active.request('navigation'));
        addEventListener('hashchange', () => active.request('navigation'));
        readSettings();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else setTimeout(start, 0);
}

if (contextValid()) boot();
