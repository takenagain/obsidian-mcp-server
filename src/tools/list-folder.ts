import { TFile, TFolder } from 'obsidian';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MAX_LIST_DEPTH, MAX_LIST_ITEMS, READ_ONLY_ANNOTATIONS } from './constants';
import { deniedResult, guarded } from './common';
import type { ToolContext } from './common';

interface ListItem {
    name: string;
    path: string;
    type: 'file' | 'folder';
    mtime: number;
    ctime: number;
    size: number;
}

const outputSchema = {
    items: z.array(z.object({
        name: z.string(),
        path: z.string(),
        type: z.enum(['file', 'folder']),
    })),
    truncated: z.boolean(),
};

export function registerListFolder(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('list_folder', {
        description: 'List files and folders in a folder (default: vault root). Supports sorting, extension filtering, and recursive listing.',
        annotations: READ_ONLY_ANNOTATIONS,
        outputSchema,
        inputSchema: {
            path: z.string().optional().describe('Folder path (omit or "" for the vault root)'),
            sort_by: z.enum(['name', 'modified', 'created', 'size']).optional().describe('Sort results by this field'),
            sort_order: z.enum(['asc', 'desc']).default('asc').describe('Sort direction (default: asc)'),
            file_types: z.array(z.string().max(20)).max(20).optional()
                .describe("Only include files with these extensions (e.g. ['.md']). Folders are always included."),
            recursive: z.boolean().default(false).describe('Also list subfolders'),
            depth: z.number().int().min(1).max(MAX_LIST_DEPTH).optional()
                .describe(`Maximum depth when recursive (default and maximum: ${MAX_LIST_DEPTH})`),
        },
    }, guarded(({ path, sort_by, sort_order, file_types, recursive, depth }) => {
        const folder = ctx.vault.getFolder(path);
        if (!folder) return deniedResult();

        const maxDepth = recursive ? (depth ?? MAX_LIST_DEPTH) : 1;
        const items: ListItem[] = [];
        let truncated = false;

        // Only items that pass the ACL count toward the limit, so `truncated`
        // never reveals whether blocked items exist.
        const add = (item: ListItem): boolean => {
            if (items.length >= MAX_LIST_ITEMS) {
                truncated = true;
                return false;
            }
            items.push(item);
            return true;
        };

        const walk = (current: TFolder, level: number): void => {
            for (const child of current.children) {
                if (truncated) return;
                if (child instanceof TFolder) {
                    if (!ctx.vault.isFolderAllowed(child)) continue;
                    if (!add({ name: child.name, path: child.path, type: 'folder', mtime: 0, ctime: 0, size: 0 })) return;
                    if (level < maxDepth) walk(child, level + 1);
                } else if (child instanceof TFile) {
                    if (!ctx.vault.isFileAllowed(child)) continue;
                    if (file_types && file_types.length > 0 && !file_types.some(ext => child.name.endsWith(ext))) continue;
                    if (!add({
                        name: child.name,
                        path: child.path,
                        type: 'file',
                        mtime: child.stat.mtime,
                        ctime: child.stat.ctime,
                        size: child.stat.size,
                    })) return;
                }
            }
        };
        walk(folder, 1);

        if (sort_by) {
            const key: Record<string, (item: ListItem) => number> = {
                modified: item => item.mtime,
                created: item => item.ctime,
                size: item => item.size,
            };
            items.sort((a, b) => {
                const cmp = sort_by === 'name' ? a.name.localeCompare(b.name) : key[sort_by](a) - key[sort_by](b);
                return sort_order === 'desc' ? -cmp : cmp;
            });
        }

        const result = items.map(({ name, path: itemPath, type }) => ({ name, path: itemPath, type }));
        return {
            structuredContent: { items: result, truncated },
            content: [{ type: 'text' as const, text: JSON.stringify({ items: result, truncated }, null, 2) }],
        };
    }));
}
