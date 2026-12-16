import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
    MAX_CONTENT_SEARCH_RESULTS,
    MAX_MATCHES_PER_FILE,
    MAX_QUERY_LENGTH,
    MAX_SNIPPET_LENGTH,
    READ_ONLY_ANNOTATIONS,
} from './constants';
import { deniedResult, guarded } from './common';
import type { ToolContext } from './common';

const outputSchema = {
    results: z.array(z.object({
        path: z.string(),
        matches: z.array(z.object({ line: z.number(), text: z.string() })),
        frontmatter: z.record(z.string(), z.unknown()).optional(),
        tags: z.array(z.string()).optional(),
    })),
    truncated: z.boolean(),
};

interface SearchResult {
    path: string;
    matches: Array<{ line: number; text: string }>;
    frontmatter?: Record<string, unknown>;
    tags?: string[];
}

export function registerSearchContent(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('search_content', {
        description: 'Case-insensitive plain-text search across markdown notes. Returns matching files with line-number snippets. Optionally restrict to a folder and include frontmatter and tags.',
        annotations: READ_ONLY_ANNOTATIONS,
        outputSchema,
        inputSchema: {
            query: z.string().min(1).max(MAX_QUERY_LENGTH).describe('Text to search for (case-insensitive, not a regular expression)'),
            folder: z.string().optional().describe("Only search notes under this folder (e.g. 'Projects')"),
            include_metadata: z.boolean().default(false).describe('Include frontmatter and tags in each result'),
        },
    }, guarded(async ({ query, folder, include_metadata }) => {
        let prefix = '';
        if (folder !== undefined && folder !== '' && folder !== '/') {
            const scope = ctx.vault.getFolder(folder);
            if (!scope) return deniedResult();
            prefix = scope.isRoot() ? '' : scope.path + '/';
        }

        const needle = query.toLowerCase();
        const results: SearchResult[] = [];
        let truncated = false;

        for (const file of ctx.vault.allowedFiles(true)) {
            if (prefix && !file.path.startsWith(prefix)) continue;
            if (results.length >= MAX_CONTENT_SEARCH_RESULTS) {
                truncated = true;
                break;
            }
            const content = await ctx.app.vault.cachedRead(file);
            const lines = content.split('\n');
            const matches: Array<{ line: number; text: string }> = [];
            for (let i = 0; i < lines.length && matches.length < MAX_MATCHES_PER_FILE; i++) {
                if (!lines[i].toLowerCase().includes(needle)) continue;
                const text = lines[i].length > MAX_SNIPPET_LENGTH ? lines[i].slice(0, MAX_SNIPPET_LENGTH) + '...' : lines[i];
                matches.push({ line: i + 1, text });
            }
            if (matches.length === 0) continue;
            const entry: SearchResult = { path: file.path, matches };
            if (include_metadata) {
                const cache = ctx.app.metadataCache.getFileCache(file);
                entry.frontmatter = cache?.frontmatter ? { ...cache.frontmatter } : {};
                entry.tags = ctx.vault.fileTags(file) ?? [];
            }
            results.push(entry);
        }

        const structured = { results, truncated };
        return {
            structuredContent: structured,
            content: [{ type: 'text' as const, text: JSON.stringify(structured, null, 2) }],
        };
    }));
}
