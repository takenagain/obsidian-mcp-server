import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MAX_EDIT_LENGTH, WRITE_IDEMPOTENT_ANNOTATIONS } from './constants';
import { deniedResult, guarded, textResult } from './common';
import type { ToolContext } from './common';

export function registerEditNote(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('edit_note', {
        description: 'Replace the entire content of an existing markdown note.',
        annotations: WRITE_IDEMPOTENT_ANNOTATIONS,
        inputSchema: {
            path: z.string().describe("Vault-relative path of the note to edit (e.g. 'Notes/Meeting.md')"),
            content: z.string()
                .max(MAX_EDIT_LENGTH, `Content exceeds maximum length of ${MAX_EDIT_LENGTH} characters`)
                .describe('New content to replace the existing content'),
        },
    }, guarded(async ({ path, content }) => {
        const file = ctx.vault.getFile(path, { markdownOnly: true });
        if (!file) return deniedResult();
        await ctx.app.vault.modify(file, content);
        return textResult(`Updated ${file.path}`);
    }));
}
