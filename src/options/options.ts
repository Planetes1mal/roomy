import { SITES, get as getSite } from '../shared/sites.ts';
import { getSiteStorageKeys, normalizeSiteSettings, type SiteSettings } from '../shared/codecs.ts';
import {
    DEFAULTS, PERCENT_RANGE, PX_RANGE, UI_THEMES, getDefaultPresetsForUnit, getRangeForUnit, type Preset, type Range, type Stored, type UiLanguage, type Unit,
    type WidthSetting
} from '../shared/settings.ts';
import { parseSection, sectionHash, settingsView, type Section, type SitePage, type SiteRow, type SiteStatus } from '../ui/model.ts';
import { announce, h, icon, loadFonts, toggle, uid } from '../ui/dom.ts';
import { resume, running } from '../ui/motion.ts';
import { fill, helpUrl, names, t, useLanguage } from '../ui/i18n.ts';
import { useTheme } from '../ui/theme.ts';
import {
    applyReading, applyWidth, loadGranted, loadSettings, onSaveFailure, requestAccess, saveDotsTimeline, saveEnabled, saveLanguage, saveNavigation, saveTheme, store
} from '../ui/store.ts';

type Snapshot = { min: number; max: number; presets: Preset[]; width: WidthSetting; restored?: WidthSetting };

const root = document.getElementById('settings')!;
const LANGUAGES: { id: UiLanguage; name: string; lang?: string }[] = [
    { id: 'auto', name: '' }, { id: 'en', name: 'English', lang: 'en' }, { id: 'zh_CN', name: '简体中文', lang: 'zh-CN' },
    { id: 'zh_TW', name: '繁體中文', lang: 'zh-TW' }, { id: 'ja', name: '日本語', lang: 'ja' }, { id: 'ko', name: '한국어', lang: 'ko' },
    { id: 'es', name: 'Español', lang: 'es' }
];
const THEME_NAMES = { auto: 'themeAuto', light: 'themeLight', dark: 'themeDark' };
const ISSUE_URL = 'https://github.com/Planetes1mal/roomy/issues/new/choose';
let shownSection = '';

const state = {
    section: parseSection(location.hash) as Section,
    unit: null as Unit | null,
    denied: false,
    granted: false,
    failed: false,
    widthStatus: '',
    undo: new Map<string, Snapshot>(),
    errors: new Map<string, string>(),
    report: '',
    reportStatus: '',
    scrollToWidths: false
};

const siteName = (site: string) => getSite(site)!.name;
const siteHost = (site: string) => new URL(getSite(site)!.url).hostname;
const widthText = (value: number, unit: Unit) => unit === 'px' ? `${value} px` : `${value}%`;
const statusText = (status: SiteStatus) => ({ on: t('statusOn'), off: t('statusOff'), needsAccess: t('statusNeedsAccess') })[status];
const external = () => [icon('external', 13), h('span', { class: 'visually-hidden' }, ` ${t('newTab')}`)];

function go(section: Section) {
    state.section = section;
    state.widthStatus = '';
    state.failed = false;
    state.errors.clear();
    history.replaceState(null, '', sectionHash(section));
    render();
    root.querySelector<HTMLElement>('.settings__panel h1')?.focus();
}

function grant(button: HTMLButtonElement) {
    state.denied = false;
    const request = requestAccess();
    button.disabled = true;
    request.then(async allowed => {
        await loadGranted();
        state.denied = !allowed;
        state.granted = allowed;
        render();
        if (allowed) root.querySelector<HTMLElement>('#banner-text')?.focus();
        announce(t(allowed ? 'allOn' : 'denied'));
    }, error => {
        console.error('[Roomy] Could not request site access:', error);
        state.denied = true;
        render();
        announce(t('denied'));
    }).finally(() => { button.disabled = false; });
}

function banner(missing: readonly string[]): HTMLElement | null {
    if (!missing.length) {
        return state.granted ? h('section', { class: 'settings__banner settings__banner--done', 'aria-labelledby': 'banner-text' },
            h('p', { id: 'banner-text', tabIndex: -1 }, t('allOn'))) : null;
    }
    const button: HTMLButtonElement = h('button', { type: 'button', class: 'btn', 'data-action': 'grant', 'data-key': 'grant', onclick: () => grant(button) }, t('grantAll'));
    return h('section', { class: 'settings__banner', 'data-control': 'access', role: 'region', 'aria-labelledby': 'banner-text' },
        h('p', { id: 'banner-text' }, fill(t(missing.length === 1 ? 'bannerOne' : 'banner'), { names: names(missing.map(siteName)) })),
        state.denied && h('p', { class: 'fielderror' }, t('denied')),
        button);
}

function nav(view: ReturnType<typeof settingsView>): HTMLElement {
    const current = (section: Section) => sectionHash(view.section).split('/')[0] === sectionHash(section) ? 'page' : null;
    const item = (section: Section, ...content: (string | HTMLElement)[]) => h('li', {}, h('button', {
        type: 'button', class: 'navitem', 'aria-current': current(section), 'data-section': sectionHash(section).slice(1), 'data-key': `nav-${sectionHash(section)}`,
        onclick: () => go(section)
    }, ...content));
    return h('nav', { class: 'settings__nav', 'aria-label': t('sections') },
        h('h2', { class: 'settings__group' }, t('sitesNav')),
        h('ul', {}, ...view.nav.map(row => item({ kind: 'site', site: row.site, widths: false },
            h('span', {}, siteName(row.site)), h('span', { class: 'navitem__status', 'data-status': row.status }, statusText(row.status))))),
        h('ul', { class: 'settings__nav-end' }, item({ kind: 'general' }, t('general')), item({ kind: 'diagnostics' }, t('diagnostics'))));
}

function switchRow(key: string, label: string, hint: string, checked: boolean, onChange: (value: boolean) => void): HTMLElement {
    const input = toggle(label, checked, onChange);
    const help = uid('hint');
    input.removeAttribute('aria-label');
    input.setAttribute('aria-describedby', help);
    input.dataset.key = key;
    input.dataset.control = key;
    return h('div', { class: 'switchrow' },
        h('label', { class: 'switchrow__label', for: input.id }, label, h('small', { id: help }, hint)), input);
}

function rows(page: SitePage): HTMLElement {
    const { site, settings } = page;
    const build: Record<SiteRow, () => HTMLElement> = {
        siteEnabled: () => switchRow('siteEnabled', fill(t('siteOn'), { site: siteName(site) }), t('siteSwitchHint'), settings.siteEnabled,
            value => void saveEnabled(site, value).then(saved)),
        timeline: () => switchRow('timeline', t('navigationLabel'), t('timelineHint'), settings.navigationEnabled === true,
            value => void saveNavigation(site, value).then(saved)),
        dotsTimeline: () => switchRow('dotsTimeline', t('dotsTimelineLabel'), t('dotsTimelineHint'), settings.dotsTimeline === true,
            value => void saveDotsTimeline(site, value).then(saved)),
        userFullWidth: () => switchRow('userFullWidth', t('userFullWidthLabel'), t('userFullWidthHint'), settings.userFullWidth,
            value => void applyReading(site, { userFullWidth: value })().then(saved)),
        codeWrap: () => switchRow('codeWrap', t('codeWrapLabel'), t('codeWrapHint'), settings.codeWrap === true,
            value => void applyReading(site, { codeWrap: value })().then(saved))
    };
    return h('section', { class: 'group' }, ...page.rows.map(row => build[row]()));
}

function numberField(key: string, label: string, value: number, limits: Range, onCommit: (value: number) => void): HTMLElement {
    const errorId = uid('error');
    const error = state.errors.get(key);
    let settled = false;
    const commit = (next: string | null) => {
        if (settled) return;
        const typed = Number(input.value);
        let message = '';
        if (!input.value || typed < limits.min || typed > limits.max) message = fill(t('outside'), { min: limits.min, max: limits.max });
        else if (typed % limits.step) message = fill(t('rangeInvalid'), { step: limits.step, min: limits.min, max: limits.max });
        settled = Boolean(message) || state.errors.has(key) || typed !== value;
        focusAfterEdit = settled && fieldPress === null ? [next, key] : [];
        if (message) {
            state.errors.set(key, message);
            render();
            return;
        }
        const had = state.errors.delete(key);
        if (typed !== value) onCommit(typed);
        else if (had) render();
    };
    const input = h('input', {
        class: 'num', inputMode: 'numeric', autocomplete: 'off', value: String(value), 'data-key': key,
        'aria-invalid': error ? 'true' : null, 'aria-describedby': error ? errorId : null,
        onkeydown: (event: KeyboardEvent) => { if (event.key === 'Enter') commit(key); },
        oninput: () => { input.value = input.value.replace(/[^\d]/g, ''); },
        onblur: (event: FocusEvent) => commit((event.relatedTarget as HTMLElement | null)?.dataset.key ?? null)
    });
    return h('label', { class: 'field' }, h('span', {}, label), input, error && h('small', { id: errorId, class: 'fielderror', role: 'alert' }, error));
}

function saved(ok: boolean) {
    state.failed = !ok;
    render();
}

function saveWidth(site: string, edit: Stored, status: 'saved' | 'restored') {
    state.widthStatus = '';
    const { section, unit } = state;
    void applyWidth(site, edit)().then(ok => {
        if (ok) {
            if (state.section === section && state.unit === unit) state.widthStatus = status;
            announce(t(status));
        }
        saved(ok);
    });
    render();
}

function widths(site: string, settings: SiteSettings): HTMLElement {
    const unit = state.unit ?? settings.chatWidthSetting.unit;
    const range = getRangeForUnit(settings, unit);
    const hard = unit === 'px' ? PX_RANGE : PERCENT_RANGE;
    const fields = unit === 'px' ? ['widthMin', 'widthMax'] as const : ['widthPercentMin', 'widthPercentMax'] as const;
    const undoKey = `${site}:${unit}`;
    const heading = uid('widths');
    const restore = () => {
        const defaults = getRangeForUnit(DEFAULTS, unit);
        const presets = getDefaultPresetsForUnit(unit);
        const before: Snapshot = { min: range.min, max: range.max, presets: settings.presetsByUnit[unit], width: settings.chatWidthSetting };
        state.undo.set(undoKey, before);
        state.errors.clear();
        saveWidth(site, { [fields[0]]: defaults.min, [fields[1]]: defaults.max, presetsByUnit: { ...settings.presetsByUnit, [unit]: presets } }, 'restored');
        before.restored = store.settings[site]!.chatWidthSetting;
    };
    const undo = () => {
        const before = state.undo.get(undoKey);
        if (!before) return;
        state.undo.delete(undoKey);
        const edit: Stored = { [fields[0]]: before.min, [fields[1]]: before.max, presetsByUnit: { ...settings.presetsByUnit, [unit]: before.presets } };
        const current = store.settings[site]!.chatWidthSetting;
        const untouched = current.unit === before.restored?.unit && current.value === before.restored.value;
        saveWidth(site, untouched ? { ...edit, chatWidthSetting: before.width } : edit, 'saved');
        root.querySelector<HTMLElement>('[data-key="restore"]')?.focus();
    };
    const edited = (edit: Stored) => {
        state.undo.delete(undoKey);
        saveWidth(site, edit, 'saved');
    };
    const tab = (value: Unit, label: string) => h('button', {
        type: 'button', role: 'tab', class: 'tabs__tab', id: `tab-${value}`, 'aria-selected': String(value === unit), 'aria-controls': 'widths-panel',
        tabIndex: value === unit ? 0 : -1, 'data-key': `tab-${value}`, 'data-unit': value,
        onclick: () => { state.unit = value; state.widthStatus = ''; state.errors.clear(); render(); },
        onkeydown: (event: KeyboardEvent) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            state.unit = value === 'px' ? 'percent' : 'px';
            state.errors.clear();
            render();
            root.querySelector<HTMLElement>(`#tab-${state.unit}`)?.focus();
        }
    }, label);
    const message = state.widthStatus === 'restored' ? t('restored') : state.widthStatus === 'saved' ? t('saved') : '';
    return h('section', { class: 'group', id: 'widths', 'aria-labelledby': heading, 'data-control': 'ranges' },
        h('div', { class: 'group__head' }, h('h2', { id: heading }, t('widths')),
            h('button', { type: 'button', class: 'textbtn', 'data-action': 'restore', 'data-key': 'restore', onclick: restore }, t('restoreDefaults'))),
        h('div', { class: 'tabs', role: 'tablist', 'aria-label': t('widths') }, tab('px', t('pixels')), tab('percent', t('percentOfWindow'))),
        h('div', { class: 'widths', role: 'tabpanel', id: 'widths-panel', 'aria-labelledby': `tab-${unit}` },
            h('fieldset', { class: 'widths__set' }, h('legend', {}, t('widthShortcuts')),
                h('div', { class: 'fields fields--five' }, ...settings.presetsByUnit[unit].map((preset, index) =>
                    numberField(`shortcut-${unit}-${index}`, fill(t('shortcutN'), { n: index + 1 }), preset.value, range, value => edited({
                        presetsByUnit: { ...settings.presetsByUnit, [unit]: settings.presetsByUnit[unit].map((entry, i) => i === index ? { ...entry, value } : entry) }
                    })))),
                h('p', { class: 'hint' }, t('rangeHint'))),
            h('fieldset', { class: 'widths__set' }, h('legend', {}, t('sliderRange')),
                h('div', { class: 'fields' },
                    numberField(`from-${unit}`, t('rangeFrom'), range.min, { min: hard.min, max: range.max - hard.step, step: hard.step }, value => edited({ [fields[0]]: value })),
                    numberField(`to-${unit}`, t('rangeTo'), range.max, { min: range.min + hard.step, max: hard.max, step: hard.step }, value => edited({ [fields[1]]: value }))))),
        h('p', { class: 'inline-status' }, message,
            state.undo.has(undoKey) && h('button', { type: 'button', class: 'textbtn', 'data-action': 'undo', 'data-key': 'undo', onclick: undo }, t('undo'))));
}

function sitePanel(page: SitePage): HTMLElement[] {
    const { site, settings } = page;
    const { unit, value } = settings.chatWidthSetting;
    const spacing = { original: t('spacingOriginal'), compact: t('spacingCompact'), tighter: t('spacingTighter'), custom: t('spacingCustom') };
    const values = {
        width: `${t('widthLabel')} ${settings.widthEnabled ? widthText(value, unit) : t('original')}`,
        textSize: `${t('textSize')} ${settings.messageFontSize}%`,
        spacing: page.spacing ? `${t('spacing')} ${spacing[page.spacing]}` : `${t('spacing')} ${settings.messageCompactness}%`
    };
    const nodes: HTMLElement[] = [
        h('div', { class: 'panel__head' }, h('h1', { tabIndex: -1 }, siteName(site)),
            h('a', { class: 'panel__link', href: getSite(site)!.openUrl ?? getSite(site)!.url, target: '_blank', rel: 'noreferrer' },
                fill(t('openSite'), { host: siteHost(site) }), ...external())),
        h('p', { class: 'panel__popup' }, h('span', {}, t('inPopup')), ...page.popup.map(key => h('span', { class: 'tag num' }, values[key])))
    ];
    if (page.status === 'needsAccess') nodes.push(h('p', { class: 'notice', 'data-kind': 'info' }, h('span', {}, fill(t('needsAccessSite'), { site: siteName(site) }))));
    nodes.push(h('div', { class: 'panel__groups' }, rows(page), widths(site, settings)));
    return nodes;
}

function general(): HTMLElement[] {
    const pick = async (language: UiLanguage) => {
        const ok = await saveLanguage(language).then(() => true, () => false);
        if (!ok) {
            await loadSettings();
            fail();
        }
        state.failed = !ok;
        if (ok) await useLanguage(language);
        await loadFonts();
        render();
    };
    return [
        h('div', { class: 'panel__head' }, h('h1', { tabIndex: -1 }, t('general'))),
        h('div', { class: 'panel__groups' },
            h('fieldset', { class: 'group radios', 'data-control': 'language' }, h('legend', {}, t('uiLanguageLabel')),
                ...LANGUAGES.map(language => {
                    const input = h('input', { type: 'radio', name: 'uiLanguage', value: language.id, 'data-key': `lang-${language.id}`, onchange: () => void pick(language.id) });
                    input.checked = store.uiLanguage === language.id;
                    return h('label', { class: 'radio' }, input, h('span', { lang: language.lang }, language.name || t('uiLanguageAuto')));
                })),
            h('fieldset', { class: 'group radios', 'data-control': 'theme' }, h('legend', {}, t('themeLabel')),
                ...UI_THEMES.map(theme => {
                    const input = h('input', { type: 'radio', name: 'uiTheme', value: theme, 'data-key': `theme-${theme}`, onchange: () => {
                        useTheme(theme);
                        void saveTheme(theme).then(() => { if (state.failed) saved(true); }, async () => {
                            await loadSettings();
                            useTheme(store.uiTheme);
                            fail();
                        });
                    } });
                    input.checked = store.uiTheme === theme;
                    return h('label', { class: 'radio' }, input, h('span', {}, t(THEME_NAMES[theme])));
                })))
    ];
}

function browser() {
    const match = navigator.userAgent.match(/(Edg|OPR)\/(\d+)/) || navigator.userAgent.match(/(Chrome)\/(\d+)/);
    const known = { Edg: 'Edge', OPR: 'Opera', Chrome: 'Chromium' };
    return { name: match ? known[match[1] as keyof typeof known] : 'Unknown', major: match ? Number(match[2]) : null };
}

async function createReport(): Promise<string> {
    const keys = [...new Set(SITES.flatMap(site => getSiteStorageKeys(site.id))), 'uiLanguage'];
    const [stored, platform] = await Promise.all([chrome.storage.sync.get(keys), chrome.runtime.getPlatformInfo()]);
    const manifest = chrome.runtime.getManifest();
    const access = await Promise.all(SITES.map(async site => [site.id, site.access === 'required' ? 'required'
        : await chrome.permissions.contains({ origins: site.matches }) ? 'granted' : 'notGranted']));
    const sites = SITES.map(site => {
        const settings = normalizeSiteSettings(stored, site.id);
        const reading: Record<string, unknown> = {
            messageCompactness: settings.messageCompactness,
            messageLineHeight: settings.messageLineHeight,
            messageParagraphSpacing: settings.messageParagraphSpacing,
            messageSpacingCustom: settings.messageSpacingCustom,
            messageFontSize: settings.messageFontSize,
            userFullWidth: settings.userFullWidth
        };
        if (site.capabilities.includes('codeWrap')) reading.codeWrap = settings.codeWrap === true;
        return [site.id, {
            enabled: settings.siteEnabled,
            navigationEnabled: settings.navigationEnabled,
            width: {
                widthEnabled: settings.widthEnabled,
                chatWidthSetting: { value: settings.chatWidthSetting.value, unit: settings.chatWidthSetting.unit },
                widthMin: settings.widthMin,
                widthMax: settings.widthMax,
                widthPercentMin: settings.widthPercentMin,
                widthPercentMax: settings.widthPercentMax
            },
            reading
        }];
    });
    return JSON.stringify({
        extensionVersion: manifest.version_name || manifest.version,
        browser: browser(),
        platform: platform.os,
        uiLanguage: store.uiLanguage,
        access: Object.fromEntries(access),
        sites: Object.fromEntries(sites)
    }, null, 2);
}

function diagnostics(): HTMLElement[] {
    const heading = uid('report');
    const body = uid('report-body');
    const area = state.report ? h('textarea', { readOnly: true, rows: 14, spellcheck: false, 'aria-describedby': body, 'data-key': 'report' }) : null;
    if (area) area.value = state.report;
    const create = async () => {
        try {
            state.report = await createReport();
            state.reportStatus = t('reportReady');
        } catch (error) {
            console.error('[Roomy] Could not create the settings report:', error);
            state.reportStatus = t('reportError');
        }
        render();
        announce(state.reportStatus);
    };
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(state.report);
            state.reportStatus = t('copied');
            render();
            announce(state.reportStatus);
        } catch {
            state.reportStatus = t('copyFallback');
            render();
            announce(state.reportStatus);
            const text = root.querySelector<HTMLTextAreaElement>('textarea');
            text?.focus();
            text?.select();
        }
    };
    return [
        h('div', { class: 'panel__head' }, h('h1', { tabIndex: -1 }, t('diagnostics'))),
        h('section', { class: 'group', 'aria-labelledby': heading, 'data-control': 'diagnostics' },
            h('h2', { id: heading }, t('reportTitle')),
            h('p', { class: 'panel__text', id: body }, t('reportBody')),
            h('div', { class: 'report__actions' },
                h('button', { type: 'button', class: 'btn', 'data-action': 'createReport', 'data-key': 'createReport', onclick: () => void create() }, t('createReport')),
                state.report && h('button', { type: 'button', class: 'btn btn--quiet', 'data-action': 'copyReport', 'data-key': 'copyReport', onclick: () => void copy() }, t('copyReport')),
                state.report && h('a', { class: 'textbtn', href: ISSUE_URL, target: '_blank', rel: 'noreferrer' }, t('newIssue'), ...external())),
            h('p', { class: 'inline-status' }, state.reportStatus),
            area && h('label', { class: 'report' }, h('span', { class: 'visually-hidden' }, t('reportLabel')), area))
    ];
}

// A field saves on blur, between pointerdown and click. Keep the pressed control mounted until click.
let fieldPress: number | null = null;
let focusAfterEdit: (string | null)[] = [];
let pendingRender = false;
root.addEventListener('pointerdown', event => {
    if (event.isPrimary && document.activeElement?.matches('.field input')) fieldPress = event.pointerId;
});
function releaseField(event: PointerEvent) {
    if (event.pointerId !== fieldPress) return;
    fieldPress = null;
    if (pendingRender) requestAnimationFrame(() => { if (pendingRender) render(); });
}
window.addEventListener('pointerup', releaseField);
window.addEventListener('pointercancel', releaseField);
// On macOS the native menu keeps the pointerup.
window.addEventListener('contextmenu', releaseField);

export function render() {
    pendingRender = fieldPress !== null;
    if (pendingRender) return;
    const wanted = [(document.activeElement as HTMLElement | null)?.dataset.key, ...focusAfterEdit];
    focusAfterEdit = [];
    const scroll = root.querySelector('.settings__panel')?.scrollTop ?? 0;
    const section = sectionHash(state.section);
    const switches = section === shownSection
        ? new Map([...root.querySelectorAll<HTMLInputElement>('input.switch[data-key]')].map(input => [input.dataset.key, running(input)]))
        : new Map();
    shownSection = section;
    const view = settingsView(state.section, store.settings, store.granted);
    const manifest = chrome.runtime.getManifest();
    document.title = t('settingsTitle');
    const panel = h('main', { class: 'settings__panel' },
        state.failed && h('p', { class: 'notice', 'data-kind': 'problem' }, h('span', {}, t('saveFailed'))),
        ...(view.page ? sitePanel(view.page) : view.section.kind === 'general' ? general() : diagnostics()));
    root.replaceChildren(
        h('header', { class: 'settings__bar' },
            h('span', { class: 'settings__brand' }, h('img', { src: '../icons/icon48.png', width: 28, height: 28, alt: '' }), t('settingsTitle')),
            h('span', { class: 'settings__meta' },
                h('span', { class: 'num' }, fill(t('version'), { v: manifest.version_name || manifest.version })),
                h('a', { href: helpUrl(), target: '_blank', rel: 'noreferrer' }, t('helpLink'), ...external()))),
        banner(view.missing) ?? '',
        h('div', { class: 'settings__main' }, nav(view), panel));
    panel.scrollTop = scroll;
    for (const input of root.querySelectorAll<HTMLInputElement>('input.switch[data-key]')) resume(input, switches.get(input.dataset.key) ?? []);
    for (const key of wanted) {
        const target = key && root.querySelector<HTMLElement>(`[data-key="${key}"]`);
        if (!target) continue;
        target.focus();
        break;
    }
    if (state.scrollToWidths) {
        state.scrollToWidths = false;
        root.querySelector('#widths')?.scrollIntoView({ block: 'start' });
        root.querySelector<HTMLElement>('#widths [role="tab"][aria-selected="true"]')?.focus();
    }
    root.removeAttribute('aria-busy');
}

function openHash() {
    state.section = parseSection(location.hash);
    state.unit = null;
    state.widthStatus = '';
    state.errors.clear();
    state.scrollToWidths = state.section.kind === 'site' && state.section.widths;
}

export async function initialize() {
    await Promise.all([loadSettings(), loadGranted()]);
    useTheme(store.uiTheme);
    await useLanguage(store.uiLanguage);
    await loadFonts();
    openHash();
    render();
}

function fail() {
    state.failed = true;
    render();
    announce(t('saveFailed'));
}
onSaveFailure(fail);
window.addEventListener('hashchange', () => {
    openHash();
    render();
});
chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    void loadSettings().then(async () => {
        if (changes.uiLanguage) await useLanguage(store.uiLanguage).then(loadFonts);
        if (changes.uiTheme) useTheme(store.uiTheme);
        render();
    });
});
const onAccessChange = () => void loadGranted().then(render);
chrome.permissions.onAdded.addListener(onAccessChange);
chrome.permissions.onRemoved.addListener(onAccessChange);

initialize().catch(error => {
    console.error('[Roomy] Settings could not be loaded:', error);
    root.replaceChildren(h('p', { class: 'notice', 'data-kind': 'problem', role: 'alert' }, h('span', {}, t('saveFailed'))));
});
