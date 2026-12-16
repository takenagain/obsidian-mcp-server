import type { Server } from 'http';
import { Notice } from 'obsidian';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import type McpPlugin from './main';
import { LISTEN_HOST, createHttpApp } from './http-app';
import { registerTools } from './tools';

const REQUEST_TIMEOUT_MS = 60_000;
const HEADERS_TIMEOUT_MS = 10_000;
const KEEP_ALIVE_TIMEOUT_MS = 5_000;
const MAX_CONNECTIONS = 32;

/**
 * Local MCP endpoint at http://127.0.0.1:<port>/mcp.
 *
 * Stateless Streamable HTTP: every POST gets a fresh McpServer and transport,
 * so no session state is kept between requests.
 */
export class McpHttpServer {
    private httpServer: Server | null = null;
    private port = 0;

    constructor(private readonly plugin: McpPlugin) {}

    start(): void {
        this.stop();
        this.port = this.plugin.settings.port;
        const port = this.port;

        const app = createHttpApp({
            getPort: () => port,
            getToken: () => this.plugin.settings.authToken,
            handleMcp: (req, res) => this.handleMcp(req, res),
        });

        const server = app.listen(port, LISTEN_HOST, () => {
            new Notice(`MCP server listening on ${LISTEN_HOST}:${port}`);
        });
        server.requestTimeout = REQUEST_TIMEOUT_MS;
        server.headersTimeout = HEADERS_TIMEOUT_MS;
        server.keepAliveTimeout = KEEP_ALIVE_TIMEOUT_MS;
        server.maxConnections = MAX_CONNECTIONS;
        server.on('error', (err: NodeJS.ErrnoException) => {
            new Notice(err.code === 'EADDRINUSE'
                ? `MCP server error: port ${port} is in use`
                : 'MCP server error: could not start');
        });
        this.httpServer = server;
    }

    stop(): void {
        if (!this.httpServer) return;
        this.httpServer.close();
        this.httpServer.closeAllConnections();
        this.httpServer = null;
    }

    private async handleMcp(req: Request, res: Response): Promise<void> {
        const mcp = new McpServer({ name: 'Local Vault MCP', version: this.plugin.manifest.version });
        registerTools(mcp, { app: this.plugin.app, vault: this.plugin.vaultAccess });

        const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: undefined,
            enableJsonResponse: true,
        });
        res.on('close', () => {
            void transport.close();
            void mcp.close();
        });
        await mcp.connect(transport);
        await transport.handleRequest(req, res, req.body);
    }
}
