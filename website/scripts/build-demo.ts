import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundleStyle, bundleWithSite, runtimeEntry } from '../../scripts/build.ts';
import { SHARED_CSS } from '../../src/shared/sites.ts';

const repo = join(import.meta.dirname, '..', '..');
const out = join(repo, 'website', 'public', 'demo');

const globals = join(repo, 'src/content/globals.ts').replaceAll('\\', '/');
const script = await bundleWithSite(
    { contents: `import ${JSON.stringify(globals)};\n${runtimeEntry('website/demo/adapter.js').contents}` },
    "{ id:'demo', name:'Demo', matches:[], capabilities:['width','navigation','reading','userFullWidth'] }"
);
const style = bundleStyle(SHARED_CSS);
writeFileSync(join(out, 'roomy-demo.js'), script);
writeFileSync(join(out, 'roomy-demo.css'), style);
console.log(`demo bundle: ${script.length} bytes of script, ${style.length} bytes of style`);
