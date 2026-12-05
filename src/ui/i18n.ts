import { joinNames } from '../shared/sites.ts';
import type { UiLanguage } from '../shared/settings.ts';

let dictionary: Record<string, string> | null = null;

export function t(key: string): string {
    return dictionary?.[key] ?? chrome.i18n.getMessage(key);
}

export function fill(template: string, values: Record<string, string | number>): string {
    return template.replace(/\{(\w+)\}/g, (match, key: string) => key in values ? String(values[key]) : match);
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

const HAN_LATIN = /(?<=\p{Script=Han})(?=[A-Za-z0-9])|(?<=[A-Za-z0-9])(?=\p{Script=Han})/gu;

export function spaceMixed(text: string, locale: string): string {
    return locale.startsWith('zh') ? text.replace(HAN_LATIN, ' ') : text;
}

export function names(list: string[]): string {
    return spaceMixed(joinNames(list, t('localeCode')), t('localeCode'));
}

export function helpUrl(section?: 'report'): string {
    const code = t('localeCode');
    const lang = code === 'zh-CN' || code === 'zh-TW' ? code : 'en';
    return `https://planetes1mal.github.io/roomy/?lang=${lang}#/help${section ? `/${section}` : ''}`;
}
