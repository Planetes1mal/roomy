const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { zip } = require('../scripts/package.ts');
const { API, SCOPE, createClient, main, manifestDiff, summarize, tokenFromKey } = require('../scripts/store.ts');

const item = { publisher: 'pub-1', item: 'item-1' };
const name = 'publishers/pub-1/items/item-1';
const env = { CWS_PUBLISHER_ID: 'pub-1', CWS_ITEM_ID: 'item-1', CWS_ACCESS_TOKEN: 'token-1' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'roomy-store-'));

function fakeFetch(replies) {
    const calls = [];
    const request = async (url, init) => {
        calls.push({ url, method: init.method, headers: init.headers, body: init.body });
        const reply = replies.shift();
        if (!reply) throw new Error(`unexpected request ${init.method} ${url}`);
        return typeof reply === 'function' ? reply(url, init) : reply;
    };
    return { request, calls };
}

const baseManifest = {
    manifest_version: 3, version: '4.0.0', minimum_chrome_version: '120',
    permissions: ['storage'], optional_permissions: [], host_permissions: ['https://gemini.google.com/*'],
    optional_host_permissions: ['https://claude.ai/*'], content_scripts: [{ matches: ['https://gemini.google.com/*'], js: ['a.js'] }]
};

function makeZip(file, manifest, locales = ['en', 'de']) {
    const entries = [{ name: 'manifest.json', data: Buffer.from(JSON.stringify(manifest)) }, { name: 'background.js', data: Buffer.from('x') }];
    for (const locale of locales) entries.push({ name: `_locales/${locale}/messages.json`, data: Buffer.from('{}') });
    const target = path.join(temp, file);
    fs.writeFileSync(target, zip(entries));
    return target;
}

function runCli(...args) {
    const result = spawnSync(process.execPath, [path.join(__dirname, '../scripts/store.ts'), ...args], { encoding: 'utf8' });
    assert.ifError(result.error);
    return result;
}

(async () => {
    {
        const { request, calls } = fakeFetch([json({
            itemId: 'item-1', lastAsyncUploadState: 'SUCCEEDED',
            publishedItemRevisionStatus: { state: 'PUBLISHED', distributionChannels: [{ crxVersion: '4.0.0', deployPercentage: 100 }] }
        })]);
        const status = await createClient(item, 'token-1', request).status();
        assert.deepStrictEqual([calls[0].method, calls[0].url, calls[0].headers.Authorization], ['GET', `${API}/v2/${name}:fetchStatus`, 'Bearer token-1']);
        assert.deepStrictEqual(summarize(status), {
            item: 'item-1', published: { state: 'PUBLISHED', versions: ['4.0.0@100%'] }, submitted: null,
            lastUpload: 'SUCCEEDED', takenDown: false, warned: false
        }, 'status reads the published version and its rollout');
    }
    {
        const { request, calls } = fakeFetch([json({ itemId: 'item-1', submittedItemRevisionStatus: { state: 'PENDING_REVIEW' } })]);
        await assert.rejects(createClient(item, 't', request).upload(new Uint8Array([1])), /pending review/,
            'an upload stops while an earlier submission waits for review');
        assert.strictEqual(calls.length, 1, 'nothing is uploaded while a review is pending');
    }
    {
        const { request, calls } = fakeFetch([
            json({ itemId: 'item-1' }),
            json({ name, uploadState: 'IN_PROGRESS' }),
            json({ itemId: 'item-1', lastAsyncUploadState: 'IN_PROGRESS' }),
            json({ itemId: 'item-1', lastAsyncUploadState: 'SUCCEEDED' })
        ]);
        const result = await createClient(item, 't', request, 0).upload(new Uint8Array([80, 75]));
        assert.strictEqual(result.uploadState, 'SUCCEEDED', 'an upload in progress is polled until it succeeds');
        assert.deepStrictEqual([calls[1].method, calls[1].url, calls[1].headers['Content-Type']],
            ['POST', `${API}/upload/v2/${name}:upload`, 'application/zip'], 'the package goes to the media upload endpoint');
        assert.strictEqual(calls.length, 4);
    }
    {
        const { request } = fakeFetch([json({ itemId: 'item-1' }), json({ name, uploadState: 'FAILED' })]);
        await assert.rejects(createClient(item, 't', request, 0).upload(new Uint8Array([1])), /FAILED/, 'a failed upload is an error');
    }
    {
        const { request, calls } = fakeFetch([json({ itemId: 'item-1' }), json({ uploadState: 'IN_PROGRESS' }), json({ lastAsyncUploadState: 'IN_PROGRESS' }), json({ lastAsyncUploadState: 'IN_PROGRESS' })]);
        await assert.rejects(createClient(item, 't', request, 0, 2).upload(new Uint8Array([1])), /IN_PROGRESS/, 'polling stops after the limit');
        assert.strictEqual(calls.length, 4);
    }
    {
        const { request, calls } = fakeFetch([json({ state: 'PENDING_REVIEW' }), json({ state: 'STAGED' })]);
        const client = createClient(item, 't', request);
        await client.publish({ staged: false, blockOnWarnings: true });
        await client.publish({ staged: true, blockOnWarnings: false });
        assert.deepStrictEqual(calls.map(call => [call.url, JSON.parse(call.body)]), [
            [`${API}/v2/${name}:publish`, { publishType: 'DEFAULT_PUBLISH', blockOnWarnings: true }],
            [`${API}/v2/${name}:publish`, { publishType: 'STAGED_PUBLISH', blockOnWarnings: false }]
        ], 'publish chooses immediate or staged publishing and passes the warning switch');
    }
    {
        const { request, calls } = fakeFetch([json({})]);
        await createClient(item, 't', request).cancel();
        assert.deepStrictEqual([calls[0].method, calls[0].url], ['POST', `${API}/v2/${name}:cancelSubmission`], 'cancel posts to cancelSubmission');
    }
    {
        const { request } = fakeFetch([json({ error: { code: 403, message: 'The caller does not have permission' } }, 403)]);
        await assert.rejects(createClient(item, 't', request).cancel(), /403: The caller does not have permission/,
            'API errors keep the status and the message from Google');
    }
    {
        const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
        const keyJson = JSON.stringify({
            client_email: 'publisher@project.iam.gserviceaccount.com', token_uri: 'https://oauth2.example/token',
            private_key: privateKey.export({ type: 'pkcs8', format: 'pem' })
        });
        const { request, calls } = fakeFetch([json({ access_token: 'issued-token' })]);
        const token = await tokenFromKey(keyJson, request, Date.UTC(2026, 11, 7));
        const form = new URLSearchParams(calls[0].body);
        const [header, claims, signature] = form.get('assertion').split('.');
        const read = part => JSON.parse(Buffer.from(part, 'base64url').toString());
        assert.strictEqual(token, 'issued-token');
        assert.strictEqual(form.get('grant_type'), 'urn:ietf:params:oauth:grant-type:jwt-bearer');
        assert.deepStrictEqual(read(header), { alg: 'RS256', typ: 'JWT' });
        const { iat, exp, ...rest } = read(claims);
        assert.deepStrictEqual([rest, exp - iat], [{ iss: 'publisher@project.iam.gserviceaccount.com', scope: SCOPE, aud: 'https://oauth2.example/token' }, 3600]);
        assert.ok(crypto.verify('RSA-SHA256', Buffer.from(`${header}.${claims}`), publicKey, Buffer.from(signature, 'base64url')),
            'the service account key signs the token request');

        const keyFile = path.join(temp, 'key.json');
        fs.writeFileSync(keyFile, keyJson);
        for (const credentials of [{ CWS_SERVICE_ACCOUNT_KEY: keyJson }, { CWS_KEY_FILE: keyFile }]) {
            const fake = fakeFetch([json({ access_token: 'issued-token' }), json({ itemId: 'item-1' })]);
            await main(['status'], { CWS_PUBLISHER_ID: 'pub-1', CWS_ITEM_ID: 'item-1', ...credentials }, fake.request);
            assert.strictEqual(fake.calls[1].headers.Authorization, 'Bearer issued-token', 'the issued token authorizes the call');
        }

        const page = new Response('<html>Bad Gateway</html>', { status: 502 });
        await assert.rejects(tokenFromKey(keyJson, fakeFetch([page]).request), /The token exchange failed with 502/, 'an error page keeps the status');

        const secret = 'TOPSECRETKEYMATERIAL';
        for (const broken of [`{"client_email": "${secret}", `, JSON.stringify({ client_email: 'a@b', private_key: secret })]) {
            await assert.rejects(tokenFromKey(broken, fakeFetch([]).request), error => {
                assert.ok(!error.message.includes(secret), 'an error never echoes the key');
                return true;
            });
        }
    }
    {
        await assert.rejects(main(['status'], { CWS_PUBLISHER_ID: 'pub-1', CWS_ITEM_ID: 'item-1' }, fakeFetch([]).request), /CWS_ACCESS_TOKEN, CWS_SERVICE_ACCOUNT_KEY or CWS_KEY_FILE/);
        await assert.rejects(main(['status'], { CWS_ACCESS_TOKEN: 'x' }, fakeFetch([]).request), /CWS_PUBLISHER_ID and CWS_ITEM_ID/);
    }
    {
        const file = makeZip('upload.zip', baseManifest);
        const bytes = fs.readFileSync(file);
        const receiptFile = path.join(temp, 'receipt.json');
        const ok = fakeFetch([json({ itemId: 'item-1' }), json({ name, uploadState: 'SUCCEEDED', crxVersion: '4.0.0' })]);
        const { result, code } = await main(['upload', file, '--expect', '4.0.0', '--receipt', receiptFile], env, ok.request);
        assert.strictEqual(code, 0);
        const receipt = JSON.parse(fs.readFileSync(receiptFile, 'utf8'));
        const { time, ...stable } = receipt;
        assert.deepStrictEqual(stable, {
            itemId: 'item-1', version: '4.0.0', zip: 'upload.zip', zipSha256: crypto.createHash('sha256').update(bytes).digest('hex'),
            crxVersion: '4.0.0', uploadState: 'SUCCEEDED'
        }, 'the receipt names the item, version, file, digest and result');
        assert.ok(!Number.isNaN(Date.parse(time)) && new Date(time).toISOString() === time, 'the receipt time is an ISO time');
        assert.deepStrictEqual(result, receipt);

        fs.rmSync(receiptFile);
        const wrong = fakeFetch([json({ itemId: 'item-1' }), json({ name, uploadState: 'SUCCEEDED', crxVersion: '4.0.1' })]);
        await assert.rejects(main(['upload', file, '--expect', '4.0.0', '--receipt', receiptFile], env, wrong.request), /read version 4\.0\.1 from the upload, expected 4\.0\.0/,
            'an upload whose version differs from --expect fails');
        assert.ok(!fs.existsSync(receiptFile), 'a failed upload leaves no receipt');
        await assert.rejects(main(['upload', file], env, fakeFetch([]).request), /--expect/, 'upload needs --expect');
        await assert.rejects(main(['upload', file, '--expect', '4.0.1'], env, fakeFetch([]).request), /The ZIP has version 4\.0\.0, expected 4\.0\.1/,
            'a ZIP with another version is never uploaded');
        const polled = fakeFetch([json({ itemId: 'item-1' }), json({ uploadState: 'IN_PROGRESS' }), json({ lastAsyncUploadState: 'SUCCEEDED' })]);
        await main(['upload', file, '--expect', '4.0.0', '--receipt', receiptFile], env, polled.request, 0);
        const { crxVersion, uploadState } = JSON.parse(fs.readFileSync(receiptFile, 'utf8'));
        assert.deepStrictEqual([crxVersion, uploadState], ['4.0.0', 'SUCCEEDED'], 'an upload that the store finishes later takes its version from the ZIP');
    }
    {
        const receiptFile = path.join(temp, 'publish.json');
        const fake = fakeFetch([json({ state: 'PENDING_REVIEW' })]);
        await main(['publish', '--staged', '--receipt', receiptFile], env, fake.request);
        assert.deepStrictEqual(JSON.parse(fake.calls[0].body), { publishType: 'STAGED_PUBLISH', blockOnWarnings: false });
        assert.strictEqual(JSON.parse(fs.readFileSync(receiptFile, 'utf8')).state, 'PENDING_REVIEW');
        const blocking = fakeFetch([json({ state: 'PENDING_REVIEW' })]);
        await main(['publish', '--block-on-warnings'], env, blocking.request);
        assert.deepStrictEqual(JSON.parse(blocking.calls[0].body), { publishType: 'DEFAULT_PUBLISH', blockOnWarnings: true });
    }
    {
        const old = makeZip('old.zip', baseManifest);
        const same = makeZip('same.zip', { ...baseManifest, version: '4.0.1' });
        let result = runCli('manifest-diff', old, same);
        assert.strictEqual(result.status, 0, result.stderr);
        assert.deepStrictEqual(JSON.parse(result.stdout), { oldVersion: '4.0.0', newVersion: '4.0.1', differences: [], reviewRelevant: false },
            'a version-only change is not review relevant');

        const permission = makeZip('permission.zip', { ...baseManifest, version: '4.0.1', permissions: ['storage', 'tabs'] });
        result = runCli('manifest-diff', old, permission);
        assert.strictEqual(result.status, 3, result.stderr);
        assert.deepStrictEqual(JSON.parse(result.stdout).differences, [{ field: 'permissions', added: ['tabs'], removed: [] }]);

        const host = makeZip('host.zip', { ...baseManifest, version: '4.0.1', host_permissions: ['https://gemini.google.com/*', 'https://example.com/*'] });
        assert.deepStrictEqual(manifestDiff(fs.readFileSync(old), fs.readFileSync(host)).differences, [{ field: 'host_permissions', added: ['https://example.com/*'], removed: [] }]);

        const script = makeZip('script.zip', { ...baseManifest, version: '4.0.1', content_scripts: [{ matches: ['https://x.example/*'], js: ['a.js'] }] });
        assert.deepStrictEqual(manifestDiff(fs.readFileSync(old), fs.readFileSync(script)).differences,
            [{ field: 'content_scripts.matches', added: ['https://x.example/*'], removed: ['https://gemini.google.com/*'] }]);

        const minimum = makeZip('minimum.zip', { ...baseManifest, version: '4.0.1', minimum_chrome_version: '130' });
        assert.deepStrictEqual(manifestDiff(fs.readFileSync(old), fs.readFileSync(minimum)).differences,
            [{ field: 'minimum_chrome_version', old: '120', new: '130' }]);

        const locale = makeZip('locale.zip', { ...baseManifest, version: '4.0.1' }, ['en']);
        assert.deepStrictEqual(manifestDiff(fs.readFileSync(old), fs.readFileSync(locale)).differences, [{ field: '_locales', added: [], removed: ['de'] }]);

        const stale = makeZip('stale.zip', { ...baseManifest, version: '4.0.0' });
        result = runCli('manifest-diff', old, stale);
        assert.strictEqual(result.status, 1);
        assert.match(result.stderr, /Version 4\.0\.0 is not greater than 4\.0\.0/, 'the same version is an error');
        const older = makeZip('older.zip', { ...baseManifest, version: '3.9.9' });
        assert.throws(() => manifestDiff(fs.readFileSync(old), fs.readFileSync(older)), /3\.9\.9 is not greater than 4\.0\.0/);
        const ten = makeZip('ten.zip', { ...baseManifest, version: '4.0.10' });
        const nine = makeZip('nine.zip', { ...baseManifest, version: '4.0.9' });
        assert.doesNotThrow(() => manifestDiff(fs.readFileSync(nine), fs.readFileSync(ten)), 'versions compare by number, not by text');
    }
    console.log('Store tests passed.');
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
}).finally(() => fs.rmSync(temp, { recursive: true, force: true }));
