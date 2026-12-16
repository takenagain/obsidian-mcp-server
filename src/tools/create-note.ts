import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MAX_CREATE_LENGTH, WRITE_ANNOTATIONS } from './constants';
import { deniedResult, guarded, textResult } from './common';
import type { ToolContext } from './common';

export function registerCreateNote(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('create_note', {
        description: 'Create a new markdown note. Fails if anything already exists at that path. Missing parent folders are created.',
        annotations: WRITE_ANNOTATIONS,
        inputSchema: {
            path: z.string().describe("Vault-relative path ending in .md (e.g. 'Notes/NewNote.md')"),
            content: z.string()
                .max(MAX_CREATE_LENGTH, `Content exceeds maximum length of ${MAX_CREATE_LENGTH} characters`)
                .describe('Content of the note'),
        },
    }, guarded(async ({ path, content }) => {
        const target = ctx.vault.getNewPath(path, { markdown: true });
        if (!target) return deniedResult();
        await ctx.vault.ensureParentFolder(target);
        await ctx.app.vault.create(target, content);
        return textResult(`Created ${target}`);
    }));
}
