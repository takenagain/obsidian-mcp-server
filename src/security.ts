// Path validation and access-control rules.
//
// This module must stay free of any runtime import of 'obsidian' so that it
// can be unit tested in plain Node. Every tool goes through validateVaultPath()
// before a path reaches the Obsidian API.

/** Longest path accepted from a client. */
export const MAX_PATH_LENGTH = 1024;

// Rejected anywhere in a path: control characters (Cc), format characters
// (Cf: soft hyphen, zero-width characters, bidi controls), lone surrogates (Cs),
// line and paragraph separators, and other default-ignorable code points
// (variation selectors, Hangul fillers). They are invisible or silently
// rewritten by Obsidian, so rejecting them keeps a single canonical spelling
// for every path, and ACL checks and file lookups agree.
const INVISIBLE_CHARS = /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u;
// Any space character other than the ASCII space (no-break spaces, ...).
const NON_ASCII_SPACE = /(?! )\p{Zs}/u;

/**
 * Validate a vault-relative path supplied by a client.
 *
 * Returns the canonical (NFC) path, or null when the path is rejected.
 * Rejected: empty, too long, non-string, control, invisible and non-ASCII
 * space characters, ':' (this also
 * blocks Obsidian's "file:" external-file paths), '\', a leading '/', empty
 * segments ("a//b"), and any segment that starts with '.' ('.', '..',
 * '.obsidian', '.git', ...) or ends with '.' or a space (Windows strips those).
 * A single trailing '/' is tolerated so that folder paths like "Projects/" work.
 */
export function validateVaultPath(input: unknown): string | null {
    if (typeof input !== 'string') return null;
    if (input.length === 0 || input.length > MAX_PATH_LENGTH) return null;
    if (INVISIBLE_CHARS.test(input) || NON_ASCII_SPACE.test(input)) return null;
    if (input.includes(':') || input.includes('\\')) return null;
    if (input.startsWith('/')) return null;

    const trimmed = input.endsWith('/') ? input.slice(0, -1) : input;
    if (trimmed.length === 0) return null;

    const normalized = trimmed.normalize('NFC');
    for (const segment of normalized.split('/')) {
        if (segment.length === 0) return null;
        if (segment.startsWith('.')) return null;
        if (segment.endsWith('.') || segment.endsWith(' ')) return null;
        if (segment.startsWith(' ')) return null;
    }
    return normalized;
}

/**
 * True when the path ends with the ".md" extension. Lower case only: Obsidian
 * treats "x.MD" as a non-markdown file.
 */
export function isMarkdownPath(path: string): boolean {
    return path.endsWith('.md') && path.length > 3;
}

/**
 * Decide whether a file object returned by Obsidian for a validated path is an
 * ordinary vault file. Obsidian can return files that live outside the vault
 * (TExternalFile, whose path starts with "file:"); those must never be used.
 */
export function isResolvedVaultPath(resolvedPath: string, requestedPath: string): boolean {
    if (resolvedPath.startsWith('file:')) return false;
    return resolvedPath === requestedPath;
}

/**
 * Key used for every ACL comparison and case-insensitive collision check:
 * compatibility-normalized (NFKC), then case-folded one code point at a time
 * by upper-casing and lower-casing. This folds variants that toLowerCase()
 * alone keeps apart, such as final sigma and sharp s. Over-folding only
 * blocks more.
 */
export function aclKey(value: string): string {
    let key = '';
    for (const ch of value.normalize('NFKC')) key += ch.toUpperCase().toLowerCase();
    return key;
}

/** Normalize a tag for comparison: strip leading '#', trailing '/', fold case. */
export function normalizeTag(tag: string): string {
    return aclKey(tag.trim().replace(/^#+/, '').replace(/\/+$/, ''));
}

export interface AccessRules {
    /** Path prefixes, ACL-normalized, without leading or trailing '/'. */
    readonly paths: readonly string[];
    /** Tags, normalized with normalizeTag(). */
    readonly tags: readonly string[];
}

/**
 * Parse the blacklist text from settings. One rule per line.
 * Lines starting with '#' are tag rules; all other non-empty lines are path rules.
 * In path rules, a backslash counts as '/', and empty and '.' segments are dropped, so
 * "/Secret/", "./Secret" and "Secret" are the same rule.
 */
export function parseBlacklist(text: string): AccessRules {
    const paths: string[] = [];
    const tags: string[] = [];
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (line.length === 0) continue;
        if (line.startsWith('#')) {
            const tag = normalizeTag(line);
            if (tag.length > 0) tags.push(tag);
        } else {
            const segments = line.replace(/\\/g, '/').split('/').filter(seg => seg !== '' && seg !== '.');
            const path = aclKey(segments.join('/'));
            if (path.length > 0) paths.push(path);
        }
    }
    return { paths, tags };
}

/**
 * Path rules are prefix rules on the case-folded path: "Secret/" blocks
 * "Secret/a.md" and also "Secretary.md". This errs on the side of blocking.
 */
export function isPathBlocked(path: string, rules: AccessRules): boolean {
    const key = aclKey(path);
    return rules.paths.some(rule => key.startsWith(rule));
}

/** A tag is blocked when it equals a rule or is nested under one (rule/child). */
export function isTagBlocked(tag: string, rules: AccessRules): boolean {
    const key = normalizeTag(tag);
    return rules.tags.some(rule => key === rule || key.startsWith(rule + '/'));
}

/**
 * Tag check for one file. `tags` is the file's tag list, or null when Obsidian
 * has no metadata for it yet. With tag rules configured, a file without
 * metadata is denied (fail closed).
 */
export function areFileTagsBlocked(
    tags: readonly string[] | null,
    hasMetadata: boolean,
    rules: AccessRules,
): boolean {
    if (rules.tags.length === 0) return false;
    if (!hasMetadata) return true;
    return (tags ?? []).some(tag => isTagBlocked(tag, rules));
}
