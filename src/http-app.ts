// Express application for the local MCP endpoint.
//
// This module must stay free of any runtime import of 'obsidian' so that it
// can be unit tested in plain Node. Order of checks for every request:
// Host allow-list, no Origin header, Bearer token, then JSON body parsing.

import { createHash, timingSafeEqual } from 'crypto';
import express from 'express';
import type { Express, NextFunction, Request, Response } from 'express';

/** The only address the server listens on. */
export const LISTEN_HOST = '127.0.0.1';
/** Maximum accepted JSON request body. */
export const JSON_BODY_LIMIT = '1mb';

export interface HttpAppOptions {
    /** Port the server is listening on; used for the Host allow-list. */
    getPort(): number;
    /** Current auth token. An empty token rejects every request. */
    getToken(): string;
    /** Handles an authenticated POST /mcp request with a parsed JSON body. */
    handleMcp(req: Request, res: Response): Promise<void>;
}

/** Host must be exactly 127.0.0.1:<port> or localhost:<port>. */
export function isAllowedHost(host: string | undefined, port: number): boolean {
    if (typeof host !== 'string') return false;
    const value = host.toLowerCase();
    return value === `${LISTEN_HOST}:${port}` || value === `localhost:${port}`;
}

function digest(value: string): Buffer {
    return createHash('sha256').update(value, 'utf8').digest();
}

/** Accepts only "Authorization: Bearer <token>". Constant-time comparison. */
export function isValidBearer(header: string | undefined, token: string): boolean {
    if (typeof header !== 'string' || token.length === 0) return false;
    const prefix = 'Bearer ';
    if (!header.startsWith(prefix)) return false;
    const presented = header.slice(prefix.length);
    if (presented.length === 0) return false;
    return timingSafeEqual(digest(presented), digest(token));
}

function sendError(res: Response, status: number, message: string): void {
    res.status(status).json({ error: message });
}

export function createHttpApp(options: HttpAppOptions): Express {
    const app = express();
    app.disable('x-powered-by');
    app.disable('etag');
    app.set('env', 'production');

    // 1. DNS-rebinding and cross-site protection, before anything else.
    app.use((req: Request, res: Response, next: NextFunction) => {
        if (!isAllowedHost(req.headers.host, options.getPort())) {
            sendError(res, 403, 'Forbidden');
            return;
        }
        if (req.headers.origin !== undefined) {
            sendError(res, 403, 'Forbidden');
            return;
        }
        next();
    });

    // 2. Authentication, before the body is read. Header only; query strings are ignored.
    app.use((req: Request, res: Response, next: NextFunction) => {
        if (!isValidBearer(req.headers.authorization, options.getToken())) {
            res.set('WWW-Authenticate', 'Bearer');
            sendError(res, 401, 'Unauthorized');
            return;
        }
        next();
    });

    // 3. Body parsing, only for authenticated requests.
    app.use(express.json({ limit: JSON_BODY_LIMIT }));

    // 4. The single MCP endpoint (stateless Streamable HTTP: POST only).
    app.all('/mcp', (req: Request, res: Response) => {
        if (req.method !== 'POST') {
            res.set('Allow', 'POST');
            sendError(res, 405, 'Method not allowed');
            return;
        }
        if (req.body === undefined) {
            sendError(res, 415, 'Content-Type must be application/json');
            return;
        }
        options.handleMcp(req, res).catch(() => {
            if (!res.headersSent) sendError(res, 500, 'Internal server error');
        });
    });

    app.use((_req: Request, res: Response) => {
        sendError(res, 404, 'Not found');
    });

    // Errors (for example invalid JSON or an oversized body) never expose details.
    app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
        if (res.headersSent) {
            res.end();
            return;
        }
        const status = (err as { status?: unknown } | null)?.status;
        const code = typeof status === 'number' && status >= 400 && status < 500 ? status : 400;
        sendError(res, code, 'Bad request');
    });

    return app;
}
