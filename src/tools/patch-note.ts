import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MAX_EDIT_LENGTH, WRITE_IDEMPOTENT_ANNOTATIONS } from './constants';
import { deniedResult, errorResult, guarded, textResult } from './common';
import type { ToolContext } from './common';

export function registerPatchNote(mcp: McpServer, ctx: ToolContext): void {
    mcp.registerTool('patch_note', {
        description: 'Find-and-replace in a markdown note: replaces the single occurrence of old_string with new_string.',
        annotations: WRITE_IDEMPOTENT_ANNOTATIONS,
        inputSchema: {
            path: z.string().describe("Vault-relative path (e.g. 'Notes/project.md')"),
            old_string: z.string().min(1).max(MAX_EDIT_LENGTH).describe('Exact text to find in the note; must occur exactly once'),
            new_string: z.string()
                .max(MAX_EDIT_LENGTH, `Replacement exceeds maximum length of ${MAX_EDIT_LENGTH} characters`)
                .describe('Text to replace it with'),
        },
    }, guarded(async ({ path, old_string, new_string }) => {
        const file = ctx.vault.getFile(path, { markdownOnly: true });
        if (!file) return deniedResult();
        const content = await ctx.app.vault.read(file);
        const first = content.indexOf(old_string);
        if (first === -1) return errorResult('old_string not found in the note.');
        if (content.indexOf(old_string, first + old_string.length) !== -1) {
            return errorResult('old_string matches more than one location. Include more context to make it unique.');
        }
        const updated = content.slice(0, first) + new_string + content.slice(first + old_string.length);
        await ctx.app.vault.modify(file, updated);
        return textResult(`Patched ${file.path}`);
    }));
}
