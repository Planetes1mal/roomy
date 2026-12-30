import { createHash, createSign } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { crc32, inflateRawSync } from 'node:zlib';

export const API = 'https://chromewebstore.googleapis.com';
export const SCOPE = 'https://www.googleapis.com/auth/chromewebstore';
export const REVIEW_CHANGED = 3;

export type ItemState = 'ITEM_STATE_UNSPECIFIED' | 'PENDING_REVIEW' | 'STAGED' | 'PUBLISHED' | 'PUBLISHED_TO_TESTERS' | 'REJECTED' | 'CANCELLED';
export type UploadState = 'UPLOAD_STATE_UNSPECIFIED' | 'SUCCEEDED' | 'IN_PROGRESS' | 'FAILED' | 'NOT_FOUND';
export type Revision = {
    readonly state: ItemState;
    readonly distributionChannels?: readonly { readonly deployPercentage?: number; readonly crxVersion?: string }[];
};
export type Status = {
    readonly itemId: string;
    readonly publishedItemRevisionStatus?: Revision;
    readonly submittedItemRevisionStatus?: Revision;
    readonly lastAsyncUploadState?: UploadState;
    readonly takenDown?: boolean;
    readonly warned?: boolean;
};
export type Upload = { readonly uploadState: UploadState; readonly crxVersion?: string };
export type Published = { readonly state: ItemState; readonly warningInfo?: { readonly warnings?: readonly { readonly reason: string; readonly description: string }[] } };
export type Item = { readonly publisher: string; readonly item: string };
export type Fetch = (url: string, init: RequestInit) => Promise<Response>;
export type PublishOptions = { readonly staged: boolean; readonly blockOnWarnings: boolean };

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function createClient(item: Item, token: string, request: Fetch = fetch, pollMs = 3000, pollLimit = 40) {
    const name = `publishers/${item.publisher}/items/${item.item}`;
    async function call<T>(method: string, url: string, body?: BodyInit, type?: string): Promise<T> {
        const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
        if (type) headers['Content-Type'] = type;
        const response = await request(url, body === undefined ? { method, headers } : { method, headers, body });
        const text = await response.text();
        if (!response.ok) {
            let message = text.slice(0, 300);
            try {
                message = JSON.parse(text).error?.message ?? message;
            } catch {}
            throw new Error(`${method} ${url.replace(API, '')} failed with ${response.status}: ${message}`);
        }
        return (text ? JSON.parse(text) : {}) as T;
    }
    const client = {
        status: () => call<Status>('GET', `${API}/v2/${name}:fetchStatus`),
        async upload(zip: Uint8Array): Promise<Upload> {
            const current = await client.status();
            if (current.submittedItemRevisionStatus?.state === 'PENDING_REVIEW') {
                throw new Error('A submission is pending review. Cancel it first with `cancel`, or wait for the review to end.');
            }
            let result = await call<Upload>('POST', `${API}/upload/v2/${name}:upload`, zip as BodyInit, 'application/zip');
            for (let round = 0; result.uploadState === 'IN_PROGRESS' && round < pollLimit; round++) {
                await sleep(pollMs);
                const state = (await client.status()).lastAsyncUploadState ?? 'UPLOAD_STATE_UNSPECIFIED';
                result = { ...result, uploadState: state };
            }
            if (result.uploadState !== 'SUCCEEDED') throw new Error(`The upload ended in ${result.uploadState}.`);
            return result;
        },
        publish: (options: PublishOptions) => call<Published>('POST', `${API}/v2/${name}:publish`, JSON.stringify({
            publishType: options.staged ? 'STAGED_PUBLISH' : 'DEFAULT_PUBLISH', blockOnWarnings: options.blockOnWarnings
        }), 'application/json'),
        cancel: () => call<unknown>('POST', `${API}/v2/${name}:cancelSubmission`, '{}', 'application/json')
    };
    return client;
}

const base64url = (value: string | Buffer) => Buffer.from(value).toString('base64url');

export async function tokenFromKey(keyJson: string, request: Fetch = fetch, now = Date.now()): Promise<string> {
    let key: { client_email: string; private_key: string; token_uri?: string };
    try {
        key = JSON.parse(keyJson);
        if (typeof key.client_email !== 'string' || typeof key.private_key !== 'string') throw new Error();
    } catch {
        throw new Error('The service account key is not JSON with client_email and private_key.');
    }
    const audience = key.token_uri ?? 'https://oauth2.googleapis.com/token';
    const issued = Math.floor(now / 1000);
    const unsigned = `${base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.` +
        base64url(JSON.stringify({ iss: key.client_email, scope: SCOPE, aud: audience, iat: issued, exp: issued + 3600 }));
    let signature: Buffer;
    try {
        signature = createSign('RSA-SHA256').update(unsigned).sign(key.private_key);
    } catch {
        throw new Error('The private key in the service account key could not sign the token request.');
    }
    const response = await request(audience, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${base64url(signature)}` })
    });
    const body = await response.json() as { access_token?: string; error_description?: string };
    if (!response.ok || !body.access_token) throw new Error(`The token exchange failed with ${response.status}: ${body.error_description ?? 'no access token'}`);
    return body.access_token;
}

export function summarize(status: Status) {
    const revision = (value?: Revision) => value && {
        state: value.state, versions: (value.distributionChannels ?? []).map(channel => `${channel.crxVersion}@${channel.deployPercentage ?? 100}%`)
    };
    return {
        item: status.itemId, published: revision(status.publishedItemRevisionStatus) ?? null,
        submitted: revision(status.submittedItemRevisionStatus) ?? null, lastUpload: status.lastAsyncUploadState ?? null,
        takenDown: status.takenDown === true, warned: status.warned === true
    };
}

export function readZip(zip: Buffer): Map<string, Buffer> {
    let end = zip.length - 22;
    while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
    if (end < 0) throw new Error('Not a ZIP file: no central directory record.');
    const count = zip.readUInt16LE(end + 10);
    let offset = zip.readUInt32LE(end + 16);
    const files = new Map<string, Buffer>();
    for (let index = 0; index < count; index++) {
        if (zip.readUInt32LE(offset) !== 0x02014b50) throw new Error('Not a ZIP file: bad central directory entry.');
        const method = zip.readUInt16LE(offset + 10);
        const size = zip.readUInt32LE(offset + 20);
        const nameLength = zip.readUInt16LE(offset + 28);
        const extraLength = zip.readUInt16LE(offset + 30);
        const commentLength = zip.readUInt16LE(offset + 32);
        const local = zip.readUInt32LE(offset + 42);
        const name = zip.toString('utf8', offset + 46, offset + 46 + nameLength);
        const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
        const stored = zip.subarray(start, start + size);
        if (method !== 0 && method !== 8) throw new Error(`${name}: unsupported ZIP compression method ${method}.`);
        const data = method === 8 ? inflateRawSync(stored) : stored;
        if (crc32(data) !== zip.readUInt32LE(offset + 16)) throw new Error(`${name}: wrong CRC-32.`);
        if (!name.endsWith('/')) files.set(name, data);
        offset += 46 + nameLength + extraLength + commentLength;
    }
    return files;
}

type Manifest = Record<string, unknown>;
export type Difference = { field: string; added?: string[]; removed?: string[]; old?: unknown; new?: unknown };

function readManifest(zip: Buffer, label: string): { manifest: Manifest; locales: string[] } {
    const files = readZip(zip);
    const data = files.get('manifest.json');
    if (!data) throw new Error(`${label} has no manifest.json at its root.`);
    const locales = new Set<string>();
    for (const file of files.keys()) {
        const match = /^_locales\/([^/]+)\//.exec(file);
        if (match?.[1]) locales.add(match[1]);
    }
    return { manifest: JSON.parse(data.toString('utf8')) as Manifest, locales: [...locales].sort() };
}

const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];

export function compareVersions(left: string, right: string): number {
    const a = left.split('.').map(Number);
    const b = right.split('.').map(Number);
    for (let index = 0; index < Math.max(a.length, b.length); index++) {
        const delta = (a[index] ?? 0) - (b[index] ?? 0);
        if (delta) return Math.sign(delta);
    }
    return 0;
}

export function manifestDiff(oldZip: Buffer, newZip: Buffer): { oldVersion: string; newVersion: string; differences: Difference[] } {
    const before = readManifest(oldZip, 'The old ZIP');
    const after = readManifest(newZip, 'The new ZIP');
    const oldVersion = String(before.manifest.version);
    const newVersion = String(after.manifest.version);
    if (compareVersions(newVersion, oldVersion) <= 0) throw new Error(`Version ${newVersion} is not greater than ${oldVersion}.`);
    const differences: Difference[] = [];
    const sets = (field: string, from: string[], to: string[]) => {
        const added = to.filter(entry => !from.includes(entry)).sort();
        const removed = from.filter(entry => !to.includes(entry)).sort();
        if (added.length || removed.length) differences.push({ field, added, removed });
    };
    for (const field of ['permissions', 'optional_permissions', 'host_permissions', 'optional_host_permissions']) {
        sets(field, strings(before.manifest[field]), strings(after.manifest[field]));
    }
    const matches = (manifest: Manifest) => [...new Set((Array.isArray(manifest.content_scripts) ? manifest.content_scripts : [])
        .flatMap((script: { matches?: unknown }) => strings(script.matches)))];
    sets('content_scripts.matches', matches(before.manifest), matches(after.manifest));
    for (const field of ['minimum_chrome_version', 'manifest_version']) {
        if (before.manifest[field] !== after.manifest[field]) differences.push({ field, old: before.manifest[field] ?? null, new: after.manifest[field] ?? null });
    }
    sets('_locales', before.locales, after.locales);
    return { oldVersion, newVersion, differences };
}

export type Environment = Record<string, string | undefined>;
export type Outcome = { result: unknown; code: number };

function readKeyFile(file: string): string {
    try {
        return readFileSync(file, 'utf8');
    } catch {
        throw new Error('The file named by CWS_KEY_FILE could not be read.');
    }
}

async function resolveToken(env: Environment, request: Fetch): Promise<string> {
    if (env.CWS_ACCESS_TOKEN) return env.CWS_ACCESS_TOKEN;
    if (env.CWS_SERVICE_ACCOUNT_KEY) return tokenFromKey(env.CWS_SERVICE_ACCOUNT_KEY, request);
    if (env.CWS_KEY_FILE) return tokenFromKey(readKeyFile(env.CWS_KEY_FILE), request);
    throw new Error('Set CWS_ACCESS_TOKEN, CWS_SERVICE_ACCOUNT_KEY or CWS_KEY_FILE.');
}

export async function main(argv: readonly string[], env: Environment, request: Fetch = fetch, pollMs = 3000): Promise<Outcome> {
    const { positionals, values } = parseArgs({
        args: [...argv],
        allowPositionals: true,
        options: {
            expect: { type: 'string' }, receipt: { type: 'string' }, staged: { type: 'boolean' }, 'block-on-warnings': { type: 'boolean' }
        }
    });
    const [command, ...files] = positionals;
    if (command === 'manifest-diff') {
        const [oldZip, newZip] = files;
        if (!oldZip || !newZip) throw new Error('Usage: manifest-diff <old.zip> <new.zip>');
        const diff = manifestDiff(readFileSync(oldZip), readFileSync(newZip));
        return { result: { ...diff, reviewRelevant: diff.differences.length > 0 }, code: diff.differences.length ? REVIEW_CHANGED : 0 };
    }
    if (!['status', 'upload', 'publish', 'cancel'].includes(command ?? '')) {
        throw new Error('Commands: status, upload <zip> --expect <version> [--receipt <file>], publish [--staged] [--block-on-warnings] [--receipt <file>], cancel, manifest-diff <old.zip> <new.zip>.');
    }
    const publisher = env.CWS_PUBLISHER_ID;
    const itemId = env.CWS_ITEM_ID;
    if (!publisher || !itemId) throw new Error('Set CWS_PUBLISHER_ID and CWS_ITEM_ID.');
    const item = { publisher, item: itemId };
    const client = createClient(item, await resolveToken(env, request), request, pollMs);
    if (command === 'status') return { result: summarize(await client.status()), code: 0 };
    if (command === 'cancel') return { result: await client.cancel(), code: 0 };
    if (command === 'publish') {
        const result = await client.publish({ staged: values.staged === true, blockOnWarnings: values['block-on-warnings'] === true });
        if (values.receipt) writeFileSync(values.receipt, JSON.stringify({ itemId: item.item, state: result.state, staged: values.staged === true, time: new Date().toISOString() }, null, 2) + '\n');
        return { result, code: 0 };
    }
    const [zipPath] = files;
    if (!zipPath) throw new Error('Name the ZIP to upload.');
    if (!values.expect) throw new Error('upload needs --expect <version>.');
    const zip = readFileSync(zipPath);
    const upload = await client.upload(zip);
    if (upload.crxVersion !== values.expect) {
        throw new Error(`The store read version ${upload.crxVersion ?? 'none'} from the upload, expected ${values.expect}.`);
    }
    const receipt = {
        itemId: item.item, version: values.expect, zip: basename(zipPath), zipSha256: createHash('sha256').update(zip).digest('hex'),
        crxVersion: upload.crxVersion, uploadState: upload.uploadState, time: new Date().toISOString()
    };
    if (values.receipt) writeFileSync(values.receipt, JSON.stringify(receipt, null, 2) + '\n');
    return { result: receipt, code: 0 };
}

if (import.meta.main) {
    main(process.argv.slice(2), process.env).then(({ result, code }) => {
        console.log(JSON.stringify(result));
        process.exitCode = code;
    }, (error: Error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
}
