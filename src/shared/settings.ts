export const UNIT_PX = 'px';
export const UNIT_PERCENT = 'percent';
export type Unit = typeof UNIT_PX | typeof UNIT_PERCENT;

export type Stored = Readonly<Record<string, unknown>>;
export type Range = { min: number; max: number; step: number };
export type WidthSetting = { value: number; unit: Unit };
export type Preset = { id: string; nameKey: string; name?: string | undefined; value: number; unit: Unit };
export type PresetsByUnit = Record<Unit, Preset[]>;
export type WidthsByUnit = Partial<Record<Unit, number>>;
export type Ranges = { widthMin: number; widthMax: number; widthPercentMin: number; widthPercentMax: number };
export type WidthFields = Ranges & { widthEnabled: boolean; chatWidthSetting: WidthSetting; lastWidthByUnit: WidthsByUnit; presetsByUnit: PresetsByUnit };
export type Density = {
    messageCompactness: number;
    messageLineHeight: number;
    messageParagraphSpacing: number;
    messageSpacingCustom: boolean;
};
export type ReadingSettings = Density & { messageFontSize: number; userFullWidth: boolean };
export type ReadingKey = keyof ReadingSettings;
export type UiLanguage = typeof UI_LANGUAGES[number];
export type UiTheme = typeof UI_THEMES[number];
export type NormalizedStorage = WidthFields & ReadingSettings & {
    legacyChatWidth: number;
    presets: Preset[];
    codeWrap: boolean;
    uiLanguage: UiLanguage;
    uiTheme: UiTheme;
};

const PRESET_COUNT = 5;
export const DENSITY_KEYS = ['messageCompactness', 'messageSpacingCustom', 'messageLineHeight', 'messageParagraphSpacing'] as const;
export const READING_KEYS: readonly ReadingKey[] = [...DENSITY_KEYS, 'messageFontSize', 'userFullWidth'];

export const PX_RANGE: Range = { min: 300, max: 5000, step: 50 };
export const PERCENT_RANGE: Range = { min: 10, max: 100, step: 1 };
const DENSITY_DEFAULT_LINE_HEIGHT = 1.42;
const DENSITY_DEFAULT_PARAGRAPH_SPACING = 12;
const DENSITY_APPLIED_MAX_LINE_HEIGHT = 1.4;
const DENSITY_APPLIED_MIN_LINE_HEIGHT = 1.24;
const DENSITY_APPLIED_MAX_PARAGRAPH_SPACING = 11;
const DENSITY_APPLIED_MIN_PARAGRAPH_SPACING = 2;
export const FONT_SIZE_RANGE: Range = { min: 75, max: 200, step: 5 };
const UI_LANGUAGES = ['auto', 'en', 'zh_CN', 'zh_TW', 'ko', 'ja', 'es'] as const;
export const UI_THEMES = ['auto', 'light', 'dark'] as const;

const DEFAULT_PRESETS_BY_UNIT: PresetsByUnit = {
    [UNIT_PX]: [
        { id: 'p1', nameKey: 'btnNarrow', value: 800, unit: UNIT_PX },
        { id: 'p2', nameKey: 'btnDefault', value: 1000, unit: UNIT_PX },
        { id: 'p3', nameKey: 'btnWider', value: 1200, unit: UNIT_PX },
        { id: 'p4', nameKey: 'btnUltra', value: 1350, unit: UNIT_PX },
        { id: 'p5', nameKey: 'btnInsane', value: 2000, unit: UNIT_PX }
    ],
    [UNIT_PERCENT]: [
        { id: 'p1', nameKey: 'btnNarrow', value: 50, unit: UNIT_PERCENT },
        { id: 'p2', nameKey: 'btnDefault', value: 70, unit: UNIT_PERCENT },
        { id: 'p3', nameKey: 'btnWider', value: 80, unit: UNIT_PERCENT },
        { id: 'p4', nameKey: 'btnUltra', value: 90, unit: UNIT_PERCENT },
        { id: 'p5', nameKey: 'btnInsane', value: 100, unit: UNIT_PERCENT }
    ]
};

export const DEFAULTS = {
    widthEnabled: true,
    widthMin: 700,
    widthMax: 2000,
    widthPercentMin: 50,
    widthPercentMax: 100,
    chatWidthSetting: { value: 1000, unit: UNIT_PX } as WidthSetting,
    presetsByUnit: DEFAULT_PRESETS_BY_UNIT,
    presets: DEFAULT_PRESETS_BY_UNIT[UNIT_PX],
    codeWrap: false,
    userFullWidth: false,
    messageCompactness: 0,
    messageLineHeight: DENSITY_DEFAULT_LINE_HEIGHT,
    messageParagraphSpacing: DENSITY_DEFAULT_PARAGRAPH_SPACING,
    messageSpacingCustom: false,
    messageFontSize: 100,
    uiLanguage: 'auto' as UiLanguage,
    uiTheme: 'auto' as UiTheme
};
const DEFAULT_WIDTH_BY_UNIT: Record<Unit, number> = { [UNIT_PX]: DEFAULTS.chatWidthSetting.value, [UNIT_PERCENT]: 70 };

export function asRecord(value: unknown): Stored | null {
    return value && typeof value === 'object' ? value as Stored : null;
}

export function clampNumber(value: unknown, min: number, max: number): number {
    const number = Number(value);
    if (!Number.isFinite(number)) return min;
    return Math.min(Math.max(number, min), max);
}

function roundForUnit(value: number, unit: Unit): number {
    if (unit === UNIT_PERCENT) return Math.round(value);
    return Math.round(value / PX_RANGE.step) * PX_RANGE.step;
}

export function normalizeUnit(unit: unknown): Unit {
    return unit === UNIT_PERCENT ? UNIT_PERCENT : UNIT_PX;
}

export function getDefaultPresetsForUnit(unit: unknown): Preset[] {
    return DEFAULT_PRESETS_BY_UNIT[normalizeUnit(unit)].map(preset => ({ ...preset }));
}

function normalizeRangeValue(value: unknown, fallback: number, range: Range): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
    return clampNumber(value, range.min, range.max);
}

function normalizeRanges(result: Stored): Ranges {
    let widthMin = normalizeRangeValue(result.widthMin, DEFAULTS.widthMin, PX_RANGE);
    let widthMax = normalizeRangeValue(result.widthMax, DEFAULTS.widthMax, PX_RANGE);
    let widthPercentMin = normalizeRangeValue(
        result.widthPercentMin,
        DEFAULTS.widthPercentMin,
        PERCENT_RANGE
    );
    let widthPercentMax = normalizeRangeValue(
        result.widthPercentMax,
        DEFAULTS.widthPercentMax,
        PERCENT_RANGE
    );

    if (widthMin >= widthMax) {
        widthMin = DEFAULTS.widthMin;
        widthMax = DEFAULTS.widthMax;
    }

    if (widthPercentMin >= widthPercentMax) {
        widthPercentMin = DEFAULTS.widthPercentMin;
        widthPercentMax = DEFAULTS.widthPercentMax;
    }

    return { widthMin, widthMax, widthPercentMin, widthPercentMax };
}

export function getRangeForUnit(ranges: Ranges, unit: unknown): Range {
    const normalizedUnit = normalizeUnit(unit);
    if (normalizedUnit === UNIT_PERCENT) {
        return {
            min: ranges.widthPercentMin,
            max: ranges.widthPercentMax,
            step: PERCENT_RANGE.step
        };
    }

    return {
        min: ranges.widthMin,
        max: ranges.widthMax,
        step: PX_RANGE.step
    };
}

export function normalizeWidthSetting(input: unknown, ranges: Ranges): WidthSetting {
    let unit: Unit = UNIT_PX;
    let value: unknown = DEFAULTS.chatWidthSetting.value;

    const record = asRecord(input);
    if (record) {
        unit = normalizeUnit(record.unit);
        value = record.value;
    } else if (typeof input === 'number') {
        value = input;
    }

    const range = getRangeForUnit(ranges, unit);
    const clamped = clampNumber(value, range.min, range.max);
    return {
        value: clampNumber(roundForUnit(clamped, unit), range.min, range.max),
        unit
    };
}

function normalizeLastWidths(input: unknown): WidthsByUnit {
    const record = asRecord(input) ?? {};
    return Object.fromEntries([UNIT_PX, UNIT_PERCENT].filter(unit => Number.isFinite(record[unit])).map(unit => [unit, record[unit]]));
}

export function switchWidthUnit(width: WidthFields, unit: Unit): Pick<WidthFields, 'chatWidthSetting' | 'lastWidthByUnit'> {
    const current = width.chatWidthSetting;
    if (current.unit === unit) return { chatWidthSetting: current, lastWidthByUnit: width.lastWidthByUnit };
    return {
        chatWidthSetting: normalizeWidthSetting({ unit, value: width.lastWidthByUnit[unit] ?? DEFAULT_WIDTH_BY_UNIT[unit] }, width),
        lastWidthByUnit: { ...width.lastWidthByUnit, [current.unit]: current.value }
    };
}

export function normalizePreset(preset: unknown, index: number, ranges: Ranges, forcedUnit?: unknown): Preset {
    const unit = forcedUnit ? normalizeUnit(forcedUnit) : normalizeUnit(asRecord(preset)?.unit);
    const defaults = DEFAULT_PRESETS_BY_UNIT[unit];
    const fallback = defaults[index] || defaults[0]!;
    const source: Stored = asRecord(preset) ?? fallback;
    const valueSource = typeof source.value === 'number' ? source.value : source.width;
    const setting = normalizeWidthSetting({
        value: typeof valueSource === 'number' ? valueSource : fallback.value,
        unit
    }, ranges);

    return {
        id: (source.id || fallback.id) as string,
        nameKey: (source.nameKey || fallback.nameKey) as string,
        name: source.name as string | undefined,
        value: setting.value,
        unit: setting.unit
    };
}

export function normalizePresets(presets: unknown, ranges: Ranges, unit: unknown): Preset[] {
    const normalizedUnit = normalizeUnit(unit);
    const defaults = DEFAULT_PRESETS_BY_UNIT[normalizedUnit];

    if (!Array.isArray(presets) || presets.length !== PRESET_COUNT) {
        return defaults.map((preset, index) => normalizePreset(preset, index, ranges, normalizedUnit));
    }

    return presets.map((preset: unknown, index) => {
        const sourceUnit = (preset as { unit?: unknown } | null | undefined)?.unit ?? normalizedUnit;
        const source = sourceUnit === normalizedUnit ? preset : defaults[index];
        return normalizePreset(source, index, ranges, normalizedUnit);
    });
}

export function normalizePresetGroups(source: unknown, ranges: Ranges): PresetsByUnit {
    const record = asRecord(source);
    const groups = record && typeof record.presetsByUnit === 'object' ? asRecord(record.presetsByUnit) : null;
    return {
        [UNIT_PX]: normalizePresets(groups ? groups[UNIT_PX] : record?.presets, ranges, UNIT_PX),
        [UNIT_PERCENT]: normalizePresets(groups ? groups[UNIT_PERCENT] : undefined, ranges, UNIT_PERCENT)
    };
}

export function deriveDensityFromCompactness(compactness: unknown): Omit<Density, 'messageSpacingCustom'> {
    const normalizedCompactness = Math.round(clampNumber(compactness, 0, 100));

    if (normalizedCompactness === 0) {
        return {
            messageCompactness: normalizedCompactness,
            messageLineHeight: DENSITY_DEFAULT_LINE_HEIGHT,
            messageParagraphSpacing: DENSITY_DEFAULT_PARAGRAPH_SPACING
        };
    }

    const ratio = normalizedCompactness / 100;
    const lineHeightRange = DENSITY_APPLIED_MAX_LINE_HEIGHT - DENSITY_APPLIED_MIN_LINE_HEIGHT;
    const paragraphRange = DENSITY_APPLIED_MAX_PARAGRAPH_SPACING - DENSITY_APPLIED_MIN_PARAGRAPH_SPACING;
    const lineHeight = Number((DENSITY_APPLIED_MAX_LINE_HEIGHT - ratio * lineHeightRange).toFixed(2));
    const paragraphSpacing = Math.round(DENSITY_APPLIED_MAX_PARAGRAPH_SPACING - ratio * paragraphRange);

    return {
        messageCompactness: normalizedCompactness,
        messageLineHeight: clampNumber(lineHeight, 1.15, 1.8),
        messageParagraphSpacing: clampNumber(paragraphSpacing, 0, 24)
    };
}

export function normalizeDensity(result: Stored): Density {
    const messageCompactness = Math.round(clampNumber(result.messageCompactness, 0, 100));
    const derived = deriveDensityFromCompactness(messageCompactness);
    const custom = result.messageSpacingCustom === true;

    if (!custom) {
        return {
            ...derived,
            messageSpacingCustom: false
        };
    }

    return {
        messageCompactness,
        messageLineHeight: Number(clampNumber(result.messageLineHeight, 1.15, 1.8).toFixed(2)),
        messageParagraphSpacing: Math.round(clampNumber(result.messageParagraphSpacing, 0, 24)),
        messageSpacingCustom: true
    };
}

export function normalizeFontSize(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULTS.messageFontSize;
    return Math.round(clampNumber(value, FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max));
}

export function normalizeUiLanguage(value: unknown): UiLanguage {
    return (UI_LANGUAGES as readonly unknown[]).indexOf(value) !== -1 ? value as UiLanguage : DEFAULTS.uiLanguage;
}

export function normalizeUiTheme(value: unknown): UiTheme {
    return (UI_THEMES as readonly unknown[]).includes(value) ? value as UiTheme : DEFAULTS.uiTheme;
}

export function getWidthCssValue(setting: unknown): string {
    const record = asRecord(setting);
    const normalizedUnit = normalizeUnit(record?.unit);
    const value = record && typeof record.value === 'number'
        ? record.value
        : DEFAULTS.chatWidthSetting.value;
    return normalizedUnit === UNIT_PERCENT ? `${value}vw` : `${value}px`;
}

export function getLegacyChatWidth(setting: unknown): number {
    const record = asRecord(setting);
    if (record && record.unit === UNIT_PX && typeof record.value === 'number') {
        return record.value;
    }

    return DEFAULTS.chatWidthSetting.value;
}

export function normalizeStorage(result: unknown): NormalizedStorage {
    const source = asRecord(result) ?? {};
    const ranges = normalizeRanges(source);
    const widthSource = source.chatWidthSetting !== undefined
        ? source.chatWidthSetting
        : source.chatWidth;
    const chatWidthSetting = normalizeWidthSetting(widthSource, ranges);
    const presetsByUnit = normalizePresetGroups(source, ranges);
    const presets = presetsByUnit[chatWidthSetting.unit];
    const density = normalizeDensity(source);
    const codeWrap = source.codeWrap !== undefined ? source.codeWrap === true : DEFAULTS.codeWrap;
    const userFullWidth = source.userFullWidth !== undefined
        ? source.userFullWidth === true
        : DEFAULTS.userFullWidth;

    return {
        ...ranges,
        widthEnabled: source.widthEnabled !== false,
        chatWidthSetting,
        lastWidthByUnit: normalizeLastWidths(source.lastWidthByUnit),
        legacyChatWidth: getLegacyChatWidth(chatWidthSetting),
        presetsByUnit,
        presets,
        codeWrap,
        userFullWidth,
        messageFontSize: normalizeFontSize(source.messageFontSize),
        uiLanguage: normalizeUiLanguage(source.uiLanguage),
        uiTheme: normalizeUiTheme(source.uiTheme),
        ...density
    };
}

export function normalizeWidthFields(source: unknown): WidthFields {
    const settings = normalizeStorage(source);
    return {
        widthEnabled: settings.widthEnabled,
        chatWidthSetting: settings.chatWidthSetting,
        lastWidthByUnit: settings.lastWidthByUnit,
        widthMin: settings.widthMin,
        widthMax: settings.widthMax,
        widthPercentMin: settings.widthPercentMin,
        widthPercentMax: settings.widthPercentMax,
        presetsByUnit: settings.presetsByUnit
    };
}

export function normalizeReadingSettings(source: unknown): ReadingSettings {
    const reading = asRecord(source) ?? {};
    return {
        ...normalizeDensity(reading),
        messageFontSize: normalizeFontSize(reading.messageFontSize),
        userFullWidth: reading.userFullWidth === true
    };
}
