import { candidateForUrl, forUrl, get as getSite, optional } from '../shared/sites.ts';
import { SITE_INTRO_KEYS } from '../shared/codecs.ts';
import { LAYOUT_PORT, type LayoutStatus } from '../shared/protocol.ts';
import type { Stored } from '../shared/settings.ts';
import { pageCondition, popupView, type PageCondition, type Panel, type PopupView } from '../ui/model.ts';
import { announce, h, icon, loadFonts, toggle } from '../ui/dom.ts';
import { swap } from '../ui/motion.ts';
import { fill, helpUrl, names, t, useLanguage } from '../ui/i18n.ts';
import { useTheme } from '../ui/theme.ts';
import {
    applyReading, applyWidth, flush, loadGranted, loadSettings, onOutdatedTab, onSaveFailure, readLayoutStatus, requestAccess,
    saveEnabled, saveSoon, store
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
let pendingSave: Promise<boolean> | undefined;
let layoutPort: chrome.runtime.Port | undefined;
let pageRevision = 0;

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

function save() {
    const batch = saveSoon();
    if (batch === pendingSave) return;
    pendingSave = batch;
    void batch.then(ok => {
        if (!ok) return;
        if (state.failed) {
            state.failed = false;
            render();
        }
        recheckLayout();
    });
}

function editWidth(site: string, edit: Stored) {
    applyWidth(site, edit);
    save();
    render();
}

function editReading(site: string, edit: Stored) {
    applyReading(site, edit);
    save();
    render();
}

function grant(button: HTMLButtonElement, site?: string) {
    state.denied = false;
    const request = requestAccess(site ? [site] : undefined);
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
        announce(site ? fill(t('siteOn'), { site: siteName(site) }) : t('allOn'));
    }, error => {
        console.error('[Roomy] Could not request site access:', error);
        state.denied = true;
        refused();
    }).finally(() => { button.disabled = false; });
}

function grantCard(title: string, body: string | null, site: string | null, compact = false): HTMLElement {
    const button: HTMLButtonElement = h('button', { type: 'button', class: compact ? 'btn btn--small' : 'btn', 'data-action': 'grant', onclick: () => grant(button) }, t('grantAll'));
    const one: HTMLButtonElement | null = site ? h('button', { type: 'button', class: 'textbtn', 'data-action': 'grantSite', onclick: () => grant(one!, site) }, t('grantSite')) : null;
    const heading = `grant-${compact ? 'compact' : 'main'}`;
    return h('section', { class: `card grant${compact ? ' grant--compact' : ''}`, 'aria-labelledby': heading, 'data-control': 'access', 'data-morph': compact ? null : 'card' },
        h('h2', { id: heading }, title),
        body && h('p', {}, body),
        state.denied && h('p', { class: 'fielderror' }, t('denied')),
        one ? h('div', { class: 'grant__actions' }, button, one) : button);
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
        await flush();
        const saved = saveEnabled(site, enabled);
        render();
        if (!await saved) return render();
        if (state.failed) {
            state.failed = false;
            render();
        }
        recheckLayout();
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
            report && h('a', { class: 'textbtn', 'data-action': 'report', href: helpUrl('report'), target: '_blank', rel: 'noreferrer' }, t('helpReportIssue'),
                h('span', { class: 'visually-hidden' }, ` ${t('newTab')}`)))));
    }
    return list;
}

function panel(view: PopupView & { panel: Panel }): HTMLElement[] {
    const { site } = view.panel;
    const width = widthCard(edit => editWidth(site, edit), () => void openSettings(`#${site}/widths`));
    controls = [width];
    const nodes = [width.el];
    if (view.panel.reading) {
        const text = textCard(edit => editReading(site, edit));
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
        nodes.push(grantCard(view.missing.length === 1 ? t('needOne') : fill(t('needCount'), { count: view.missing.length }), null, null, true));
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
    const shape = `${view.kind}:${site}:${state.page}:${state.denied}:${state.failed}:${view.kind === 'ready' && view.fresh.join()}`;
    const sameHeader = built.startsWith(`${head}:${site}|`);
    root.dataset.view = view.kind;
    if (!sameHeader) {
        bar.replaceChildren(h('h1', { class: 'visually-hidden' }, t('brandName')), ...header(view));
        footer(view);
    }
    let content: HTMLElement[] | null = null;
    const changed = !built.endsWith(`|${shape}`);
    if (changed && sameHeader && group === 'panel' && GROUPS[view.kind] === 'panel') {
        body.querySelectorAll(':scope > .notice').forEach(node => node.remove());
        body.prepend(...notices(view));
    } else if (changed) {
        controls = [];
        content = [...notices(view), ...(view.kind === 'unsupportedPage' ? unsupported(view)
            : view.kind === 'needsAccess' ? [grantCard(fill(t('accessTitle'), { site: siteName(view.site) }), t('accessBody'), view.site)]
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
    if (view.kind === 'layoutUnknown' && view.reason !== 'reading') watchLayout(view.panel.site);
    else stopWatching();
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

function recheckLayout() {
    const { view } = root.dataset;
    if (view !== 'layoutUnknown' && view !== 'ready' && view !== 'pageOutdated') return;
    const { page } = state;
    // Rendering resets a width field that shows an error. An unknown layout still renders to watch the page again.
    void refreshPage(false).then(() => { if (view === 'layoutUnknown' || state.page !== page) render(); });
}

function stopWatching() {
    layoutPort?.disconnect();
    layoutPort = undefined;
}

function watchLayout(site: string) {
    const tabId = state.tab?.id;
    if (layoutPort || tabId === undefined) return;
    const port = chrome.tabs.connect(tabId, { name: LAYOUT_PORT, frameId: 0 });
    layoutPort = port;
    port.onMessage.addListener((status: LayoutStatus) => {
        if (layoutPort !== port || status.site !== site) return;
        ++pageRevision;
        const page = pageCondition(site, status, store.settings[site]!);
        if (state.page === page) return;
        state.page = page;
        render();
    });
    port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        if (layoutPort === port) layoutPort = undefined;
    });
}

export async function refreshPage(flushDrafts = true) {
    const revision = ++pageRevision;
    const site = state.tabSite;
    const tabId = state.tab?.id;
    if (!site || tabId === undefined || !store.granted[site] || !store.settings[site]!.siteEnabled) {
        state.page = 'ok';
        return;
    }
    if (flushDrafts) await flush();
    const status = await readLayoutStatus(site, tabId).catch(() => 'failed' as const);
    if (revision !== pageRevision) return;
    state.page = pageCondition(site, status, store.settings[site]!);
}

async function refreshAccess() {
    await loadGranted();
    state.tabSite = await tabSiteOf(state.tab);
    await refreshPage();
}

export async function initialize() {
    await loadSettings();
    useTheme(store.uiTheme);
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
chrome.tabs.onUpdated.addListener((tabId, change) => {
    if (tabId !== state.tab?.id) return;
    if (change.status === 'loading') {
        ++pageRevision;
        stopWatching();
    }
    if (change.status === 'complete') recheckLayout();
});
const onAccessChange = () => refreshAccess().then(render);
chrome.permissions.onAdded.addListener(onAccessChange);
chrome.permissions.onRemoved.addListener(onAccessChange);
window.addEventListener('pagehide', () => {
    stopWatching();
    void flush();
});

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

