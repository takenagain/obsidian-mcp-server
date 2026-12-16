import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isMarkdownPath, isResolvedVaultPath, validateVaultPath } from '../src/security';

test('accepts ordinary vault-relative paths', () => {
    assert.equal(validateVaultPath('Notes/Meeting.md'), 'Notes/Meeting.md');
    assert.equal(validateVaultPath('a.md'), 'a.md');
    assert.equal(validateVaultPath('Projects/Sub folder/x y.md'), 'Projects/Sub folder/x y.md');
    assert.equal(validateVaultPath('Projects/'), 'Projects');
});

test('rejects external-file paths and anything with a colon', () => {
    assert.equal(validateVaultPath('file:/etc/hosts'), null);
    assert.equal(validateVaultPath('file:///etc/hosts'), null);
    assert.equal(validateVaultPath('C:/Windows/win.ini'), null);
    assert.equal(validateVaultPath('Notes/a:b.md'), null);
});

test('rejects absolute paths', () => {
    assert.equal(validateVaultPath('/etc/hosts'), null);
    assert.equal(validateVaultPath('//server/share/x.md'), null);
    assert.equal(validateVaultPath('/'), null);
});

test('rejects traversal and dot segments', () => {
    assert.equal(validateVaultPath('../x'), null);
    assert.equal(validateVaultPath('a/../x.md'), null);
    assert.equal(validateVaultPath('..'), null);
    assert.equal(validateVaultPath('./x.md'), null);
    assert.equal(validateVaultPath('a/./x.md'), null);
    assert.equal(validateVaultPath('.'), null);
});

test('rejects backslashes', () => {
    assert.equal(validateVaultPath('\\Secret\\x'), null);
    assert.equal(validateVaultPath('\\Secret\\x.md'), null);
    assert.equal(validateVaultPath('Notes\\..\\x.md'), null);
});

test('rejects dot-prefixed (hidden) segments anywhere', () => {
    assert.equal(validateVaultPath('.obsidian/x'), null);
    assert.equal(validateVaultPath('.obsidian/plugins/evil/main.js'), null);
    assert.equal(validateVaultPath('.git/x'), null);
    assert.equal(validateVaultPath('.git/hooks/pre-commit'), null);
    assert.equal(validateVaultPath('Notes/.hidden/x.md'), null);
    assert.equal(validateVaultPath('.trash/x.md'), null);
});

test('rejects NUL, control and ambiguous characters', () => {
    assert.equal(validateVaultPath('a\u0000.md'), null);
    assert.equal(validateVaultPath('a\n.md'), null);
    assert.equal(validateVaultPath('a\u007f.md'), null);
    assert.equal(validateVaultPath('Secret\u00a0/x.md'), null);
    assert.equal(validateVaultPath('a\u200b.md'), null);
    assert.equal(validateVaultPath('a\u202e.md'), null);
    assert.equal(validateVaultPath('a\u2028.md'), null);
});

test('rejects invisible format characters and non-ASCII spaces', () => {
    assert.equal(validateVaultPath('Sec\u00adret/x.md'), null); // soft hyphen
    assert.equal(validateVaultPath('a\u200d.md'), null); // zero-width joiner
    assert.equal(validateVaultPath('Secret\ufe0f/x.md'), null); // variation selector
    assert.equal(validateVaultPath('Secret\u034f/x.md'), null); // combining grapheme joiner
    assert.equal(validateVaultPath('a\u3164.md'), null); // Hangul filler
    assert.equal(validateVaultPath('a\udb40\udc20.md'), null); // tag character
    assert.equal(validateVaultPath('a\ud800.md'), null); // lone surrogate
    assert.equal(validateVaultPath('Secret\u3000/x.md'), null); // ideographic space
    assert.equal(validateVaultPath('Secret\u2009/x.md'), null); // thin space
    assert.equal(validateVaultPath('Caf\u00e9 \u{1F600}.md'), 'Caf\u00e9 \u{1F600}.md');
});

test('rejects empty, oversized, non-string, empty segments, and trailing dot or space', () => {
    assert.equal(validateVaultPath(''), null);
    assert.equal(validateVaultPath(undefined), null);
    assert.equal(validateVaultPath(42), null);
    assert.equal(validateVaultPath('a'.repeat(1025)), null);
    assert.equal(validateVaultPath('a//b.md'), null);
    assert.equal(validateVaultPath('Secret./x.md'), null);
    assert.equal(validateVaultPath('Secret /x.md'), null);
    assert.equal(validateVaultPath(' Secret/x.md'), null);
});

test('returns NFC-normalized paths', () => {
    const nfd = 'Cafe\u0301.md';
    assert.equal(validateVaultPath(nfd), 'Caf\u00e9.md');
});

test('markdown extension check', () => {
    assert.equal(isMarkdownPath('a.md'), true);
    assert.equal(isMarkdownPath('A.MD'), false);
    assert.equal(isMarkdownPath('a.Md'), false);
    assert.equal(isMarkdownPath('.md'), false);
    assert.equal(isMarkdownPath('a.js'), false);
    assert.equal(isMarkdownPath('a.md.js'), false);
});

test('resolved file must be the requested vault path, never an external file', () => {
    assert.equal(isResolvedVaultPath('Notes/a.md', 'Notes/a.md'), true);
    assert.equal(isResolvedVaultPath('file:/etc/hosts', 'file:/etc/hosts'), false);
    assert.equal(isResolvedVaultPath('Notes/A.md', 'Notes/a.md'), false);
});
