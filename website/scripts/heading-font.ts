import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FUNNEL_RANGE, cmapCodePoints, copyright } from '../../scripts/fonts.ts';
import { SITE_COPY, STORE_COPY } from '../src/pages/copy.ts';
import { HELP } from '../src/pages/help-copy.ts';
import { COPY, STATE_NAMES } from '../src/pages/flows.ts';

const website = join(dirname(fileURLToPath(import.meta.url)), '..');

type Target = { lang: 'zh-CN' | 'zh-TW'; family: string; pkg: string; css: string; slug: string };
const TARGETS: Target[] = [
    { lang: 'zh-CN', family: 'LXGW WenKai', pkg: 'lxgw-wenkai-webfont', css: 'lxgwwenkai-regular', slug: 'wenkai' },
    { lang: 'zh-TW', family: 'LXGW WenKai TC', pkg: 'lxgw-wenkai-tc-webfont', css: 'lxgwwenkaitc-regular', slug: 'wenkai-tc' }
];

function headings(lang: Target['lang']): string[] {
    const site = SITE_COPY[lang];
    const help = HELP[lang];
    return [
        site.heroTitle, site.sitesTitle, site.widthTitle, site.readingTitle, site.privacyTitle, site.closeTitle,
        help.title, ...help.sections.map(section => section.title),
        COPY[lang].title, ...Object.values(STATE_NAMES).map(name => name[lang]),
        STORE_COPY[lang].title
    ];
}

const parseRange = (range: string): [number, number][] => range.split(',').map(part => {
    const [from = '', to = from] = part.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(from, 16), parseInt(to, 16)];
});
const inRanges = (code: number, ranges: [number, number][]) => ranges.some(([from, to]) => code >= from && code <= to);
const funnel = parseRange(FUNNEL_RANGE);

function wanted(lang: Target['lang']): Set<number> {
    const codes = [...headings(lang).join('')].map(char => char.codePointAt(0)!);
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

function slices(target: Target): { file: string; ranges: [number, number][] }[] {
    const source = readFileSync(join(website, 'node_modules', target.pkg, `${target.css}.css`), 'utf8');
    return [...source.matchAll(new RegExp(`url\\('\\./files/(${target.css}-subset-\\d+\\.woff2)'\\)[^;]*;\\s*unicode-range:\\s*([^;}]+)`, 'g'))]
        .map(([, file, range]) => ({ file: file!, ranges: parseRange(range!) }));
}

async function generate(target: Target) {
    const subsetFont = createRequire(import.meta.url)('subset-font') as (font: Buffer, text: string, options: { targetFormat: 'woff2' }) => Promise<Buffer>;
    const fontDir = join(website, 'src', 'assets', target.slug);
    rmSync(fontDir, { recursive: true, force: true });
    mkdirSync(fontDir, { recursive: true });
    const remaining = wanted(target.lang);
    const faces: string[] = [];
    for (const slice of slices(target)) {
        const codes = [...remaining].filter(code => inRanges(code, slice.ranges));
        if (!codes.length) continue;
        const output = await subsetFont(readFileSync(join(website, 'node_modules', target.pkg, 'files', slice.file)), String.fromCodePoint(...codes), { targetFormat: 'woff2' });
        const kept = codes.filter(code => cmapCodePoints(output).has(code));
        if (!kept.length) continue;
        kept.forEach(code => remaining.delete(code));
        const name = slice.file.replace(`${target.css}-subset-`, `${target.slug}-`);
        writeFileSync(join(fontDir, name), output);
        faces.push(`@font-face {\n  font-family: "${target.family}";\n  font-style: normal;\n  font-weight: 400;\n  font-display: swap;\n  src: url("../assets/${target.slug}/${name}") format("woff2");\n  unicode-range: ${rangeOf(kept)};\n}\n`);
    }
    if (remaining.size) throw new Error(`${target.family} lacks ${[...remaining].map(code => String.fromCodePoint(code)).join('')}`);
    writeFileSync(join(website, 'src', 'styles', `${target.slug}.css`), faces.join('\n'));
    const bytes = readdirSync(fontDir).reduce((sum, name) => sum + readFileSync(join(fontDir, name)).length, 0);
    console.log(`${target.family}: ${wanted(target.lang).size} heading characters in ${faces.length} files, ${bytes} bytes`);
}

const LICENCES: { pkg: string; licence: string; out: string }[] = [
    { pkg: 'lxgw-wenkai-webfont', licence: 'OFL.txt', out: 'lxgw-wenkai.txt' },
    { pkg: 'lxgw-wenkai-tc-webfont', licence: 'OFL.txt', out: 'lxgw-wenkai-tc.txt' },
    { pkg: '@fontsource-variable/noto-sans-sc', licence: 'LICENSE', out: 'noto-sans-sc.txt' },
    { pkg: '@fontsource-variable/noto-sans-tc', licence: 'LICENSE', out: 'noto-sans-tc.txt' },
    { pkg: '@fontsource/funnel-sans', licence: 'LICENSE', out: 'funnel-sans.txt' },
    { pkg: '@fontsource/funnel-display', licence: 'LICENSE', out: 'funnel-display.txt' }
];

function fontCopyright(pkg: string): string {
    const dir = join(website, 'node_modules', pkg, 'files');
    const fonts = readdirSync(dir).filter(name => name.endsWith('.woff2') && !name.includes('mono')).sort();
    const file = fonts.find(name => /regular|wght-normal|400-normal/.test(name)) ?? fonts[0]!;
    return copyright(readFileSync(join(dir, file)));
}

function copyLicences() {
    const out = join(website, 'public', 'licenses');
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    for (const { pkg, licence, out: name } of LICENCES) {
        const text = readFileSync(join(website, 'node_modules', pkg, licence), 'utf8');
        const body = text.slice(text.indexOf('This Font Software is licensed'));
        writeFileSync(join(out, name), `${fontCopyright(pkg)}

${body}`);
    }
}

for (const target of TARGETS) await generate(target);
copyLicences();
