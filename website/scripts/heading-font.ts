import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FUNNEL_RANGE, cmapCodePoints } from '../../scripts/fonts.ts';
import { SITE_COPY, STORE_COPY } from '../src/pages/copy.ts';
import { HELP } from '../src/pages/help-copy.ts';
import { COPY, STATE_NAMES } from '../src/pages/flows.ts';

const website = join(dirname(fileURLToPath(import.meta.url)), '..');
const fontDir = join(website, 'src', 'assets', 'wenkai');
const css = join(website, 'src', 'styles', 'wenkai.css');
const pkg = join(website, 'node_modules', 'lxgw-wenkai-webfont');
const FAMILY = 'LXGW WenKai';

const site = SITE_COPY['zh-CN'];
const help = HELP['zh-CN'];
const HEADINGS: string[] = [
    site.heroTitle, site.sitesTitle, site.widthTitle, site.readingTitle, site.privacyTitle, site.closeTitle,
    help.title, ...help.sections.map(section => section.title),
    COPY['zh-CN'].title, ...Object.values(STATE_NAMES).map(name => name['zh-CN']),
    STORE_COPY['zh-CN'].title
];

const parseRange = (range: string): [number, number][] => range.split(',').map(part => {
    const [from = '', to = from] = part.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(from, 16), parseInt(to, 16)];
});
const inRanges = (code: number, ranges: [number, number][]) => ranges.some(([from, to]) => code >= from && code <= to);
const funnel = parseRange(FUNNEL_RANGE);

function wanted(): Set<number> {
    const codes = [...HEADINGS.join('')].map(char => char.codePointAt(0)!);
    return new Set(codes.filter(code => code > 0x20 && !inRanges(code, funnel)));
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

function slices(): { file: string; ranges: [number, number][] }[] {
    const source = readFileSync(join(pkg, 'lxgwwenkai-regular.css'), 'utf8');
    return [...source.matchAll(/url\('\.\/files\/(lxgwwenkai-regular-subset-\d+\.woff2)'\)[^;]*;\s*unicode-range:\s*([^;}]+)/g)]
        .map(([, file, range]) => ({ file: file!, ranges: parseRange(range!) }));
}

async function generate() {
    const subsetFont = createRequire(import.meta.url)('subset-font') as (font: Buffer, text: string, options: { targetFormat: 'woff2' }) => Promise<Buffer>;
    rmSync(fontDir, { recursive: true, force: true });
    mkdirSync(fontDir, { recursive: true });
    const remaining = wanted();
    const faces: string[] = [];
    for (const slice of slices()) {
        const codes = [...remaining].filter(code => inRanges(code, slice.ranges));
        if (!codes.length) continue;
        const output = await subsetFont(readFileSync(join(pkg, 'files', slice.file)), String.fromCodePoint(...codes), { targetFormat: 'woff2' });
        const kept = codes.filter(code => cmapCodePoints(output).has(code));
        if (!kept.length) continue;
        kept.forEach(code => remaining.delete(code));
        const name = slice.file.replace('lxgwwenkai-regular-subset-', 'wenkai-');
        writeFileSync(join(fontDir, name), output);
        faces.push(`@font-face {\n  font-family: "${FAMILY}";\n  font-style: normal;\n  font-weight: 400;\n  font-display: swap;\n  src: url("../assets/wenkai/${name}") format("woff2");\n  unicode-range: ${rangeOf(kept)};\n}\n`);
    }
    if (remaining.size) throw new Error(`LXGW WenKai lacks ${[...remaining].map(code => String.fromCodePoint(code)).join('')}`);
    writeFileSync(css, faces.join('\n'));
    const bytes = readdirSync(fontDir).reduce((sum, name) => sum + readFileSync(join(fontDir, name)).length, 0);
    console.log(`LXGW WenKai: ${wanted().size} heading characters in ${faces.length} files, ${bytes} bytes`);
}

const LICENCES: [string, string][] = [
    ['lxgw-wenkai-webfont/OFL.txt', 'lxgw-wenkai.txt'],
    ['@fontsource-variable/noto-sans-sc/LICENSE', 'noto-sans-sc.txt'],
    ['@fontsource/funnel-sans/LICENSE', 'funnel-sans.txt'],
    ['@fontsource/funnel-display/LICENSE', 'funnel-display.txt']
];

function copyLicences() {
    const out = join(website, 'public', 'licenses');
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    for (const [from, to] of LICENCES) copyFileSync(join(website, 'node_modules', from), join(out, to));
}

await generate();
copyLicences();
