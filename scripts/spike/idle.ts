import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root, spikeBundle } from './build-gemini.ts';
import { launch, sleep, type Page } from './cdp.ts';
import { mirror, productionBundle, runTest } from './message-width.ts';
import { chatPage, COUNTER, railPage, writePage, type Bundle } from './pages.ts';

type Counts = { records: number; style: number; class: number; otherAttributes: number; childList: number;
    characterData: number; animationFrames: number; targets: Record<string, number> };
type Scenario = { name: string; page: (bundle: Bundle, name: string) => string; prepare?: (page: Page) => Promise<void> };
type Row = { scenario: string; bundle: string; round: number; window: 'idle' | 'drag'; counts: Counts;
    scriptMs: number; layouts: number; styleRecalcs: number };

const output = process.argv[2] ?? join(root, 'local', 'spike-idle.json');
const ROUNDS = Number(process.argv[3] ?? 3);
const SETTLE_MS = 1000;
const IDLE_MS = 2000;
const DRAG_MS = 500;
const base = mkdtempSync(join(tmpdir(), 'wg-spike-idle-'));
const bundles: Record<string, Bundle> = { production: productionBundle(), spike: spikeBundle() };
const fixtures: Record<string, string> = {
    production: runTest(mirror(base, 'production', 'message-width.js', bundles.production!)).fixture,
    spike: runTest(mirror(base, 'spike', 'message-width.js', bundles.spike!)).fixture
};

async function waitFor(page: Page, expression: string) {
    for (let attempt = 0; attempt < 200; attempt++) {
        if (await page.evaluate<boolean>(expression)) return;
        await sleep(25);
    }
    throw new Error(`Timed out waiting for ${expression}`);
}

const resume = `window.deliver({action:'updateWidthSetting',enabled:true,setting:{value:1000,unit:'px'}},{},()=>{})`;
const scenarios: Scenario[] = [
    { name: 'message-width page, end state (width paused, reading on)', page: (_bundle, name) => fixtures[name]! },
    { name: 'message-width page, width resumed at 1000px', page: (_bundle, name) => fixtures[name]!,
        prepare: async page => { await page.evaluate(resume); } },
    { name: 'chat page, 100 turns, width 1000px', page: (bundle, name) => writePage(join(base, name), 'chat-100.html', chatPage(bundle, 100)) },
    { name: 'chat page, 500 turns, width 1000px', page: (bundle, name) => writePage(join(base, name), 'chat-500.html', chatPage(bundle, 500)) },
    { name: 'rail page, width 100% (rail clamp)', page: (bundle, name) => writePage(join(base, name), 'rail-on.html',
        railPage(bundle, { chatWidthSetting: { value: 100, unit: 'percent' } }, '100%')) },
    { name: 'rail page, width off at 640px (padding gutter)', page: (bundle, name) => writePage(join(base, name), 'rail-off.html',
        railPage(bundle, { chatWidthSetting: { value: 1000, unit: 'px' }, widthEnabled: false }, '640px')) }
];

async function measure(page: Page, window: 'idle' | 'drag'): Promise<Omit<Row, 'scenario' | 'bundle' | 'round'>> {
    const before = await page.metrics();
    await page.evaluate(COUNTER);
    if (window === 'idle') {
        await sleep(IDLE_MS);
    } else {
        await page.evaluate(`(() => { document.querySelector('.chat-container').classList.add('xap-drag-in-progress');
            document.dispatchEvent(new Event('dragenter', { bubbles: true })); })()`);
        await sleep(DRAG_MS);
        await page.evaluate(`(() => { document.querySelector('.chat-container').classList.remove('xap-drag-in-progress');
            document.dispatchEvent(new Event('drop', { bubbles: true })); })()`);
        await sleep(DRAG_MS);
    }
    const counts = await page.evaluate<Counts>('window.__stopCounting()');
    const after = await page.metrics();
    const delta = (key: string) => (after[key] ?? 0) - (before[key] ?? 0);
    return { window, counts, scriptMs: Number((delta('ScriptDuration') * 1000).toFixed(3)),
        layouts: delta('LayoutCount'), styleRecalcs: delta('RecalcStyleCount') };
}

const browser = await launch();
const rows: Row[] = [];
try {
    for (let round = 1; round <= ROUNDS; round++) {
        const order = round % 2 ? ['production', 'spike'] : ['spike', 'production'];
        for (const scenario of scenarios) {
            for (const name of order) {
                const page = await browser.open(scenario.page(bundles[name]!, name));
                await waitFor(page, "document.getElementById('results') !== null || window.__ready === true");
                await scenario.prepare?.(page);
                await sleep(SETTLE_MS);
                rows.push({ scenario: scenario.name, bundle: name, round, ...await measure(page, 'idle') });
                if (scenario.name.startsWith('chat page')) {
                    rows.push({ scenario: `${scenario.name}, drag sequence`, bundle: name, round, ...await measure(page, 'drag') });
                }
                await page.close();
            }
        }
    }
} finally {
    await browser.close();
}

mkdirSync(join(output, '..'), { recursive: true });
writeFileSync(output, JSON.stringify({ settleMs: SETTLE_MS, idleMs: IDLE_MS, dragMs: DRAG_MS, rounds: ROUNDS, rows }, null, 2));
const lines = new Map<string, string[]>();
for (const row of rows) {
    const key = `${row.scenario} | ${row.bundle}`;
    const text = `records ${row.counts.records} (style ${row.counts.style}, class ${row.counts.class}, attr ${row.counts.otherAttributes}, ` +
        `child ${row.counts.childList}), rAF ${row.counts.animationFrames}, script ${row.scriptMs} ms, layouts ${row.layouts}`;
    lines.set(key, [...(lines.get(key) ?? []), text]);
}
for (const [key, texts] of lines) console.log(`${key}\n    ${texts.join('\n    ')}`);
console.log(`Log: ${output}`);
