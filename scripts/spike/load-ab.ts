import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spikeBundle } from './build-gemini.ts';
import { mirror, productionBundle } from './message-width.ts';

type Row = { count: number; enabled: boolean; initial: { ScriptDurationMs: number }; append: { ScriptDurationMs: number } };
const output = process.argv[2] ?? 'load-ab.json';
const ROUNDS = Number(process.argv[3] ?? 4);
const spike = spikeBundle();
const observe = 'drift.observe(element, { attributes: true, attributeFilter: ["style"] });';
if (!spike.js.includes(observe)) throw new Error('drift observe call not found');
const variants: Record<string, { js: string; css: string }> = {
    production: productionBundle(),
    spike,
    'spike without drift observer': { ...spike, js: spike.js.replace(observe, '') }
};
const base = mkdtempSync(join(tmpdir(), 'wg-spike-load-'));
const directories = Object.fromEntries(Object.entries(variants).map(([name, bundle], index) =>
    [name, mirror(base, `v${index}`, 'performance.js', bundle)]));
const values: Record<string, { load: number[]; append: number[] }> = {};
for (let round = 1; round <= ROUNDS; round++) {
    const names = Object.keys(variants);
    for (const name of round % 2 ? names : names.reverse()) {
        const file = join(base, `${round}-${name.length}.json`);
        const result = spawnSync(process.execPath, [join(directories[name]!, 'tests', 'e2e', 'performance.js'), file, '1'], { encoding: 'utf8' });
        if (result.status !== 0) throw new Error(result.stderr);
        const row = (JSON.parse(readFileSync(file, 'utf8')) as { rows: Row[] }).rows.find(r => r.count === 500 && r.enabled)!;
        const entry = values[name] ??= { load: [], append: [] };
        entry.load.push(row.initial.ScriptDurationMs);
        entry.append.push(row.append.ScriptDurationMs);
    }
}
const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]!;
writeFileSync(output, JSON.stringify(values, null, 2));
for (const [name, entry] of Object.entries(values)) {
    console.log(`${name}: 500-turn load script median ${median(entry.load)} ms [${entry.load.join(', ')}]; append median ${median(entry.append)} ms`);
}
