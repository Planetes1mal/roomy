import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Readable, Writable } from 'node:stream';

type Pending = { resolve(value: Record<string, unknown>): void; reject(error: Error): void };

export type Page = {
    evaluate<T>(expression: string): Promise<T>;
    metrics(): Promise<Record<string, number>>;
    close(): Promise<void>;
};

export type Browser = {
    open(file: string): Promise<Page>;
    close(): Promise<void>;
};

export async function launch(size = '1600,1000'): Promise<Browser> {
    const chrome = process.env.WG_CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const profile = mkdtempSync(join(tmpdir(), 'wg-spike-cdp-'));
    const child = spawn(chrome, ['--headless=new', '--remote-debugging-pipe', '--disable-extensions', '--disable-background-networking',
        '--no-first-run', '--no-default-browser-check', `--window-size=${size}`, `--user-data-dir=${profile}`, 'about:blank'],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
    const input = child.stdio[3] as Writable;
    const output = child.stdio[4] as Readable;
    const closed = new Promise(resolve => child.once('close', resolve));
    const pending = new Map<number, Pending>();
    let buffer = '';
    let serial = 0;
    output.on('data', (chunk: Buffer) => {
        buffer += chunk.toString();
        let end;
        while ((end = buffer.indexOf('\0')) >= 0) {
            const message = JSON.parse(buffer.slice(0, end)) as { id?: number; error?: unknown; result?: Record<string, unknown> };
            buffer = buffer.slice(end + 1);
            const request = message.id === undefined ? undefined : pending.get(message.id);
            if (!request || message.id === undefined) continue;
            pending.delete(message.id);
            if (message.error) request.reject(new Error(JSON.stringify(message.error)));
            else request.resolve(message.result ?? {});
        }
    });
    const send = (method: string, params: Record<string, unknown> = {}, sessionId?: string) =>
        new Promise<Record<string, unknown>>((resolve, reject) => {
            const id = ++serial;
            pending.set(id, { resolve, reject });
            input.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
        });
    return {
        async open(file) {
            const { targetId } = await send('Target.createTarget', { url: 'about:blank' }) as { targetId: string };
            const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }) as { sessionId: string };
            await send('Performance.enable', {}, sessionId);
            await send('Page.navigate', { url: pathToFileURL(file).href }, sessionId);
            return {
                async evaluate<T>(expression: string) {
                    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId) as
                        { result: { value: T }; exceptionDetails?: { text: string; exception?: { description?: string } } };
                    if (result.exceptionDetails) {
                        throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
                    }
                    return result.result.value;
                },
                async metrics() {
                    const result = await send('Performance.getMetrics', {}, sessionId) as { metrics: { name: string; value: number }[] };
                    return Object.fromEntries(result.metrics.map(metric => [metric.name, metric.value]));
                },
                async close() {
                    await send('Target.closeTarget', { targetId });
                }
            };
        },
        async close() {
            await send('Browser.close').catch(() => child.kill());
            await closed;
            rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
        }
    };
}

export const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
