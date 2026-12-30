import { get, getStorageKeys, hasCapability, type Site, type StorageKeys } from './sites.ts';
import {
    DENSITY_KEYS, READING_KEYS, UNIT_PX, asRecord, getLegacyChatWidth, normalizeReadingSettings, normalizeWidthFields,
    type ReadingKey, type ReadingSettings, type Stored, type WidthFields
} from './settings.ts';

export type Patch = Record<string, unknown>;
export type SiteSettings = WidthFields & ReadingSettings & {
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
    changes(values: Patch, changed: Stored): Patch;
};

const GEMINI_WIDTH_KEYS = ['widthEnabled', 'chatWidth', 'chatWidthSetting', 'lastWidthByUnit', 'widthMin', 'widthMax',
    'widthPercentMin', 'widthPercentMax', 'presetsByUnit', 'presets'];

const CODECS: Record<Site['storage'], Codec> = {
    default: {
        storageKeys: keys => [keys.enabled, keys.navigation, keys.width!, keys.reading!],
        widthSource: (stored, keys) => stored[keys.width!],
        readingSource: (stored, keys) => stored[keys.reading!],
        widthPayload: (width, keys) => ({ [keys.width!]: width }),
        readingPatch: (next, _changed, _edit, keys) => ({ [keys.reading!]: next }),
        changes: values => values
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
        },
        changes: (values, changed) => Object.hasOwn(changed, 'chatWidth') && !Object.hasOwn(changed, 'chatWidthSetting')
            ? { ...values, chatWidthSetting: { value: asRecord(changed.chatWidth)?.newValue, unit: UNIT_PX } } : values
    }
};

function codecFor(site: string): Codec {
    return CODECS[get(site)?.storage ?? 'default'];
}

export function normalizeSiteWidthSettings(stored: Stored, site: string): WidthFields {
    return normalizeWidthFields(codecFor(site).widthSource(stored, getStorageKeys(site)));
}

export function getSiteWidthStoragePayload(settings: unknown, site: string): Patch {
    return codecFor(site).widthPayload(normalizeWidthFields(settings), getStorageKeys(site));
}

function getReadingSource(stored: Stored, site: string): unknown {
    return codecFor(site).readingSource(stored, getStorageKeys(site));
}

export function getStorageChangePatch(site: string, values: Patch, changed: Stored): Patch {
    return codecFor(site).changes(values, changed);
}

function dotsTimelineKey(site: string): string {
    return `${site}DotsTimelineEnabled`;
}

export function getSiteStorageKeys(site: string): string[] {
    const keys = codecFor(site).storageKeys(getStorageKeys(site));
    return hasCapability(site, 'dotsTimeline') ? [...keys, dotsTimelineKey(site)] : keys;
}

export function normalizeSiteSettings(stored: Stored, site: string): SiteSettings {
    const keys = getStorageKeys(site);
    const settings: SiteSettings = {
        siteEnabled: stored[keys.enabled] !== false,
        navigationEnabled: hasCapability(site, 'navigation') ? stored[keys.navigation] !== false : undefined,
        ...normalizeSiteWidthSettings(stored, site),
        ...normalizeReadingSettings(getReadingSource(stored, site))
    };
    if (hasCapability(site, 'dotsTimeline')) settings.dotsTimeline = stored[dotsTimelineKey(site)] === true;
    if (hasCapability(site, 'codeWrap')) settings.codeWrap = (asRecord(getReadingSource(stored, site)) || {}).codeWrap === true;
    return settings;
}

export function getSiteEnabledPatch(site: string, enabled: unknown): Patch {
    return { [getStorageKeys(site).enabled]: enabled === true };
}

export function getSiteNavigationPatch(site: string, enabled: unknown): Patch {
    return hasCapability(site, 'navigation') ? { [getStorageKeys(site).navigation]: enabled === true } : {};
}

export function getSiteDotsTimelinePatch(site: string, enabled: unknown): Patch {
    return hasCapability(site, 'dotsTimeline') ? { [dotsTimelineKey(site)]: enabled === true } : {};
}

export function getSiteReadingPatch(stored: Stored, site: string, edit: Stored): Patch {
    const changed = READING_KEYS.filter(key => Object.hasOwn(edit, key));
    const next = normalizeReadingSettings({
        ...normalizeReadingSettings(getReadingSource(stored, site)),
        ...Object.fromEntries(changed.map(key => [key, edit[key]]))
    });
    return codecFor(site).readingPatch(next, changed, edit, getStorageKeys(site));
}
