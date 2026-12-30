export const UNIT_PX = 'px';
const UNIT_PERCENT = 'percent';
export type Unit = typeof UNIT_PX | typeof UNIT_PERCENT;

export type Stored = Readonly<Record<string, unknown>>;
export type Range = { min: number; max: number; step: number };
export type WidthSetting = { value: number; unit: Unit };
export type Preset = { id: string; nameKey: string; name?: string | undefined; value: number; unit: Unit };
type PresetsByUnit = Record<Unit, Preset[]>;
type WidthsByUnit = Partial<Record<Unit, number>>;
type Ranges = { widthMin: number; widthMax: number; widthPercentMin: number; widthPercentMax: number };
export type WidthFields = Ranges & { widthEnabled: boolean; chatWidthSetting: WidthSetting; lastWidthByUnit: WidthsByUnit; presetsByUnit: PresetsByUnit };
type Density = {
    messageCompactness: number;
    messageLineHeight: number;
    messageParagraphSpacing: number;
    messageSpacingCustom: boolean;
};
export type ReadingSettings = Density & { messageFontSize: number; userFullWidth: boolean };
export type ReadingKey = keyof ReadingSettings;
export type UiLanguage = typeof UI_LANGUAGES[number];
export type UiTheme = typeof UI_THEMES[number];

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
export const LINE_HEIGHT_RANGE: Range = { min: 1.15, max: 1.8, step: 0.01 };
export const PARAGRAPH_SPACING_RANGE: Range = { min: 0, max: 24, step: 1 };
const UI_LANGUAGES = ['auto', 'en', 'zh_CN', 'zh_TW', 'ko', 'ja', 'es'] as const;
export const LANGUAGES: { id: UiLanguage; name: string; lang?: string }[] = [
    { id: 'auto', name: '' }, { id: 'en', name: 'English', lang: 'en' }, { id: 'zh_CN', name: '简体中文', lang: 'zh-CN' },
    { id: 'zh_TW', name: '繁體中文', lang: 'zh-TW' }, { id: 'ja', name: '日本語', lang: 'ja' }, { id: 'ko', name: '한국어', lang: 'ko' },
    { id: 'es', name: 'Español', lang: 'es' }
];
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
    messageFontSize: 100,
    uiLanguage: 'auto' as UiLanguage,
    uiTheme: 'auto' as UiTheme
};
const DEFAULT_WIDTH_BY_UNIT: Record<Unit, number> = { [UNIT_PX]: DEFAULTS.chatWidthSetting.value, [UNIT_PERCENT]: 70 };

export function asRecord(value: unknown): Stored | null {
    return value && typeof value === 'object' ? value as Stored : null;
}

function clampNumber(value: unknown, min: number, max: number): number {
    const number = Number(value);
    if (!Number.isFinite(number)) return min;
    return Math.min(Math.max(number, min), max);
}

function roundForUnit(value: number, unit: Unit): number {
    if (unit === UNIT_PERCENT) return Math.round(value);
    return Math.round(value / PX_RANGE.step) * PX_RANGE.step;
}

function normalizeUnit(unit: unknown): Unit {
    return unit === UNIT_PERCENT ? UNIT_PERCENT : UNIT_PX;
}

export function getDefaultPresetsForUnit(unit: Unit): Preset[] {
    return DEFAULT_PRESETS_BY_UNIT[unit].map(preset => ({ ...preset }));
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

export function getRangeForUnit(ranges: Ranges, unit: Unit): Range {
    if (unit === UNIT_PERCENT) {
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

export function widthError(text: string, { min, max, step }: Range): 'outside' | 'rangeInvalid' | null {
    const value = Number(text);
    if (!text || value < min || value > max) return 'outside';
    return value % step ? 'rangeInvalid' : null;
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

function normalizePreset(preset: unknown, index: number, ranges: Ranges, unit: Unit): Preset {
    const fallback = DEFAULT_PRESETS_BY_UNIT[unit][index]!;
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

function normalizePresets(presets: unknown, ranges: Ranges, unit: Unit): Preset[] {
    const defaults = DEFAULT_PRESETS_BY_UNIT[unit];

    if (!Array.isArray(presets) || presets.length !== PRESET_COUNT) {
        return defaults.map((preset, index) => normalizePreset(preset, index, ranges, unit));
    }

    return presets.map((preset: unknown, index) => {
        const sourceUnit = (preset as { unit?: unknown } | null | undefined)?.unit ?? unit;
        const source = sourceUnit === unit ? preset : defaults[index];
        return normalizePreset(source, index, ranges, unit);
    });
}

function normalizePresetGroups(source: Stored, ranges: Ranges): PresetsByUnit {
    const groups = asRecord(source.presetsByUnit);
    return {
        [UNIT_PX]: normalizePresets(groups ? groups[UNIT_PX] : source.presets, ranges, UNIT_PX),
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

    return {
        messageCompactness: normalizedCompactness,
        messageLineHeight: Number((DENSITY_APPLIED_MAX_LINE_HEIGHT - ratio * lineHeightRange).toFixed(2)),
        messageParagraphSpacing: Math.round(DENSITY_APPLIED_MAX_PARAGRAPH_SPACING - ratio * paragraphRange)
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
        messageLineHeight: Number(clampNumber(result.messageLineHeight, LINE_HEIGHT_RANGE.min, LINE_HEIGHT_RANGE.max).toFixed(2)),
        messageParagraphSpacing: Math.round(clampNumber(result.messageParagraphSpacing, PARAGRAPH_SPACING_RANGE.min, PARAGRAPH_SPACING_RANGE.max)),
        messageSpacingCustom: true
    };
}

export function normalizeFontSize(value: unknown): number {
    return Math.round(normalizeRangeValue(value, DEFAULTS.messageFontSize, FONT_SIZE_RANGE));
}

export function normalizeUiLanguage(value: unknown): UiLanguage {
    return (UI_LANGUAGES as readonly unknown[]).indexOf(value) !== -1 ? value as UiLanguage : DEFAULTS.uiLanguage;
}

export function normalizeUiTheme(value: unknown): UiTheme {
    return (UI_THEMES as readonly unknown[]).includes(value) ? value as UiTheme : DEFAULTS.uiTheme;
}

export function getWidthCssValue({ value, unit }: WidthSetting): string {
    return unit === UNIT_PERCENT ? `${value}vw` : `${value}px`;
}

export function getLegacyChatWidth({ value, unit }: WidthSetting): number {
    return unit === UNIT_PX ? value : DEFAULTS.chatWidthSetting.value;
}

export function normalizeWidthFields(input: unknown): WidthFields {
    const source = asRecord(input) ?? {};
    const ranges = normalizeRanges(source);
    return {
        widthEnabled: source.widthEnabled !== false,
        chatWidthSetting: normalizeWidthSetting(source.chatWidthSetting !== undefined ? source.chatWidthSetting : source.chatWidth, ranges),
        lastWidthByUnit: normalizeLastWidths(source.lastWidthByUnit),
        ...ranges,
        presetsByUnit: normalizePresetGroups(source, ranges)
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
