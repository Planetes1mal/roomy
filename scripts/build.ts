import { build as buildAsync, buildSync, type BuildOptions, type Plugin } from 'esbuild';
import { cpSync, mkdirSync, readdirSync, rmSync, watch, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITES, getBundleSources } from '../src/shared/sites.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const outDir = join(root, 'dist');

const STATIC_FILES = ['manifest.json', 'LICENSE', 'icons/icon16.png', 'icons/icon48.png', 'icons/icon128.png'];
const PAGES = ['popup', 'options'];

type Format = 'iife' | 'esm';
export type ScriptEntry = string[] | { contents: string };

const absolute = (file: string) => resolve(root, file).replaceAll('\\', '/');

function entry(files: string[], statement: (path: string) => string): string {
    return files.map(file => statement(absolute(file))).join('\n');
}

export function runtimeEntry(adapter: string, start = 'boot(adapter);'): { contents: string } {
    return {
        contents: `import adapter from ${JSON.stringify(absolute(adapter))};\n` +
            `import { boot } from ${JSON.stringify(absolute('src/content/runtime/boot.ts'))};\n${start}`
    };
}

function scriptOptions(files: ScriptEntry, format: Format): BuildOptions {
    const contents = Array.isArray(files) ? entry(files, path => `import ${JSON.stringify(path)};`) : files.contents;
    return {
        stdin: { contents, resolveDir: root, sourcefile: 'entry.js' },
        bundle: true,
        format,
        write: false,
        logLevel: 'warning'
    };
}

export function bundleScript(files: ScriptEntry, format: Format = 'iife'): string {
    return buildSync(scriptOptions(files, format)).outputFiles![0]!.text;
}

export async function bundleScriptWith(files: ScriptEntry, format: Format, overrides: Record<string, string>): Promise<string> {
    const replaced = new Map(Object.entries(overrides).map(([file, contents]) => [resolve(root, file), contents]));
    const plugin: Plugin = {
        name: 'override',
        setup(build) {
            build.onLoad({ filter: /\.[jt]s$/ }, args => {
                const contents = replaced.get(resolve(args.path));
                return contents === undefined ? undefined : { contents, loader: args.path.endsWith('.ts') ? 'ts' : 'js' };
            });
        }
    };
    const result = await buildAsync({ ...scriptOptions(files, format), plugins: [plugin] });
    return result.outputFiles![0]!.text;
}

export function bundleStyle(files: string[]): string {
    const result = buildSync({
        stdin: { contents: entry(files, path => `@import ${JSON.stringify(path)};`), resolveDir: root, sourcefile: 'entry.css', loader: 'css' },
        bundle: true,
        write: false,
        logLevel: 'warning'
    });
    return result.outputFiles[0]!.text;
}

function pageFiles(page: string): string[] {
    return readdirSync(join(root, 'src', page), { withFileTypes: true })
        .filter(entry => entry.isFile() && entry.name.endsWith('.html'))
        .map(entry => `${page}/${entry.name}`);
}

function localeFiles(): string[] {
    return readdirSync(join(root, '_locales'), { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => join('_locales', entry.name, 'messages.json'));
}

function fontFiles(): string[] {
    return readdirSync(join(root, 'fonts'), { withFileTypes: true, recursive: true })
        .filter(entry => entry.isFile())
        .map(entry => relative(root, join(entry.parentPath, entry.name)));
}

function emit(file: string, contents: string) {
    const target = join(outDir, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, contents);
}

function copy(from: string, to: string) {
    mkdirSync(dirname(join(outDir, to)), { recursive: true });
    cpSync(join(root, from), join(outDir, to));
}

export function build(): string[] {
    rmSync(outDir, { recursive: true, force: true });
    const files = [...STATIC_FILES, ...localeFiles(), ...fontFiles()];
    for (const file of files) copy(file, file);
    for (const page of PAGES) {
        for (const file of pageFiles(page)) {
            copy(join('src', file), file);
            files.push(file);
        }
        emit(`${page}/${page}.js`, bundleScript([`src/${page}/${page}.ts`], 'esm'));
        emit(`${page}/${page}.css`, bundleStyle(['src/ui/ui.css', `src/${page}/${page}.css`]));
        files.push(`${page}/${page}.js`, `${page}/${page}.css`);
    }
    emit('ui/theme.js', bundleScript(['src/ui/theme.ts']));
    files.push('ui/theme.js');
    for (const site of SITES) {
        const sources = getBundleSources(site.id)!;
        emit(`content/${site.id}.js`, bundleScript(sources.runtime === 'core' ? runtimeEntry(sources.adapter) : sources.js));
        emit(`content/${site.id}.css`, bundleStyle(sources.css));
        files.push(`content/${site.id}.js`, `content/${site.id}.css`);
    }
    emit('background.js', bundleScript(['src/background.ts']));
    files.push('background.js');
    return files.map(file => file.replaceAll('\\', '/')).sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const started = performance.now();
    const files = build();
    console.log(`Built ${files.length} files into dist/ in ${Math.round(performance.now() - started)} ms`);
    if (process.argv.includes('--watch')) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const rebuild = () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                try {
                    const count = build().length;
                    console.log(`${new Date().toLocaleTimeString()} rebuilt ${count} files`);
                } catch (error) {
                    console.error(`${new Date().toLocaleTimeString()} build failed: ${(error as Error).message}`);
                }
            }, 50);
        };
        for (const dir of ['src', '_locales', 'icons', 'fonts']) watch(join(root, dir), { recursive: true }, rebuild);
        watch(join(root, 'manifest.json'), rebuild);
        console.log('Watching src/, _locales/, icons/, fonts/ and manifest.json');
    }
}
