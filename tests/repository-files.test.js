const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');

const PUBLIC = [
    /^\.gitattributes$/,
    /^\.gitignore$/,
    /^\.github\//,
    /^(CHANGELOG|CONTRIBUTING|README|README\.zh-CN)\.md$/,
    /^LICENSE$/,
    /^manifest\.json$/,
    /^(package|package-lock|tsconfig)\.json$/,
    /^_locales\/[A-Za-z_]+\/messages\.json$/,
    /^src\//,
    /^tests\//,
    /^icons\/(icon(16|48|128)\.png|icon\.svg|icon16\.svg|render-icons\.cjs)$/,
    /^scripts\/((build|ci|package|release|store|check-release|check-test-numbers|fonts)\.ts|test\.js|package\.json)$/,
    /^website\//,
    /^fonts\/(fonts\.css|OFL-(Funnel|NotoSans(SC|TC))\.txt|funnel-(sans|display)-\d00\.woff2|noto-sans-(sc|tc)\/\d+\.woff2)$/,
    /^docs\/(PRIVACY\.md|engineering\.md|sites\.md|manual-checks\.md|i18n\/(README\.zh-TW|CHANGELOG\.zh-(CN|TW))\.md)$/,
    /^docs\/images\/(conversation-(before|after)\.png|settings-injection\.svg)$/,
    /^docs\/images\/readme\/width-(700|1200)-(light|dark)\.png$/,
    /^docs\/images\/hero(\.zh-(CN|TW))?\.png$/
];

const COMMENTS = [
    [/\.(js|cjs|mjs|ts|tsx|css)$/, /(^|[\s;,{}()])(\/\/|\/\*)/],
    [/\.(html|svg)$/, /<!--/],
    [/\.ya?ml$/, /(^|\s)#+(\s|$)/]
];
const QUOTED = /'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g;

function commentLines(file, text) {
    const pattern = COMMENTS.find(([name]) => name.test(file))?.[1];
    if (!pattern) return [];
    return text.split(/\r?\n/).flatMap((line, index) => pattern.test(line.replace(QUOTED, "''")) ? [`${file}:${index + 1}`] : []);
}

for (const [file, line] of [['a.ts', '    // reason'], ['a.js', 'run(); // reason'], ['a.tsx', '{/* reason */}'], ['a.css', '/* reason */'],
    ['a.html', '<!-- reason -->'], ['a.yml', 'run: build # reason']]) {
    assert.deepStrictEqual(commentLines(file, line), [`${file}:1`], `the check finds the comment in ${line}`);
}
for (const [file, line] of [['a.js', "const url = 'https://example.com/ // path';"], ['a.ts', 'open(`https://${host}/`);'],
    ['a.css', '@import "tailwindcss";'], ['a.yml', "color: '#1B3A5C'"]]) {
    assert.deepStrictEqual(commentLines(file, line), [], `the check accepts ${line}`);
}

const listed = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' });
if (listed.error || listed.status !== 0) {
    console.log('Skipping repository file check: git is unavailable');
    process.exit(0);
}

const files = listed.stdout.split('\0').filter(Boolean);
assert.ok(files.includes('manifest.json'), 'git ls-files did not list the repository');
const unexpected = files.filter(file => !PUBLIC.some(pattern => pattern.test(file)));
assert.deepStrictEqual(unexpected, [],
    'These files are not on the public list. Move local files to the ignored local/ folder, '
    + 'or add a genuinely public file to tests/repository-files.test.js.');
const comments = files.filter(file => fs.existsSync(path.join(root, file)))
    .flatMap(file => commentLines(file, fs.readFileSync(path.join(root, file), 'utf8')));
assert.deepStrictEqual(comments, [],
    'Code has no comments. Delete these lines, and put the reason in a name, a test or docs/engineering.md.');
console.log(`repository file tests passed (${files.length} files)`);
