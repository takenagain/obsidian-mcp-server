import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { READ_ONLY_ANNOTATIONS } from './constants';
import { deniedResult, guarded } from './common';
import type { ToolContext } from './common';

export function registerGetActiveFile(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('get_active_file', {
        description: 'Get the path, frontmatter, and content of the note currently open in Obsidian.',
        annotations: READ_ONLY_ANNOTATIONS,
    }, guarded(async () => {
        const active = ctx.app.workspace.getActiveFile();
        // Re-resolve through the same checks as read_note. This rejects files
        // opened from outside the vault and blocked files.
        const file = active ? ctx.vault.getFile(active.path, { markdownOnly: false }) : null;
        if (!file) return deniedResult();
        const content = await ctx.app.vault.read(file);
        const cache = ctx.app.metadataCache.getFileCache(file);
        const result = {
            path: file.path,
            frontmatter: cache?.frontmatter ? { ...cache.frontmatter } : {},
            content,
        };
        return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    }));
}
