import { useSyncExternalStore } from 'react';

export const SITE_LANGS = {
    en: { name: 'English' },
    'zh-CN': { name: '简体中文' },
    'zh-TW': { name: '繁體中文' }
} as const;
export type SiteLang = keyof typeof SITE_LANGS;
export const STORE_LANGS = ['en', 'zh-CN', 'zh-TW', 'ja', 'ko', 'es'] as const;
export type StoreLang = (typeof STORE_LANGS)[number];
export const readStoreLang = (): StoreLang => pick('lang', STORE_LANGS, 'en');
export type Theme = 'light' | 'dark';

const params = () => new URLSearchParams(location.search);
const pick = <T extends string>(name: string, options: readonly T[], fallback: T): T => {
    const value = params().get(name);
    return options.find(option => option === value) ?? fallback;
};

const LAST_LANG = 'lang';
const isLang = (value: string | null): value is SiteLang => value !== null && Object.hasOwn(SITE_LANGS, value);

function browserLang(): SiteLang {
    for (const tag of navigator.languages.map(language => language.toLowerCase())) {
        if (tag === 'en' || tag.startsWith('en-')) return 'en';
        if (/^zh-(tw|hk|mo|hant)\b/.test(tag)) return 'zh-TW';
        if (tag === 'zh' || tag.startsWith('zh-')) return 'zh-CN';
    }
    return 'en';
}

function lastLang(): string | null {
    try {
        return localStorage.getItem(LAST_LANG);
    } catch {
        return null;
    }
}

function selectedLang(): SiteLang | undefined {
    const shared = params().get('lang');
    if (isLang(shared)) return shared;
    const last = lastLang();
    return isLang(last) ? last : undefined;
}

export function readLang(): SiteLang {
    return selectedLang() ?? browserLang();
}

export function readDemoLang(): StoreLang {
    const selected = selectedLang();
    if (selected) return selected;
    const [primary] = navigator.language.toLowerCase().split('-');
    return primary === 'ja' || primary === 'ko' || primary === 'es' ? primary : browserLang();
}

export function saveLang(lang: SiteLang) {
    try {
        localStorage.setItem(LAST_LANG, lang);
    } catch {}
    writeParam('lang', lang);
}
export const readTheme = (): Theme => pick('theme', ['light', 'dark'], 'light');

export function writeParam(name: string, value: string) {
    const next = params();
    next.set(name, value);
    history.replaceState(null, '', `${location.pathname}?${next}${location.hash}`);
}

const subscribe = (notify: () => void) => {
    addEventListener('hashchange', notify);
    return () => removeEventListener('hashchange', notify);
};

export function useRoute(): string[] {
    const hash = useSyncExternalStore(subscribe, () => location.hash);
    return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}
