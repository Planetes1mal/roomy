const assert = require('assert');
const fs = require('fs');
const path = require('path');

const content = path.join(__dirname, '..', 'src', 'content');
const RULES = [
    {
        name: 'layout read',
        owners: ['runtime/reads.ts'],
        pattern: /(?<!reads\.)\b(getBoundingClientRect|getClientRects|getComputedStyle|getAnimations|client(Width|Height|Left|Top)|offset(Width|Height|Left|Top|Parent)|scroll(Width|Height|Top|Left)|inner(Width|Height)|outer(Width|Height)|elementsFromPoint|elementFromPoint|checkVisibility)\b/
    },
    {
        name: 'DOM write',
        owners: ['runtime/ledger.ts', 'runtime/timeline.ts'],
        pattern: /\.style\b|\bsetProperty\b|\bremoveProperty\b|\bclassList\b|\bsetAttribute\b|\bremoveAttribute\b|\btoggleAttribute\b|\bclassName\s*=[^=]|\bcssText\b/
    },
    {
        name: 'observer or frame',
        owners: ['runtime/scheduler.ts', 'runtime/ledger.ts'],
        pattern: /\b(MutationObserver|ResizeObserver|IntersectionObserver|requestAnimationFrame)\b/
    }
];

function violations(sources) {
    const found = [];
    for (const [file, source] of Object.entries(sources)) {
        source.split('\n').forEach((line, index) => {
            for (const rule of RULES) {
                if (!rule.owners.includes(file) && rule.pattern.test(line)) found.push(`${file}:${index + 1} ${rule.name}: ${line.trim()}`);
            }
        });
    }
    return found;
}

const sources = Object.fromEntries(['runtime', 'sites'].flatMap(folder => fs.readdirSync(path.join(content, folder))
    .filter(name => name.endsWith('.ts'))
    .map(name => [`${folder}/${name}`, fs.readFileSync(path.join(content, folder, name), 'utf8')])));
assert.ok(sources['runtime/reads.ts'] && sources['runtime/ledger.ts'], 'runtime reads.ts and ledger.ts exist');
assert.ok(Object.keys(sources).some(file => file.startsWith('sites/')), 'site adapters are scanned');
assert.deepStrictEqual(violations(sources), [],
    'Layout reads belong in runtime/reads.ts, DOM writes in runtime/ledger.ts (or the rail\'s own subtree in runtime/timeline.ts), ' +
    'observers and frames in runtime/scheduler.ts');

assert.deepStrictEqual(violations({
    'sites/gemini.ts': 'const left = image.getBoundingClientRect().left;',
    'runtime/scheduler.ts': "row.style.setProperty('padding-left', '4px');",
    'runtime/boot.ts': "document.documentElement.classList.toggle('wider-width-active', true);",
    'sites/claude.ts': 'requestAnimationFrame(() => sync());'
}).length, 4, 'the rules catch a direct read, an inline style write, a class write and a site frame request');

assert.deepStrictEqual(Object.entries(sources).filter(([, source]) => /\bstorage\.\w+\.set\b|\bfetch\(|\bsendBeacon\b|\bXMLHttpRequest\b|\bWebSocket\b/.test(source)).map(([file]) => file), [],
    'content scripts read conversation text for the Timeline, so they never write storage or use the network');

console.log(`runtime architecture tests passed (${Object.keys(sources).length} files)`);
