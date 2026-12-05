import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root, spikeBundle } from './build-gemini.ts';
import { launch, sleep } from './cdp.ts';
import { productionBundle } from './message-width.ts';
import { railPage, writePage, type Bundle } from './pages.ts';

const output = process.argv[2] ?? join(root, 'local', 'spike-rail.json');
const STEP_MS = 150;
const base = mkdtempSync(join(tmpdir(), 'wg-spike-rail-'));
const bundles: Record<string, Bundle> = { production: productionBundle(), spike: spikeBundle() };

const MEASURE = `(() => {
    const box = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return [r.left, r.right]; };
    const pad = selector => { const s = document.querySelector(selector).style;
        return ['padding-inline-start', 'padding-inline-end'].map(p => s.getPropertyValue(p) + (s.getPropertyPriority(p) ? ' !' : '')); };
    const root = getComputedStyle(document.documentElement);
    return { column: box('#c1'), area: box('.input-area-container'), scroller: pad('infinite-scroller'), input: pad('input-container'),
        width: (root.getPropertyValue('--gemini-chat-width') || root.getPropertyValue('--wgx-fit')).trim() };
})()`;
const save = (key: string, value: unknown) => `window.__save(${JSON.stringify(key)}, ${JSON.stringify(value)})`;
const STEPS: readonly (readonly [label: string, expression: string | null])[] = [
    ['1000px, rail shown', null],
    ['Deep Research at 1000px', `(() => { const node = document.createElement('div'); node.id = 'extended-response-message-content';
        document.querySelector('#c2 model-response').append(node); ${save('chatWidthSetting', { value: 1000, unit: 'px' })}; })()`],
    ['Deep Research removed', `(() => { document.getElementById('extended-response-message-content').remove();
        ${save('chatWidthSetting', { value: 1000, unit: 'px' })}; })()`],
    ['100%, rail shown (clamp)', save('chatWidthSetting', { value: 100, unit: 'percent' })],
    ['100%, navigation off', save('geminiMessageNavigationEnabled', false)],
    ['100%, navigation on', save('geminiMessageNavigationEnabled', true)],
    ['width off, window 640px (gutter)', `(() => { document.querySelector('chat-window').style.width = '640px'; ${save('widthEnabled', false)}; })()`],
    ['width off, navigation off', save('geminiMessageNavigationEnabled', false)],
    ['width off, navigation on', save('geminiMessageNavigationEnabled', true)],
    ['width on at 640px', save('widthEnabled', true)],
    ['width off again', save('widthEnabled', false)],
    ['site paused', save('geminiEnabled', false)]
];

const browser = await launch();
const results: Record<string, Record<string, unknown>[]> = {};
try {
    for (const [name, bundle] of Object.entries(bundles)) {
        const page = await browser.open(writePage(join(base, name), 'rail.html',
            railPage(bundle, { chatWidthSetting: { value: 1000, unit: 'px' } }, '100%')));
        for (let attempt = 0; attempt < 200 && !await page.evaluate<boolean>('window.__ready === true'); attempt++) await sleep(25);
        const rows: Record<string, unknown>[] = [];
        for (const [label, expression] of STEPS) {
            if (expression) await page.evaluate(expression);
            await sleep(STEP_MS);
            rows.push({ step: label, ...await page.evaluate<Record<string, unknown>>(MEASURE) });
        }
        results[name] = rows;
        await page.close();
    }
} finally {
    await browser.close();
}

const differences: string[] = [];
const production = results.production ?? [];
const spike = results.spike ?? [];
production.forEach((row, index) => {
    const other = spike[index] ?? {};
    for (const key of Object.keys(row)) {
        if (JSON.stringify(row[key]) !== JSON.stringify(other[key])) {
            differences.push(`${row.step} ${key}: production=${JSON.stringify(row[key])} spike=${JSON.stringify(other[key])}`);
        }
    }
});
mkdirSync(join(output, '..'), { recursive: true });
writeFileSync(output, JSON.stringify({ results, differences }, null, 2));
for (const row of production) console.log(JSON.stringify(row));
console.log(`${differences.length} differences between production and spike across ${STEPS.length} steps`);
for (const line of differences) console.log(line);
