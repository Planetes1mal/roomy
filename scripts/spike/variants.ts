import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spikeBundle } from './build-gemini.ts';
import { mirror, runTest } from './message-width.ts';

type Bundle = { js: string; css: string };
const output = process.argv[2] ?? 'variants.json';
const spike = spikeBundle();

function patch(bundle: Bundle, file: 'js' | 'css', from: string, to: string): Bundle {
    if (!bundle[file].includes(from)) throw new Error(`variant anchor not found in spike ${file}: ${from}`);
    return { ...bundle, [file]: bundle[file].replace(from, to) };
}

const variants: Record<string, Bundle> = {
    'CSS formula for --wgx-fit with a 100% fallback': patch(
        patch(spike, 'js', 'put(styles, document.documentElement, VARIABLES.fit,', 'put(styles, document.documentElement, VARIABLES.width,'),
        'css', '--wgx-fit: 1000px;',
        '--wgx-width: 1000px;\n    --wgx-fit: min(var(--wgx-width), calc(var(--wgx-available, 100%) - var(--wgx-gutter, 0px) * 2));'),
    'mutation frames flushed inside the observer callback': patch(spike, 'js', 'timing: "frame"', 'timing: "beforePaint"')
};

const base = mkdtempSync(join(tmpdir(), 'wg-spike-variants-'));
const reference = runTest(mirror(base, 'spike', 'message-width.js', spike));
const results: Record<string, string[]> = {};
Object.entries(variants).forEach(([name, bundle], index) => {
    const run = runTest(mirror(base, `variant-${index}`, 'message-width.js', bundle));
    const diffs: string[] = [];
    const walk = (a: unknown, b: unknown, path: string) => {
        if (a && b && typeof a === 'object' && typeof b === 'object') {
            for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
                walk((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`);
            }
        } else if (a !== b) diffs.push(`${path}: spike=${JSON.stringify(a)} variant=${JSON.stringify(b)}`);
    };
    walk({ ...reference.report, images: reference.images }, { ...run.report, images: run.images }, 'report');
    results[name] = diffs;
    console.log(`${name}: ${diffs.length} differences from the spike on the message-width page`);
    for (const line of diffs.slice(0, 12)) console.log(`    ${line}`);
});
writeFileSync(output, JSON.stringify(results, null, 2));
