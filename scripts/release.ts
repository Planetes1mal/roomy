import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { BADGE, CHANGELOGS, FIRST_HEADING, LATEST, READMES, checkRelease, readText, repoRoot } from './check-release.ts';

const PART = '(?:0|[1-9][0-9]{0,4})';
const NAME = new RegExp(`^(${PART}\\.${PART}\\.${PART})(?:-(?:alpha|beta|rc)\\.[1-9][0-9]*)?$`);

function today(): string {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-');
}

export function release(name: string, date: string, root = repoRoot): Record<string, string> {
    const version = NAME.exec(name)?.[1];
    if (!version || version === '0.0.0') throw new Error(`'${name}' must be x.y.z or x.y.z-alpha.N, -beta.N or -rc.N.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`--date '${date}' must be YYYY-MM-DD.`);
    const files: Record<string, string> = {};

    const manifest = JSON.parse(readText(root, 'manifest.json')) as Record<string, unknown>;
    const fields = Object.entries(manifest).filter(([key]) => key !== 'version_name')
        .flatMap(([key, value]) => key !== 'version' ? [[key, value]] : [['version', version], ...(name === version ? [] : [['version_name', name]])]);
    files['manifest.json'] = `${JSON.stringify(Object.fromEntries(fields), null, 4)}\n`;

    for (const [file, unreleased] of CHANGELOGS) {
        const text = readText(root, file);
        const top = FIRST_HEADING.exec(text)?.[1];
        if (top !== unreleased && !top?.startsWith(`${name} (`)) throw new Error(`${file}: the first section is "${top}", expected "${unreleased}" or "${name} (...)".`);
        files[file] = text.replace(FIRST_HEADING, `## ${name} (${date})`);
    }

    if (name === version) {
        for (const file of READMES) {
            const text = readText(root, file);
            const repo = BADGE.exec(text)?.[3];
            if (!repo || !LATEST.test(text)) throw new Error(`${file}: no release badge or latest-release sentence to update.`);
            files[file] = text
                .replace(BADGE, `[![GitHub Release ${name}](https://img.shields.io/badge/release-v${name}-blue)](https://github.com/${repo}/releases/tag/v${name})`)
                .replace(LATEST, `$1 ${name}`);
        }
    }

    for (const [file, text] of Object.entries(files)) writeFileSync(join(root, file), text);
    return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { date: { type: 'string' }, root: { type: 'string' } } });
    const [name] = positionals;
    if (!name || positionals.length > 1) throw new Error('Usage: npm run release -- <version> [--date YYYY-MM-DD]');
    const root = resolve(values.root ?? repoRoot);
    const files = release(name, values.date ?? today(), root);
    console.log(`Updated ${Object.keys(files).join(', ')}`);
    const { problems } = checkRelease(root);
    if (problems.length) {
        console.log(`check:release found ${problems.length} problem(s)\n- ${problems.join('\n- ')}`);
        process.exitCode = 1;
    }
}
