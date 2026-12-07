import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITES } from '../src/shared/sites.ts';

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
export const READMES = ['README.md', 'README.zh-CN.md', 'docs/i18n/README.zh-TW.md'];
export const CHANGELOGS: [file: string, unreleased: string][] = [
    ['CHANGELOG.md', 'Unreleased'],
    ['docs/i18n/CHANGELOG.zh-CN.md', '未发布'],
    ['docs/i18n/CHANGELOG.zh-TW.md', '未發布']
];
export const BADGE = /\[!\[GitHub Release ([^\]]+)\]\(https:\/\/img\.shields\.io\/badge\/release-v([^)]+)-blue\)\]\(https:\/\/github\.com\/([^)]+)\/releases\/tag\/v([^)]+)\)/;
export const LATEST = /(latest GitHub release is|GitHub 上的最新版本是) (\d+\.\d+\.\d+)/;
export const FIRST_HEADING = /^## (.+)$/m;

interface Manifest {
    version: string;
    version_name?: string;
    host_permissions: string[];
    optional_host_permissions: string[];
}

export function readText(root: string, file: string): string {
    return readFileSync(join(root, file), 'utf8').replaceAll('\r\n', '\n');
}

export function checkRelease(root = repoRoot): { name: string; problems: string[] } {
    const problems: string[] = [];
    const expect = (ok: unknown, message: string) => { if (!ok) problems.push(message); };
    const manifest = JSON.parse(readText(root, 'manifest.json')) as Manifest;
    const name = manifest.version_name ?? manifest.version;

    for (const file of READMES) {
        const text = readText(root, file);
        if (name === manifest.version) {
            const badge = BADGE.exec(text);
            const found = badge ? [badge[1], badge[2], badge[4]] : [];
            expect(found.length && found.every(value => value === name), `${file}: the release badge must say ${name} (found ${found.join(', ') || 'no badge'})`);
            const latest = LATEST.exec(text)?.[2];
            expect(latest === name, `${file}: the latest-release sentence must say ${name} (found ${latest ?? 'none'})`);
        }
        for (const site of SITES) expect(new RegExp(`^\\| \\[${site.name}\\]\\(`, 'm').test(text), `${file}: the site table has no row for ${site.name}`);
    }

    const dated = new RegExp(`^${name.replaceAll('.', '\\.')} \\(\\d{4}-\\d{2}-\\d{2}\\)$`);
    const tops = CHANGELOGS.map(([file, unreleased]) => {
        const heading = FIRST_HEADING.exec(readText(root, file))?.[1] ?? '';
        return { file, top: heading === unreleased ? 'Unreleased' : heading };
    });
    for (const { file, top } of tops) {
        expect(top === 'Unreleased' || dated.test(top), `${file}: the first section must be the unreleased one or "${name} (YYYY-MM-DD)", found "${top}"`);
        expect(top === tops[0]?.top, `${file}: the first section "${top}" differs from CHANGELOG.md "${tops[0]?.top}"`);
    }

    const checks = [...readText(root, 'docs/sites.md').matchAll(/^Latest live check: (\d{4}-\d{2}-\d{2})\.$/gm)].map(match => match[1] ?? '');
    expect(checks.length === SITES.length, `docs/sites.md: ${checks.length} "Latest live check" lines for ${SITES.length} sites`);
    if (tops[0]?.top !== 'Unreleased') {
        const previous = [...readText(root, 'CHANGELOG.md').matchAll(/^## \S+ \((\d{4}-\d{2}-\d{2})\)$/gm)][1]?.[1];
        for (const date of checks) expect(!previous || date >= previous, `docs/sites.md: a site was last checked live on ${date}, before the previous release (${previous})`);
    }

    const hosts = [...manifest.host_permissions, ...manifest.optional_host_permissions].sort();
    const registryHosts = SITES.flatMap(site => site.matches).sort();
    expect(hosts.join(' ') === registryHosts.join(' '), `manifest.json hosts ${hosts.join(' ')} differ from the registry ${registryHosts.join(' ')}`);

    const parts = readText(root, 'docs/PRIVACY.md').split(/^## /m).slice(1);
    for (const heading of ['English', '简体中文', '繁體中文']) {
        const part = parts.find(text => text.startsWith(`${heading}\n`));
        expect(part, `docs/PRIVACY.md: no "## ${heading}" section`);
        if (!part) continue;
        for (const host of registryHosts) expect(part.includes(`\`${host}\``), `docs/PRIVACY.md ${heading}: ${host} is not listed`);
        for (const site of SITES) expect(part.includes(site.name), `docs/PRIVACY.md ${heading}: ${site.name} is not named`);
    }

    const template = readText(root, '.github/ISSUE_TEMPLATE/bug-report.yml');
    for (const site of SITES) expect(template.includes(`        - ${site.name}\n`), `.github/ISSUE_TEMPLATE/bug-report.yml: no ${site.name} option`);
    const union = /export type SiteId = ([^;]+);/.exec(readText(root, 'website/src/popup/model.ts'))?.[1];
    expect(union, 'website/src/popup/model.ts: no SiteId type found');
    if (union) {
        const typed = [...union.matchAll(/'([^']+)'/g)].map(match => match[1] ?? '');
        const ids = SITES.map(site => site.id);
        const missing = ids.filter(id => !typed.includes(id));
        const extra = typed.filter(id => !ids.includes(id));
        expect(!missing.length && !extra.length, `website/src/popup/model.ts: the SiteId type differs from the registry (missing ${missing.join(', ') || 'none'}; extra ${extra.join(', ') || 'none'})`);
    }
    return { name, problems };
}

if (import.meta.main) {
    const { name, problems } = checkRelease(resolve(process.argv[2] ?? repoRoot));
    if (problems.length) {
        console.log(`FAIL: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`);
        process.exitCode = 1;
    } else {
        console.log(`PASS: version ${name} and ${SITES.length} sites agree across manifest.json, ${READMES.length} READMEs, ${CHANGELOGS.length} changelogs, docs/PRIVACY.md, docs/sites.md and the issue template`);
    }
}
