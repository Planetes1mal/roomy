export type Unit = 'px' | 'percent';
import manifest from '../../../manifest.json';

export type SiteId = 'gemini' | 'chatgpt' | 'claude' | 'deepseek' | 'googleaimode' | 'notebooklm' | 'grok';
export type Capability = 'width' | 'reading' | 'navigation' | 'dotsTimeline' | 'codeWrap' | 'userFullWidth';
export type SpacingStep = 'original' | 'compact' | 'tighter';
export type UiLanguage = 'auto' | 'en' | 'zh_CN' | 'zh_TW' | 'ja' | 'ko' | 'es';
export const UI_THEMES = ['auto', 'light', 'dark'] as const;
export type UiTheme = typeof UI_THEMES[number];
export type PageCondition = 'ok' | 'outdated' | 'layoutUnknown';
export type PageState = 'ready' | 'needsAccess' | 'off' | 'unsupportedPage' | 'pageOutdated' | 'layoutUnknown';
export type StateId = PageState | 'gemini' | 'readyFresh';
export const STATES: StateId[] = ['ready', 'gemini', 'readyFresh', 'needsAccess', 'off', 'unsupportedPage', 'pageOutdated', 'layoutUnknown'];

export interface SiteInfo {
    id: SiteId;
    name: string;
    host: string;
    url: string;
    required: boolean;
    capabilities: Capability[];
}

export const SITES: SiteInfo[] = [
    { id: 'gemini', name: 'Gemini', host: 'gemini.google.com', url: 'https://gemini.google.com/', required: true, capabilities: ['width', 'navigation', 'reading', 'userFullWidth', 'codeWrap'] },
    { id: 'chatgpt', name: 'ChatGPT', host: 'chatgpt.com', url: 'https://chatgpt.com/', required: false, capabilities: ['width', 'navigation', 'reading', 'userFullWidth', 'dotsTimeline'] },
    { id: 'claude', name: 'Claude', host: 'claude.ai', url: 'https://claude.ai/', required: false, capabilities: ['width', 'navigation', 'reading', 'userFullWidth'] },
    { id: 'deepseek', name: 'DeepSeek', host: 'chat.deepseek.com', url: 'https://chat.deepseek.com/', required: false, capabilities: ['width', 'reading', 'userFullWidth'] },
    { id: 'googleaimode', name: 'Google AI Mode', host: 'www.google.com', url: 'https://www.google.com/search?udm=50', required: false, capabilities: ['width'] },
    { id: 'notebooklm', name: 'Gemini Notebook', host: 'notebook.google.com', url: 'https://notebook.google.com/', required: false, capabilities: ['width', 'navigation'] },
    { id: 'grok', name: 'Grok', host: 'grok.com', url: 'https://grok.com/', required: false, capabilities: ['width', 'navigation', 'reading', 'userFullWidth'] }
];

export const FONT_STEPS = [100, 110, 125, 140];
export const FONT_RANGE = { min: 75, max: 200, step: 5 };
export const LINE_HEIGHT_RANGE = { min: 1.15, max: 1.8, step: 0.01 };
export const PARAGRAPH_RANGE = { min: 0, max: 24, step: 1 };
export const HARD_RANGES: Ranges = { px: [300, 5000], percent: [10, 100] };
export const UNIT_STEP: Record<Unit, number> = { px: 50, percent: 1 };
export const SPACING_STEPS: Record<SpacingStep, number> = { original: 0, compact: 50, tighter: 100 };
export const UI_LANGUAGES: { id: UiLanguage; name: string }[] = [
    { id: 'auto', name: '' }, { id: 'en', name: 'English' }, { id: 'zh_CN', name: '简体中文' }, { id: 'zh_TW', name: '繁體中文' },
    { id: 'ja', name: '日本語' }, { id: 'ko', name: '한국어' }, { id: 'es', name: 'Español' }
];
export const WINDOW_PX = 1440;
export const VERSION = manifest.version;

export interface Ranges { px: [number, number]; percent: [number, number] }
export interface Shortcuts { px: number[]; percent: number[] }
export const DEFAULT_RANGES: Ranges = { px: [700, 2000], percent: [50, 100] };
export const UNIT_DEFAULTS: Record<Unit, number> = { px: 1000, percent: 70 };
export const DEFAULT_SHORTCUTS: Shortcuts = { px: [800, 1000, 1200, 1350, 2000], percent: [50, 70, 80, 90, 100] };

export interface SiteState {
    granted: boolean;
    paused: boolean;
    width: { on: boolean; unit: Unit; value: number };
    fontSize: number;
    compactness: number;
    spacingCustom: boolean;
    lineHeight: number;
    paragraphSpacing: number;
    codeWrap: boolean;
    navigation: boolean;
    dotsTimeline: boolean;
    userFullWidth: boolean;
    ranges: Ranges;
    shortcuts: Shortcuts;
}

export interface PopupState {
    site: SiteId;
    current: SiteId | null;
    page: PageCondition;
    sites: Record<SiteId, SiteState>;
    uiLanguage: UiLanguage;
    uiTheme: UiTheme;
    asking: SiteId[] | null;
    denied: boolean;
    reloaded: boolean;
    fresh: SiteId[];
}

export function density(compactness: number): { lineHeight: number; paragraphSpacing: number } {
    if (compactness === 0) return { lineHeight: 1.42, paragraphSpacing: 12 };
    const ratio = compactness / 100;
    return { lineHeight: Number((1.4 - ratio * 0.16).toFixed(2)), paragraphSpacing: Math.round(11 - ratio * 9) };
}

const fresh = (granted: boolean, patch: Partial<SiteState> = {}): SiteState => ({
    granted, paused: false, width: { on: true, unit: 'px', value: 1000 }, fontSize: 100,
    compactness: 0, spacingCustom: false, ...density(0),
    codeWrap: false, navigation: true, dotsTimeline: false, userFullWidth: false,
    ranges: DEFAULT_RANGES, shortcuts: DEFAULT_SHORTCUTS, ...patch
});

const base = (current: SiteId | null, sites: Record<SiteId, SiteState>): PopupState => ({
    site: current ?? 'chatgpt', current, page: 'ok', sites, uiLanguage: 'auto', uiTheme: 'auto', asking: null, denied: false, reloaded: false, fresh: []
});

export function initialState(current: SiteId | null = 'chatgpt'): PopupState {
    return base(current, {
        gemini: fresh(true, { width: { on: true, unit: 'percent', value: 90 }, codeWrap: true }),
        chatgpt: fresh(true, { fontSize: 110 }),
        claude: fresh(true, { paused: true, width: { on: true, unit: 'px', value: 1200 } }),
        deepseek: fresh(false),
        googleaimode: fresh(true, { width: { on: false, unit: 'px', value: 1000 } }),
        notebooklm: fresh(false),
        grok: fresh(false)
    });
}

export function seed(id: StateId): PopupState {
    switch (id) {
        case 'ready': return initialState('chatgpt');
        case 'gemini': return initialState('gemini');
        case 'readyFresh': return { ...initialState('chatgpt'), fresh: ['deepseek', 'notebooklm'] };
        case 'needsAccess': {
            const state = base('chatgpt', Object.fromEntries(SITES.map(site => [site.id, fresh(site.required)])) as Record<SiteId, SiteState>);
            return state;
        }
        case 'off': {
            const state = initialState('chatgpt');
            state.sites.chatgpt = { ...state.sites.chatgpt, paused: true };
            return state;
        }
        case 'unsupportedPage': return initialState(null);
        case 'pageOutdated': return { ...initialState('chatgpt'), page: 'outdated' };
        case 'layoutUnknown': return { ...initialState('chatgpt'), page: 'layoutUnknown' };
    }
}

export function pageStateOf(state: PopupState): PageState {
    if (!state.current) return 'unsupportedPage';
    const site = state.sites[state.current];
    if (!site.granted) return 'needsAccess';
    if (site.paused) return 'off';
    if (state.page === 'outdated') return 'pageOutdated';
    if (state.page === 'layoutUnknown') return 'layoutUnknown';
    return 'ready';
}

export const siteInfo = (id: SiteId) => SITES.find(site => site.id === id)!;
export const has = (id: SiteId, capability: Capability) => siteInfo(id).capabilities.includes(capability);
export const widthValue = (s: SiteState) => s.width.value;
export const clamp = (value: number, [min, max]: [number, number]) => Math.min(max, Math.max(min, value));
export const missingAccess = (state: PopupState) => SITES.filter(site => !state.sites[site.id].granted);
export const freshSites = (state: PopupState) => state.fresh.filter(id => !state.sites[id].granted).map(siteInfo);
export const formatWidth = (s: SiteState, original: string) => (!s.width.on ? original : s.width.unit === 'px' ? `${s.width.value} px` : `${s.width.value}%`);

export function spacingStepOf(s: SiteState): SpacingStep | 'custom' | null {
    if (s.spacingCustom) return 'custom';
    return (Object.keys(SPACING_STEPS) as SpacingStep[]).find(step => SPACING_STEPS[step] === s.compactness) ?? null;
}

export function columnShare(s: SiteState): number | null {
    if (!s.width.on || !s.granted || s.paused) return null;
    return s.width.unit === 'px' ? Math.min(1, s.width.value / WINDOW_PX) : s.width.value / 100;
}

export type Action =
    | { type: 'site'; id?: SiteId; patch: Partial<SiteState> }
    | { type: 'width'; id?: SiteId; patch: Partial<SiteState['width']> }
    | { type: 'unit'; id?: SiteId; unit: Unit }
    | { type: 'spacing'; id?: SiteId; step: SpacingStep | 'custom' }
    | { type: 'ask'; only?: SiteId }
    | { type: 'answer'; allow: boolean }
    | { type: 'reload' }
    | { type: 'range'; id: SiteId; unit: Unit; index: 0 | 1; value: number }
    | { type: 'shortcut'; id: SiteId; unit: Unit; index: number; value: number }
    | { type: 'resetWidths'; id: SiteId; unit: Unit }
    | { type: 'restoreWidths'; id: SiteId; unit: Unit; range: [number, number]; shortcuts: number[] }
    | { type: 'language'; value: UiLanguage }
    | { type: 'theme'; value: UiTheme };

export function reduce(state: PopupState, action: Action): PopupState {
    const put = (id: SiteId, patch: Partial<SiteState>): PopupState =>
        ({ ...state, sites: { ...state.sites, [id]: { ...state.sites[id], ...patch } } });
    switch (action.type) {
        case 'site':
            return put(action.id ?? state.site, action.patch);
        case 'width': {
            const id = action.id ?? state.site;
            return put(id, { width: { ...state.sites[id].width, ...action.patch } });
        }
        case 'unit': {
            const id = action.id ?? state.site;
            const width = state.sites[id].width;
            return put(id, { width: width.unit === action.unit ? { ...width, on: true } : { on: true, unit: action.unit, value: UNIT_DEFAULTS[action.unit] } });
        }
        case 'spacing': {
            const id = action.id ?? state.site;
            const s = state.sites[id];
            if (action.step === 'custom') return put(id, { spacingCustom: true, lineHeight: s.lineHeight, paragraphSpacing: s.paragraphSpacing });
            const compactness = SPACING_STEPS[action.step];
            return put(id, { spacingCustom: false, compactness, ...density(compactness) });
        }
        case 'ask':
            return { ...state, asking: action.only ? [action.only] : missingAccess(state).map(site => site.id), denied: false };
        case 'answer': {
            if (!action.allow) return { ...state, asking: null, denied: true };
            const asked = state.asking ?? [];
            const sites = Object.fromEntries(SITES.map(site => [site.id, { ...state.sites[site.id], granted: state.sites[site.id].granted || asked.includes(site.id) }])) as Record<SiteId, SiteState>;
            return { ...state, sites, asking: null, denied: false };
        }
        case 'reload':
            return { ...state, page: 'ok', reloaded: true };
        case 'range': {
            const s = state.sites[action.id];
            const range = [...s.ranges[action.unit]] as [number, number];
            range[action.index] = action.value;
            return put(action.id, { ranges: { ...s.ranges, [action.unit]: range } });
        }
        case 'shortcut': {
            const s = state.sites[action.id];
            const list = [...s.shortcuts[action.unit]];
            list[action.index] = action.value;
            return put(action.id, { shortcuts: { ...s.shortcuts, [action.unit]: list } });
        }
        case 'resetWidths':
            return put(action.id, { ranges: { ...state.sites[action.id].ranges, [action.unit]: DEFAULT_RANGES[action.unit] }, shortcuts: { ...state.sites[action.id].shortcuts, [action.unit]: DEFAULT_SHORTCUTS[action.unit] } });
        case 'restoreWidths':
            return put(action.id, { ranges: { ...state.sites[action.id].ranges, [action.unit]: action.range }, shortcuts: { ...state.sites[action.id].shortcuts, [action.unit]: action.shortcuts } });
        case 'language':
            return { ...state, uiLanguage: action.value };
        case 'theme':
            return { ...state, uiTheme: action.value };
    }
}

function siteReport(id: SiteId, s: SiteState) {
    const reading: Record<string, unknown> = {
        messageCompactness: s.compactness,
        messageLineHeight: s.lineHeight,
        messageParagraphSpacing: s.paragraphSpacing,
        messageSpacingCustom: s.spacingCustom,
        messageFontSize: s.fontSize,
        userFullWidth: s.userFullWidth
    };
    if (has(id, 'codeWrap')) reading.codeWrap = s.codeWrap;
    return {
        enabled: !s.paused,
        navigationEnabled: has(id, 'navigation') ? s.navigation : undefined,
        width: {
            widthEnabled: s.width.on,
            chatWidthSetting: { value: widthValue(s), unit: s.width.unit },
            widthMin: s.ranges.px[0],
            widthMax: s.ranges.px[1],
            widthPercentMin: s.ranges.percent[0],
            widthPercentMax: s.ranges.percent[1]
        },
        reading
    };
}

export function settingsReport(state: PopupState): string {
    return JSON.stringify({
        extensionVersion: VERSION,
        browser: { name: 'Chromium', major: 143 },
        platform: 'win',
        uiLanguage: state.uiLanguage,
        access: Object.fromEntries(SITES.map(site => [site.id, site.required ? 'required' : state.sites[site.id].granted ? 'granted' : 'notGranted'])),
        sites: Object.fromEntries(SITES.map(site => [site.id, siteReport(site.id, state.sites[site.id])]))
    }, null, 2);
}
