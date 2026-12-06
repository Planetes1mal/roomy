export type DocLang = 'en' | 'zh-CN' | 'zh-TW';

export type Inline = string | { strong: Inline[] } | { code: string } | { link: string; text: Inline[] };

export type Block =
    | { kind: 'heading'; level: 2 | 3; text: Inline[] }
    | { kind: 'paragraph'; text: Inline[] }
    | { kind: 'list'; items: Inline[][] }
    | { kind: 'rule' };

export interface Docs {
    changelog: Record<DocLang, Block[]>;
    privacy: { date: string; intro: Block[]; text: Record<DocLang, Block[]> };
}
