import en from '../../../_locales/en/messages.json';
import zh_CN from '../../../_locales/zh_CN/messages.json';
import zh_TW from '../../../_locales/zh_TW/messages.json';
import ja from '../../../_locales/ja/messages.json';
import ko from '../../../_locales/ko/messages.json';
import es from '../../../_locales/es/messages.json';
import { readDemoLang, type StoreLang } from '@/lib/route';
import type { UiLanguage } from './model';

export type Lang = StoreLang;

export function localeOf(language: UiLanguage): Lang {
    if (language === 'auto') return readDemoLang();
    if (language === 'zh_CN') return 'zh-CN';
    if (language === 'zh_TW') return 'zh-TW';
    return language;
}

function strings(dictionary: typeof en, demo: {
    mockTag: string; dialogTitle: string; allow: string; dontAllow: string;
    languageNote: string; toolbarIcon: string; iconOn: string; iconOff: string;
}) {
    const text = Object.fromEntries(Object.entries(dictionary).map(([key, entry]) => [key, entry.message])) as Record<keyof typeof en, string>;
    return {
        ...text, ...demo,
        width: text.widthLabel,
        originalWidth: text.nativeWidth,
        spacingSteps: { original: text.spacingOriginal, compact: text.spacingCompact, tighter: text.spacingTighter, custom: text.spacingCustom },
        lineHeight: text.lineHeightLabel,
        paragraphSpacing: text.paragraphSpacingLabel,
        timeline: text.navigationLabel,
        dotsTimeline: text.dotsTimelineLabel,
        userFullWidth: text.userFullWidthLabel,
        codeWrap: text.codeWrapLabel,
        outdated: text.pageOutdated,
        reload: text.reloadTab,
        reportProblem: text.helpReportIssue,
        percent: text.percentOfWindow,
        from: text.rangeFrom,
        to: text.rangeTo,
        language: text.uiLanguageLabel,
        languageAuto: text.uiLanguageAuto,
        appearance: text.themeLabel,
        themes: { auto: text.themeAuto, light: text.themeLight, dark: text.themeDark }
    };
}

export type Strings = ReturnType<typeof strings>;
export const STRINGS: Record<Lang, Strings> = {
    en: strings(en, {
        mockTag: 'Mock of Chrome’s dialog',
        dialogTitle: 'Allow Roomy to read and change your data on these sites?',
        allow: 'Allow',
        dontAllow: 'Don’t allow',
        languageNote: 'This website is written in English, Simplified Chinese and Traditional Chinese only.',
        toolbarIcon: 'Roomy toolbar icon',
        iconOn: 'Icon on this tab: normal',
        iconOff: 'Icon on this tab: grey, Roomy is off here'
    }),
    'zh-CN': strings(zh_CN, {
        mockTag: 'Chrome 对话框（模拟）',
        dialogTitle: '允许 Roomy 读取和更改你在这些网站上的数据？',
        allow: '允许',
        dontAllow: '不允许',
        languageNote: '本网站只有英文、简体中文和繁体中文。',
        toolbarIcon: 'Roomy 工具栏图标',
        iconOn: '这个标签页的图标：正常',
        iconOff: '这个标签页的图标：灰色，表示 Roomy 在这里已关闭'
    }),
    'zh-TW': strings(zh_TW, {
        mockTag: 'Chrome 對話方塊（模擬）',
        dialogTitle: '要允許 Roomy 讀取及變更你在這些網站上的資料嗎？',
        allow: '允許',
        dontAllow: '不允許',
        languageNote: '本網站只提供英文、簡體中文和繁體中文。',
        toolbarIcon: 'Roomy 工具列圖示',
        iconOn: '這個分頁的圖示：正常',
        iconOff: '這個分頁的圖示：灰色，表示 Roomy 在這裡已關閉'
    }),
    ja: strings(ja, {
        mockTag: 'Chrome のダイアログ（イメージ）',
        dialogTitle: 'これらのサイトでのデータの読み取りと変更を Roomy に許可しますか？',
        allow: '許可',
        dontAllow: '許可しない',
        languageNote: 'このサイトは英語、簡体字中国語、繁体字中国語でのみ書かれています。',
        toolbarIcon: 'Roomy のツールバーアイコン',
        iconOn: 'このタブでのアイコン：通常',
        iconOff: 'このタブでのアイコン：グレー（ここでは Roomy はオフ）'
    }),
    ko: strings(ko, {
        mockTag: 'Chrome 대화상자 (예시)',
        dialogTitle: 'Roomy가 이 사이트의 데이터를 읽고 변경하도록 허용하시겠습니까?',
        allow: '허용',
        dontAllow: '허용 안 함',
        languageNote: '이 웹사이트는 영어, 중국어 간체, 중국어 번체로만 작성되어 있습니다.',
        toolbarIcon: 'Roomy 도구 모음 아이콘',
        iconOn: '이 탭의 아이콘: 기본',
        iconOff: '이 탭의 아이콘: 회색, 여기서는 Roomy가 꺼져 있음'
    }),
    es: strings(es, {
        mockTag: 'Simulación del cuadro de diálogo de Chrome',
        dialogTitle: '¿Permitir que Roomy lea y cambie tus datos en estos sitios?',
        allow: 'Permitir',
        dontAllow: 'No permitir',
        languageNote: 'Este sitio web solo está escrito en inglés, chino simplificado y chino tradicional.',
        toolbarIcon: 'Icono de Roomy en la barra de herramientas',
        iconOn: 'Icono en esta pestaña: normal',
        iconOff: 'Icono en esta pestaña: gris, Roomy está desactivado aquí'
    })
};

export const fill = (text: string, vars: Record<string, string | number> = {}) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));

const HAN_LATIN = /(?<=\p{Script=Han})(?=[A-Za-z0-9])|(?<=[A-Za-z0-9])(?=\p{Script=Han})/gu;

export function names(list: string[], lang: Lang): string {
    const joined = new Intl.ListFormat(lang, { style: 'long', type: 'conjunction' }).format(list);
    return lang.startsWith('zh') ? joined.replace(HAN_LATIN, ' ') : joined;
}

export function helpUrl(lang: Lang, section?: 'report'): string {
    const siteLang = lang === 'zh-CN' || lang === 'zh-TW' ? lang : 'en';
    return `https://planetes1mal.github.io/roomy/?lang=${siteLang}#/help${section ? `/${section}` : ''}`;
}
