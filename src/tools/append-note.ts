import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MAX_APPEND_LENGTH, WRITE_ANNOTATIONS } from './constants';
import { deniedResult, guarded, textResult } from './common';
import type { ToolContext } from './common';

export function registerAppendNote(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('append_note', {
        description: 'Add text to the end (mode "append") or the beginning (mode "prepend") of an existing markdown note.',
        annotations: WRITE_ANNOTATIONS,
        inputSchema: {
            path: z.string().describe("Vault-relative path (e.g. 'Notes/Meeting.md')"),
            content: z.string()
                .max(MAX_APPEND_LENGTH, `Content exceeds maximum length of ${MAX_APPEND_LENGTH} characters`)
                .describe('Content to append (or prepend)'),
            mode: z.enum(['append', 'prepend']).default('append')
                .describe('Add content at the end (append) or the beginning (prepend) of the note'),
        },
    }, guarded(async ({ path, content, mode }) => {
        const file = ctx.vault.getFile(path, { markdownOnly: true });
        if (!file) return deniedResult();
        const existing = await ctx.app.vault.read(file);
        const updated = mode === 'prepend' ? content + '\n' + existing : existing + '\n' + content;
        await ctx.app.vault.modify(file, updated);
        return textResult(`${mode === 'prepend' ? 'Prepended to' : 'Appended to'} ${file.path}`);
    }));
}
