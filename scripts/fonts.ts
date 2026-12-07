import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fontsDir = join(root, 'fonts');
const packages = join(root, 'website', 'node_modules');

export const FUNNEL_RANGE = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const FUNNEL = [
    { family: 'Funnel Sans', package: '@fontsource/funnel-sans', file: 'funnel-sans', weights: [400, 500, 600] },
    { family: 'Funnel Display', package: '@fontsource/funnel-display', file: 'funnel-display', weights: [300, 400, 500] }
];
export const NOTO = [
    { family: 'Roomy Noto Sans SC', package: '@fontsource-variable/noto-sans-sc', file: 'noto-sans-sc', locale: 'zh_CN', licence: 'OFL-NotoSansSC.txt' },
    { family: 'Roomy Noto Sans TC', package: '@fontsource-variable/noto-sans-tc', file: 'noto-sans-tc', locale: 'zh_TW', licence: 'OFL-NotoSansTC.txt' }
];
const NOTO_WEIGHTS = { min: 400, max: 600 };
const CJK_PUNCTUATION = '，。、：；！？（）《》「」『』【】…—～·';
const HAN = /\p{Script=Han}/u;

function parseRange(range: string): [number, number][] {
    return range.split(',').map(part => {
        const [from = '', to = from] = part.trim().replace(/^U\+/i, '').split('-');
        return [parseInt(from, 16), parseInt(to, 16)];
    });
}

const funnelCovers = (() => {
    const ranges = parseRange(FUNNEL_RANGE);
    return (code: number) => ranges.some(([from, to]) => code >= from && code <= to);
})();

function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true, recursive: true })
        .filter(entry => entry.isFile() && entry.name.endsWith('.ts'))
        .map(entry => join(entry.parentPath, entry.name));
}

const codePoints = (chars: string[]) => new Set(chars.map(char => char.codePointAt(0)!).filter(code => !funnelCovers(code)));

export function chineseCharacters(locale: string): Set<number> {
    const messages: Record<string, { message: string }> = JSON.parse(readFileSync(join(root, '_locales', locale, 'messages.json'), 'utf8'));
    return codePoints([...Object.values(messages).map(entry => entry.message).join(''), ...CJK_PUNCTUATION]);
}

export function sourceCharacters(): Set<number> {
    return codePoints(sourceFiles(join(root, 'src', 'ui')).concat(sourceFiles(join(root, 'src', 'popup')), sourceFiles(join(root, 'src', 'options')))
        .flatMap(file => [...readFileSync(file, 'utf8')].filter(char => HAN.test(char))));
}

function base128(data: Buffer, at: { offset: number }): number {
    let value = 0;
    for (let i = 0; i < 5; i++) {
        const byte = data[at.offset++]!;
        value = value * 128 + (byte & 0x7f);
        if (!(byte & 0x80)) return value;
    }
    throw new Error('Bad UIntBase128');
}

export function woff2Tables(data: Buffer): Map<string, Buffer> {
    if (data.toString('latin1', 0, 4) !== 'wOF2') throw new Error('Not a WOFF2 file');
    const count = data.readUInt16BE(12);
    const compressed = data.readUInt32BE(20);
    const at = { offset: 48 };
    const entries: { tag: string; length: number }[] = [];
    for (let i = 0; i < count; i++) {
        const flags = data[at.offset++]!;
        const known = flags & 0x3f;
        let tag = String(known);
        if (known === 0x3f) {
            tag = data.toString('latin1', at.offset, at.offset + 4);
            at.offset += 4;
        } else if (known === 0) tag = 'cmap';
        else if (known === 5) tag = 'name';
        else if (known === 10) tag = 'glyf';
        else if (known === 11) tag = 'loca';
        const original = base128(data, at);
        const version = flags >> 6;
        const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0;
        entries.push({ tag, length: transformed ? base128(data, at) : original });
    }
    const stream = brotliDecompressSync(data.subarray(at.offset, at.offset + compressed));
    const tables = new Map<string, Buffer>();
    let offset = 0;
    for (const entry of entries) {
        tables.set(entry.tag, stream.subarray(offset, offset + entry.length));
        offset += entry.length;
    }
    return tables;
}

export function cmapCodePoints(data: Buffer): Set<number> {
    const cmap = woff2Tables(data).get('cmap')!;
    const codes = new Set<number>();
    for (let i = 0; i < cmap.readUInt16BE(2); i++) {
        const table = cmap.subarray(cmap.readUInt32BE(4 + i * 8 + 4));
        const format = table.readUInt16BE(0);
        if (format === 12) {
            for (let g = 0; g < table.readUInt32BE(12); g++) {
                const start = table.readUInt32BE(16 + g * 12);
                const end = table.readUInt32BE(20 + g * 12);
                for (let code = start; code <= end; code++) codes.add(code);
            }
        } else if (format === 4) {
            const segments = table.readUInt16BE(6) / 2;
            const ends = 14;
            const starts = ends + segments * 2 + 2;
            const deltas = starts + segments * 2;
            const offsets = deltas + segments * 2;
            for (let s = 0; s < segments; s++) {
                const end = table.readUInt16BE(ends + s * 2);
                const start = table.readUInt16BE(starts + s * 2);
                const delta = table.readUInt16BE(deltas + s * 2);
                const rangeOffset = table.readUInt16BE(offsets + s * 2);
                for (let code = start; code <= end && code !== 0xffff; code++) {
                    const glyph = rangeOffset === 0 ? (code + delta) & 0xffff
                        : table.readUInt16BE(offsets + s * 2 + rangeOffset + (code - start) * 2);
                    if (glyph) codes.add(code);
                }
            }
        }
    }
    return codes;
}

export function copyright(data: Buffer): string {
    const name = woff2Tables(data).get('name')!;
    const count = name.readUInt16BE(2);
    const strings = name.readUInt16BE(4);
    for (let i = 0; i < count; i++) {
        const record = 6 + i * 12;
        if (name.readUInt16BE(record) !== 3 || name.readUInt16BE(record + 6) !== 0) continue;
        const start = strings + name.readUInt16BE(record + 10);
        return name.subarray(start, start + name.readUInt16BE(record + 8)).swap16().toString('utf16le');
    }
    throw new Error('Font has no copyright string');
}

function oflBody(packageName: string): string {
    const text = readFileSync(join(packages, packageName, 'LICENSE'), 'utf8');
    return text.slice(text.indexOf('This Font Software is licensed'));
}

const hex = (code: number) => code.toString(16).toUpperCase().padStart(4, '0');

function rangeOf(codes: number[]): string {
    const sorted = [...codes].sort((a, b) => a - b);
    const parts: string[] = [];
    for (let i = 0; i < sorted.length; i++) {
        const start = sorted[i]!;
        while (sorted[i + 1] === sorted[i]! + 1) i++;
        parts.push(start === sorted[i] ? `U+${hex(start)}` : `U+${hex(start)}-${hex(sorted[i]!)}`);
    }
    return parts.join(',');
}

function face(family: string, file: string, weight: string, range: string): string {
    return `@font-face {\n    font-family: "${family}";\n    font-style: normal;\n    font-weight: ${weight};\n    font-display: swap;\n` +
        `    src: url("${file}") format("woff2");\n    unicode-range: ${range};\n}\n`;
}

async function generate() {
    const subsetFont = createRequire(import.meta.url)('subset-font') as
        (font: Buffer, text: string, options: { targetFormat: 'woff2'; variationAxes: Record<string, { min: number; max: number }> }) => Promise<Buffer>;
    rmSync(fontsDir, { recursive: true, force: true });
    mkdirSync(fontsDir);
    const faces: string[] = [];
    for (const font of FUNNEL) {
        for (const weight of font.weights) {
            const file = `${font.file}-${weight}.woff2`;
            copyFileSync(join(packages, font.package, 'files', `${font.file}-latin-${weight}-normal.woff2`), join(fontsDir, file));
            faces.push(face(font.family, file, String(weight), FUNNEL_RANGE));
        }
    }
    writeFileSync(join(fontsDir, 'OFL-Funnel.txt'), readFileSync(join(packages, FUNNEL[0]!.package, 'LICENSE'), 'utf8'));

    const counts: string[] = [];
    const literals = sourceCharacters();
    const text = (codes: Iterable<number>) => String.fromCodePoint(...codes);
    for (const font of NOTO) {
        mkdirSync(join(fontsDir, font.file));
        const required = chineseCharacters(font.locale);
        const wanted = new Set([...required, ...literals]);
        const slices: Record<string, string> = JSON.parse(readFileSync(join(packages, font.package, 'unicode.json'), 'utf8'));
        const remaining = new Set(wanted);
        let notice = '';
        for (const [key, range] of Object.entries(slices)) {
            const ranges = parseRange(range);
            const codes = [...remaining].filter(code => ranges.some(([from, to]) => code >= from && code <= to));
            if (!codes.length) continue;
            const slice = key.replace(/\D/g, '');
            const source = readFileSync(join(packages, font.package, 'files', `${font.file}-${slice}-wght-normal.woff2`));
            notice ||= copyright(source);
            const output = await subsetFont(source, String.fromCodePoint(...codes), { targetFormat: 'woff2', variationAxes: { wght: NOTO_WEIGHTS } });
            const covered = cmapCodePoints(output);
            const kept = codes.filter(code => covered.has(code));
            for (const code of kept) remaining.delete(code);
            const file = `${font.file}/${slice}.woff2`;
            writeFileSync(join(fontsDir, file), output);
            faces.push(face(font.family, file, `${NOTO_WEIGHTS.min} ${NOTO_WEIGHTS.max}`, rangeOf(kept)));
        }
        const lacking = [...remaining].filter(code => required.has(code));
        if (lacking.length) throw new Error(`${font.family} lacks ${text(lacking)}`);
        writeFileSync(join(fontsDir, font.licence), `${notice}\n\n${oflBody(font.package)}`);
        counts.push(`${wanted.size - remaining.size} for ${font.locale}` + (remaining.size ? ` (source text the font lacks: ${text(remaining)})` : ''));
    }
    writeFileSync(join(fontsDir, 'fonts.css'), faces.join('\n'));
    return counts.join(', ');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) void generate().then(counts => {
    const files = readdirSync(fontsDir, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile());
    const bytes = (filter: (name: string) => boolean) => files.filter(entry => filter(join(entry.parentPath, entry.name)))
        .reduce((sum, entry) => sum + readFileSync(join(entry.parentPath, entry.name)).length, 0);
    const noto = NOTO.map(font => `${font.family} ${bytes(name => name.includes(font.file) && name.endsWith('.woff2'))} bytes in ` +
        `${files.filter(entry => entry.parentPath.endsWith(font.file)).length} files`);
    console.log(`Wrote fonts/: Chinese characters ${counts}; Funnel ${bytes(name => /funnel-.*\.woff2$/.test(name))} bytes, ${noto.join(', ')}`);
});
