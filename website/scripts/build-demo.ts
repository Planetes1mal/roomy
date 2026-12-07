import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleScriptWith, bundleStyle, runtimeEntry } from '../../scripts/build.ts';
import { CORE_CSS } from '../../src/shared/sites.ts';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(repo, 'website', 'public', 'demo');
const demoSite = "{ id:'demo', name:'Demo', matches:[], capabilities:['width','navigation','reading','userFullWidth'], tasks:[] },";
const sites = readFileSync(join(repo, 'src/shared/sites.ts'), 'utf8');
if (!sites.includes('export const SITES: Site[] = [')) throw new Error('src/shared/sites.ts no longer declares SITES the way the demo build expects');

const globals = join(repo, 'src/content/globals.ts').replaceAll('\\', '/');
const script = await bundleScriptWith(
    { contents: `import ${JSON.stringify(globals)};\n${runtimeEntry('website/demo/adapter.js').contents}` },
    'iife',
    { 'src/shared/sites.ts': sites.replace('export const SITES: Site[] = [', `export const SITES: Site[] = [${demoSite}`) }
);
const style = bundleStyle(['src/content/timeline.css', ...CORE_CSS]);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'roomy-demo.js'), script);
writeFileSync(join(out, 'roomy-demo.css'), style);
console.log(`demo bundle: ${script.length} bytes of script, ${style.length} bytes of style`);
