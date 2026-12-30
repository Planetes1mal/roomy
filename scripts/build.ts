import { build as buildAsync, buildSync, type BuildOptions } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, watch, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { SHARED_CSS, SITES } from '../src/shared/sites.ts';

const root = join(import.meta.dirname, '..');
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

export async function bundleWithSite(files: ScriptEntry, site: string): Promise<string> {
    const registry = readFileSync(join(root, 'src/shared/sites.ts'), 'utf8');
    const start = 'export const SITES: Site[] = [';
    if (!registry.includes(start)) throw new Error(`src/shared/sites.ts no longer contains: ${start}`);
    const contents = registry.replace(start, `${start}${site},`);
    const result = await buildAsync({ ...scriptOptions(files, 'iife'), plugins: [{
        name: 'site',
        setup: build => build.onLoad({ filter: /[\\/]src[\\/]shared[\\/]sites\.ts$/ }, () => ({ contents, loader: 'ts' }))
    }] });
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

function localeFiles(): string[] {
    return readdirSync(join(root, '_locales'), { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => join('_locales', entry.name, 'messages.json'));
}

function fontFiles(): string[] {
    return readdirSync(join(root, 'fonts'), { withFileTypes: true, recursive: true })
        .filter(entry => entry.isFile() && /\.(css|woff2|txt)$/.test(entry.name))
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

export function build() {
    rmSync(outDir, { recursive: true, force: true });
    for (const file of [...STATIC_FILES, ...localeFiles(), ...fontFiles()]) copy(file, file);
    for (const page of PAGES) {
        copy(`src/${page}/${page}.html`, `${page}/${page}.html`);
        emit(`${page}/${page}.js`, bundleScript([`src/${page}/${page}.ts`], 'esm'));
        emit(`${page}/${page}.css`, bundleStyle(['src/ui/tokens.css', 'src/ui/page.css', 'src/ui/ui.css', `src/${page}/${page}.css`]));
    }
    emit('ui/theme.js', bundleScript(['src/ui/theme.ts']));
    for (const site of SITES) {
        emit(`content/${site.id}.js`, bundleScript(runtimeEntry(site.adapter.ts)));
        emit(`content/${site.id}.css`, bundleStyle(site.adapter.css ? [...SHARED_CSS, site.adapter.css] : SHARED_CSS));
    }
    emit('background.js', bundleScript(['src/background.ts']));
}

if (import.meta.main) {
    const started = performance.now();
    build();
    console.log(`Built dist/ in ${Math.round(performance.now() - started)} ms`);
    if (process.argv.includes('--watch')) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const rebuild = () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                try {
                    build();
                    console.log(`${new Date().toLocaleTimeString()} rebuilt dist/`);
                } catch (error) {
                    console.error(`${new Date().toLocaleTimeString()} build failed: ${(error as Error).message}`);
                }
            }, 50);
        };
        for (const dir of ['src', '_locales', 'icons', 'fonts']) watch(join(root, dir), { recursive: true }, rebuild);
        watch(root, (_, file) => { if (file === 'manifest.json') rebuild(); });
        console.log('Watching src/, _locales/, icons/, fonts/ and manifest.json');
    }
}
