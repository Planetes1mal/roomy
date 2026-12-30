const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { existsSync, mkdtempSync, readdirSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { browserJobs, checkoutOf, cleanUp, failureLines, landingProblem, localTests, plan, siteParts, suites, watchChecks, watchState } = require('../scripts/ci.ts');
const { SITES } = require('../src/shared/sites.ts');

const notes = ['CHANGELOG.md', 'docs/i18n/CHANGELOG.zh-CN.md', 'docs/i18n/CHANGELOG.zh-TW.md'];
const all = ['layout', 'sites', 'popup'];
assert.deepEqual(plan(notes), { website: true, suites: [] });
assert.deepEqual(plan(['docs/PRIVACY.md']), { website: true, suites: [] });
assert.deepEqual(plan(['website/src/popup/model.ts']), { website: true, suites: [] });
assert.deepEqual(plan(['CONTRIBUTING.md', 'README.md']), { website: false, suites: [] });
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
assert.deepEqual(localTests(['CONTRIBUTING.md', ...notes]), [], 'documents need no browser');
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

const git = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { encoding: 'utf8' }).trim();
const commit = message => git('commit', '--quiet', '--allow-empty', '-m', message);
const remoteBranches = () => git('ls-remote', '--heads', 'origin').split('\n').map(line => line.split('refs/heads/')[1]);
const start = process.cwd();
const temp = mkdtempSync(join(tmpdir(), 'roomy-ci-'));
try {
    git('init', '--quiet', '--bare', join(temp, 'origin.git'));
    git('init', '--quiet', '--initial-branch=develop', join(temp, 'clone'));
    process.chdir(join(temp, 'clone'));
    git('remote', 'add', 'origin', join(temp, 'origin.git'));
    commit('start');
    git('push', '--quiet', 'origin', 'develop');
    const land = (name, isCrossRepository = false) => cleanUp({ headRefName: name, headRefOid: git('rev-parse', name), baseRefName: 'develop', isCrossRepository });

    git('switch', '--quiet', '-c', 'fix/a');
    commit('fix');
    git('push', '--quiet', 'origin', 'fix/a', 'fix/a:refs/heads/fix/b', 'fix/a:develop');
    assert.deepEqual(land('fix/a', true), []);
    assert.deepEqual(remoteBranches(), ['develop', 'fix/a', 'fix/b'], 'a pull request from a fork deletes no branch of this repository');
    assert.deepEqual(land('fix/a'), []);
    assert.deepEqual(remoteBranches(), ['develop', 'fix/b'], 'a merged branch is deleted on GitHub');
    assert.equal(git('branch', '--format=%(refname:short)'), 'develop', 'a merged branch is deleted here');

    git('branch', '--quiet', '--no-track', 'fix/b', 'origin/fix/b');
    commit('pushed after the merge');
    git('push', '--quiet', 'origin', 'HEAD:refs/heads/fix/b');
    git('reset', '--quiet', '--hard', 'origin/develop');
    assert.match(land('fix/b').join(), /fix\/b on GitHub stays/);
    assert.deepEqual(remoteBranches(), ['develop', 'fix/b'], 'commits that were not merged stay on GitHub');
} finally {
    process.chdir(start);
    rmSync(temp, { recursive: true, force: true });
}

const github = ({ mergeable = true, runs, checks }) => path => Promise.resolve(path.startsWith('pulls/')
    ? Response.json({ head: { sha: 'a' }, base: { ref: 'develop' }, mergeable })
    : path.startsWith('actions/') ? Response.json({ workflow_runs: runs }) : checks);
const run = (number, conclusion) => ({ ...ended(conclusion), workflow_id: 1, run_number: number, check_suite_id: number });
const check = (suite, conclusion) => ({ ...ended(conclusion), id: suite, name: `check of run ${suite}`, check_suite: { id: suite } });
(async () => {
    const twice = { runs: [run(2, 'success'), run(1, 'cancelled')], checks: Response.json({ check_runs: [check(1, 'cancelled'), check(2, 'success')] }) };
    assert.equal(await watchChecks('41', github(twice)), true, 'a newer run replaces a cancelled one for the same commit');
    await assert.rejects(watchChecks('41', github({ mergeable: false, runs: [], checks: Response.json({ check_runs: [] }) })), /#41: it conflicts with develop/,
        'GitHub starts no run for a conflict, so waiting would never end');
    await assert.rejects(watchChecks('41', github({ runs: [], checks: Response.json({ message: 'API rate limit exceeded' }, { status: 403 }) })),
        /GitHub answered 403 .*API rate limit exceeded/);
    console.log('CI routing and browser coverage passed');
})();
