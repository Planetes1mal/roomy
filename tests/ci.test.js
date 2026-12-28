const assert = require('node:assert/strict');
const { existsSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { browserJobs, checkoutOf, failureLines, landingProblem, localTests, plan, siteParts, suites, watchState } = require('../scripts/ci.ts');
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
    name.endsWith('.js') && !['browser.js', 'performance.js', 'probe.js'].includes(name));
assert.deepEqual(Object.values(suites).flat().map(name => name + '.js').sort(), browserTests.sort(),
    'each browser test must run in exactly one suite');
const everyTest = Object.values(suites).flat().flatMap(name => name === 'sites' ? Object.keys(siteParts) : [name]).sort();
assert.deepEqual(localTests(null).sort(), everyTest, 'a local run without a base covers every browser test once');
assert.deepEqual(localTests(['docs/manual-checks.md', ...notes]), [], 'documents need no browser');
assert.deepEqual(localTests(['src/popup/popup.ts']).sort(), [...suites.smoke, ...suites.popup].sort());
assert.deepEqual(browserJobs(all).flat().sort(), everyTest, 'the jobs of a full run cover every browser test once');
assert.deepEqual(Object.values(siteParts).flat().sort(), readdirSync(join(__dirname, 'e2e/fixtures')).filter(name => !name.startsWith('.')).sort(), 'the parts cover every site fixture once');
assert.deepEqual(browserJobs([]), [], 'documents start no browser job');
assert(browserJobs(all).length <= 5, 'GitHub runs at most five macOS jobs at once');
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
const log = ['##[group]timeline', 'pass  one check', 'FAIL  another check', '      expected 1, got 2', 'pass  a third check', '    at process.x (node:internal/a:1:2)',
    '##[endgroup]', 'timeline: 30 ms', '##[error]timeline failed on darwin'].map(line => `2026-12-28T20:00:00.0000000Z \x1b[31m${line}\x1b[0m`).join('\n');
assert.deepEqual(failureLines(log), ['FAIL  another check', '      expected 1, got 2'], 'the summary keeps the failed check and its reason');
assert.deepEqual(failureLines('2026-12-28T20:00:00.0Z ##[error]The runner stopped.'), ['##[error]The runner stopped.'], 'a log without a test failure shows the error of the job');
const ended = conclusion => ({ status: 'completed', conclusion });
const running = { status: 'in_progress', conclusion: null };
assert.equal(watchState([], []), 'waiting', 'a pull request without checks yet is not finished');
assert.equal(watchState([ended('success')], [running]), 'waiting', 'later jobs may still appear while the workflow runs');
assert.equal(watchState([ended('success'), ended('skipped')], [ended('success')]), 'passed');
for (const conclusion of ['failure', 'cancelled', 'timed_out']) assert.equal(watchState([ended(conclusion), running], [running]), 'failed', conclusion);
assert.equal(watchState([], [ended('startup_failure')]), 'failed', 'a workflow that never started a job fails');
const open = { state: 'OPEN', mergeable: 'MERGEABLE', baseRefName: 'develop' };
assert.equal(landingProblem(open), null);
assert.equal(landingProblem({ ...open, state: 'MERGED', mergeable: 'UNKNOWN' }), null, 'a merged pull request still gets its branch deleted');
assert.match(landingProblem({ ...open, mergeable: 'CONFLICTING' }), /conflicts with develop/);
assert.match(landingProblem({ ...open, baseRefName: 'main' }), /only a release/, 'the command never merges into main');
assert.match(landingProblem({ ...open, state: 'CLOSED' }), /closed/);
const worktrees = 'worktree /a\nHEAD 1\nbranch refs/heads/main\n\nworktree /b c\nHEAD 2\nbranch refs/heads/develop\n\nworktree /d\nHEAD 3\ndetached';
assert.equal(checkoutOf('develop', worktrees), '/b c');
assert.equal(checkoutOf('fix/a', worktrees), null);
console.log('CI routing and browser coverage passed');
