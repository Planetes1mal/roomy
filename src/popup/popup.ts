import { candidateForUrl, forUrl, get as getSite, optional } from '../shared/sites.ts';
import { SITE_INTRO_KEYS } from '../shared/codecs.ts';
import type { Stored, WidthSetting } from '../shared/settings.ts';
import { pageCondition, popupView, type PageCondition, type Panel, type PopupView } from '../ui/model.ts';
import { announce, h, icon, loadFonts, toggle } from '../ui/dom.ts';
import { swap } from '../ui/motion.ts';
import { fill, helpUrl, names, t, useLanguage } from '../ui/i18n.ts';
import {
    applyReading, applyWidth, flush, loadGranted, loadSettings, onOutdatedTab, onSaveFailure, readLayoutStatus, requestAccess,
    saveEnabled, store
} from '../ui/store.ts';
import { textCard, widthCard, type Control } from './controls.ts';

const bar = document.getElementById('bar')!;
const body = document.getElementById('body')!;
const foot = document.getElementById('foot')!;
const root = document.getElementById('popup')!;

const state = {
    tab: undefined as chrome.tabs.Tab | undefined,
    tabSite: null as string | null,
    page: 'ok' as PageCondition,
    fresh: [] as string[],
    reloaded: false,
    denied: false,
    failed: false,
    focusWidth: false
};
let built = '';
let group = '';
const GROUPS: Record<PopupView['kind'], string> = {
    unsupportedPage: 'unsupportedPage', needsAccess: 'needsAccess', off: 'off', ready: 'panel', pageOutdated: 'panel', layoutUnknown: 'panel'
};
let controls: Control[] = [];
let pending: (() => unknown) | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
type Preview = { port: chrome.runtime.Port | null; setting: WidthSetting; timer: ReturnType<typeof setTimeout> | null };
let preview: Preview | null = null;

const siteName = (site: string) => getSite(site)!.name;
const siteHost = (site: string) => new URL(getSite(site)!.url).hostname;
const openUrl = (site: string) => getSite(site)!.openUrl ?? getSite(site)!.url;

async function openSettings(hash: string) {
    const page = chrome.runtime.getURL('options/options.html');
    const url = `${page}${hash}`;
    const contexts = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.TAB] }).catch(() => []);
    const open = contexts.find(context => context.documentUrl?.startsWith(page) && context.tabId >= 0);
    if (open) {
        await chrome.tabs.update(open.tabId, { active: true, url });
        await chrome.windows.update(open.windowId, { focused: true });
    } else {
        await chrome.tabs.create({ url });
    }
    window.close();
}

function previewGoogleWidth(setting: WidthSetting) {
    if (!preview) {
        const session: Preview = { port: chrome.tabs.connect(state.tab!.id!, { name: 'roomy-google-width-preview', frameId: 0 }), setting, timer: null };
        preview = session;
        session.port!.onDisconnect.addListener(() => {
            void chrome.runtime.lastError;
            clearTimeout(session.timer ?? undefined);
            session.port = null;
        });
    }
    const session = preview;
    session.setting = setting;
    if (session.port && session.timer === null) {
        session.timer = setTimeout(() => {
            session.timer = null;
            try {
                session.port?.postMessage(session.setting);
            } catch {
                session.port = null;
            }
        }, 32);
    }
}

function endPreview(setting: WidthSetting) {
    if (preview?.setting !== setting) return;
    clearTimeout(preview.timer ?? undefined);
    preview.port?.disconnect();
    preview = null;
}

export function commit() {
    clearTimeout(timer);
    const save = pending;
    pending = null;
    save?.();
}

function schedule(save: () => Promise<boolean>, dragging: boolean) {
    const run = () => save().then(ok => {
        if (ok && state.failed) {
            state.failed = false;
            render();
        }
    });
    clearTimeout(timer);
    if (!dragging) {
        commit();
        void run();
        return;
    }
    pending = run;
    timer = setTimeout(commit, 200);
}

function editWidth(site: string, edit: Stored, dragging = false) {
    const save = applyWidth(site, edit);
    const settings = store.settings[site]!;
    const setting = settings.chatWidthSetting;
    const previewing = dragging && site === 'googleaimode' && state.tabSite === site && state.tab?.id !== undefined && settings.widthEnabled;
    if (previewing) previewGoogleWidth(setting);
    schedule(previewing ? () => save().finally(() => endPreview(setting)) : save, dragging);
    render();
}

function editReading(site: string, edit: Stored, dragging = false) {
    schedule(applyReading(site, edit), dragging);
    render();
}

function grant(button: HTMLButtonElement) {
    state.denied = false;
    const request = requestAccess();
    button.disabled = true;
    const refused = () => {
        render();
        body.querySelector<HTMLElement>('[data-action="grant"]')?.focus();
        announce(t('denied'));
    };
    request.then(async allowed => {
        await refreshAccess();
        state.denied = !allowed;
        state.focusWidth = allowed;
        if (!allowed) return refused();
        render();
        announce(t('allOn'));
    }, error => {
        console.error('[Roomy] Could not request site access:', error);
        state.denied = true;
        refused();
    }).finally(() => { button.disabled = false; });
}

function grantCard(title: string, body: string | null, compact = false): HTMLElement {
    const button: HTMLButtonElement = h('button', { type: 'button', class: compact ? 'btn btn--small' : 'btn', 'data-action': 'grant', onclick: () => grant(button) }, t('grantAll'));
    const heading = `grant-${compact ? 'compact' : 'main'}`;
    return h('section', { class: `card grant${compact ? ' grant--compact' : ''}`, 'aria-labelledby': heading, 'data-control': 'access', 'data-morph': compact ? null : 'card' },
        h('h2', { id: heading }, title),
        body && h('p', {}, body),
        state.denied && h('p', { class: 'fielderror' }, t('denied')),
        button);
}

function header(view: PopupView): HTMLElement[] {
    const logo = h('img', { src: '../icons/icon48.png', width: 24, height: 24, alt: '' });
    if (view.kind === 'unsupportedPage') return [h('span', { class: 'brand' }, logo, t('brandName'))];
    const site = view.kind === 'needsAccess' || view.kind === 'off' ? view.site : view.panel.site;
    if (view.kind === 'needsAccess') {
        return [logo, h('div', { class: 'sitename' }, h('span', { class: 'sitename__name' }, siteName(site)), h('span', { class: 'sitename__host' }, siteHost(site)))];
    }
    const label = fill(t('siteOn'), { site: siteName(site) });
    const input = toggle(label, store.settings[site]!.siteEnabled, async enabled => {
        commit();
        await flush();
        const saved = saveEnabled(site, enabled);
        render();
        if (!await saved) render();
    });
    input.removeAttribute('aria-label');
    input.dataset.control = 'siteEnabled';
    return [logo, h('div', { class: 'siteswitch' },
        h('label', { class: 'sitename', for: input.id },
            h('span', { class: 'sitename__name' }, label), h('span', { class: 'sitename__host' }, siteHost(site))),
        input)];
}

function notices(view: PopupView): HTMLElement[] {
    const list: HTMLElement[] = [];
    if (state.failed) list.push(h('p', { class: 'notice', 'data-kind': 'problem', role: 'alert' }, h('span', {}, t('saveFailed'))));
    if (view.kind === 'pageOutdated') {
        list.push(h('div', { class: 'notice', 'data-kind': 'problem', role: 'status' },
            h('span', {}, t(view.cause === 'outdated' ? 'pageOutdated' : 'layoutUnavailable'), ' ',
                h('button', { type: 'button', class: 'textbtn', 'data-action': 'reload', onclick: reload }, t('reloadTab')))));
    }
    if (view.kind === 'ready' && view.fresh.length) {
        const button: HTMLButtonElement = h('button', { type: 'button', class: 'textbtn', 'data-action': 'grant', onclick: () => grant(button) }, t('grantAll'));
        list.push(h('div', { class: 'notice', 'data-kind': 'info', 'data-control': 'access' },
            h('span', {}, fill(t('siteIntroLine'), { sites: names(view.fresh.map(siteName)) }), ' ', state.denied && `${t('denied')} `, button)));
    }
    if (view.kind === 'ready' && view.reloaded) {
        list.push(h('div', { class: 'notice', 'data-kind': 'done' }, h('span', {}, t('reloaded'))));
    }
    if (view.kind === 'layoutUnknown') {
        const text = {
            width: fill(t('layoutUnknown'), { site: siteName(view.panel.site) }),
            reading: t('readingUnsupported'),
            notApplicable: t('layoutNotApplicable'),
            loading: t('layoutLoading')
        }[view.reason];
        const report = view.reason === 'width' || view.reason === 'reading';
        list.push(h('div', { class: 'notice', 'data-kind': 'info', role: 'status' }, h('span', {}, text, report && ' ',
            report && h('a', { class: 'textbtn', href: helpUrl(), target: '_blank', rel: 'noreferrer' }, t('helpReportIssue'),
                h('span', { class: 'visually-hidden' }, ` ${t('newTab')}`)))));
    }
    return list;
}

function panel(view: PopupView & { panel: Panel }): HTMLElement[] {
    const { site } = view.panel;
    const width = widthCard((edit, dragging) => editWidth(site, edit, dragging), commit, () => void openSettings(`#${site}/widths`));
    controls = [width];
    const nodes = [width.el];
    if (view.panel.reading) {
        const text = textCard((edit, dragging) => editReading(site, edit, dragging), commit);
        controls.push(text);
        nodes.push(text.el);
    }
    return nodes;
}

function unsupported(view: Extract<PopupView, { kind: 'unsupportedPage' }>): HTMLElement[] {
    const status = { on: t('statusOn'), off: t('statusOff'), needsAccess: t('statusNeedsAccess') };
    const nodes: HTMLElement[] = [
        h('section', { class: 'intro', 'aria-labelledby': 'intro' }, h('h2', { id: 'intro' }, t('unsupportedTitle')), h('p', {}, t('unsupportedBody'))),
        h('ul', { class: 'sitelist' }, ...view.sites.map(row => h('li', {},
            h('a', { class: 'sitelink', href: openUrl(row.site), target: '_blank', rel: 'noreferrer', 'data-site': row.site },
                h('span', { class: 'sitelink__name' }, siteName(row.site), h('small', {}, siteHost(row.site))),
                h('span', { class: 'sitelink__status', 'data-status': row.status }, status[row.status]),
                icon('external', 14),
                h('span', { class: 'visually-hidden' }, ` ${t('newTab')}`)))))
    ];
    if (view.missing.length) {
        nodes.push(grantCard(view.missing.length === 1 ? t('needOne') : fill(t('needCount'), { count: view.missing.length }), null, true));
    }
    return nodes;
}

function footer(view: PopupView) {
    const hash = view.kind === 'unsupportedPage' ? '#general' : `#${view.kind === 'needsAccess' || view.kind === 'off' ? view.site : view.panel.site}`;
    foot.replaceChildren(
        h('button', { type: 'button', class: 'footlink', 'data-action': 'settings', onclick: () => void openSettings(hash) }, icon('gear', 15), t('settings')),
        h('a', { class: 'footlink', href: helpUrl(), target: '_blank', rel: 'noreferrer', 'data-action': 'help' },
            t('help'), icon('external', 13), h('span', { class: 'visually-hidden' }, ` ${t('newTab')}`)));
}

export function render() {
    const view = popupView({ ...state, settings: store.settings, granted: store.granted });
    const site = view.kind === 'unsupportedPage' ? '' : view.kind === 'needsAccess' || view.kind === 'off' ? view.site : view.panel.site;
    const head = view.kind === 'unsupportedPage' || view.kind === 'needsAccess' ? view.kind : 'switch';
    const shape = `${view.kind}:${site}:${state.denied}:${state.failed}:${view.kind === 'ready' && view.fresh.join()}`;
    root.dataset.view = view.kind;
    if (!built.startsWith(`${head}:${site}|`)) {
        bar.replaceChildren(h('h1', { class: 'visually-hidden' }, t('brandName')), ...header(view));
        footer(view);
    }
    let content: HTMLElement[] | null = null;
    if (!built.endsWith(`|${shape}`)) {
        controls = [];
        content = [...notices(view), ...(view.kind === 'unsupportedPage' ? unsupported(view)
            : view.kind === 'needsAccess' ? [grantCard(fill(t('accessTitle'), { site: siteName(view.site) }), t('accessBody'))]
                : view.kind === 'off' ? [h('p', { class: 'offline', role: 'status' }, fill(t('offCollapsed'), { site: siteName(view.site) }))]
                    : panel(view))];
    }
    if (view.kind !== 'unsupportedPage' && view.kind !== 'needsAccess' && view.kind !== 'off') {
        for (const control of controls) control.update(view.panel.settings);
    }
    if (content) swap(body, content, built !== '' && group !== GROUPS[view.kind]);
    group = GROUPS[view.kind];
    built = `${head}:${site}|${shape}`;
    const switchInput = bar.querySelector<HTMLInputElement>('input.switch');
    if (switchInput && site) switchInput.checked = store.settings[site]!.siteEnabled;
    if (state.focusWidth) {
        state.focusWidth = false;
        const width = body.querySelector('[data-control="width"]');
        (width?.querySelector<HTMLElement>('.range:not([hidden]) .slider') ?? width?.querySelector<HTMLElement>('.chip[aria-checked="true"]'))?.focus();
    }
    root.removeAttribute('aria-busy');
}

async function reload() {
    if (state.tab?.id === undefined) return;
    await chrome.tabs.reload(state.tab.id);
    state.page = 'ok';
    state.reloaded = true;
    state.focusWidth = true;
    render();
    announce(t('reloaded'));
}

async function takeIntroFlags(): Promise<string[]> {
    const keys = optional().map(site => SITE_INTRO_KEYS[site.id]!);
    const stored: Record<string, unknown> = await chrome.storage.local.get(keys).catch(() => ({}));
    const present = keys.filter(key => stored[key]);
    if (present.length) {
        await chrome.storage.local.remove(present).catch(() => {});
        await chrome.action.setBadgeText({ text: '' }).catch(() => {});
    }
    return optional().filter(site => stored[SITE_INTRO_KEYS[site.id]!] === 'update').map(site => site.id);
}

async function tabSiteOf(tab: chrome.tabs.Tab | undefined): Promise<string | null> {
    const site = forUrl(tab?.url);
    if (site) return site.id;
    const candidate = candidateForUrl(tab?.url);
    if (!candidate || !store.granted[candidate.id] || tab?.id === undefined) return null;
    const status = await readLayoutStatus(candidate.id, tab.id).catch(() => null);
    return status?.site === candidate.id && ['chat', 'home'].includes(status.surface?.kind ?? '') ? candidate.id : null;
}

export async function refreshPage() {
    const site = state.tabSite;
    const tabId = state.tab?.id;
    if (!site || tabId === undefined || !store.granted[site] || !store.settings[site]!.siteEnabled) {
        state.page = 'ok';
        return;
    }
    await flush();
    const status = await readLayoutStatus(site, tabId).catch(() => 'failed' as const);
    state.page = pageCondition(site, status, store.settings[site]!);
}

async function refreshAccess() {
    await loadGranted();
    state.tabSite = await tabSiteOf(state.tab);
    await refreshPage();
}

export async function initialize() {
    await loadSettings();
    await useLanguage(store.uiLanguage);
    const [tabs] = await Promise.all([
        chrome.tabs.query({ active: true, currentWindow: true }).catch((): chrome.tabs.Tab[] => []),
        loadGranted(),
        loadFonts()
    ]);
    state.tab = tabs[0];
    state.fresh = await takeIntroFlags();
    state.tabSite = await tabSiteOf(state.tab);
    await refreshPage();
    built = '';
    render();
}

onSaveFailure(() => {
    state.failed = true;
    render();
});
onOutdatedTab(tabId => {
    if (tabId !== state.tab?.id || state.page === 'outdated') return;
    state.page = 'outdated';
    render();
});
const onAccessChange = () => refreshAccess().then(render);
chrome.permissions.onAdded.addListener(onAccessChange);
chrome.permissions.onRemoved.addListener(onAccessChange);
window.addEventListener('pagehide', commit);

function holdLoad(until: Promise<unknown>, limit: number) {
    const frame = h('iframe', { hidden: true });
    document.body.append(frame);
    frame.contentDocument!.open();
    const release = () => frame.remove();
    void until.finally(release);
    setTimeout(release, limit);
}

holdLoad(initialize().catch(error => {
    console.error('[Roomy] Settings could not be loaded:', error);
    body.replaceChildren(h('p', { class: 'notice', 'data-kind': 'problem', role: 'alert' }, h('span', {}, t('saveFailed'))));
    root.removeAttribute('aria-busy');
}), 200);

