export type Capability = 'width' | 'navigation' | 'reading' | 'userFullWidth' | 'codeWrap' | 'dotsTimeline';

interface SiteBase {
    id: string;
    name: string;
    url: string;
    openUrl?: string;
    matches: string[];
    paths?: string[];
    modeUrl?: (url: URL) => boolean;
    access: 'required' | 'optional';
    since: string;
    storage: 'default' | 'gemini-legacy';
    capabilities: Capability[];
}

export interface LegacySite extends SiteBase {
    runtime: 'legacy';
    legacy: { js: string[]; css: string[]; loadedFlag: string; takeoverEvent: string };
}

export interface CoreSite extends SiteBase {
    runtime: 'core';
    adapter: { ts: string; css?: string };
}

export type Site = LegacySite | CoreSite;

export type StorageKeys = {
    enabled: string;
    navigation: string;
    width: string | null;
    reading: string | null;
    intro: string;
};

export type BundleSources =
    | { runtime: 'legacy'; js: string[]; css: string[] }
    | { runtime: 'core'; adapter: string; css: string[] };

export type SiteContentScript = {
    id: string;
    matches: string[];
    js: string[];
    css: string[];
    runAt: 'document_start';
    persistAcrossSessions: true;
    loadedFlag: string;
};

const SHARED_JS = ['src/content/globals.ts', 'src/content/timeline-bridge.ts'];
const SHARED_CSS = ['src/content/timeline.css'];
export const CORE_JS = ['src/content/core/runtime.js', 'src/content/core/width.js', 'src/content/core/reading.js',
    'src/content/core/navigation.js'];
export const CORE_CSS = ['src/content/core/core.css'];
export const CORE_LOADED_FLAG = 'widerCoreContentLoaded';
export const CORE_TAKEOVER_EVENT = 'wider-core-takeover';
export const CAPABILITIES: Capability[] = ['width', 'navigation', 'reading', 'userFullWidth', 'codeWrap', 'dotsTimeline'];

export const SITES: Site[] = [
    {
        id: 'gemini',
        name: 'Gemini',
        url: 'https://gemini.google.com/',
        matches: ['https://gemini.google.com/*'],
        access: 'required',
        since: '1.0.0',
        runtime: 'legacy',
        storage: 'gemini-legacy',
        capabilities: ['width', 'navigation', 'reading', 'userFullWidth', 'codeWrap'],
        legacy: {
            js: [...SHARED_JS, 'src/content/gemini-content.js'],
            css: [...SHARED_CSS, 'src/content/gemini-content.css'],
            loadedFlag: 'widerGeminiContentLoaded',
            takeoverEvent: 'wider-gemini-takeover'
        }
    },
    {
        id: 'chatgpt',
        name: 'ChatGPT',
        url: 'https://chatgpt.com/',
        matches: ['https://chatgpt.com/*'],
        access: 'optional',
        since: '3.0.0',
        runtime: 'legacy',
        storage: 'default',
        capabilities: ['width', 'navigation', 'reading', 'userFullWidth', 'dotsTimeline'],
        legacy: {
            js: [...SHARED_JS, 'src/content/chatgpt-content.js'],
            css: [...SHARED_CSS, 'src/content/chatgpt-content.css'],
            loadedFlag: 'widerChatgptContentLoaded',
            takeoverEvent: 'wider-chatgpt-takeover'
        }
    },
    {
        id: 'claude',
        name: 'Claude',
        url: 'https://claude.ai/',
        matches: ['https://claude.ai/*'],
        access: 'optional',
        since: '3.1.0',
        runtime: 'core',
        storage: 'default',
        capabilities: ['width', 'navigation', 'reading', 'userFullWidth'],
        adapter: { ts: 'src/content/sites/claude.ts', css: 'src/content/sites/claude.css' }
    },
    {
        id: 'deepseek',
        name: 'DeepSeek',
        url: 'https://chat.deepseek.com/',
        matches: ['https://chat.deepseek.com/*'],
        access: 'optional',
        since: '3.2.0',
        runtime: 'core',
        storage: 'default',
        capabilities: ['width', 'reading', 'userFullWidth'],
        adapter: { ts: 'src/content/sites/deepseek.ts', css: 'src/content/sites/deepseek.css' }
    },
    {
        id: 'googleaimode',
        name: 'Google AI Mode',
        url: 'https://www.google.com/',
        openUrl: 'https://www.google.com/search?udm=50',
        matches: ['https://www.google.com/*'],
        paths: ['/', '/search'],
        modeUrl: url => url.pathname === '/search' && url.searchParams.get('udm') === '50',
        access: 'optional',
        since: '3.3.0',
        runtime: 'core',
        storage: 'default',
        capabilities: ['width'],
        adapter: { ts: 'src/content/sites/googleaimode.ts', css: 'src/content/sites/googleaimode.css' }
    },
    {
        id: 'notebooklm',
        name: 'Gemini Notebook',
        url: 'https://notebook.google.com/',
        matches: ['https://notebook.google.com/*'],
        access: 'optional',
        since: '3.4.0',
        runtime: 'core',
        storage: 'default',
        capabilities: ['width', 'navigation'],
        adapter: { ts: 'src/content/sites/notebooklm.ts', css: 'src/content/sites/notebooklm.css' }
    },
    {
        id: 'grok',
        name: 'Grok',
        url: 'https://grok.com/',
        matches: ['https://grok.com/*'],
        access: 'optional',
        since: '4.0.0',
        runtime: 'core',
        storage: 'default',
        capabilities: ['width', 'navigation', 'reading', 'userFullWidth'],
        adapter: { ts: 'src/content/sites/grok.ts', css: 'src/content/sites/grok.css' }
    }
];

const byId = new Map(SITES.map(site => [site.id, site]));

export function get(id: string | null | undefined): Site | null {
    return (id && byId.get(id)) || null;
}

export function required(): Site[] {
    return SITES.filter(site => site.access === 'required');
}

export function optional(): Site[] {
    return SITES.filter(site => site.access === 'optional');
}

export function hasCapability(site: string, capability: Capability): boolean {
    return get(site)?.capabilities.includes(capability) ?? false;
}

export function matchesUrl(pattern: string, url: string): boolean {
    const match = /^(https?):\/\/([^/]+)\/\*$/.exec(pattern);
    if (!match) return false;
    let parsed: URL;
    try {
        parsed = new URL(url);
    } catch (e) {
        return false;
    }
    if (parsed.protocol !== `${match[1]}:`) return false;
    const host = match[2]!;
    if (host.startsWith('*.')) {
        const base = host.slice(2);
        return parsed.hostname === base || parsed.hostname.endsWith(`.${base}`);
    }
    return parsed.hostname === host;
}

export function candidateForUrl(url: string | null | undefined): Site | null {
    if (!url) return null;
    return SITES.find(site => site.matches.some(pattern => matchesUrl(pattern, url)) &&
        (!site.paths || site.paths.includes(new URL(url).pathname))) || null;
}

export function forUrl(url: string | null | undefined): Site | null {
    const site = candidateForUrl(url);
    return site && (!site.modeUrl || site.modeUrl(new URL(url!))) ? site : null;
}

export function getStorageKeys(id: string): StorageKeys {
    const site = get(id);
    const legacy = site !== null && site.storage === 'gemini-legacy';
    return {
        enabled: `${id}Enabled`,
        navigation: `${id}MessageNavigationEnabled`,
        width: legacy ? null : `${id}WidthSettings`,
        reading: legacy ? null : `${id}ReadingSettings`,
        intro: `${id}IntroPending`
    };
}

export function getBundleSources(id: string): BundleSources | null {
    const site = get(id);
    if (!site) return null;
    if (site.runtime !== 'core') return { runtime: 'legacy', js: [...site.legacy.js], css: [...site.legacy.css] };
    const adapter = site.adapter;
    return { runtime: 'core', adapter: adapter.ts, css: [...SHARED_CSS, ...CORE_CSS, ...(adapter.css ? [adapter.css] : [])] };
}

export function getContentScript(id: string): SiteContentScript | null {
    const site = get(id);
    if (!site) return null;
    return {
        id: `wider-${site.id}`,
        matches: site.paths ? site.paths.flatMap(path => {
            const page = site.url.slice(0, -1) + path;
            return [page, page + '?*'];
        }) : [...site.matches],
        js: [`content/${site.id}.js`],
        css: [`content/${site.id}.css`],
        runAt: 'document_start',
        persistAcrossSessions: true,
        loadedFlag: site.runtime === 'core' ? CORE_LOADED_FLAG : site.legacy.loadedFlag
    };
}

export function compareVersions(a: string | null | undefined, b: string | null | undefined): number {
    const left = String(a || '').split('.').map(part => parseInt(part, 10) || 0);
    const right = String(b || '').split('.').map(part => parseInt(part, 10) || 0);
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
        const delta = (left[i] || 0) - (right[i] || 0);
        if (delta) return delta;
    }
    return 0;
}

export function addedSince(previousVersion: string): Site[] {
    return optional().filter(site => compareVersions(site.since, previousVersion) > 0);
}

export function joinNames(names: string[], language?: string): string {
    if (typeof Intl !== 'undefined' && typeof Intl.ListFormat === 'function') {
        try {
            return new Intl.ListFormat(language || undefined, { style: 'long', type: 'conjunction' }).format(names);
        } catch (e) {
        }
    }
    return names.join(', ');
}
