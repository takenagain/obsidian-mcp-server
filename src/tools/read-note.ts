import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { READ_ONLY_ANNOTATIONS } from './constants';
import { deniedResult, guarded, textResult } from './common';
import type { ToolContext } from './common';

export function registerReadNote(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('read_note', {
        description: 'Read the content of a file in the vault by its vault-relative path.',
        annotations: READ_ONLY_ANNOTATIONS,
        inputSchema: {
            path: z.string().describe("Vault-relative path (e.g. 'Notes/Meeting.md')"),
        },
    }, guarded(async ({ path }) => {
        const file = ctx.vault.getFile(path, { markdownOnly: false });
        if (!file) return deniedResult();
        const content = await ctx.app.vault.read(file);
        return textResult(content);
    }));
}
