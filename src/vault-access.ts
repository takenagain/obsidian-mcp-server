// The only place where client-supplied paths meet the Obsidian vault API.
// Every tool resolves paths through VaultAccess; none calls
// getAbstractFileByPath with raw client input.

import { TExternalFile, TFile, TFolder, getAllTags } from 'obsidian';
import type { App, TAbstractFile } from 'obsidian';
import {
    aclKey,
    areFileTagsBlocked,
    isMarkdownPath,
    isPathBlocked,
    isResolvedVaultPath,
    isTagBlocked,
    validateVaultPath,
} from './security';
import type { AccessRules } from './security';

export class VaultAccess {
    constructor(
        private readonly app: App,
        private readonly getRules: () => AccessRules,
    ) {}

    /** True for files that live outside the vault (Obsidian 1.14.4+ TExternalFile). */
    private isExternal(file: TAbstractFile): boolean {
        // TExternalFile is undefined on Obsidian versions that predate it.
        if (typeof TExternalFile === 'function' && file instanceof TExternalFile) return true;
        return file.path.startsWith('file:');
    }

    /** Tags of a file, or null when Obsidian has no metadata for it. */
    fileTags(file: TFile): string[] | null {
        const cache = this.app.metadataCache.getFileCache(file);
        return cache ? (getAllTags(cache) ?? []) : null;
    }

    /** ACL for a file object that came from the vault index. */
    isFileAllowed(file: TFile): boolean {
        if (this.isExternal(file)) return false;
        if (validateVaultPath(file.path) !== file.path) return false;
        const rules = this.getRules();
        if (isPathBlocked(file.path, rules)) return false;
        const cache = this.app.metadataCache.getFileCache(file);
        const tags = cache ? (getAllTags(cache) ?? []) : null;
        return !areFileTagsBlocked(tags, cache !== null, rules);
    }

    /** ACL for a folder object that came from the vault index. */
    isFolderAllowed(folder: TFolder): boolean {
        if (folder.isRoot()) return true;
        if (validateVaultPath(folder.path) !== folder.path) return false;
        return !isPathBlocked(folder.path, this.getRules());
    }

    isTagAllowed(tag: string): boolean {
        return !isTagBlocked(tag, this.getRules());
    }

    /** All vault files the client may see. */
    allowedFiles(markdownOnly: boolean): TFile[] {
        return this.app.vault.getFiles().filter(f =>
            (!markdownOnly || f.extension === 'md') && this.isFileAllowed(f));
    }

    /** Resolve an existing, allowed vault file. Returns null for anything else. */
    getFile(rawPath: unknown, options: { markdownOnly: boolean }): TFile | null {
        const path = validateVaultPath(rawPath);
        if (path === null) return null;
        if (options.markdownOnly && !isMarkdownPath(path)) return null;
        if (isPathBlocked(path, this.getRules())) return null;
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) return null;
        if (!isResolvedVaultPath(file.path, path)) return null;
        if (!this.isFileAllowed(file)) return null;
        return file;
    }

    /** Resolve an existing, allowed folder. An omitted or empty path means the vault root. */
    getFolder(rawPath: unknown): TFolder | null {
        if (rawPath === undefined || rawPath === '' || rawPath === '/') {
            return this.app.vault.getRoot();
        }
        const path = validateVaultPath(rawPath);
        if (path === null) return null;
        if (isPathBlocked(path, this.getRules())) return null;
        const folder = this.app.vault.getAbstractFileByPath(path);
        if (!(folder instanceof TFolder)) return null;
        if (!isResolvedVaultPath(folder.path, path)) return null;
        if (!this.isFolderAllowed(folder)) return null;
        return folder;
    }

    /**
     * Validate a destination for a new file or folder. The path must be valid,
     * allowed, free (nothing indexed there, case-insensitively), and its parent
     * must not be blocked. For files it must end in ".md".
     */
    getNewPath(rawPath: unknown, options: { markdown: boolean }): string | null {
        const path = validateVaultPath(rawPath);
        if (path === null) return null;
        if (options.markdown && !isMarkdownPath(path)) return null;
        if (isPathBlocked(path, this.getRules())) return null;
        if (this.isTaken(path)) return null;
        return path;
    }

    /**
     * True when any indexed file or folder has this path, or one that differs
     * only in case or Unicode form. A case-insensitive file system would map
     * such a path onto the existing entry.
     */
    private isTaken(path: string): boolean {
        if (this.app.vault.getAbstractFileByPath(path) !== null) return true;
        const key = aclKey(path);
        return this.app.vault.getAllLoadedFiles().some(f => aclKey(f.path) === key);
    }

    /**
     * Create the missing parent folders of a validated new path. Throws when an
     * ancestor is a file, or exists only under another case or Unicode spelling
     * (the file system would then write into that folder, outside the index).
     */
    async ensureParentFolder(path: string): Promise<void> {
        const parents = path.split('/').slice(0, -1);
        for (let depth = 1; depth <= parents.length; depth++) {
            const ancestor = parents.slice(0, depth).join('/');
            const existing = this.app.vault.getAbstractFileByPath(ancestor);
            if (existing instanceof TFolder) continue;
            if (existing !== null || this.isTaken(ancestor)) throw new Error('Parent folder conflict');
            await this.app.vault.createFolder(parents.join('/'));
            return;
        }
    }

    /**
     * True when every file that links to `file` is visible to the client.
     * Renaming a file makes Obsidian rewrite the links in those files, so a
     * rename must not go ahead when one of them is blocked.
     */
    areLinkingFilesAllowed(file: TFile): boolean {
        const links = this.app.metadataCache.resolvedLinks;
        for (const source of Object.keys(links)) {
            if (!Object.prototype.hasOwnProperty.call(links[source], file.path)) continue;
            const linking = this.app.vault.getAbstractFileByPath(source);
            if (!(linking instanceof TFile) || !this.isFileAllowed(linking)) return false;
        }
        return true;
    }
}
