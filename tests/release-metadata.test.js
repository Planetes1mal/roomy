const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { readDocs } = require('../website/scripts/docs.ts');
const { READMES } = require('../scripts/check-release.ts');

readDocs();

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const version = manifest.version_name || manifest.version;
const headings = [...read('CHANGELOG.md').matchAll(/^## (\S+) \(\d{4}-\d{2}-\d{2}\)\r?$/gm)];
assert.strictEqual(headings.filter(match => match[1] === version).length, 1,
    `CHANGELOG.md needs one dated section for ${version}`);

for (const file of READMES) {
    const targets = [...read(file).matchAll(/^\[!\[[^\]]*\]\([^)]+\)\]\(([^)]+)\)/gm)].map(match => match[1]);
    for (const url of ['https://chromewebstore.google.com/detail/', 'https://github.com/Planetes1mal/roomy/releases/tag/v']) {
        assert.ok(targets.some(target => target.startsWith(url)), `${file}: link a badge to ${url}`);
    }
    assert.ok(targets.some(target => path.posix.join(path.posix.dirname(file), target) === 'LICENSE'), `${file}: link a badge to LICENSE`);
}

console.log(`release metadata tests passed (${version})`);
