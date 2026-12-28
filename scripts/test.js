import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({ options: {
    quick: { type: 'boolean' }, extension: { type: 'boolean' }, 'skip-packaging': { type: 'boolean' }
} });
if (values.quick && values.extension) throw new Error('Choose either --quick or --extension, or omit both to run all tests.');
const quick = ['repository-files.test.js', 'release-metadata.test.js', 'wording.test.js'];
const tests = readdirSync(join(root, 'tests'))
    .filter(name => name.endsWith('.test.js') && !quick.includes(name) && (!values['skip-packaging'] || name !== 'release-package.test.js'))
    .sort();

async function run(label, file) {
    const { error, output } = await new Promise(resolve => execFile(process.execPath, [join(root, file)], { cwd: root, maxBuffer: 64 * 1024 * 1024 },
        (error, stdout, stderr) => resolve({ error, output: stdout + stderr })));
    console.log(`${label}\n${output.trimEnd()}`);
    if (error) process.exitCode = 1;
}
const runTests = names => Promise.all(names.map(name => run(`Running ${name}`, `tests/${name}`)));

if (!values.extension) await Promise.all([run('Checking release metadata', 'scripts/check-release.ts'), runTests(quick)]);
if (!values.quick && !process.exitCode) await run('Building dist/', 'scripts/build.ts');
if (!values.quick && !process.exitCode) await runTests(tests);
