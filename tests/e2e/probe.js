const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { withPages } = require('./browser.js');
const registry = require('../../src/shared/sites.ts');

const USAGE = 'Usage: node tests/e2e/probe.js <site> "<JavaScript with a return>" [--page <file.html>] [--dist <folder>]... [--size 1600x1000]';
const script = source => `<script>${source.replace(/<\/script/gi, '<\\/script')}</script>`;

function installChrome() {
    window.store = {};
    window.errors = [];
    addEventListener('error', event => errors.push(event.message));
    window.chrome = {
        runtime: { id: 'probe', onMessage: { addListener(listener) { window.deliver = listener; } } },
        i18n: { getMessage: () => '' },
        storage: {
            sync: { get(keys, callback) { callback(JSON.parse(JSON.stringify(window.store))); } },
            onChanged: { addListener(listener) { window.changed = listener; } }
        }
    };
}

async function runProbe(run) {
    const wait = (ms = 100) => new Promise(resolve => setTimeout(resolve, ms));
    const send = message => { let answer; deliver(message, {}, value => { answer = value; }); return answer; };
    const helpers = {
        wait,
        q: selector => document.querySelector(selector),
        qa: selector => [...document.querySelectorAll(selector)],
        box: selector => document.querySelector(selector).getBoundingClientRect().toJSON(),
        status: () => send({ action: 'getLayoutStatus' }),
        width: (value, unit = 'px') => { send({ action: 'updateWidthSetting', enabled: true, setting: { value, unit } }); return wait(); },
        set: values => {
            Object.assign(store, values);
            changed(Object.fromEntries(Object.entries(values).map(([key, newValue]) => [key, { newValue }])), 'sync');
            return wait();
        }
    };
    let result;
    try {
        await wait();
        result = { value: await run(helpers) ?? null };
    } catch (error) {
        result = { error: String(error?.stack || error) };
    }
    const report = document.createElement('pre');
    report.id = 'probe-report';
    report.textContent = JSON.stringify({ ...result, errors });
    document.body.append(report);
}

async function main() {
    const { values, positionals: [site, body] } = parseArgs({ allowPositionals: true, options: {
        page: { type: 'string' }, dist: { type: 'string', multiple: true }, size: { type: 'string', default: '1600x1000' }
    } });
    assert(registry.get(site) && body, USAGE);
    const fixtures = path.join(__dirname, 'fixtures', site);
    const page = values.page ?? path.join(fixtures, 'page.html');
    assert(fs.existsSync(page), `There is no fixture for ${site}. Pass a page with --page.`);
    const extra = path.join(fixtures, 'extra.js');
    const setup = !values.page && fs.existsSync(extra) ? require(extra).brokenSetup ?? '' : '';
    const [width, height] = values.size.split('x').map(Number);
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-probe-'));
    process.once('exit', () => fs.rmSync(folder, { recursive: true, force: true }));
    await withPages({ args: ['--force-prefers-reduced-motion'] }, async load => {
        for (const [index, dist] of (values.dist ?? [path.join(__dirname, '../../dist')]).entries()) {
            const read = type => fs.readFileSync(path.join(dist, 'content', `${site}.${type}`), 'utf8');
            const file = path.join(folder, `${index}.html`);
            const probe = `(${runProbe})(async ({ q, qa, box, wait, width, set, status }) => { ${body} });`;
            fs.writeFileSync(file, fs.readFileSync(page, 'utf8')
                .replace('</head>', () => `<style>${read('css')}</style></head>`)
                .replace('</body>', () => [setup, `(${installChrome})()`, read('js'), `addEventListener('load', () => ${probe.slice(0, -1)});`].map(script).join('') + '</body>'));
            const text = await load(file, { width, height, budget: 60000, report: 'probe-report' });
            assert(text, 'The probe did not finish within 60 seconds of page time.');
            const { value, error, errors } = JSON.parse(text);
            if (error || errors.length) process.exitCode = 1;
            console.log(`${values.dist ? `${dist}: ` : ''}${error ?? JSON.stringify(value)}${errors.length ? `\nPage errors: ${errors.join('; ')}` : ''}`);
        }
    });
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
