const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { chineseCharacters, cmapCodePoints, NOTO, sourceCharacters } = require('../scripts/fonts.ts');

const root = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'fonts', 'fonts.css'), 'utf8');
const faces = [...css.matchAll(/font-family: "([^"]+)";[\s\S]*?src: url\("([^"]+)"\)/g)].map(([, family, file]) => ({ family, file }));
assert.ok(faces.length > 0, 'fonts.css declares font faces');
for (const face of faces) assert.ok(fs.existsSync(path.join(root, 'fonts', face.file)), `${face.file} exists`);
for (const licence of ['OFL-Funnel.txt', ...NOTO.map(font => font.licence)]) {
    assert.match(fs.readFileSync(path.join(root, 'fonts', licence), 'utf8'), /SIL OPEN FONT LICENSE Version 1\.1/, `${licence} holds the OFL`);
}

const covered = NOTO.map(font => new Set(faces.filter(face => face.family === font.family)
    .flatMap(face => [...cmapCodePoints(fs.readFileSync(path.join(root, 'fonts', face.file)))])));
const missing = (codes, has) => [...codes].filter(code => !has(code)).map(code => String.fromCodePoint(code));
NOTO.forEach((font, i) => assert.deepStrictEqual(missing(chineseCharacters(font.locale), code => covered[i].has(code)), [],
    `Every ${font.locale} UI character is in the bundled ${font.family} subset. Run node scripts/fonts.ts after changing ${font.locale} strings.`));
assert.deepStrictEqual(missing(sourceCharacters(), code => covered.some(set => set.has(code))), [],
    'Every Han character in the popup and settings sources is in a bundled Chinese subset. Run node scripts/fonts.ts after changing them.');
console.log(`font tests passed (${faces.length} faces, Chinese code points: ${NOTO.map((font, i) => `${covered[i].size} ${font.locale}`).join(', ')})`);
