const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const BANNED = /提问列表|问题列表|問題清單|提問清單|question list/i;
const TEXT = /\.(md|json|ts|tsx|js|cjs|mjs|css|html|txt|svg)$/;
const nested = ['_locales', 'src', 'website/src', 'docs'].flatMap(dir =>
    fs.readdirSync(path.join(root, dir), { recursive: true }).map(name => path.join(dir, name)));
const documents = fs.readdirSync(root).filter(name => /^(README.*|CHANGELOG)\.md$/.test(name));
const hits = [...nested, ...documents].filter(file => TEXT.test(file)).flatMap(file =>
    fs.readFileSync(path.join(root, file), 'utf8').split('\n').flatMap((line, i) => BANNED.test(line) ? [`${file}:${i + 1}`] : []));

assert.deepStrictEqual(hits, [], `Call the Timeline "Timeline" (时间线), never a question list. Found at: ${hits.join(', ')}`);
console.log('wording ok');
