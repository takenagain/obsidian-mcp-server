import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { WRITE_ANNOTATIONS } from './constants';
import { deniedResult, guarded, textResult } from './common';
import type { ToolContext } from './common';

export function registerCreateFolder(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('create_folder', {
        description: 'Create a folder, including missing parent folders. Fails if anything already exists at that path.',
        annotations: WRITE_ANNOTATIONS,
        inputSchema: {
            path: z.string().describe("Vault-relative folder path (e.g. 'Projects/Research')"),
        },
    }, guarded(async ({ path }) => {
        const target = ctx.vault.getNewPath(path, { markdown: false });
        if (!target) return deniedResult();
        await ctx.vault.ensureParentFolder(target);
        await ctx.app.vault.createFolder(target);
        return textResult(`Created folder ${target}`);
    }));
}
