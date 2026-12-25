const assert = require('node:assert/strict');
const { existsSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { localTests, plan, suites } = require('../scripts/ci.ts');
const { SITES } = require('../src/shared/sites.ts');

const notes = ['CHANGELOG.md', 'docs/i18n/CHANGELOG.zh-CN.md', 'docs/i18n/CHANGELOG.zh-TW.md'];
const all = ['layout', 'sites', 'popup'];
assert.deepEqual(plan(notes), { website: true, suites: [] });
assert.deepEqual(plan(['docs/PRIVACY.md']), { website: true, suites: [] });
assert.deepEqual(plan(['website/src/popup/model.ts']), { website: true, suites: [] });
assert.deepEqual(plan(['docs/manual-checks.md', 'README.md']), { website: false, suites: [] });
assert.deepEqual(plan([]), { website: false, suites: [] });
assert.deepEqual(plan([...notes, 'src/content/sites/gemini.css']), { website: true, suites: ['layout'] });
assert.deepEqual(plan(['src/popup/popup.ts', 'tests/e2e/popup-sites.js']), { website: true, suites: ['popup'] });
assert.deepEqual(plan(['tests/e2e/appearance.js']), { website: false, suites: ['popup'] });
assert.deepEqual(plan(['tests/e2e/fixtures/googleaimode/motion.cjs']), { website: false, suites: ['sites'] });
assert.deepEqual(plan(['src/content/sites/grok.ts', 'src/options/options.ts']).suites, all);
for (const change of [null, ['src/shared/sites.ts'], ['src/content/runtime/boot.ts'], ['manifest.json'],
    ['package-lock.json'], ['.github/workflows/test.yml'], ['new-path', ...notes]]) {
    assert.deepEqual(plan(change), { website: true, suites: all });
}

const browserTests = readdirSync(join(__dirname, 'e2e')).filter(name =>
    name.endsWith('.js') && !['browser.js', 'performance.js'].includes(name));
assert.deepEqual(Object.values(suites).flat().map(name => name + '.js').sort(), browserTests.sort(),
    'each browser test must run in exactly one suite');
assert.deepEqual(localTests(null).sort(), Object.values(suites).flat().sort(), 'a local run without a base covers every browser test once');
assert.deepEqual(localTests(['docs/manual-checks.md', ...notes]), [], 'documents need no browser');
assert.deepEqual(localTests(['src/popup/popup.ts']), ['popup-sites', ...suites.smoke, 'popup-language', 'appearance']);
for (const site of SITES) {
    const selected = plan([site.adapter.ts]).suites;
    if (['gemini', 'chatgpt'].includes(site.id)) {
        assert(selected.includes('layout'), site.id + ' needs its dedicated layout tests');
    } else {
        assert(selected.includes('sites'), site.id + ' needs the fixture suite');
        for (const file of ['page.html', 'expected.json']) {
            assert(existsSync(join(__dirname, 'e2e/fixtures', site.id, file)), site.id + ' is missing ' + file);
        }
    }
    if (site.capabilities.includes('reading')) assert(selected.includes('layout'), site.id + ' needs the reading scroll checks');
}
console.log('CI routing and browser coverage passed');
