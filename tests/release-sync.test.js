const assert = require('assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const repo = path.resolve(__dirname, '..');
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'roomy release sync '));
const FILES = ['manifest.json', 'README.md', 'README.zh-CN.md', 'docs/i18n/README.zh-TW.md', 'CHANGELOG.md',
    'docs/i18n/CHANGELOG.zh-CN.md', 'docs/i18n/CHANGELOG.zh-TW.md', 'docs/PRIVACY.md', 'docs/sites.md', '.github/ISSUE_TEMPLATE/bug-report.yml', 'website/src/popup/model.ts'];

const run = (script, ...args) => spawnSync(process.execPath, [path.join(repo, 'scripts', script), ...args], { encoding: 'utf8' });
const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8');
const snapshot = root => Object.fromEntries(FILES.map(file => [file, read(root, file)]));

function copy(name, change = () => {}) {
    const root = path.join(tempRoot, name);
    for (const file of FILES) fs.cpSync(path.join(repo, file), path.join(root, file));
    change(root);
    return root;
}

function edit(root, file, from, to) {
    const text = read(root, file);
    assert.ok(typeof from === 'string' ? text.includes(from) : from.test(text), `${file} contains ${from}`);
    fs.writeFileSync(path.join(root, file), text.replace(from, to));
}

const UNRELEASED = { 'CHANGELOG.md': '## Unreleased\n\n- Next change.\n\n', 'docs/i18n/CHANGELOG.zh-CN.md': '## 未发布\n\n- 下一项改动。\n\n', 'docs/i18n/CHANGELOG.zh-TW.md': '## 未發布\n\n- 下一項改動。\n\n' };

function withUnreleased(root) {
    for (const [file, section] of Object.entries(UNRELEASED)) {
        const text = read(root, file).replaceAll('\r\n', '\n');
        if (text.includes(`\n${section.split('\n')[0]}\n`)) continue;
        const at = text.search(/^## /m);
        fs.writeFileSync(path.join(root, file), text.slice(0, at) + section + text.slice(at));
    }
}

function check(root) {
    const result = run('check-release.ts', root);
    return { ok: result.status === 0, output: result.stdout + result.stderr };
}

try {
    const own = check(repo);
    assert.ok(own.ok, `the repository passes check:release\n${own.output}`);
    assert.ok(check(copy('unchanged')).ok, 'an unchanged copy passes check:release');

    const manifest = JSON.parse(read(repo, 'manifest.json'));
    const current = manifest.version_name || manifest.version;
    const stale = check(copy('stale zh-TW README', root => {
        edit(root, 'manifest.json', `"version": "${manifest.version}"`, '"version": "9.8.7"');
        for (const file of ['README.md', 'README.zh-CN.md']) {
            const text = read(root, file);
            fs.writeFileSync(path.join(root, file), text.replaceAll(current, '9.8.7'));
        }
    }));
    assert.ok(!stale.ok, 'a version bump that skips a README fails check:release');
    assert.match(stale.output, /docs\/i18n\/README\.zh-TW\.md: the release badge must say 9\.8\.7/);
    assert.match(stale.output, /docs\/i18n\/README\.zh-TW\.md: the latest-release sentence must say 9\.8\.7/);
    assert.doesNotMatch(stale.output, /^- README\.md:/m);

    const changelog = check(copy('changelogs disagree', root => edit(root, 'docs/i18n/CHANGELOG.zh-TW.md', /^## .+$/m, '## 9.8.7 (2027-01-02)')));
    assert.ok(!changelog.ok, 'changelogs whose first sections disagree fail check:release');
    assert.match(changelog.output, /docs\/i18n\/CHANGELOG\.zh-TW\.md: the first section/);

    const privacy = check(copy('privacy loses a host', root => {
        const text = read(root, 'docs/PRIVACY.md');
        const at = text.indexOf('## 繁體中文');
        fs.writeFileSync(path.join(root, 'docs/PRIVACY.md'), text.slice(0, at) + text.slice(at).replaceAll('`https://grok.com/*`', ''));
    }));
    assert.ok(!privacy.ok, 'a privacy section without a registry host fails check:release');
    assert.match(privacy.output, /docs\/PRIVACY\.md 繁體中文: https:\/\/grok\.com\/\* is not listed/);
    assert.doesNotMatch(privacy.output, /PRIVACY\.md (English|简体中文):/);

    const table = check(copy('README loses a site row', root => edit(root, 'README.zh-CN.md', /^\| \[Grok\].*\n/m, '')));
    assert.ok(!table.ok, 'a README table without a registry site fails check:release');
    assert.match(table.output, /README\.zh-CN\.md: the site table has no row for Grok/);

    const union = check(copy('SiteId loses a site', root => edit(root, 'website/src/popup/model.ts', " | 'grok'", '')));
    assert.ok(!union.ok, 'a SiteId type without a registry site fails check:release');
    assert.match(union.output, /website\/src\/popup\/model\.ts: the SiteId type differs from the registry \(missing grok;/);

    const unchecked = check(copy('site without a live check', root => edit(root, 'docs/sites.md', /^Latest live check: .+$/m, '')));
    assert.ok(!unchecked.ok, 'a site without a "Latest live check" line fails check:release');
    assert.match(unchecked.output, /docs\/sites\.md: \d+ "Latest live check" lines for \d+ sites/);

    const late = copy('live check before the previous release', withUnreleased);
    assert.strictEqual(run('release.ts', '9.8.7', '--date', '2027-01-02', '--root', late).status, 0);
    edit(late, 'docs/sites.md', /^Latest live check: .+$/m, 'Latest live check: 2020-01-01.');
    const stale_check = check(late);
    assert.ok(!stale_check.ok, 'a release whose live check predates the previous release fails check:release');
    assert.match(stale_check.output, /docs\/sites\.md: a site was last checked live on 2020-01-01, before the previous release/);

    const stable = copy('stable release', withUnreleased);
    const before = snapshot(stable);
    const first = run('release.ts', '9.8.7', '--date', '2027-01-02', '--root', stable);
    assert.strictEqual(first.status, 0, first.stdout + first.stderr);
    const once = snapshot(stable);
    const second = run('release.ts', '9.8.7', '--date', '2027-01-02', '--root', stable);
    assert.strictEqual(second.status, 0, second.stdout + second.stderr);
    assert.deepStrictEqual(snapshot(stable), once, 'a second release run changes nothing');
    assert.ok(check(stable).ok, 'a release leaves every versioned place in agreement');
    assert.strictEqual(JSON.parse(once['manifest.json']).version, '9.8.7');
    assert.strictEqual(JSON.parse(once['manifest.json']).version_name, undefined);
    assert.match(once['CHANGELOG.md'], /^## 9\.8\.7 \(2027-01-02\)$/m);
    assert.match(once['docs/i18n/CHANGELOG.zh-CN.md'], /^## 9\.8\.7 \(2027-01-02\)$/m);
    assert.match(once['docs/i18n/CHANGELOG.zh-TW.md'], /^## 9\.8\.7 \(2027-01-02\)$/m);
    assert.doesNotMatch(once['CHANGELOG.md'], /^## Unreleased$/m);
    for (const file of ['README.md', 'README.zh-CN.md', 'docs/i18n/README.zh-TW.md']) {
        assert.ok(once[file].includes('[![GitHub Release 9.8.7](https://img.shields.io/badge/release-v9.8.7-blue)](https://github.com/Planetes1mal/roomy/releases/tag/v9.8.7)'), `${file} badge`);
        assert.ok(/(latest GitHub release is|GitHub 上的最新版本是) 9\.8\.7/.test(once[file]), `${file} latest-release sentence`);
        const after = once[file].split('\n');
        const changed = before[file].split('\n').filter((line, index) => line !== after[index]);
        assert.strictEqual(after.length, before[file].split('\n').length, `${file}: no lines added or removed`);
        assert.strictEqual(changed.length, 2, `${file}: only the badge and the latest-release sentence change`);
    }
    for (const file of ['docs/PRIVACY.md', '.github/ISSUE_TEMPLATE/bug-report.yml']) assert.strictEqual(once[file], before[file]);

    const candidate = copy('release candidate', withUnreleased);
    const readmes = snapshot(candidate);
    for (let i = 0; i < 2; i++) {
        const result = run('release.ts', '9.8.7-rc.1', '--date', '2027-01-02', '--root', candidate);
        assert.strictEqual(result.status, 0, result.stdout + result.stderr);
    }
    const rc = snapshot(candidate);
    assert.deepStrictEqual(JSON.parse(rc['manifest.json']).version, '9.8.7');
    assert.deepStrictEqual(JSON.parse(rc['manifest.json']).version_name, '9.8.7-rc.1');
    assert.deepStrictEqual(Object.keys(JSON.parse(rc['manifest.json'])).slice(0, 6), ['manifest_version', 'name', 'short_name', 'version', 'version_name', 'description']);
    assert.match(rc['docs/i18n/CHANGELOG.zh-TW.md'], /^## 9\.8\.7-rc\.1 \(2027-01-02\)$/m);
    for (const file of ['README.md', 'README.zh-CN.md', 'docs/i18n/README.zh-TW.md']) assert.strictEqual(rc[file], readmes[file], `${file}: a release candidate leaves the README alone`);
    assert.ok(check(candidate).ok, 'a release candidate passes check:release');

    const refused = run('release.ts', '9.8.7', '--date', '2027-01-03', '--root', candidate);
    assert.notStrictEqual(refused.status, 0, 'a stable release over a dated release-candidate section is refused');
    assert.match(refused.stderr, /CHANGELOG\.md: the first section is "9\.8\.7-rc\.1 \(2027-01-02\)"/);
    assert.deepStrictEqual(snapshot(candidate), rc, 'a refused release writes nothing');
    for (const bad of ['4.0', 'v4.0.0', '04.0.0', '4.0.0-rc.0']) {
        assert.notStrictEqual(run('release.ts', bad, '--root', candidate).status, 0, `${bad} is refused`);
    }
    assert.deepStrictEqual(snapshot(candidate), rc, 'refused version names write nothing');
} finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
}

console.log('release sync tests passed');
