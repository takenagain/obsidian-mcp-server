import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'http';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { createHttpApp, isAllowedHost, isValidBearer } from '../src/http-app';

const TOKEN = 'a'.repeat(64);
let server: Server;
let port = 0;
let handled = 0;

interface Reply {
    status: number;
    headers: Record<string, string | string[] | undefined>;
    body: string;
}

function send(options: {
    method?: string;
    path?: string;
    headers?: Record<string, string>;
    body?: string;
}): Promise<Reply> {
    return new Promise((resolve, reject) => {
        const headers: Record<string, string> = { Host: `127.0.0.1:${port}`, ...options.headers };
        if (options.body !== undefined) headers['Content-Length'] = String(Buffer.byteLength(options.body));
        const req = request({
            host: '127.0.0.1',
            port,
            method: options.method ?? 'POST',
            path: options.path ?? '/mcp',
            headers,
        }, res => {
            const chunks: Buffer[] = [];
            res.on('data', (c: Buffer) => chunks.push(c));
            res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
        });
        req.on('error', reject);
        if (options.body !== undefined) req.write(options.body);
        req.end();
    });
}

const auth = { Authorization: `Bearer ${TOKEN}` };
const json = { 'Content-Type': 'application/json' };

before(async () => {
    const app = createHttpApp({
        getPort: () => port,
        getToken: () => TOKEN,
        handleMcp: async (_req, res) => {
            handled++;
            res.status(200).json({ ok: true });
        },
    });
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>(resolve => server.once('listening', () => resolve()));
    port = (server.address() as AddressInfo).port;
});

after(() => {
    server.close();
});

test('valid request reaches the MCP handler', async () => {
    const before = handled;
    const res = await send({ headers: { ...auth, ...json }, body: '{"jsonrpc":"2.0"}' });
    assert.equal(res.status, 200);
    assert.equal(handled, before + 1);
    assert.equal(res.headers['x-powered-by'], undefined);
});

test('localhost:<port> is an allowed Host', async () => {
    const res = await send({ headers: { ...auth, ...json, Host: `localhost:${port}` }, body: '{}' });
    assert.equal(res.status, 200);
});

test('missing token is rejected', async () => {
    const res = await send({ headers: json, body: '{}' });
    assert.equal(res.status, 401);
    assert.deepEqual(JSON.parse(res.body), { error: 'Unauthorized' });
});

test('wrong token is rejected', async () => {
    for (const value of [`Bearer ${'b'.repeat(64)}`, `Bearer ${TOKEN}x`, `bearer ${TOKEN}`, TOKEN, 'Bearer ', `Basic ${TOKEN}`]) {
        const res = await send({ headers: { ...json, Authorization: value }, body: '{}' });
        assert.equal(res.status, 401, value);
    }
});

test('token in the query string is not accepted', async () => {
    const res = await send({ path: `/mcp?token=${TOKEN}`, headers: json, body: '{}' });
    assert.equal(res.status, 401);
});

test('bad Host header is rejected even with a valid token', async () => {
    for (const host of ['rebound-host', `rebound-host:${port}`, `127.0.0.1:${port + 1}`, '127.0.0.1', `0.0.0.0:${port}`, `[::1]:${port}`]) {
        const res = await send({ headers: { ...auth, ...json, Host: host }, body: '{}' });
        assert.equal(res.status, 403, host);
    }
});

test('any Origin header is rejected even with a valid token', async () => {
    for (const origin of [`http://127.0.0.1:${port}`, `http://localhost:${port}`, 'null']) {
        const res = await send({ headers: { ...auth, ...json, Origin: origin }, body: '{}' });
        assert.equal(res.status, 403, origin);
    }
});

test('JSON parse error returns a plain message with no stack trace', async () => {
    const res = await send({ headers: { ...auth, ...json }, body: '{"jsonrpc": ' });
    assert.equal(res.status, 400);
    assert.deepEqual(JSON.parse(res.body), { error: 'Bad request' });
    assert.doesNotMatch(res.body, /at |SyntaxError|node_modules|\.js|\/Users\//);
});

test('unauthenticated malformed JSON is rejected before parsing', async () => {
    const res = await send({ headers: json, body: '{"jsonrpc": ' });
    assert.equal(res.status, 401);
    assert.doesNotMatch(res.body, /SyntaxError|at /);
});

test('oversized body is rejected without details', async () => {
    const big = JSON.stringify({ data: 'x'.repeat(1024 * 1024 + 10) });
    const res = await send({ headers: { ...auth, ...json }, body: big });
    assert.equal(res.status, 413);
    assert.deepEqual(JSON.parse(res.body), { error: 'Bad request' });
});

test('non-JSON body and non-POST methods are refused', async () => {
    const text = await send({ headers: { ...auth, 'Content-Type': 'text/plain' }, body: 'hello' });
    assert.equal(text.status, 415);
    const get = await send({ method: 'GET', headers: auth });
    assert.equal(get.status, 405);
    const other = await send({ path: '/sse', method: 'GET', headers: auth });
    assert.equal(other.status, 404);
});

test('helper checks', () => {
    assert.equal(isAllowedHost(undefined, 1234), false);
    assert.equal(isAllowedHost('LOCALHOST:1234', 1234), true);
    assert.equal(isValidBearer(`Bearer ${TOKEN}`, ''), false);
    assert.equal(isValidBearer(undefined, TOKEN), false);
});
