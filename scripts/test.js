import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const skipPackaging = process.argv.includes('--skip-packaging');
const tests = readdirSync(join(root, 'tests'))
    .filter(name => name.endsWith('.test.js') && (!skipPackaging || name !== 'release-package.test.js'))
    .sort();
const steps = [
    ['Building dist/', 'scripts/build.ts'],
    ...tests.map(test => [`Running ${test}`, `tests/${test}`])
];

for (const [label, file] of steps) {
    console.log(label);
    const result = spawnSync(process.execPath, [join(root, file)], { cwd: root, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status || 1);
}
