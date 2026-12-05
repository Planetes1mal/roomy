import type { StateId } from '@/popup/model';

export const COPY = {
    en: {
        title: 'Popup and settings page',
        lead: 'Every state of the Roomy popup, and the settings page it opens. Every control works, and Settings opens the settings page.',
        theme: 'Appearance', light: 'Light', dark: 'Dark', language: 'Language',
        openAlone: 'Open alone', allStates: 'All states', settingsPage: 'Settings page', strip: 'Popup prototype'
    },
    'zh-CN': {
        title: '弹窗和设置页',
        lead: '下面是 Roomy 弹窗的每种状态，以及它打开的设置页。每个控件都能用，点“设置”会打开设置页。',
        theme: '外观', light: '浅色', dark: '深色', language: '语言',
        openAlone: '单独打开', allStates: '全部状态', settingsPage: '设置页', strip: '弹窗原型'
    }
};

export const STATE_NAMES: Record<StateId, { en: string; 'zh-CN': string }> = {
    ready: { en: 'Ready on ChatGPT', 'zh-CN': '在 ChatGPT 上' },
    gemini: { en: 'Ready on Gemini', 'zh-CN': '在 Gemini 上' },
    readyFresh: { en: 'New sites supported', 'zh-CN': '新增支持的网站' },
    needsAccess: { en: 'Needs access', 'zh-CN': '还没授权' },
    off: { en: 'Off on this site', 'zh-CN': '本站已关闭' },
    unsupportedPage: { en: 'Unsupported page', 'zh-CN': '不支持的页面' },
    pageOutdated: { en: 'Tab runs an older Roomy', 'zh-CN': '页面是旧版 Roomy' },
    layoutUnknown: { en: 'Layout not recognised', 'zh-CN': '布局还不认识' }
};
