import { SITES, hasCapability, get as getSite } from '../shared/sites.ts';
import type { SiteSettings } from '../shared/codecs.ts';
import { PROTOCOL_VERSION, type LayoutStatus } from '../shared/protocol.ts';

type SiteStatus = 'on' | 'off' | 'needsAccess';
export type SpacingStep = 'original' | 'compact' | 'tighter';
export type PageCondition = 'ok' | 'outdated' | 'unavailable' | 'widthUnknown' | 'readingUnknown' | 'notApplicable' | 'loading';
export type WidthChoice = 'original' | number | null;

export const SPACING_STEPS: Readonly<Record<SpacingStep, number>> = { original: 0, compact: 50, tighter: 100 };
export const SPACING_LABELS = { original: 'spacingOriginal', compact: 'spacingCompact', tighter: 'spacingTighter', custom: 'spacingCustom' } as const;
export const STATUS_LABELS = { on: 'statusOn', off: 'statusOff', needsAccess: 'statusNeedsAccess' } as const;
export const FONT_STEPS = [100, 110, 125, 140] as const;

export const siteName = (site: string) => getSite(site)!.name;
export const siteHost = (site: string) => new URL(getSite(site)!.url).hostname;
export const openUrl = (site: string) => getSite(site)!.openUrl ?? getSite(site)!.url;
export const widthText = ({ value, unit }: SiteSettings['chatWidthSetting']) => unit === 'px' ? `${value} px` : `${value}%`;

export type Settings = Readonly<Record<string, SiteSettings>>;
type Granted = Readonly<Record<string, boolean>>;

function siteStatus(site: string, settings: Settings, granted: Granted): SiteStatus {
    if (!granted[site]) return 'needsAccess';
    return settings[site]?.siteEnabled === false ? 'off' : 'on';
}

function missingSites(granted: Granted): string[] {
    return SITES.filter(site => !granted[site.id]).map(site => site.id);
}

export function spacingStep(settings: SiteSettings): SpacingStep | 'custom' | null {
    if (settings.messageSpacingCustom) return 'custom';
    return (Object.keys(SPACING_STEPS) as SpacingStep[]).find(step => SPACING_STEPS[step] === settings.messageCompactness) ?? null;
}

export function widthChoice(settings: SiteSettings): WidthChoice {
    if (!settings.widthEnabled) return 'original';
    const { unit, value } = settings.chatWidthSetting;
    const index = settings.presetsByUnit[unit].findIndex(preset => preset.value === value);
    return index === -1 ? null : index;
}

export interface Panel {
    site: string;
    settings: SiteSettings;
    reading: boolean;
}

export type PopupView =
    | { kind: 'unsupportedPage'; sites: readonly { site: string; status: SiteStatus }[]; missing: readonly string[] }
    | { kind: 'needsAccess'; site: string }
    | { kind: 'off'; site: string }
    | { kind: 'ready'; panel: Panel; fresh: readonly string[]; reloaded: boolean }
    | { kind: 'pageOutdated'; panel: Panel; cause: 'outdated' | 'unavailable' }
    | { kind: 'layoutUnknown'; panel: Panel; reason: Exclude<PageCondition, 'ok' | 'outdated' | 'unavailable'> };

interface PopupInputs {
    tabSite: string | null;
    page: PageCondition;
    settings: Settings;
    granted: Granted;
    fresh: readonly string[];
    reloaded: boolean;
}

function panelFor(site: string, settings: SiteSettings): Panel {
    return { site, settings, reading: hasCapability(site, 'reading') };
}

export function popupView(inputs: PopupInputs): PopupView {
    const { tabSite, page, settings, granted } = inputs;
    const missing = missingSites(granted);
    const site = tabSite && getSite(tabSite) && settings[tabSite] ? tabSite : null;
    if (!site) {
        return { kind: 'unsupportedPage', sites: SITES.map(entry => ({ site: entry.id, status: siteStatus(entry.id, settings, granted) })), missing };
    }
    const status = siteStatus(site, settings, granted);
    if (status === 'needsAccess') return { kind: 'needsAccess', site };
    if (status === 'off') return { kind: 'off', site };
    const panel = panelFor(site, settings[site]!);
    if (page === 'outdated' || page === 'unavailable') return { kind: 'pageOutdated', panel, cause: page };
    if (page !== 'ok') return { kind: 'layoutUnknown', panel, reason: page };
    return { kind: 'ready', panel, fresh: inputs.fresh.filter(id => !granted[id]), reloaded: inputs.reloaded };
}

function hasReadingEffect(settings: SiteSettings): boolean {
    return settings.messageFontSize !== 100 || settings.messageCompactness > 0 || settings.messageSpacingCustom || settings.userFullWidth;
}

const WIDTH_CONDITIONS: Partial<Record<string, PageCondition>> = { unsupported: 'widthUnknown', loading: 'loading', notApplicable: 'notApplicable' };

export function pageCondition(site: string, status: LayoutStatus | undefined | 'failed', settings: SiteSettings): PageCondition {
    if (status === 'failed') return 'unavailable';
    if (!status || status.site !== site) return 'ok';
    if ((status.protocolVersion ?? 0) < PROTOCOL_VERSION) return 'outdated';
    const width = status.siteEnabled && status.widthEnabled ? WIDTH_CONDITIONS[status.status ?? ''] : undefined;
    if (width) return width;
    if (status.siteEnabled && status.reading?.status === 'unsupported' && hasReadingEffect(settings)) return 'readingUnknown';
    return 'ok';
}

export type Section =
    | { kind: 'site'; site: string; widths: boolean }
    | { kind: 'general' }
    | { kind: 'diagnostics' };

export function parseSection(hash: string): Section {
    const [head = '', anchor] = hash.replace(/^#/, '').split('/');
    if (head === 'general' || head === 'diagnostics') return { kind: head };
    const site = getSite(head) ? head : SITES[0]!.id;
    return { kind: 'site', site, widths: site === head && anchor === 'widths' };
}

export function sectionHash(section: Section): string {
    if (section.kind !== 'site') return `#${section.kind}`;
    return `#${section.site}${section.widths ? '/widths' : ''}`;
}

export type SiteRow = 'siteEnabled' | 'timeline' | 'dotsTimeline' | 'userFullWidth' | 'codeWrap';
type PopupValue = 'width' | 'textSize' | 'spacing';

export interface SitePage {
    site: string;
    status: SiteStatus;
    settings: SiteSettings;
    rows: readonly SiteRow[];
    popup: readonly PopupValue[];
    spacing: SpacingStep | 'custom' | null;
}

interface SettingsView {
    section: Section;
    nav: readonly { site: string; status: SiteStatus }[];
    missing: readonly string[];
    page: SitePage | null;
}

export function settingsView(section: Section, settings: Settings, granted: Granted): SettingsView {
    const nav = SITES.map(site => ({ site: site.id, status: siteStatus(site.id, settings, granted) }));
    const missing = missingSites(granted);
    if (section.kind !== 'site') return { section, nav, missing, page: null };
    const { site } = section;
    const own = settings[site]!;
    const rows: SiteRow[] = ['siteEnabled'];
    if (hasCapability(site, 'navigation')) rows.push('timeline');
    if (hasCapability(site, 'dotsTimeline')) rows.push('dotsTimeline');
    if (hasCapability(site, 'userFullWidth')) rows.push('userFullWidth');
    if (hasCapability(site, 'codeWrap')) rows.push('codeWrap');
    const popup: PopupValue[] = hasCapability(site, 'reading') ? ['width', 'textSize', 'spacing'] : ['width'];
    return {
        section, nav, missing,
        page: { site, status: siteStatus(site, settings, granted), settings: own, rows, popup, spacing: spacingStep(own) }
    };
}
