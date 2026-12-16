import type { App } from 'obsidian';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { VaultAccess } from '../vault-access';
import { ACCESS_DENIED_MSG } from './constants';

export interface ToolContext {
    app: App;
    vault: VaultAccess;
}

export function textResult(text: string): CallToolResult {
    return { content: [{ type: 'text', text }] };
}

export function deniedResult(): CallToolResult {
    return { content: [{ type: 'text', text: ACCESS_DENIED_MSG }], isError: true };
}

export function errorResult(text: string): CallToolResult {
    return { content: [{ type: 'text', text }], isError: true };
}

/**
 * Wrap a tool handler so that any thrown error becomes the generic denial
 * message. Obsidian error texts (for example "File already exists.") are never
 * passed to the client.
 */
export function guarded<A extends unknown[]>(
    handler: (...args: A) => CallToolResult | Promise<CallToolResult>,
): (...args: A) => Promise<CallToolResult> {
    return async (...args: A) => {
        try {
            return await handler(...args);
        } catch {
            return deniedResult();
        }
    };
}

export function isoTime(ms: number): string {
    return new Date(ms).toISOString();
}
