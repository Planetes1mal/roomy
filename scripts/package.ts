import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { crc32, deflateRawSync } from 'node:zlib';
import { build, outDir } from './build.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED = ['manifest.json', 'LICENSE', 'background.js', 'content/gemini.js', 'content/gemini.css', 'popup/popup.html', 'popup/popup.js',
    'options/options.html', 'options/options.js', '_locales/en/messages.json', 'icons/icon16.png', 'icons/icon48.png', 'icons/icon128.png'];

export interface Release {
    version: string;
    manifestVersion: string;
    prerelease: boolean;
    notes: string;
}

export function readRelease(tag?: string): Release {
    const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')) as { version: unknown; version_name?: unknown };
    const { version } = manifest;
    const part = '(0|[1-9][0-9]{0,4})';
    if (typeof version !== 'string' || !new RegExp(`^${part}\\.${part}\\.${part}$`).test(version) || version === '0.0.0'
        || version.split('.').some(number => Number(number) > 65535)) {
        throw new Error('manifest.version must be a nonzero x.y.z Chrome version without leading zeros, each part at most 65535.');
    }
    const name = manifest.version_name ?? version;
    const escaped = version.replaceAll('.', '\\.');
    if (typeof name !== 'string' || (name !== version && !new RegExp(`^${escaped}-(alpha|beta|rc)\\.[1-9][0-9]*$`).test(name))) {
        throw new Error('version_name must match version or append -alpha.N, -beta.N, or -rc.N (N >= 1).');
    }
    if (tag && tag !== `v${name}`) throw new Error(`Tag '${tag}' does not match release version 'v${name}'.`);
    const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8').replaceAll('\r\n', '\n');
    const heading = new RegExp(`^## ${name.replaceAll('.', '\\.')} \\(\\d{4}-\\d{2}-\\d{2}\\)\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'gm');
    const sections = [...changelog.matchAll(heading)];
    const notes = sections[0]?.[1]?.trim();
    if (sections.length !== 1 || !notes) throw new Error(`Expected exactly one nonempty dated CHANGELOG section for ${name}.`);
    return { version: name, manifestVersion: version, prerelease: name !== version, notes };
}

function listFiles(dir: string): string[] {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => relative(dir, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
        .sort();
}

const DOS_DATE = (1 << 5) | 1;

export function zip(entries: { name: string; data: Buffer }[]): Buffer {
    const locals: Buffer[] = [];
    const centrals: Buffer[] = [];
    let offset = 0;
    for (const { name, data } of entries) {
        const nameBytes = Buffer.from(name, 'utf8');
        const compressed = deflateRawSync(data, { level: 9 });
        const checksum = crc32(data);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(0x0800, 6);
        local.writeUInt16LE(8, 8);
        local.writeUInt16LE(0, 10);
        local.writeUInt16LE(DOS_DATE, 12);
        local.writeUInt32LE(checksum, 14);
        local.writeUInt32LE(compressed.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(nameBytes.length, 26);
        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(8, 10);
        central.writeUInt16LE(0, 12);
        central.writeUInt16LE(DOS_DATE, 14);
        central.writeUInt32LE(checksum, 16);
        central.writeUInt32LE(compressed.length, 20);
        central.writeUInt32LE(data.length, 24);
        central.writeUInt16LE(nameBytes.length, 28);
        central.writeUInt32LE(offset, 42);
        locals.push(local, nameBytes, compressed);
        centrals.push(central, nameBytes);
        offset += local.length + nameBytes.length + compressed.length;
    }
    const directory = Buffer.concat(centrals);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(entries.length, 8);
    end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(directory.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, directory, end]);
}

export function packageExtension(options: { out?: string; tag?: string; notes?: string; fromDist?: boolean } = {}) {
    const release = readRelease(options.tag);
    if (!options.fromDist) build();
    if (!readFileSync(join(outDir, 'manifest.json')).equals(readFileSync(join(root, 'manifest.json')))) {
        throw new Error('The tested manifest.json does not match the release checkout.');
    }
    const files = listFiles(outDir);
    const missing = REQUIRED.filter(file => !files.includes(file));
    if (missing.length) throw new Error(`Missing package files: ${missing.join(', ')}`);
    const outputDir = resolve(options.out ?? root);
    mkdirSync(outputDir, { recursive: true });
    const archivePath = join(outputDir, `roomy-${release.version}.zip`);
    const temporary = `${archivePath}.${process.pid}.tmp`;
    try {
        writeFileSync(temporary, zip(files.map(name => ({ name, data: readFileSync(join(outDir, name)) }))));
        if (options.notes) writeFileSync(resolve(options.notes), release.notes);
        renameSync(temporary, archivePath);
    } finally {
        rmSync(temporary, { force: true });
    }
    return { version: release.version, manifestVersion: release.manifestVersion, prerelease: release.prerelease, archivePath, files };
}

if (import.meta.main) {
    const { values } = parseArgs({ options: {
        out: { type: 'string' }, tag: { type: 'string' }, notes: { type: 'string' }, 'from-dist': { type: 'boolean' }
    } });
    const { files, ...result } = packageExtension({
        fromDist: values['from-dist'] ?? false,
        ...(values.out ? { out: values.out } : {}),
        ...(values.tag ? { tag: values.tag } : {}),
        ...(values.notes ? { notes: values.notes } : {})
    });
    console.log(JSON.stringify({ ...result, fileCount: files.length }));
}
