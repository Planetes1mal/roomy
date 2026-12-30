import type { StoreLang } from '@/lib/route';

export type Block =
    | { kind: 'p'; text: string }
    | { kind: 'list'; items: string[] }
    | { kind: 'table'; head: string[]; rows: string[][] }
    | { kind: 'code'; text: string };
export type Turn = { ask: string; answer: Block[] };
export type ThreadId = 'colour' | 'type' | 'light';
export type Thread = { id: ThreadId; title: string; opening: Turn[]; followUps: Turn[] };

export type ChatChrome = { composer: string; followUps: string; thinking: string; note: string; threads: string; tryAnother: string };
export type ChatContent = { threads: Thread[]; chrome: ChatChrome };

const loaders: Record<StoreLang, () => Promise<ChatContent>> = {
    en: () => import('./en').then(m => m.content),
    'zh-CN': () => import('./zh-CN').then(m => m.content),
    'zh-TW': () => import('./zh-TW').then(m => m.content),
    ja: () => import('./ja').then(m => m.content),
    ko: () => import('./ko').then(m => m.content),
    es: () => import('./es').then(m => m.content)
};

export const loadChatContent = (lang: StoreLang) => loaders[lang]();
