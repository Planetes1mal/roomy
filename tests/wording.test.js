const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const BANNED = /提问列表|问题列表|問題清單|提問清單|question list/i;
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git']);
const TEXT = /\.(md|json|ts|tsx|js|cjs|mjs|css|html|txt|svg)$/;

function walk(dir, out) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (SKIP_DIRS.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, out);
        else if (TEXT.test(entry.name)) out.push(full);
    }
    return out;
}

function unreleased(lines) {
    const start = lines.findIndex(line => /^## (Unreleased|未发布|未發布)/.test(line));
    if (start < 0) return [];
    let end = lines.findIndex((line, i) => i > start && /^## /.test(line));
    if (end < 0) end = lines.length;
    return lines.map((line, i) => (i >= start && i < end ? line : ''));
}

const files = [];
for (const dir of ['_locales', 'src', 'website/src', 'docs']) {
    const full = path.join(root, dir);
    if (fs.existsSync(full)) walk(full, files);
}
for (const name of fs.readdirSync(root)) {
    if (/^README.*\.md$/.test(name)) files.push(path.join(root, name));
}

const hits = [];
function scan(file, lines) {
    lines.forEach((line, i) => {
        if (BANNED.test(line)) hits.push(`${path.relative(root, file).split(path.sep).join('/')}:${i + 1}`);
    });
}

for (const file of files) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (rel === 'tests/wording.test.js') continue;
    scan(file, fs.readFileSync(file, 'utf8').split(/\r?\n/));
}
for (const rel of ['CHANGELOG.md', 'docs/i18n/CHANGELOG.zh-CN.md', 'docs/i18n/CHANGELOG.zh-TW.md']) {
    const file = path.join(root, rel);
    if (rel.startsWith('docs/')) continue;
    scan(file, unreleased(fs.readFileSync(file, 'utf8').split(/\r?\n/)));
}

assert.deepStrictEqual(hits, [], `Call the Timeline "Timeline" (时间线), never a question list. Found at: ${hits.join(', ')}`);
console.log('wording ok');
