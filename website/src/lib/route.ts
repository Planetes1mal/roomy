import { useSyncExternalStore } from 'react';

export type SiteLang = 'en' | 'zh-CN';
export type Theme = 'light' | 'dark';

const params = () => new URLSearchParams(location.search);
const pick = <T extends string>(name: string, options: readonly T[], fallback: T): T => {
    const value = params().get(name);
    return options.find(option => option === value) ?? fallback;
};

export const readLang = (): SiteLang => pick('lang', ['en', 'zh-CN'], 'en');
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
