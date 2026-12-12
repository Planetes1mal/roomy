const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { readDocs } = require('../website/scripts/docs.ts');

readDocs();

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const version = manifest.version_name || manifest.version;
const versionsIn = text => text.match(/\d+\.\d+\.\d+(?:-[a-z]+\.\d+)?/g) || [];
const headings = [...read('CHANGELOG.md').matchAll(/^## (\S+) \(\d{4}-\d{2}-\d{2}\)\r?$/gm)];
assert.strictEqual(headings.filter(match => match[1] === version).length, 1,
    `CHANGELOG.md needs one dated section for ${version}`);

if (version === manifest.version) {
    const readmes = {
        'README.md': 'Installation',
        'README.zh-CN.md': '安装',
        'docs/i18n/README.zh-TW.md': '安裝'
    };
    for (const [file, heading] of Object.entries(readmes)) {
        const doc = read(file);
        const badges = [...doc.matchAll(/^\[!\[([^\]]*)\]\(([^)]+)\)\]\(([^)]+)\)/gm)];
        const releaseUrl = 'https://github.com/Planetes1mal/roomy/releases/tag/v';
        const badge = badges.find(match => match[3].startsWith(releaseUrl));
        assert.ok(badge, `${file}: link the release badge to its GitHub tag`);
        const store = badges.find(match => match[3].startsWith('https://chromewebstore.google.com/detail/'));
        const license = badges.find(match => path.posix.normalize(path.posix.join(path.posix.dirname(file), match[3])) === 'LICENSE');
        for (const [name, match] of [['store', store], ['release', badge], ['license', license]]) {
            assert.ok(match && match[2].startsWith('https://img.shields.io/'), `${file}: use the Shields.io ${name} badge`);
        }
        const [, label, image, target] = badge;
        assert.strictEqual(target, releaseUrl + version, `${file}: link the release badge to v${version}`);
        assert.deepStrictEqual(versionsIn(label), [version], `${file}: update the release badge text to ${version}`);
        assert.deepStrictEqual(versionsIn(image.replaceAll('--', '-')), [version], `${file}: update the release badge image to ${version}`);
        const section = doc.split(/^## /m).find(block => block.split(/\r?\n/, 1)[0] === heading);
        assert.ok(section, `${file}: missing ${heading} section`);
        const text = section.replace(/\]\([^)]+\)/g, ']');
        assert.ok(versionsIn(text).includes(version),
            `${file}: mention ${version} in the ${heading} text`);
    }
}

console.log(`release metadata tests passed (${version})`);
