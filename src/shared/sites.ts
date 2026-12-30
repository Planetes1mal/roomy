export type Capability = 'width' | 'navigation' | 'reading' | 'userFullWidth' | 'codeWrap' | 'dotsTimeline';

export interface Site {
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
    adapter: { ts: string; css?: string };
}

export type StorageKeys = {
    enabled: string;
    navigation: string;
    width: string | null;
    reading: string | null;
    intro: string;
};

export type SiteContentScript = {
    id: string;
    matches: string[];
    js: string[];
    css: string[];
    runAt: 'document_start';
    persistAcrossSessions: true;
};

export const SHARED_CSS = ['src/content/timeline.css', 'src/content/core/core.css'];
export const CORE_LOADED_FLAG = 'widerCoreContentLoaded';
export const CORE_TAKEOVER_EVENT = 'wider-core-takeover';
export const LEGACY_TAKEOVER_EVENTS = ['wider-gemini-takeover', 'wider-chatgpt-takeover'];

export const SITES: Site[] = [
    {
        id: 'gemini',
        name: 'Gemini',
        url: 'https://gemini.google.com/',
        matches: ['https://gemini.google.com/*'],
        access: 'required',
        since: '1.0.0',
        storage: 'gemini-legacy',
        capabilities: ['width', 'navigation', 'reading', 'userFullWidth', 'codeWrap'],
        adapter: { ts: 'src/content/sites/gemini.ts', css: 'src/content/sites/gemini.css' }
    },
    {
        id: 'chatgpt',
        name: 'ChatGPT',
        url: 'https://chatgpt.com/',
        matches: ['https://chatgpt.com/*'],
        access: 'optional',
        since: '3.0.0',
        storage: 'default',
        capabilities: ['width', 'navigation', 'reading', 'userFullWidth', 'dotsTimeline'],
        adapter: { ts: 'src/content/sites/chatgpt.ts', css: 'src/content/sites/chatgpt.css' }
    },
    {
        id: 'claude',
        name: 'Claude',
        url: 'https://claude.ai/',
        matches: ['https://claude.ai/*'],
        access: 'optional',
        since: '3.1.0',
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

export function candidateForUrl(url: string | null | undefined): Site | null {
    if (!url || !URL.canParse(url)) return null;
    const { protocol, hostname, pathname } = new URL(url);
    return SITES.find(site => site.matches.includes([protocol, '', hostname, '*'].join('/')) && (!site.paths || site.paths.includes(pathname))) || null;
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

export function getContentScript(site: Site): SiteContentScript {
    return {
        id: `wider-${site.id}`,
        matches: site.paths ? site.paths.flatMap(path => {
            const page = site.url.slice(0, -1) + path;
            return [page, page + '?*'];
        }) : [...site.matches],
        js: [`content/${site.id}.js`],
        css: [`content/${site.id}.css`],
        runAt: 'document_start',
        persistAcrossSessions: true
    };
}

export function compareVersions(a: string, b: string): number {
    const left = a.split('.').map(part => parseInt(part, 10) || 0);
    const right = b.split('.').map(part => parseInt(part, 10) || 0);
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
        const delta = (left[i] || 0) - (right[i] || 0);
        if (delta) return delta;
    }
    return 0;
}

export function addedSince(previousVersion: string): Site[] {
    return optional().filter(site => compareVersions(site.since, previousVersion) > 0);
}
