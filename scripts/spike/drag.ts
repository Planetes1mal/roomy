import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root, spikeBundle } from './build-gemini.ts';
import { mirror, productionBundle } from './message-width.ts';

type Phase = { TaskDurationMs: number; ScriptDurationMs: number; LayoutDurationMs: number; RecalcStyleDurationMs: number };
type Row = { count: number; enabled: boolean; initial: Phase; append: Phase; drag: Phase };

const output = process.argv[2] ?? join(root, 'local', 'spike-drag.json');
const ROUNDS = Number(process.argv[3] ?? 7);
const base = mkdtempSync(join(tmpdir(), 'wg-spike-drag-'));
const directories: Record<string, string> = {
    production: mirror(base, 'production', 'performance.js', productionBundle()),
    spike: mirror(base, 'spike', 'performance.js', spikeBundle())
};

const samples: { bundle: string; round: number; rows: Row[] }[] = [];
for (let round = 1; round <= ROUNDS; round++) {
    const order = round % 2 ? ['production', 'spike'] : ['spike', 'production'];
    for (const bundle of order) {
        const file = join(base, `${bundle}-${round}.json`);
        const result = spawnSync(process.execPath, [join(directories[bundle]!, 'tests', 'e2e', 'performance.js'), file, '1'],
            { encoding: 'utf8', windowsHide: true, timeout: 600000 });
        if (result.status !== 0) throw new Error(`performance.js failed for ${bundle}:\n${result.stdout}\n${result.stderr}`);
        samples.push({ bundle, round, rows: (JSON.parse(readFileSync(file, 'utf8')) as { rows: Row[] }).rows });
        console.log(`round ${round} ${bundle} done`);
    }
}

const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};
const round3 = (value: number) => Number(value.toFixed(3));
const summary: Record<string, unknown>[] = [];
for (const count of [100, 500]) {
    for (const bundle of ['production', 'spike']) {
        const pick = (enabled: boolean) => samples.filter(sample => sample.bundle === bundle)
            .flatMap(sample => sample.rows.filter(row => row.count === count && row.enabled === enabled));
        const on = pick(true);
        const off = pick(false);
        const stats = (rows: Row[], phase: 'initial' | 'append' | 'drag', key: keyof Phase) => {
            const values = rows.map(row => row[phase][key]);
            return { median: round3(median(values)), min: round3(Math.min(...values)), max: round3(Math.max(...values)), n: values.length };
        };
        const dragOn = stats(on, 'drag', 'ScriptDurationMs');
        const dragOff = stats(off, 'drag', 'ScriptDurationMs');
        summary.push({ count, bundle,
            dragScript: dragOn, dragScriptDisabledPage: dragOff, dragAdded: round3(dragOn.median - dragOff.median),
            dragTask: stats(on, 'drag', 'TaskDurationMs'),
            loadScript: stats(on, 'initial', 'ScriptDurationMs'), loadScriptDisabledPage: stats(off, 'initial', 'ScriptDurationMs'),
            appendScript: stats(on, 'append', 'ScriptDurationMs'), appendScriptDisabledPage: stats(off, 'append', 'ScriptDurationMs') });
    }
}
mkdirSync(join(output, '..'), { recursive: true });
writeFileSync(output, JSON.stringify({ rounds: ROUNDS, summary, samples }, null, 2));
for (const row of summary) {
    const r = row as { count: number; bundle: string; dragScript: { median: number; min: number; max: number; n: number };
        dragAdded: number; loadScript: { median: number }; appendScript: { median: number } };
    console.log(`${r.count} turns ${r.bundle}: drag script median ${r.dragScript.median} ms (min ${r.dragScript.min}, max ${r.dragScript.max}, n ${r.dragScript.n}), ` +
        `added ${r.dragAdded} ms; load script ${r.loadScript.median} ms; append script ${r.appendScript.median} ms`);
}
console.log(`Log: ${output}`);
