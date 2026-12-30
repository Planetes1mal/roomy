import type { UiLanguage } from '../shared/settings.ts';
import * as text from './text.ts';

export { fill } from './text.ts';
export const names = (list: string[]) => text.names(list, t('localeCode'));
export const helpUrl = (section?: 'report') => text.helpUrl(t('localeCode'), section);

let dictionary: Record<string, string> | null = null;

export function t(key: string): string {
    return dictionary?.[key] ?? chrome.i18n.getMessage(key);
}

async function readDictionary(language: UiLanguage): Promise<Record<string, string> | null> {
    if (language === 'auto') return null;
    try {
        const response = await fetch(chrome.runtime.getURL(`_locales/${language}/messages.json`));
        const data: Record<string, { message: string }> = await response.json();
        return Object.fromEntries(Object.entries(data).map(([key, entry]) => [key, entry.message]));
    } catch (error) {
        console.error('[Roomy] Failed to load language dictionary:', language, error);
        return null;
    }
}

export async function useLanguage(language: UiLanguage): Promise<void> {
    dictionary = await readDictionary(language);
    document.documentElement.lang = t('localeCode');
}
