import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WRITE_ANNOTATIONS } from './constants';
import { deniedResult, guarded, textResult } from './common';
import type { ToolContext } from './common';

export function registerRenameNote(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('rename_note', {
        description: 'Rename or move a markdown note. Obsidian updates links to it if "Automatically update internal links" is on. Missing parent folders are created. Refused when a note the client cannot access links to it.',
        annotations: WRITE_ANNOTATIONS,
        inputSchema: {
            path: z.string().describe("Current vault-relative path (e.g. 'Inbox/raw-idea.md')"),
            new_path: z.string().describe("New vault-relative path ending in .md (e.g. 'Projects/idea.md')"),
        },
    }, guarded(async ({ path, new_path }) => {
        const file = ctx.vault.getFile(path, { markdownOnly: true });
        if (!file) return deniedResult();
        if (!ctx.vault.areLinkingFilesAllowed(file)) return deniedResult();
        const target = ctx.vault.getNewPath(new_path, { markdown: true });
        if (!target) return deniedResult();
        await ctx.vault.ensureParentFolder(target);
        const from = file.path;
        await ctx.app.fileManager.renameFile(file, target);
        return textResult(`Renamed ${from} to ${target}`);
    }));
}
