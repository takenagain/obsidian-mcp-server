import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { READ_ONLY_ANNOTATIONS } from './constants';
import { deniedResult, guarded, isoTime } from './common';
import type { ToolContext } from './common';

const outputSchema = {
    path: z.string(),
    name: z.string(),
    createdAt: z.string(),
    modifiedAt: z.string(),
    sizeBytes: z.number(),
    frontmatter: z.record(z.string(), z.unknown()),
    tags: z.array(z.string()),
    headings: z.array(z.object({ level: z.number(), heading: z.string() })),
    links: z.array(z.string()),
};

export function registerGetNoteMetadata(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('get_note_metadata', {
        description: 'Get the frontmatter, tags, headings, and links of a note without its full content.',
        annotations: READ_ONLY_ANNOTATIONS,
        outputSchema,
        inputSchema: {
            path: z.string().describe("Vault-relative path (e.g. 'Notes/Meeting.md')"),
        },
    }, guarded(({ path }) => {
        const file = ctx.vault.getFile(path, { markdownOnly: false });
        if (!file) return deniedResult();
        const cache = ctx.app.metadataCache.getFileCache(file);
        const result = {
            path: file.path,
            name: file.name,
            createdAt: isoTime(file.stat.ctime),
            modifiedAt: isoTime(file.stat.mtime),
            sizeBytes: file.stat.size,
            frontmatter: cache?.frontmatter ? { ...cache.frontmatter } : {},
            tags: ctx.vault.fileTags(file) ?? [],
            headings: (cache?.headings ?? []).map(h => ({ level: h.level, heading: h.heading })),
            links: (cache?.links ?? []).map(l => l.link),
        };
        return {
            structuredContent: result,
            content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        };
    }));
}
