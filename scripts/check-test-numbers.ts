import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '455cc2a';
const SCOPE = 'tests/e2e/';
const SUITES_REWRITTEN_FOR_POPUP_REDESIGN = new Set(['tests/e2e/popup-sites.js', 'tests/e2e/popup-language.js', 'tests/e2e/package-load.js']);
const SUITES_REWRITTEN_FOR_TIMELINE_PANEL = new Set(['tests/e2e/navigation-surfaces.js']);
const SKIPPED = new Set([...SUITES_REWRITTEN_FOR_POPUP_REDESIGN, ...SUITES_REWRITTEN_FOR_TIMELINE_PANEL]);
const NUMBER = /(?<![\w$])(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/gi;

function git(args: string[]): string {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function counts(text: string): Map<string, number> {
    const result = new Map<string, number>();
    for (const [literal] of text.matchAll(NUMBER)) result.set(literal, (result.get(literal) ?? 0) + 1);
    return result;
}

export function compareTestNumbers(): string[] {
    const files = git(['ls-tree', '-r', '--name-only', BASE, SCOPE]).split('\n').filter(file => file && !SKIPPED.has(file));
    const problems: string[] = [];
    for (const file of files) {
        if (!existsSync(join(root, file))) {
            problems.push(`${file}: missing (it existed at ${BASE})`);
            continue;
        }
        const before = counts(git(['show', `${BASE}:${file}`]));
        const after = counts(readFileSync(join(root, file), 'utf8'));
        const changes = [...before.keys()].sort()
            .map(literal => [literal, (after.get(literal) ?? 0) - (before.get(literal) ?? 0)] as const)
            .filter(([, delta]) => delta < 0)
            .map(([literal, delta]) => `${literal} ${delta}`);
        if (changes.length) problems.push(`${file}: ${changes.join(', ')}`);
    }
    if (!files.length) problems.push(`no files under ${SCOPE} at ${BASE}`);
    return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const problems = compareTestNumbers();
    if (problems.length) {
        console.error(`Numeric literals under ${SCOPE} were changed or removed since ${BASE}. New cases may add numbers, ` +
            `but every number the suites held at ${BASE} must stay, so a refactor cannot loosen an existing check:\n${problems.join('\n')}`);
        process.exit(1);
    }
    console.log(`every numeric literal held at ${BASE} under ${SCOPE} is still present (new cases may add numbers); ` +
        `the popup redesign rewrote and skips ${[...SUITES_REWRITTEN_FOR_POPUP_REDESIGN].join(', ')}; ` +
        `the Timeline panel replaced the magnified 20-tick rail and its two-line preview, whose numbers lived in ${[...SUITES_REWRITTEN_FOR_TIMELINE_PANEL].join(', ')}`);
}
