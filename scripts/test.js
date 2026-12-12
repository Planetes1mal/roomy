import { spawnSync } from 'node:child_process';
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
const runTest = name => [`Running ${name}`, `tests/${name}`];
const steps = [
    ...values.extension ? [] : [['Checking release metadata', 'scripts/check-release.ts'], ...quick.map(runTest)],
    ...values.quick ? [] : [['Building dist/', 'scripts/build.ts'], ...tests.map(runTest)]
];

for (const [label, file] of steps) {
    console.log(label);
    const result = spawnSync(process.execPath, [join(root, file)], { cwd: root, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status || 1);
}
