const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { chineseCharacters, cmapCodePoints, NOTO_FAMILY } = require('../scripts/fonts.ts');

const root = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'fonts', 'fonts.css'), 'utf8');
const faces = [...css.matchAll(/font-family: "([^"]+)";[\s\S]*?src: url\("([^"]+)"\)/g)].map(([, family, file]) => ({ family, file }));
assert.ok(faces.length > 0, 'fonts.css declares font faces');
for (const face of faces) assert.ok(fs.existsSync(path.join(root, 'fonts', face.file)), `${face.file} exists`);
for (const licence of ['OFL-Funnel.txt', 'OFL-NotoSansSC.txt']) {
    assert.match(fs.readFileSync(path.join(root, 'fonts', licence), 'utf8'), /SIL OPEN FONT LICENSE Version 1\.1/, `${licence} holds the OFL`);
}

const covered = new Set(faces.filter(face => face.family === NOTO_FAMILY)
    .flatMap(face => [...cmapCodePoints(fs.readFileSync(path.join(root, 'fonts', face.file)))]));
const missing = [...chineseCharacters()].filter(code => !covered.has(code)).map(code => String.fromCodePoint(code));
assert.deepStrictEqual(missing, [], 'Every Simplified Chinese UI character is in the bundled Noto Sans SC subset. Run node scripts/fonts.ts after changing zh_CN strings.');
console.log(`font tests passed (${faces.length} faces, ${covered.size} Chinese code points)`);
