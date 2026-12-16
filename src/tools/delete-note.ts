import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { DESTRUCTIVE_ANNOTATIONS } from './constants';
import { deniedResult, guarded, textResult } from './common';
import type { ToolContext } from './common';

export function registerDeleteNote(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('delete_note', {
        description: "Move a markdown note to the trash, following Obsidian's \"Deleted files\" setting.",
        annotations: DESTRUCTIVE_ANNOTATIONS,
        inputSchema: {
            path: z.string().describe("Vault-relative path of the note to delete (e.g. 'Notes/OldNote.md')"),
        },
    }, guarded(async ({ path }) => {
        const file = ctx.vault.getFile(path, { markdownOnly: true });
        if (!file) return deniedResult();
        const removed = file.path;
        await ctx.app.fileManager.trashFile(file);
        return textResult(`Deleted ${removed}`);
    }));
}
