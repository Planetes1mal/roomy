export function fill(template: string, values: Record<string, string | number>): string {
    return template.replace(/\{(\w+)\}/g, (match, key: string) => key in values ? String(values[key]) : match);
}

const HAN_LATIN = /(?<=\p{Script=Han})(?=[A-Za-z0-9])|(?<=[A-Za-z0-9])(?=\p{Script=Han})/gu;

export function names(list: string[], locale: string): string {
    const joined = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(list);
    return locale.startsWith('zh') ? joined.replace(HAN_LATIN, ' ') : joined;
}

export function helpUrl(locale: string, section?: 'report'): string {
    const lang = locale === 'zh-CN' || locale === 'zh-TW' ? locale : 'en';
    return `https://planetes1mal.github.io/roomy/?lang=${lang}#/help${section ? `/${section}` : ''}`;
}
