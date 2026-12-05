import type { SiteLang } from '@/lib/route';

export type Inline = string;
export type Block =
    | { kind: 'p' | 'h'; text: Inline }
    | { kind: 'list'; ordered?: true; items: Inline[] }
    | { kind: 'table'; head: Inline[]; rows: Inline[][] }
    | { kind: 'code'; lang: 'css' | 'text'; text: string };
export type Turn = { ask: string; answer: Block[] };
export type ThreadId = 'colour' | 'type' | 'light';
export type Thread = { id: ThreadId; title: string; opening: Turn[]; followUps: Turn[] };
export type DemoScript = Record<SiteLang, Thread[]>;

export type ChatChrome = { composer: string; followUps: string; thinking: string; note: string; threads: string; tryAnother: string };
export type ChatContent = { threads: Thread[]; chrome: ChatChrome };

const loaders: Record<SiteLang, () => Promise<ChatContent>> = {
    en: () => import('./en').then(m => m.content),
    'zh-CN': () => import('./zh-CN').then(m => m.content),
    'zh-TW': () => import('./zh-TW').then(m => m.content)
};

export const loadChatContent = (lang: SiteLang) => loaders[lang]();
