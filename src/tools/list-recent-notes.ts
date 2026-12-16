import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MAX_RECENT_NOTES, READ_ONLY_ANNOTATIONS } from './constants';
import { guarded, isoTime } from './common';
import type { ToolContext } from './common';

const outputSchema = {
    notes: z.array(z.object({
        path: z.string(),
        name: z.string(),
        modifiedAt: z.string(),
        sizeBytes: z.number(),
    })),
};

export function registerListRecentNotes(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('list_recent_notes', {
        description: 'List the most recently modified markdown notes, newest first.',
        annotations: READ_ONLY_ANNOTATIONS,
        outputSchema,
        inputSchema: {
            count: z.number().int().min(1).max(MAX_RECENT_NOTES).default(10)
                .describe(`Number of notes to return (default: 10, max: ${MAX_RECENT_NOTES})`),
        },
    }, guarded(({ count }) => {
        const notes = ctx.vault.allowedFiles(true)
            .sort((a, b) => b.stat.mtime - a.stat.mtime)
            .slice(0, count)
            .map(f => ({ path: f.path, name: f.name, modifiedAt: isoTime(f.stat.mtime), sizeBytes: f.stat.size }));
        return {
            structuredContent: { notes },
            content: [{ type: 'text' as const, text: JSON.stringify(notes, null, 2) }],
        };
    }));
}
