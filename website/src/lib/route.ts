import { useSyncExternalStore } from 'react';

export const SITE_LANGS = {
    en: { name: 'English' },
    'zh-CN': { name: '简体中文' },
    'zh-TW': { name: '繁體中文' }
} as const;
export type SiteLang = keyof typeof SITE_LANGS;
export type Theme = 'light' | 'dark';

const params = () => new URLSearchParams(location.search);
const pick = <T extends string>(name: string, options: readonly T[], fallback: T): T => {
    const value = params().get(name);
    return options.find(option => option === value) ?? fallback;
};

export const readLang = (): SiteLang => pick('lang', Object.keys(SITE_LANGS) as SiteLang[], 'en');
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
