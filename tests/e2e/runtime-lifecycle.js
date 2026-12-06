const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const repo = path.resolve(__dirname, '../..');
const { bundleScript } = require('../../scripts/build.ts');
const slash = file => path.join(repo, file).split(path.sep).join('/');
const script = source => `<script>${source.replace(/<\/script/gi, '<\\/script')}</script>`;

const entry = `
import { boot } from ${JSON.stringify(slash('src/content/runtime/boot.ts'))};
import { chat, NATIVE, NOT_APPLICABLE, owners, UNKNOWN } from ${JSON.stringify(slash('src/content/runtime/adapter.ts'))};
window.lifecycle = { discoveries: 0 };
window.handle = boot({
    id: 'googleaimode',
    selectors: {},
    discover() {
        window.lifecycle.discoveries++;
        const grid = document.querySelector('.surface:not([hidden])');
        if (!grid) return NOT_APPLICABLE;
        const mode = grid.getAttribute('data-mode');
        if (mode === 'unknown') return UNKNOWN;
        return chat({ root: grid, width: mode === 'native' ? NATIVE : owners({ element: grid, strategy: 'variable' }) });
    },
    watch: { markers: '.surface, .marked', attributes: ['data-mode'], timing: window.TIMING }
});`;

const harness = (timing, enabled) => `
window.TIMING = ${JSON.stringify(timing)};
window.store = { googleaimodeEnabled: ${enabled}, googleaimodeWidthSettings: { widthEnabled: true, chatWidthSetting: { value: 900, unit: 'px' } } };
window.chrome = {
    runtime: { id: 'lifecycle', onMessage: { addListener() {} } },
    i18n: { getMessage: () => '' },
    storage: { sync: { get(keys, callback) { window.resolveSettings = () => callback(JSON.parse(JSON.stringify(window.store))); } },
        onChanged: { addListener() {} } }
};`;

async function scenario(storedFirst, timing) {
    const out = {};
    const root = document.documentElement;
    const tick = () => Promise.resolve();
    const active = () => root.classList.contains('wider-core-active');
    const discovered = () => window.lifecycle.discoveries;
    const report = value => {
        const pre = document.createElement('pre');
        pre.id = 'lifecycle';
        pre.textContent = JSON.stringify(value);
        (document.body || root).append(pre);
    };
    try {
        if (storedFirst) window.resolveSettings();
        const grid = document.createElement('div');
        grid.className = 'surface';
        root.append(grid);
        await tick();
        if (!storedFirst) {
            out.outstanding = active();
            window.resolveSettings();
        }
        out.mounted = [active(), window.handle.surface.root === grid, grid.getAttribute('data-wgx-width')];
        if (timing === 'frame') {
            await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
            const late = document.createElement('div');
            late.className = 'surface';
            grid.hidden = true;
            document.body.append(late);
            await tick();
            out.deferred = window.handle.surface.root === late;
            await new Promise(resolve => setTimeout(resolve, 100));
            out.framed = window.handle.surface.root === late;
            report(out);
            return;
        }
        let before = discovered();
        for (let i = 0; i < 20; i++) grid.append(document.createElement('span'));
        await tick();
        out.wrappers = discovered() - before;
        const message = document.createElement('div');
        grid.append(message);
        await tick();
        before = discovered();
        for (let i = 0; i < 20; i++) {
            const marked = document.createElement('div');
            marked.className = 'marked';
            message.append(marked);
        }
        await tick();
        out.streamed = discovered() - before;
        const writes = [];
        const watcher = new MutationObserver(records => writes.push(...records.filter(record => record.type === 'attributes')));
        watcher.observe(root, { attributes: true, subtree: true, attributeFilter: ['class', 'data-wgx-width', 'data-wgx-site', 'style'] });
        root.append(grid);
        root.append(grid);
        await tick();
        watcher.disconnect();
        out.coalesced = writes.length;
        grid.hidden = true;
        await tick();
        out.departed = [active(), root.hasAttribute('data-wgx-site'), grid.hasAttribute('data-wgx-width')];
        grid.hidden = false;
        grid.setAttribute('data-mode', 'unknown');
        await tick();
        grid.setAttribute('data-mode', 'native');
        await tick();
        out.native = [window.handle.surface.kind, grid.hasAttribute('data-wgx-width')];
        grid.removeAttribute('data-mode');
        await tick();
        out.eligible = grid.getAttribute('data-wgx-width');
        await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
        before = discovered();
        grid.setAttribute('data-mode', '');
        await tick();
        out.afterReady = discovered() - before;
        document.dispatchEvent(new Event('wider-core-takeover'));
        before = discovered();
        grid.hidden = true;
        await tick();
        await new Promise(resolve => setTimeout(resolve, 100));
        out.retired = [window.handle.retired, discovered() - before];
    } catch (error) {
        out.error = String(error && error.stack || error);
    }
    report(out);
}

function run(chrome, temp, name, timing, enabled, storedFirst) {
    const html = `<!doctype html><html><head>${script(harness(timing, enabled))}${script(bundleScript({ contents: entry }))}` +
        `${script(`(${scenario.toString()})(${storedFirst}, ${JSON.stringify(timing)});`)}</head><body><p>Page</p></body></html>`;
    const file = path.join(temp, `lifecycle-${name}.html`);
    fs.writeFileSync(file, html);
    const result = spawnSync(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
        `--user-data-dir=${path.join(temp, `lifecycle-profile-${name}`)}`, '--dump-dom', '--virtual-time-budget=5000', pathToFileURL(file).href],
    { encoding: 'utf8', windowsHide: true, timeout: 60000, maxBuffer: 16 * 1024 * 1024 });
    if (result.error) throw result.error;
    const match = result.stdout.match(/<pre id="lifecycle">([^<]+)<\/pre>/);
    assert.ok(match, `${name}: no lifecycle report (${result.status}): ${result.stderr.slice(0, 400)}`);
    const out = JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    assert.ok(!out.error, `${name}: ${out.error}`);
    return out;
}

module.exports = function lifecycle(chrome, temp = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-lifecycle-'))) {
    for (const storedFirst of [true, false]) {
        const name = storedFirst ? 'stored-first' : 'mounted-first';
        const out = run(chrome, temp, name, 'beforePaint', true, storedFirst);
        if (!storedFirst) assert.equal(out.outstanding, false, 'do not apply defaults while the preference is outstanding');
        assert.deepEqual(out.mounted, [true, true, 'variable'], `${name}: use the saved setting without a frame or DOMContentLoaded`);
        assert.equal(out.wrappers, 0, `${name}: streaming text wrappers do not trigger discovery`);
        assert.equal(out.streamed, 0, `${name}: streamed markers in an existing message leave discovery to the next frame`);
        assert.equal(out.coalesced, 0, `${name}: unchanged marked surfaces coalesce writes`);
        assert.deepEqual(out.departed, [false, false, false], `${name}: retire the departing surface while View Transition pauses frames`);
        assert.deepEqual(out.native, ['chat', false], `${name}: a native-width surface stays unmarked`);
        assert.equal(out.eligible, 'variable', `${name}: a partially mounted surface becomes eligible in the observer callback`);
        assert.equal(out.afterReady, 1, `${name}: DOMContentLoaded does not register a second observer`);
        assert.deepEqual(out.retired, [true, 0], `${name}: the takeover event retires the observer and pending frames`);
    }
    const paused = run(chrome, temp, 'paused', 'beforePaint', false, true);
    assert.deepEqual(paused.mounted, [false, true, null], 'saved site pause wins on first mount');
    const ordinary = run(chrome, temp, 'ordinary', 'frame', true, true);
    assert.deepEqual([ordinary.deferred, ordinary.framed], [false, true], 'the default observer still waits for a frame');
    console.log('Runtime lifecycle checks passed');
};

if (require.main === module) {
    module.exports(process.env.WG_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe');
}
