import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ToolContext } from './common';
import { registerAppendNote } from './append-note';
import { registerCreateFolder } from './create-folder';
import { registerCreateNote } from './create-note';
import { registerDeleteNote } from './delete-note';
import { registerEditNote } from './edit-note';
import { registerGetActiveFile } from './get-active-file';
import { registerGetNoteMetadata } from './get-note-metadata';
import { registerListAllTags } from './list-all-tags';
import { registerListFolder } from './list-folder';
import { registerListRecentNotes } from './list-recent-notes';
import { registerPatchNote } from './patch-note';
import { registerReadNote } from './read-note';
import { registerRenameNote } from './rename-note';
import { registerSearchContent } from './search-content';

export function registerTools(mcp: McpServer, ctx: ToolContext): void {
    registerReadNote(mcp, ctx);
    registerCreateNote(mcp, ctx);
    registerEditNote(mcp, ctx);
    registerAppendNote(mcp, ctx);
    registerPatchNote(mcp, ctx);
    registerRenameNote(mcp, ctx);
    registerDeleteNote(mcp, ctx);
    registerCreateFolder(mcp, ctx);
    registerListFolder(mcp, ctx);
    registerSearchContent(mcp, ctx);
    registerListAllTags(mcp, ctx);
    registerListRecentNotes(mcp, ctx);
    registerGetNoteMetadata(mcp, ctx);
    registerGetActiveFile(mcp, ctx);
}
