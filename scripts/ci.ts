import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { SITES } from '../src/shared/sites.ts';

const regressions = {
    layout: ['message-width', 'chatgpt-reading', 'reading-scroll', 'navigation-surfaces', 'timeline', 'takeover'],
    sites: ['sites', 'runtime-lifecycle'],
    popup: ['popup-sites', 'popup-language', 'appearance']
};
export const suites = { smoke: ['package-load', 'gemini-composer'], ...regressions };
type Regression = keyof typeof regressions;
const all = Object.keys(regressions) as Regression[];

export function plan(files: string[] | null) {
    if (!files) return { website: true, suites: all };
    const selected = new Set<Regression>();
    let website = false;
    for (const file of files) {
        if (/^(website\/|CHANGELOG\.md$|docs\/(PRIVACY\.md|i18n\/CHANGELOG\.[^/]+\.md)$|\.github\/workflows\/pages\.yml$)/.test(file)) {
            website = true;
            continue;
        }
        if (/^(docs\/.*\.(md|png|svg)|README(\.zh-CN)?\.md|CONTRIBUTING\.md|\.github\/ISSUE_TEMPLATE\/.*|\.gitignore)$/.test(file)) continue;
        if (/^(src\/(popup|options)\/|_locales\/)/.test(file)) {
            website = true;
            selected.add('popup');
            continue;
        }
        const site = SITES.find(s => file === s.adapter.ts || file === s.adapter.css || file.startsWith(`tests/e2e/fixtures/${s.id}/`));
        if (site) {
            if (file.startsWith('src/')) website = true;
            if (site.id === 'gemini' || site.id === 'chatgpt') selected.add('layout');
            else selected.add('sites');
            if (site.capabilities.includes('reading')) selected.add('layout');
            continue;
        }
        const suite = all.find(group => regressions[group].some(name => file === `tests/e2e/${name}.js`));
        if (suite) selected.add(suite);
        else if (file.startsWith('tests/')) all.forEach(s => selected.add(s));
        else return { website: true, suites: all };
    }
    return { website, suites: all.filter(s => selected.has(s)) };
}

function changedFiles(base: string): string[] | null {
    if (!base || /^0+$/.test(base)) return null;
    const diff = spawnSync('git', ['diff', '--name-only', '--no-renames', '-z', base, 'HEAD', '--'], { encoding: 'utf8' });
    if (diff.status !== 0) {
        console.warn('Cannot read the complete diff; running all checks.', diff.error ?? diff.stderr);
        return null;
    }
    return diff.stdout.split('\0').filter(Boolean);
}

export const siteParts: Record<string, string[]> = {
    'sites-google': ['googleaimode'],
    'sites-grok': ['grok'],
    'sites-others': ['reference', 'claude', 'deepseek', 'notebooklm']
};
const SECONDS_ON_MACOS: Record<string, number> = {
    timeline: 44, 'popup-sites': 40, 'sites-google': 33, 'sites-others': 32, 'sites-grok': 24, 'popup-language': 9, takeover: 8, appearance: 7,
    'message-width': 6, 'navigation-surfaces': 6, 'gemini-composer': 6, 'reading-scroll': 5, 'package-load': 4, 'runtime-lifecycle': 3, 'chatgpt-reading': 2
};
const SECONDS_PER_JOB = 45;
const MACOS_JOBS_AT_ONCE = 5;

function selectedTests(groups: readonly Regression[]): string[] {
    const names = groups.length ? [...suites.smoke, ...groups.flatMap(group => suites[group])] : [];
    return names.flatMap(name => name === 'sites' ? Object.keys(siteParts) : [name]).sort((a, b) => SECONDS_ON_MACOS[b]! - SECONDS_ON_MACOS[a]!);
}

export function browserJobs(groups: readonly Regression[]): string[][] {
    const names = selectedTests(groups);
    const total = names.reduce((sum, name) => sum + SECONDS_ON_MACOS[name]!, 0);
    const jobs = Array.from({ length: Math.min(MACOS_JOBS_AT_ONCE, Math.ceil(total / SECONDS_PER_JOB)) }, () => ({ seconds: 0, names: [] as string[] }));
    for (const name of names) {
        const job = jobs.reduce((least, next) => next.seconds < least.seconds ? next : least);
        job.names.push(name);
        job.seconds += SECONDS_ON_MACOS[name]!;
    }
    return jobs.map(job => job.names.reverse());
}

function verifiedPullRequest(artifact: string): boolean {
    const repo = process.env.GITHUB_REPOSITORY;
    if (process.env.GITHUB_EVENT_NAME !== 'push' || !repo || !process.env.GH_TOKEN) return false;
    const api = (endpoint: string) => JSON.parse(execFileSync('gh', ['api', `repos/${repo}/actions/${endpoint}`], { encoding: 'utf8' }));
    try {
        const { artifacts } = api(`artifacts?name=${encodeURIComponent(artifact)}&per_page=1`);
        const match = artifacts[0];
        const id = match?.workflow_run?.id;
        if (!id || match.name !== artifact || match.expired) return false;
        const run = api(`runs/${id}`);
        const [head, , secondParent] = execFileSync('git', ['rev-list', '-1', '--parents', 'HEAD'], { encoding: 'utf8' }).trim().split(' ');
        return run.id === id && run.head_sha === (secondParent ?? head) && run.event === 'pull_request' &&
            run.head_repository?.full_name === repo && run.path === '.github/workflows/test.yml' && run.conclusion === 'success';
    } catch (error) {
        console.warn('Cannot confirm a passing PR for this tree; running checks.', error);
        return false;
    }
}

function prepare(base: string) {
    const files = changedFiles(base);
    const checks = plan(files);
    const tree = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { encoding: 'utf8' }).trim();
    const artifact = `dist-${base || 'full'}-${tree}`;
    if (files && checks.suites.length && verifiedPullRequest(artifact)) {
        console.log('The PR passed for the same base commit and resulting tree.');
        checks.suites = [];
    }
    const jobs = browserJobs(checks.suites);
    const result = { ...checks, jobs, artifact };
    console.log(files === null ? 'Full verification' : `${files.length} changed files`, result);
    if (process.env.GITHUB_OUTPUT) {
        appendFileSync(process.env.GITHUB_OUTPUT,
            `website=${checks.website}\nsuites=${JSON.stringify(checks.suites)}\njobs=${JSON.stringify(jobs)}\nartifact=${artifact}\n`);
    }
}

function testArgs(name: string): string[] {
    if (siteParts[name]) return ['tests/e2e/sites.js', ...siteParts[name]];
    const readsDist = suites.smoke.includes(name) || suites.popup.includes(name);
    return [`tests/e2e/${name}.js`, ...readsDist ? ['dist'] : []];
}

function runTests(names: readonly string[]) {
    for (const name of names) {
        const start = Date.now();
        console.log(`::group::${name}`);
        const result = spawnSync(process.execPath, testArgs(name), { stdio: 'inherit' });
        console.log('::endgroup::');
        if (result.error) throw result.error;
        console.log(`${name}: ${Date.now() - start} ms`);
        if (result.status !== 0) {
            console.error(`::error file=${testArgs(name)[0]}::${name} failed on ${process.platform}`);
            process.exit(result.status || 1);
        }
    }
}

export function localTests(files: string[] | null): string[] {
    return selectedTests(plan(files).suites);
}

function workingFiles(base: string): string[] {
    const list = (...args: string[]) => execFileSync('git', [...args, '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
    return [...list('diff', '--name-only', '--no-renames', '--merge-base', base), ...list('ls-files', '--others', '--exclude-standard')];
}

async function runLocal(base: string | undefined) {
    const names = localTests(base ? workingFiles(base) : null);
    if (!names.length) return console.log(`The changes since ${base} need no browser tests.`);
    (await import('./build.ts')).build();
    const coresPerTest = 3;
    const jobs = Math.max(1, Math.min(3, Math.floor(availableParallelism() / coresPerTest)));
    console.log(`${names.length} browser tests, ${jobs} at a time`);
    const started = Date.now();
    const queue = [...names];
    let done = 0;
    let failed = 0;
    await Promise.all(Array.from({ length: jobs }, async () => {
        for (let name = queue.shift(); name; name = queue.shift()) {
            const start = Date.now();
            const { error, output } = await new Promise<{ error: Error | null; output: string }>(resolve => execFile(process.execPath, testArgs(name),
                { maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => resolve({ error, output: stdout + stderr })));
            if (error) failed++;
            console.log(`${++done}/${names.length} ${error ? 'FAIL' : 'pass'} ${name} ${((Date.now() - start) / 1000).toFixed(1)} s`);
            if (error) console.log(output);
        }
    }));
    console.log(`${names.length - failed} passed, ${failed} failed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
    if (failed) process.exitCode = 1;
}

const FAILURE = /AssertionError|^FAIL|^\w*Error\b|CommandTimeout|error TS\d+|Chrome exited/;

export function failureLines(log: string, most = 25): string[] {
    const lines = log.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').split('\n').map(line => line.replace(/^\S+Z /, '').trimEnd());
    const first = lines.findIndex(line => FAILURE.test(line));
    if (first < 0) return lines.filter(line => line.startsWith('##[error]')).slice(0, most);
    const end = lines.findIndex((line, index) => index > first && line.startsWith('##['));
    return lines.slice(first, end < 0 ? undefined : end).filter(line => !/^(pass|skip) |^\s+at (process|node|async Promise|new Promise|Module)|\(node:/.test(line)).slice(0, most);
}

function gh(...args: string[]): string {
    return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
}

type Result = { status: string; conclusion: string | null };
const failed = ({ status, conclusion }: Result) => status === 'completed' && !['success', 'skipped', 'neutral'].includes(conclusion ?? '');

export function watchState(checks: Result[], runs: Result[]): 'failed' | 'passed' | 'waiting' {
    if ([...checks, ...runs].some(failed)) return 'failed';
    return runs.length > 0 && [...checks, ...runs].every(({ status }) => status === 'completed') ? 'passed' : 'waiting';
}

type Run = Result & { workflow_id: number; run_number: number; check_suite_id: number };
type Check = Result & { id: number; name: string; check_suite: { id: number } };

function withoutReplacedRuns(checks: Check[], runs: Run[]) {
    const replaced = runs.filter(run => runs.some(other => other.workflow_id === run.workflow_id && other.run_number > run.run_number));
    return {
        checks: checks.filter(check => !replaced.some(run => run.check_suite_id === check.check_suite.id)),
        runs: runs.filter(run => !replaced.includes(run))
    };
}

const conflict = (base: string) => `it conflicts with ${base}. Merge origin/${base} into its branch, resolve the conflict, push, and run this again`;

export async function watchChecks(number: string, request: (path: string) => Promise<Response>): Promise<boolean> {
    async function get<T>(path: string): Promise<T> {
        const response = await request(path);
        if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}: ${(await response.text()).slice(0, 300)}`);
        return await response.json() as T;
    }
    type State = { head: { sha: string }; base: { ref: string }; mergeable: boolean | null };
    const { head } = await get<State>(`pulls/${number}`);
    const started = Date.now();
    const reported = new Set<number>();
    for (;;) {
        const { check_runs } = await get<{ check_runs: Check[] }>(`commits/${head.sha}/check-runs?filter=latest&per_page=100`);
        const { workflow_runs } = await get<{ workflow_runs: Run[] }>(`actions/runs?head_sha=${head.sha}&event=pull_request&per_page=100`);
        const { checks, runs } = withoutReplacedRuns(check_runs, workflow_runs);
        if (!runs.length) {
            const { base, mergeable } = await get<State>(`pulls/${number}`);
            if (mergeable === false) throw new Error(`GitHub starts no checks for #${number}: ${conflict(base.ref)}.`);
        }
        for (const check of checks.filter(check => check.status === 'completed' && check.conclusion !== 'skipped' && !reported.has(check.id))) {
            reported.add(check.id);
            console.log(`${((Date.now() - started) / 1000).toFixed(0)} s, ${reported.size}/${checks.length} ${check.conclusion} ${check.name}`);
            if (!failed(check)) continue;
            console.log(failureLines(await (await request(`actions/jobs/${check.id}/logs`)).text()).join('\n'));
            return false;
        }
        const state = watchState(checks, runs);
        if (state !== 'waiting') {
            console.log(`The checks ${state}.`);
            return state === 'passed';
        }
        await new Promise(resolve => setTimeout(resolve, 4000));
    }
}

function watchPullRequest(argument: string | undefined): Promise<boolean> {
    const number = argument ?? gh('pr', 'view', '--json', 'number', '--jq', '.number');
    const repo = gh('repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner');
    const token = gh('auth', 'token');
    return watchChecks(number, path => fetch(`https://api.github.com/repos/${repo}/${path}`, { headers: { authorization: `Bearer ${token}` } }));
}

type Pull = { title: string; state: string; mergeable: string; headRefName: string; headRefOid: string; baseRefName: string; isCrossRepository: boolean };

export function landingProblem({ state, mergeable, baseRefName }: Pull): string | null {
    if (state === 'CLOSED') return 'it is closed';
    if (baseRefName === 'main') return 'it goes to main, and only a release does that';
    if (state === 'OPEN' && mergeable === 'CONFLICTING') return conflict(baseRefName);
    return null;
}

function git(...args: string[]) {
    const { status, stdout, stderr } = spawnSync('git', args, { encoding: 'utf8' });
    return { ok: status === 0, text: (stdout + stderr).trim() };
}

async function viewPull(number: string): Promise<Pull> {
    for (let attempt = 0; ; attempt++) {
        const pull = JSON.parse(gh('pr', 'view', number, '--json', 'title,state,mergeable,headRefName,headRefOid,baseRefName,isCrossRepository')) as Pull;
        if (pull.state !== 'OPEN' || pull.mergeable !== 'UNKNOWN' || attempt === 10) return pull;
        await new Promise(resolve => setTimeout(resolve, 3000));
    }
}

export function checkoutOf(branch: string, worktrees: string): string | null {
    const entry = worktrees.split('\n\n').find(text => text.split('\n').includes(`branch refs/heads/${branch}`));
    return entry?.match(/^worktree (.+)$/m)?.[1] ?? null;
}

export function cleanUp({ headRefName: name, headRefOid, baseRefName: base, isCrossRepository }: Pull): string[] {
    const problems: string[] = [];
    const attempt = (...args: string[]) => { const { ok, text } = git(...args); if (!ok) problems.push(text); };
    attempt('fetch', '--quiet', '--prune', 'origin');
    const folder = checkoutOf(base, git('worktree', 'list', '--porcelain').text);
    if (folder) attempt('-C', folder, 'merge', '--quiet', '--ff-only', `origin/${base}`);
    else attempt('fetch', '--quiet', 'origin', `${base}:${base}`);
    if (isCrossRepository) return problems;
    const remote = git('rev-parse', '--verify', '--quiet', `refs/remotes/origin/${name}`);
    if (remote.text === headRefOid) attempt('push', '--quiet', `--force-with-lease=${name}:${headRefOid}`, 'origin', '--delete', name);
    else if (remote.ok) problems.push(`The branch ${name} on GitHub stays, because its last commit is not the one that was merged.`);
    if (git('branch', '--show-current').text === name && !git('switch', '--quiet', base).ok) attempt('switch', '--quiet', '--detach', `origin/${base}`);
    if (!git('rev-parse', '--verify', '--quiet', `refs/heads/${name}`).ok) return problems;
    if (git('merge-base', '--is-ancestor', name, `origin/${base}`).ok) attempt('branch', '--quiet', '-D', name);
    else problems.push(`The local branch ${name} stays, because it has commits that ${base} lacks.`);
    return problems;
}

async function land(numbers: string[]) {
    if (!numbers.length) throw new Error('Name the pull requests to merge, in order.');
    for (const number of numbers) {
        const pull = await viewPull(number);
        const problem = landingProblem(pull);
        if (problem) throw new Error(`#${number} was not merged: ${problem}.`);
        if (pull.state === 'OPEN') {
            console.log(`#${number} ${pull.title}`);
            if (!await watchPullRequest(number)) throw new Error(`#${number} was not merged: a check failed. Fix it on ${pull.headRefName}, push, and run this again.`);
            gh('pr', 'merge', number, '--merge', '--match-head-commit', pull.headRefOid, '--subject', `${pull.title} (#${number})`, '--body', '');
        }
        const problems = cleanUp(pull);
        console.log(`#${number} is merged into ${pull.baseRefName}. ${problems.length ? `Not cleaned up:\n${problems.join('\n')}` : `${pull.isCrossRepository ? 'The branch in the fork stays' : 'Its branch is deleted'} and ${pull.baseRefName} is current.`}`);
        if (problems.length) process.exitCode = 1;
    }
}

if (import.meta.main) {
    const command = process.argv[2];
    if (command === 'plan') prepare(process.argv[3] ?? '');
    else if (command === 'local') runLocal(process.argv[3]).catch(error => { console.error(error); process.exitCode = 1; });
    else if (command === 'watch') watchPullRequest(process.argv[3]).then(passed => { if (!passed) process.exitCode = 1; }).catch(error => { console.error(error.message); process.exitCode = 1; });
    else if (command === 'land') land(process.argv.slice(3)).catch(error => { console.error(error.message); process.exitCode = 1; });
    else if (command === 'run') runTests(process.argv.slice(3));
    else if (command && Object.hasOwn(suites, command)) runTests(suites[command as keyof typeof suites]);
    else throw new Error('Expected plan [base], local [base], watch [pull request], land <pull request> ..., run <test> ..., smoke, layout, sites or popup');
}
