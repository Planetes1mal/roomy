import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '455cc2a';
const MOTION_FILE = 'tests/e2e/fixtures/googleaimode/motion.cjs';
const MOTION_BASE = 'c6702dd';
const SCOPE = 'tests/e2e/';
const SUITES_REWRITTEN_FOR_POPUP_REDESIGN = new Set(['tests/e2e/popup-sites.js', 'tests/e2e/popup-language.js', 'tests/e2e/package-load.js']);
const SUITES_REWRITTEN_FOR_TIMELINE_PANEL = new Set(['tests/e2e/navigation-surfaces.js']);
const SKIPPED = new Set([...SUITES_REWRITTEN_FOR_POPUP_REDESIGN, ...SUITES_REWRITTEN_FOR_TIMELINE_PANEL]);
const RETIRED_NUMBERS = new Map([
    ['tests/e2e/fixtures/googleaimode/extra.js', new Map([['261', 1]])],
    ['tests/e2e/fixtures/googleaimode/motion.cjs', new Map([['0', 1], ['1', 1], ['500', 2]])],
    ['tests/e2e/sites.js', new Map([['1024', 2], ['120000', 1], ['800', 1]])],
    ['tests/e2e/message-width.js', new Map([['1000', 2], ['1024', 2], ['2000', 2], ['4', 1], ['90000', 1]])],
    ['tests/e2e/reading-scroll.js', new Map([['0', 1], ['1024', 2], ['16', 1], ['6', 1], ['60000', 1]])]
]);
const NUMBER = /(?<![\w$])(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/gi;

function git(args: string[]): string {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function counts(text: string): Map<string, number> {
    const result = new Map<string, number>();
    for (const [literal] of text.replace(/^\s*\/\/.*$/gm, '').matchAll(NUMBER)) result.set(literal, (result.get(literal) ?? 0) + 1);
    return result;
}

export function compareTestNumbers(): string[] {
    const files = git(['ls-tree', '-r', '--name-only', BASE, SCOPE]).split('\n').filter(file => file && !SKIPPED.has(file));
    const problems: string[] = [];
    for (const file of files) {
        const base = file === MOTION_FILE ? MOTION_BASE : BASE;
        if (!existsSync(join(root, file))) {
            problems.push(`${file}: missing (it existed at ${base})`);
            continue;
        }
        const before = counts(git(['show', `${base}:${file}`]));
        const after = counts(readFileSync(join(root, file), 'utf8'));
        const retired = RETIRED_NUMBERS.get(file);
        const changes = [...before.keys()].sort()
            .map(literal => [literal, (after.get(literal) ?? 0) + (retired?.get(literal) ?? 0) - (before.get(literal) ?? 0)] as const)
            .filter(([, delta]) => delta < 0)
            .map(([literal, delta]) => `${literal} ${delta}`);
        if (changes.length) problems.push(`${file} (base ${base}): ${changes.join(', ')}`);
    }
    if (!files.length) problems.push(`no files under ${SCOPE} at ${BASE}`);
    return problems;
}

if (import.meta.main) {
    const problems = compareTestNumbers();
    if (problems.length) {
        console.error(`Numeric literals under ${SCOPE} were changed or removed. New cases may add numbers, ` +
            `but each suite must retain the numbers from its baseline:\n${problems.join('\n')}`);
        process.exit(1);
    }
    console.log(`all checked numbers under ${SCOPE} are present (base ${BASE}, ${MOTION_BASE} for ${MOTION_FILE}); ` +
        `the popup redesign rewrote and skips ${[...SUITES_REWRITTEN_FOR_POPUP_REDESIGN].join(', ')}; ` +
        `the Timeline panel replaced the magnified 20-tick rail and its two-line preview, whose numbers lived in ${[...SUITES_REWRITTEN_FOR_TIMELINE_PANEL].join(', ')}`);
}
