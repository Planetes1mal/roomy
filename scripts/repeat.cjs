const { spawnSync } = require('child_process');
const names = ['package-load', 'gemini-composer', 'message-width', 'chatgpt-reading', 'reading-scroll', 'navigation-surfaces', 'timeline', 'takeover', 'sites', 'runtime-lifecycle', 'popup-sites', 'popup-language', 'appearance'];
const dist = new Set(['package-load', 'gemini-composer', 'popup-sites', 'popup-language', 'appearance']);
for (let run = 1; run <= Number(process.argv[2]); run++) for (const name of names) {
    const start = Date.now();
    const r = spawnSync(process.execPath, [`tests/e2e/${name}.js`, ...dist.has(name) ? ['dist'] : []], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const out = r.stdout + r.stderr;
    const why = r.status ? (out.match(/^FAIL .*(\n .*)?/gm) || [out.match(/(AssertionError|Error|Timeout)[^\n]*/)?.[0] || 'exit ' + r.status]).join(' // ').replace(/\s+/g, ' ').slice(0, 400) : '';
    console.log(`RESULT ${process.platform} ${process.env.PART}.${run} ${name} ${r.status ? 'FAIL' : 'ok'} ${Date.now() - start} ${why}`);
}
