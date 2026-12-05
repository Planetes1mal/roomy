import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleScript } from '../build.ts';
import { ATTRIBUTES, CLASSES, VARIABLES } from '../../src/shared/markers.ts';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const READING = /--gemini-density-progress|wider-gemini-(font|density)-enabled|wider-gemini-spacing-custom|data-wg-/;
const RENAMES: readonly (readonly [string, string])[] = [
    [':where(html.wider-gemini-width-enabled) body.wider-gemini-user-full-width ', `:where(html.${CLASSES.widthActive}[${ATTRIBUTES.full}]) `],
    [':where(html.wider-gemini-active) body.code-wrap-enabled ', `:where(html.${CLASSES.siteActive}[${ATTRIBUTES.codeWrap}]) `],
    [':where(html.wider-gemini-active) body:not(.code-wrap-enabled) ', `:where(html.${CLASSES.siteActive}:not([${ATTRIBUTES.codeWrap}])) `],
    ['.wider-gemini-width-enabled', `.${CLASSES.widthActive}`],
    ['--gemini-chat-width', VARIABLES.fit]
];
const LEFTOVER = /gemini|code-wrap-enabled|data-wg-/;
const MARKER = /\bwider-[a-z-]+|data-wgx-[a-z-]+|--wgx-[a-z-]+/g;

export function spikeStyle(): string {
    const source = readFileSync(join(root, 'src/content/gemini-content.css'), 'utf8').replaceAll('\r\n', '\n');
    let css = source.split('\n\n').filter(block => !READING.test(block)).join('\n\n');
    for (const [from, to] of RENAMES) css = css.replaceAll(from, to);
    const leftover = css.split('\n').filter(line => LEFTOVER.test(line));
    if (leftover.length) throw new Error(`Unmapped Gemini markers in spike CSS:\n${leftover.join('\n')}`);
    const known = new Set<string>([...Object.values(CLASSES), ...Object.values(ATTRIBUTES), ...Object.values(VARIABLES)]);
    const unknown = [...new Set(css.match(MARKER) ?? [])].filter(name => !known.has(name));
    if (unknown.length) throw new Error(`Spike CSS uses markers missing from markers.ts: ${unknown.join(', ')}`);
    return css;
}

export function spikeBundle(): { js: string; css: string } {
    return { js: bundleScript(['src/content/runtime/gemini-spike.ts']), css: spikeStyle() };
}

export function writeBundle(directory: string, bundle: { js: string; css: string }) {
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, 'gemini.js'), bundle.js);
    writeFileSync(join(directory, 'gemini.css'), bundle.css);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const target = process.argv[2] ?? join(root, 'dist-spike', 'content');
    const bundle = spikeBundle();
    writeBundle(target, bundle);
    console.log(`Spike bundle: ${target} (js ${bundle.js.length} bytes, css ${bundle.css.length} bytes)`);
}
