const assert = require('assert');
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

const sourceRoot = path.resolve(__dirname, '..');
const builtRoot = path.join(sourceRoot, 'dist');
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'roomy release '));
const fixtureRoot = path.join(tempRoot, 'extension source');
const outputRoot = path.join(tempRoot, 'release output');
const externalCwd = path.join(tempRoot, 'external working directory');
const notesPath = path.join(tempRoot, 'release notes.md');
const manifestPath = path.join(fixtureRoot, 'manifest.json');
const changelogPath = path.join(fixtureRoot, 'CHANGELOG.md');

function listFiles(root, directory = '') {
    return fs.readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap(entry => {
        const relative = directory ? `${directory}/${entry.name}` : entry.name;
        return entry.isDirectory() ? listFiles(root, relative) : [relative];
    });
}
function sourceFiles(root) {
    const list = ['manifest.json', 'LICENSE', 'scripts/build.ts', 'scripts/package.ts', 'scripts/package.json'];
    list.push(...listFiles(root, 'src').filter(file => /\.(js|ts|css|html)$|\/package\.json$/.test(file)));
    for (const locale of fs.readdirSync(path.join(root, '_locales'), { withFileTypes: true })) {
        if (locale.isDirectory()) list.push(`_locales/${locale.name}/messages.json`);
    }
    list.push('icons/icon16.png', 'icons/icon48.png', 'icons/icon128.png');
    list.push(...listFiles(root, 'fonts'));
    return [...new Set(list)].sort();
}
assert.ok(fs.existsSync(path.join(builtRoot, 'manifest.json')), 'build dist/ before running this test');
const files = listFiles(builtRoot).sort();
const registry = require('../src/shared/sites.ts');
const baseManifest = JSON.parse(fs.readFileSync(path.join(builtRoot, 'manifest.json'), 'utf8'));
const referenced = [...new Set([
    ...registry.SITES.flatMap(site => {
        const script = registry.getContentScript(site.id);
        return [...script.js, ...script.css];
    }),
    ...baseManifest.content_scripts.flatMap(script => [...script.js, ...script.css]),
    baseManifest.background.service_worker,
    baseManifest.action.default_popup,
    baseManifest.options_ui.page
])];
for (const file of referenced) assert.ok(files.includes(file), `${file} is built`);
const noteBodies = {
    '2.6.0-rc.10': 'RC ten: must not be selected for rc.1.',
    '2.6.0-rc.1': '### Fixes\n\nRC one: 中文测试说明。',
    '2.6.0-rc.2': '### Fixes\n\nRC two: follow-up verification.',
    '2.6.0': '### Fixes\n\nStable release only.'
};
const changelog = '# Changelog\n\n' + Object.entries(noteBodies)
    .map(([version, body]) => `## ${version} (2026-09-08)\n\n${body}\n\n`).join('');
let checks = 0;

function writeManifest(overrides = {}) {
    const manifest = { ...baseManifest, version: '2.6.0', version_name: '2.6.0-rc.1', ...overrides };
    if (manifest.version_name === undefined) delete manifest.version_name;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 4) + '\n');
}

function hash(data) {
    return crypto.createHash('sha256').update(data).digest('hex');
}

function outputSnapshot() {
    return fs.readdirSync(outputRoot).sort().map(name => [name, hash(fs.readFileSync(path.join(outputRoot, name)))]);
}

function readZip(file) {
    const zip = fs.readFileSync(file);
    const end = zip.length - 22;
    assert.strictEqual(zip.readUInt32LE(end), 0x06054b50, 'ZIP ends with its central directory record');
    const count = zip.readUInt16LE(end + 10);
    let offset = zip.readUInt32LE(end + 16);
    const entries = [];
    for (let i = 0; i < count; i++) {
        assert.strictEqual(zip.readUInt32LE(offset), 0x02014b50, 'central directory entry');
        const method = zip.readUInt16LE(offset + 10);
        const crc = zip.readUInt32LE(offset + 16);
        const size = zip.readUInt32LE(offset + 20);
        const nameLength = zip.readUInt16LE(offset + 28);
        const extraLength = zip.readUInt16LE(offset + 30);
        const commentLength = zip.readUInt16LE(offset + 32);
        const local = zip.readUInt32LE(offset + 42);
        const name = zip.toString('utf8', offset + 46, offset + 46 + nameLength);
        const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
        const stored = zip.subarray(start, start + size);
        const data = method === 8 ? zlib.inflateRawSync(stored) : stored;
        assert.strictEqual(zlib.crc32(data), crc, `${name}: CRC-32`);
        entries.push({ name, hash: hash(data) });
        offset += 46 + nameLength + extraLength + commentLength;
    }
    return entries;
}

function runPackage(tag = 'v2.6.0-rc.1', ...options) {
    const result = spawnSync(process.execPath, [path.join(fixtureRoot, 'scripts/package.ts'),
        '--out', outputRoot, '--tag', tag, '--notes', notesPath, ...options], { cwd: externalCwd, encoding: 'utf8', timeout: 60000 });
    assert.ifError(result.error);
    return result;
}

function expectSuccess(version, prerelease) {
    const result = runPackage(`v${version}`);
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const report = JSON.parse(result.stdout.trim().split(/\r?\n/).pop());
    assert.strictEqual(report.version, version);
    assert.strictEqual(report.manifestVersion, '2.6.0');
    assert.strictEqual(report.prerelease, prerelease);
    assert.strictEqual(report.archivePath, path.join(outputRoot, `roomy-${version}.zip`));
    assert.strictEqual(fs.readFileSync(notesPath, 'utf8'), noteBodies[version]);
    const entries = readZip(report.archivePath);
    assert.strictEqual(report.fileCount, entries.length);
    assert.deepStrictEqual(entries.map(entry => entry.name).sort(), files, 'ZIP holds exactly the built extension');
    for (const file of referenced) assert.ok(entries.some(entry => entry.name === file), `${file} is in the ZIP`);
    for (const entry of entries) {
        assert.strictEqual(entry.hash, hash(fs.readFileSync(path.join(fixtureRoot, 'dist', entry.name))), entry.name);
    }
    const zippedManifest = JSON.parse(fs.readFileSync(path.join(fixtureRoot, 'dist/manifest.json'), 'utf8'));
    assert.strictEqual(zippedManifest.version_name, version === '2.6.0' ? undefined : version, 'ZIP carries the release manifest');
    assert.ok(!fs.readdirSync(outputRoot).some(name => name.endsWith('.tmp')));
    checks++;
}

function expectFailure(message, tag) {
    const before = outputSnapshot();
    const result = runPackage(tag);
    assert.notStrictEqual(result.status, 0, `Packaging unexpectedly succeeded: ${result.stdout}`);
    assert.match(result.stderr + result.stdout, message);
    assert.deepStrictEqual(outputSnapshot(), before, 'Failed packaging must preserve existing ZIPs and leave no temp ZIP');
    checks++;
}

try {
    for (const directory of [fixtureRoot, outputRoot, externalCwd]) fs.mkdirSync(directory, { recursive: true });
    for (const file of sourceFiles(sourceRoot)) {
        const destination = path.join(fixtureRoot, file);
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.copyFileSync(path.join(sourceRoot, file), destination);
    }
    fs.symlinkSync(path.join(sourceRoot, 'node_modules'), path.join(fixtureRoot, 'node_modules'), 'junction');
    for (const file of ['README.md', '.env', 'tests/local.test.js', 'icons/promotion/unwanted.png', 'src/notes.md',
        'src/content/sites/capture.json', 'src/popup/popup.css.map', '_locales/.DS_Store', '_locales/en/README.md', 'icons/icon.svg']) {
        const destination = path.join(fixtureRoot, file);
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.writeFileSync(destination, 'This file must never enter the release ZIP.');
    }
    fs.writeFileSync(changelogPath, changelog);

    writeManifest();
    expectSuccess('2.6.0-rc.1', true);
    const tested = outputSnapshot();
    const sourcePopup = path.join(fixtureRoot, 'src', baseManifest.action.default_popup);
    fs.appendFileSync(sourcePopup, '\n<p>Not in the tested build</p>');
    const reused = runPackage(undefined, '--from-dist');
    assert.strictEqual(reused.status, 0, reused.stderr);
    assert.deepStrictEqual(outputSnapshot(), tested, 'package the same bytes the browsers tested');
    fs.copyFileSync(path.join(sourceRoot, 'src', baseManifest.action.default_popup), sourcePopup);
    checks++;
    writeManifest({ version_name: '2.6.0-rc.2' });
    const stale = runPackage('v2.6.0-rc.2', '--from-dist');
    assert.notStrictEqual(stale.status, 0, 'a stale build cannot be released under a new tag');
    assert.match(stale.stderr, /manifest\.json/);
    assert.deepStrictEqual(outputSnapshot(), tested);
    checks++;
    expectSuccess('2.6.0-rc.2', true);
    writeManifest({ version_name: undefined });
    expectSuccess('2.6.0', false);

    writeManifest();
    expectFailure(/does not match release version/, 'v2.6.0');
    for (const version of ['02.6.0', '65536.0.0', '2.6.0-rc.1', '2.6.0\n']) {
        writeManifest({ version });
        expectFailure(/manifest\.version must|Chrome version components/);
    }
    for (const versionName of ['2.7.0-rc.1', '2.6.0-rc.1\n']) {
        writeManifest({ version_name: versionName });
        expectFailure(/version_name must/);
    }

    writeManifest();
    const missingFile = path.join(fixtureRoot, 'src', baseManifest.action.default_popup);
    fs.unlinkSync(missingFile);
    expectFailure(/Missing package file/);
    fs.copyFileSync(path.join(sourceRoot, 'src', baseManifest.action.default_popup), missingFile);

    fs.writeFileSync(changelogPath, '## 2.6.0-rc.10 (2026-09-08)\n\nOnly rc.10 exists.\n');
    expectFailure(/Expected exactly one nonempty dated CHANGELOG section/);
    fs.writeFileSync(changelogPath, changelog + '## 2.6.0-rc.1 (2026-09-08)\n\nDuplicate.\n');
    expectFailure(/Expected exactly one nonempty dated CHANGELOG section/);
    fs.writeFileSync(changelogPath, '## 2.6.0-rc.1 (2026-09-08)\n\n');
    expectFailure(/Expected exactly one nonempty dated CHANGELOG section/);
    fs.unlinkSync(changelogPath);
    expectFailure(/CHANGELOG\.md/);

    console.log(`release-package: ${checks} checks passed (scripts/package.ts)`);
} finally {
    const cleanupPath = path.resolve(tempRoot);
    assert.strictEqual(path.dirname(cleanupPath), path.resolve(os.tmpdir()));
    assert.ok(path.basename(cleanupPath).startsWith('roomy release '));
    fs.rmSync(cleanupPath, { recursive: true, force: true });
}
