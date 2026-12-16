import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { READ_ONLY_ANNOTATIONS } from './constants';
import { guarded } from './common';
import type { ToolContext } from './common';

const outputSchema = {
    tags: z.record(z.string(), z.number()),
};

export function registerListAllTags(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('list_all_tags', {
        description: 'List the tags used in accessible notes, with usage counts.',
        annotations: READ_ONLY_ANNOTATIONS,
        outputSchema,
    }, guarded(() => {
        // Counted only from notes the client may read, so tags that appear
        // only in blocked notes are never revealed.
        const tags: Record<string, number> = {};
        for (const file of ctx.vault.allowedFiles(true)) {
            for (const tag of ctx.vault.fileTags(file) ?? []) {
                if (!ctx.vault.isTagAllowed(tag)) continue;
                tags[tag] = (tags[tag] ?? 0) + 1;
            }
        }
        return {
            structuredContent: { tags },
            content: [{ type: 'text' as const, text: JSON.stringify(tags, null, 2) }],
        };
    }));
}
