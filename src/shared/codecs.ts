import { SITES, get, getStorageKeys, hasCapability, type Site, type StorageKeys } from './sites.ts';
import {
    DENSITY_KEYS, READING_KEYS, UNIT_PX, asRecord, getLegacyChatWidth, normalizeReadingSettings, normalizeWidthFields,
    type ReadingKey, type ReadingSettings, type Stored, type WidthFields
} from './settings.ts';

export type Patch = Record<string, unknown>;
export type SiteSettings = WidthFields & ReadingSettings & {
    site: string;
    siteEnabled: boolean;
    navigationEnabled: boolean | undefined;
    dotsTimeline?: boolean;
    codeWrap?: boolean;
};

type Codec = {
    storageKeys(keys: StorageKeys): string[];
    widthSource(stored: Stored, keys: StorageKeys): unknown;
    readingSource(stored: Stored, keys: StorageKeys): unknown;
    widthPayload(width: WidthFields, keys: StorageKeys): Patch;
    readingPatch(next: ReadingSettings, changed: ReadingKey[], edit: Stored, keys: StorageKeys): Patch;
};

export const SITE_IDS = SITES.map(site => site.id);
const keysById: Partial<Record<string, StorageKeys>> = Object.fromEntries(SITE_IDS.map(id => [id, getStorageKeys(id)]));
const keyMap = <K extends keyof StorageKeys>(name: K): Record<string, StorageKeys[K]> =>
    Object.fromEntries(SITE_IDS.map(id => [id, keysFor(id)[name]]));

export const SITE_ENABLED_KEYS = keyMap('enabled');
export const NAVIGATION_KEYS = keyMap('navigation');
export const SITE_WIDTH_KEYS = keyMap('width');
export const SITE_READING_KEYS = keyMap('reading');
export const SITE_INTRO_KEYS = keyMap('intro');
export const CHATGPT_WIDTH_KEY = SITE_WIDTH_KEYS.chatgpt;
export const CHATGPT_READING_KEY = SITE_READING_KEYS.chatgpt;
export const CHATGPT_INTRO_KEY = SITE_INTRO_KEYS.chatgpt;
export const SITE_MATCHES = Object.fromEntries(SITES.map(site => [site.id, [...site.matches]]));
const GEMINI_WIDTH_KEYS = ['widthEnabled', 'chatWidth', 'chatWidthSetting', 'widthMin', 'widthMax',
    'widthPercentMin', 'widthPercentMax', 'presetsByUnit', 'presets'];

const CODECS: Record<Site['storage'], Codec> = {
    default: {
        storageKeys: keys => [keys.enabled, keys.navigation, keys.width!, keys.reading!],
        widthSource: (stored, keys) => stored[keys.width!],
        readingSource: (stored, keys) => stored[keys.reading!],
        widthPayload: (width, keys) => ({ [keys.width!]: width }),
        readingPatch: (next, changed, edit, keys) => ({ [keys.reading!]: next })
    },
    'gemini-legacy': {
        storageKeys: keys => [keys.enabled, keys.navigation, ...GEMINI_WIDTH_KEYS, ...READING_KEYS, 'codeWrap'],
        widthSource: stored => stored,
        readingSource: stored => stored,
        widthPayload: width => ({
            ...width,
            chatWidth: getLegacyChatWidth(width.chatWidthSetting),
            presets: width.presetsByUnit[UNIT_PX]
        }),
        readingPatch(next, changed, edit) {
            const keys = new Set(changed);
            if (DENSITY_KEYS.some(key => keys.has(key))) DENSITY_KEYS.forEach(key => keys.add(key));
            const patch: Patch = Object.fromEntries([...keys].map(key => [key, next[key]]));
            if (Object.hasOwn(edit, 'codeWrap')) patch.codeWrap = edit.codeWrap === true;
            return patch;
        }
    }
};

export function codecFor(site: string): Codec {
    return (CODECS as Partial<Record<string, Codec>>)[get(site)?.storage ?? ''] || CODECS.default;
}

function keysFor(site: string): StorageKeys {
    return keysById[site] || getStorageKeys(site);
}

export function normalizeSiteWidthSettings(result: unknown, site: string): WidthFields {
    const source = asRecord(result) ?? {};
    return normalizeWidthFields(codecFor(site).widthSource(source, keysFor(site)));
}

export function getSiteWidthStoragePayload(settings: unknown, site: string): Patch {
    return codecFor(site).widthPayload(normalizeWidthFields(settings), keysFor(site));
}

function getReadingSource(stored: unknown, site: string): unknown {
    const source = asRecord(stored) ?? {};
    return codecFor(site).readingSource(source, keysFor(site));
}

export function dotsTimelineKey(site: string): string {
    return `${site}DotsTimelineEnabled`;
}

export function getSiteStorageKeys(site: string): string[] {
    const keys = codecFor(site).storageKeys(keysFor(site));
    return hasCapability(site, 'dotsTimeline') ? [...keys, dotsTimelineKey(site)] : keys;
}

export function getSiteKeys(site: string): StorageKeys {
    return { ...keysFor(site) };
}

export function normalizeSiteSettings(stored: unknown, site: string): SiteSettings {
    const source = asRecord(stored) ?? {};
    const keys = keysFor(site);
    const settings: SiteSettings = {
        site,
        siteEnabled: source[keys.enabled] !== false,
        navigationEnabled: hasCapability(site, 'navigation') ? source[keys.navigation] !== false : undefined,
        ...normalizeSiteWidthSettings(source, site),
        ...normalizeReadingSettings(getReadingSource(source, site))
    };
    if (hasCapability(site, 'dotsTimeline')) settings.dotsTimeline = source[dotsTimelineKey(site)] === true;
    if (hasCapability(site, 'codeWrap')) settings.codeWrap = (asRecord(getReadingSource(source, site)) || {}).codeWrap === true;
    return settings;
}

export function getSiteEnabledPatch(site: string, enabled: unknown): Patch {
    return { [keysFor(site).enabled]: enabled === true };
}

export function getSiteNavigationPatch(site: string, enabled: unknown): Patch {
    return hasCapability(site, 'navigation') ? { [keysFor(site).navigation]: enabled === true } : {};
}

export function getSiteDotsTimelinePatch(site: string, enabled: unknown): Patch {
    return hasCapability(site, 'dotsTimeline') ? { [dotsTimelineKey(site)]: enabled === true } : {};
}

export function getSiteReadingPatch(stored: unknown, site: string, edit: Stored): Patch {
    const changed = READING_KEYS.filter(key => Object.hasOwn(edit, key));
    const next = normalizeReadingSettings({
        ...normalizeReadingSettings(getReadingSource(stored, site)),
        ...Object.fromEntries(changed.map(key => [key, edit[key]]))
    });
    return codecFor(site).readingPatch(next, changed, edit, keysFor(site));
}
