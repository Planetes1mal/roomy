import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from '../build.ts';
import { root, spikeBundle, writeBundle } from './build-gemini.ts';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Report = { [key: string]: Json };

const chrome = process.env.WG_CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const output = process.argv[2] ?? join(root, 'local', 'spike-message-width.json');
const SIZES = ['1470,956', '2560,1440'];
const MARKER_FLAGS = ['codeWrap', 'density', 'font'];

export function mirror(base: string, name: string, test: string, bundle: { js: string; css: string }): string {
    const directory = join(base, name);
    mkdirSync(join(directory, 'tests', 'e2e'), { recursive: true });
    copyFileSync(join(root, 'tests', 'e2e', test), join(directory, 'tests', 'e2e', test));
    writeBundle(join(directory, 'dist', 'content'), bundle);
    return directory;
}

export function productionBundle(): { js: string; css: string } {
    build();
    return {
        js: readFileSync(join(root, 'dist', 'content', 'gemini.js'), 'utf8'),
        css: readFileSync(join(root, 'dist', 'content', 'gemini.css'), 'utf8')
    };
}

function dumpResults(file: string, size: string, profile: string): Report {
    const result = spawnSync(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
        `--window-size=${size}`, `--user-data-dir=${profile}`, '--dump-dom', '--virtual-time-budget=1000', pathToFileURL(file).href],
    { encoding: 'utf8', windowsHide: true, timeout: 90000, maxBuffer: 4 * 1024 * 1024 });
    const match = result.stdout?.match(/<pre id="results">([^<]+)<\/pre>/);
    if (!match?.[1]) throw new Error(`No report at ${size} for ${file} (${result.status})`);
    return JSON.parse(match[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>')) as Report;
}

export function runTest(directory: string) {
    const result = spawnSync(process.execPath, [join(directory, 'tests', 'e2e', 'message-width.js')],
        { encoding: 'utf8', windowsHide: true, timeout: 600000 });
    const temp = result.stdout.match(/Synthetic fixture and measurements: (.+)/)?.[1]?.trim();
    if (!temp) throw new Error(`message-width.js printed no fixture path:\n${result.stdout}\n${result.stderr}`);
    const failure = result.stderr.split('\n').find(line => /AssertionError|Error \[/.test(line)) ?? null;
    const report = JSON.parse(readFileSync(join(temp, 'results.json'), 'utf8')) as Report;
    const images: Record<string, Json> = {};
    for (const size of SIZES) images[size] = dumpResults(join(temp, 'fixture.html'), size, join(temp, `spike-${size}`)).generated ?? null;
    return { status: result.status, failure, lastLine: result.stdout.trim().split('\n').pop() ?? '', report, images,
        fixture: join(temp, 'fixture.html') };
}

function widthView(report: Report, images: Record<string, Json>): Report {
    const paused = { ...(report.paused as { [key: string]: Json }) };
    for (const key of MARKER_FLAGS) delete paused[key];
    const { reading: _reading, ...rest } = report;
    return { ...rest, paused, images };
}

const READING_DEPENDENT = /^report\.(generated|images\.[^.]+)\.\d+\.codeScroll$/;

function differences(a: Json, b: Json, path: string, out: string[], count: { leaves: number }) {
    if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object') {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        for (const key of keys) {
            differences((a as Record<string, Json>)[key] ?? null, (b as Record<string, Json>)[key] ?? null, `${path}.${key}`, out, count);
        }
        return;
    }
    count.leaves++;
    if (a !== b) out.push(`${path}: production=${JSON.stringify(a)} spike=${JSON.stringify(b)}`);
}

if (import.meta.main) {
    const base = mkdtempSync(join(tmpdir(), 'wg-spike-width-'));
    const production = runTest(mirror(base, 'production', 'message-width.js', productionBundle()));
    const spike = runTest(mirror(base, 'spike', 'message-width.js', spikeBundle()));
    const diffs: string[] = [];
    const count = { leaves: 0 };
    const left = widthView(production.report, production.images);
    const right = widthView(spike.report, spike.images);
    differences(left, right, 'report', diffs, count);
    const reading = diffs.filter(line => READING_DEPENDENT.test(line.split(':')[0] ?? ''));
    const width = diffs.filter(line => !reading.includes(line));
    mkdirSync(join(output, '..'), { recursive: true });
    writeFileSync(output, JSON.stringify({
        production: { status: production.status, lastLine: production.lastLine, failure: production.failure, width: left,
            reading: production.report.reading ?? null },
        spike: { status: spike.status, lastLine: spike.lastLine, failure: spike.failure, width: right, reading: spike.report.reading ?? null },
        compared: count.leaves, differences: width, readingDependent: reading
    }, null, 2));
    console.log(`production message-width.js: exit ${production.status}; ${production.lastLine}`);
    console.log(`spike message-width.js: exit ${spike.status}; first failure: ${spike.failure ?? 'none'}`);
    console.log(`Compared ${count.leaves} width values (rows, overlays, captions, layout, pause/resume, generated images at 3 sizes).`);
    console.log(`${reading.length} generated-image codeScroll values differ through the reading font scale, which the spike omits.`);
    if (width.length) {
        console.log(`${width.length} width differences:\n${width.slice(0, 40).join('\n')}`);
        process.exitCode = 1;
    } else {
        console.log(`Spike width values identical to production (${count.leaves - reading.length} values). Log: ${output}`);
    }
}
