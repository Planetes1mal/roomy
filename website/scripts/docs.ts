import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import type { Block, DocLang, Docs, Inline } from '../src/lib/doc.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CHANGELOGS: Record<DocLang, string> = {
    en: join(root, 'CHANGELOG.md'),
    'zh-CN': join(root, 'docs', 'i18n', 'CHANGELOG.zh-CN.md'),
    'zh-TW': join(root, 'docs', 'i18n', 'CHANGELOG.zh-TW.md')
};
const UNRELEASED: Record<DocLang, string> = { en: 'Unreleased', 'zh-CN': '未发布', 'zh-TW': '未發布' };
const PRIVACY = join(root, 'docs', 'PRIVACY.md');

function inline(text: string): Inline[] {
    const out: Inline[] = [];
    let rest = text;
    while (rest) {
        const at = rest.search(/`|\*\*|\[/);
        if (at < 0) { out.push(rest); break; }
        if (at > 0) out.push(rest.slice(0, at));
        rest = rest.slice(at);
        const code = /^`([^`]+)`/.exec(rest);
        const strong = /^\*\*(.+?)\*\*/.exec(rest);
        const link = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/.exec(rest);
        const match = code ?? strong ?? link;
        if (!match) throw new Error(`Unsupported inline Markdown: ${rest.slice(0, 60)}`);
        if (code) out.push({ code: code[1]! });
        else if (strong) out.push({ strong: inline(strong[1]!) });
        else if (link) out.push({ link: link[2]!, text: inline(link[1]!) });
        rest = rest.slice(match[0].length);
    }
    return out;
}

export function parse(markdown: string, file: string): Block[] {
    const blocks: Block[] = [];
    const lines = markdown.split(/\r?\n/);
    let list: Inline[][] | null = null;
    lines.forEach((line, index) => {
        const where = `${file}:${index + 1}`;
        if (!line.startsWith('- ')) list = null;
        if (!line.trim() || /^# /.test(line)) return;
        if (line === '---') { blocks.push({ kind: 'rule' }); return; }
        const heading = /^(#{2,3}) (.+)$/.exec(line);
        if (heading) { blocks.push({ kind: 'heading', level: heading[1]!.length as 2 | 3, text: inline(heading[2]!) }); return; }
        if (line.startsWith('- ')) {
            if (!list) { list = []; blocks.push({ kind: 'list', items: list }); }
            list.push(inline(line.slice(2)));
            return;
        }
        if (/^(\s|#|>|\||```|\d+\.\s|\*\s|<)/.test(line)) throw new Error(`Unsupported Markdown at ${where}: ${line.slice(0, 60)}`);
        if (blocks.at(-1)?.kind === 'paragraph' && lines[index - 1]?.trim()) throw new Error(`Paragraph continues over lines at ${where}`);
        blocks.push({ kind: 'paragraph', text: inline(line) });
    });
    return blocks;
}

const plain = (text: Inline[]): string => text.map(part => typeof part === 'string' ? part
    : 'code' in part ? part.code : 'strong' in part ? plain(part.strong) : plain(part.text)).join('');

function privacy(blocks: Block[]): Docs['privacy'] {
    const at = (name: string) => {
        const index = blocks.findIndex(block => block.kind === 'heading' && plain(block.text) === name);
        if (index < 0) throw new Error(`PRIVACY.md has no "## ${name}" section`);
        return index;
    };
    const en = at('English');
    const hans = at('简体中文');
    const hant = at('繁體中文');
    const content = (part: Block[]) => part.filter(block => block.kind !== 'rule');
    const intro = content(blocks.slice(0, en));
    const dated = intro.find(block => block.kind === 'paragraph' && plain(block.text).startsWith('Effective date:'));
    const day = dated?.kind === 'paragraph' ? new Date(`${plain(dated.text).replace('Effective date:', '').trim()} 12:00 UTC`) : null;
    if (!day || Number.isNaN(day.getTime())) throw new Error('PRIVACY.md has no readable "**Effective date:**" line');
    const text = { en: content(blocks.slice(en + 1, hans)), 'zh-CN': content(blocks.slice(hans + 1, hant)), 'zh-TW': content(blocks.slice(hant + 1)) };
    const reference = shape(text.en, 'en').join('|');
    for (const lang of ['zh-CN', 'zh-TW'] as const) {
        if (shape(text[lang], lang).join('|') !== reference) throw new Error(`PRIVACY.md: the ${lang} section does not match the English section paragraph for paragraph`);
    }
    return { date: day.toISOString().slice(0, 10), intro, text };
}

function shape(blocks: Block[], lang: DocLang): string[] {
    const rows: string[] = [];
    for (const block of blocks) {
        if (block.kind === 'heading' && block.level === 2) {
            const name = plain(block.text);
            rows.push(name === UNRELEASED[lang] ? 'Unreleased' : name);
        } else rows.push(block.kind === 'list' ? `list ${block.items.length}` : block.kind === 'heading' ? 'subheading' : block.kind);
    }
    return rows;
}

function changelogs(): Docs['changelog'] {
    const read = (lang: DocLang) => {
        const blocks = parse(readFileSync(CHANGELOGS[lang], 'utf8'), CHANGELOGS[lang]);
        return blocks.slice(blocks.findIndex(block => block.kind === 'heading' && block.level === 2));
    };
    const out = { en: read('en'), 'zh-CN': read('zh-CN'), 'zh-TW': read('zh-TW') };
    const english = shape(out.en, 'en');
    for (const lang of ['zh-CN', 'zh-TW'] as const) {
        const rows = shape(out[lang], lang);
        const at = english.findIndex((row, index) => row !== rows[index]);
        if (at >= 0 || rows.length !== english.length) {
            const version = english.slice(0, at < 0 ? english.length : at + 1).findLast(row => !/^(list|subheading|paragraph|rule)/.test(row));
            throw new Error(`${CHANGELOGS[lang]} does not match CHANGELOG.md in section "${version}": translate the new or changed entries`);
        }
    }
    return out;
}

export function readDocs(): Docs {
    return { changelog: changelogs(), privacy: privacy(parse(readFileSync(PRIVACY, 'utf8'), PRIVACY)) };
}

const ID = 'virtual:docs';
export function docs(): Plugin {
    return {
        name: 'roomy-docs',
        resolveId: source => source === ID ? `\0${ID}` : undefined,
        load(id) {
            if (id !== `\0${ID}`) return;
            [...Object.values(CHANGELOGS), PRIVACY].forEach(file => this.addWatchFile(file));
            return `export default ${JSON.stringify(readDocs())};`;
        }
    };
}
