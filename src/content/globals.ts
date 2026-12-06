import * as sites from '../shared/sites.ts';
import * as settings from '../shared/settings.ts';
import * as codecs from '../shared/codecs.ts';
import { PROTOCOL_VERSION } from '../shared/protocol.ts';

const widerRoomySites = {
    sites: sites.SITES,
    CAPABILITIES: sites.CAPABILITIES,
    CORE_JS: sites.CORE_JS,
    CORE_CSS: sites.CORE_CSS,
    CORE_LOADED_FLAG: sites.CORE_LOADED_FLAG,
    CORE_TAKEOVER_EVENT: sites.CORE_TAKEOVER_EVENT,
    get: sites.get,
    required: sites.required,
    optional: sites.optional,
    matchesUrl: sites.matchesUrl,
    candidateForUrl: sites.candidateForUrl,
    forUrl: sites.forUrl,
    getStorageKeys: sites.getStorageKeys,
    getBundleSources: sites.getBundleSources,
    getContentScript: sites.getContentScript,
    compareVersions: sites.compareVersions,
    addedSince: sites.addedSince,
    joinNames: sites.joinNames
};

const widerGeminiSettings = {
    UNIT_PX: settings.UNIT_PX,
    UNIT_PERCENT: settings.UNIT_PERCENT,
    SITE_IDS: codecs.SITE_IDS,
    CHATGPT_WIDTH_KEY: codecs.CHATGPT_WIDTH_KEY,
    CHATGPT_READING_KEY: codecs.CHATGPT_READING_KEY,
    SITE_ENABLED_KEYS: codecs.SITE_ENABLED_KEYS,
    NAVIGATION_KEYS: codecs.NAVIGATION_KEYS,
    SITE_WIDTH_KEYS: codecs.SITE_WIDTH_KEYS,
    SITE_READING_KEYS: codecs.SITE_READING_KEYS,
    SITE_INTRO_KEYS: codecs.SITE_INTRO_KEYS,
    CHATGPT_INTRO_KEY: codecs.CHATGPT_INTRO_KEY,
    PROTOCOL_VERSION,
    SITE_MATCHES: codecs.SITE_MATCHES,
    READING_KEYS: settings.READING_KEYS,
    DENSITY_KEYS: settings.DENSITY_KEYS,
    hasCapability: sites.hasCapability,
    getSiteKeys: codecs.getSiteKeys,
    FONT_SIZE_RANGE: settings.FONT_SIZE_RANGE,
    PX_RANGE: settings.PX_RANGE,
    PERCENT_RANGE: settings.PERCENT_RANGE,
    DEFAULTS: settings.DEFAULTS,
    clampNumber: settings.clampNumber,
    normalizeUnit: settings.normalizeUnit,
    normalizeStorage: settings.normalizeStorage,
    normalizeSiteWidthSettings: codecs.normalizeSiteWidthSettings,
    getSiteWidthStoragePayload: codecs.getSiteWidthStoragePayload,
    normalizeReadingSettings: settings.normalizeReadingSettings,
    normalizeSiteSettings: codecs.normalizeSiteSettings,
    getSiteStorageKeys: codecs.getSiteStorageKeys,
    getSiteEnabledPatch: codecs.getSiteEnabledPatch,
    getSiteNavigationPatch: codecs.getSiteNavigationPatch,
    getSiteReadingPatch: codecs.getSiteReadingPatch,
    normalizeWidthSetting: settings.normalizeWidthSetting,
    normalizePreset: settings.normalizePreset,
    normalizePresets: settings.normalizePresets,
    normalizePresetGroups: settings.normalizePresetGroups,
    getDefaultPresetsForUnit: settings.getDefaultPresetsForUnit,
    deriveDensityFromCompactness: settings.deriveDensityFromCompactness,
    normalizeDensity: settings.normalizeDensity,
    normalizeFontSize: settings.normalizeFontSize,
    normalizeUiLanguage: settings.normalizeUiLanguage,
    getRangeForUnit: settings.getRangeForUnit,
    getWidthCssValue: settings.getWidthCssValue,
    getLegacyChatWidth: settings.getLegacyChatWidth
};

Object.assign(globalThis, { widerRoomySites, widerGeminiSettings });
