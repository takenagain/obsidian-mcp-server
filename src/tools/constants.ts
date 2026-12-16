import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';

/** The single message returned for every denial, missing file, or failure. */
export const ACCESS_DENIED_MSG = 'Access denied or resource not found.';

export const MAX_APPEND_LENGTH = 50000;
export const MAX_EDIT_LENGTH = 100000;
export const MAX_CREATE_LENGTH = 100000;
export const MAX_QUERY_LENGTH = 500;
export const MAX_CONTENT_SEARCH_RESULTS = 50;
export const MAX_SNIPPET_LENGTH = 200;
export const MAX_MATCHES_PER_FILE = 20;
export const MAX_RECENT_NOTES = 50;
export const MAX_LIST_DEPTH = 10;
export const MAX_LIST_ITEMS = 2000;

export const READ_ONLY_ANNOTATIONS: ToolAnnotations = {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
};

export const WRITE_ANNOTATIONS: ToolAnnotations = {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
};

export const WRITE_IDEMPOTENT_ANNOTATIONS: ToolAnnotations = {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
};

export const DESTRUCTIVE_ANNOTATIONS: ToolAnnotations = {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: false,
};
