import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aclKey, areFileTagsBlocked, isPathBlocked, isTagBlocked, parseBlacklist } from '../src/security';

const defaults = parseBlacklist('Secret/\n#secret');

test('parses path and tag rules', () => {
    const rules = parseBlacklist('  Secret/ \n#Private\n\n/Archive/Old/\n##nested/tag/\n#\n');
    assert.deepEqual(rules.paths, ['secret', 'archive/old']);
    assert.deepEqual(rules.tags, ['private', 'nested/tag']);
});

test('path rules ignore empty and "." segments and backslashes', () => {
    const rules = parseBlacklist('./Secret/\n//Archive//Old/\n.\\Inbox\\Private\\\n./\n');
    assert.deepEqual(rules.paths, ['secret', 'archive/old', 'inbox/private']);
    assert.equal(isPathBlocked('Secret/x.md', rules), true);
    assert.equal(isPathBlocked('Inbox/Private/x.md', rules), true);
});

test('path rules are case-insensitive prefixes', () => {
    assert.equal(isPathBlocked('Secret/x.md', defaults), true);
    assert.equal(isPathBlocked('SECRET/x.md', defaults), true);
    assert.equal(isPathBlocked('secret/deep/x.md', defaults), true);
    assert.equal(isPathBlocked('Secretary.md', defaults), true);
    assert.equal(isPathBlocked('Notes/Secret/x.md', defaults), false);
    assert.equal(isPathBlocked('Public/x.md', defaults), false);
});

test('path rules fold compatibility characters', () => {
    // U+017F LATIN SMALL LETTER LONG S folds to "s" on case-insensitive file systems.
    assert.equal(isPathBlocked('\u017fecret/x.md', defaults), true);
});

test('ACL key folds case variants that toLowerCase keeps apart', () => {
    // Final sigma, small sigma and capital sigma are one letter on case-insensitive file systems.
    assert.equal(aclKey('\u03c2'), aclKey('\u03c3'));
    assert.equal(aclKey('\u03a3'), aclKey('\u03c3'));
    const greek = parseBlacklist('\u03a3\u03a7\u039f\u039b\u0397/');
    assert.equal(isPathBlocked('\u03c2\u03c7\u03bf\u03bb\u03b7/x.md', greek), true);
    // Cyrillic small rounded ve folds to ve.
    assert.equal(aclKey('\u1c80'), aclKey('\u0432'));
    // NFD and NFC spellings share one key.
    assert.equal(aclKey('Cafe\u0301'), aclKey('caf\u00e9'));
});

test('tag rules ignore case and the leading #', () => {
    assert.equal(isTagBlocked('#secret', defaults), true);
    assert.equal(isTagBlocked('#Secret', defaults), true);
    assert.equal(isTagBlocked('#SECRET', defaults), true);
    assert.equal(isTagBlocked('secret', defaults), true);
    assert.equal(isTagBlocked('##secret', defaults), true);
});

test('tag rules match nested tags but not other tags with the same prefix', () => {
    assert.equal(isTagBlocked('#secret/project', defaults), true);
    assert.equal(isTagBlocked('#Secret/Deep/Er', defaults), true);
    assert.equal(isTagBlocked('#secretary', defaults), false);
    assert.equal(isTagBlocked('#public', defaults), false);
});

test('file tag check: #Secret is blocked by rule #secret', () => {
    assert.equal(areFileTagsBlocked(['#Secret'], true, defaults), true);
    assert.equal(areFileTagsBlocked(['#work', '#Secret/x'], true, defaults), true);
    assert.equal(areFileTagsBlocked(['#work'], true, defaults), false);
    assert.equal(areFileTagsBlocked([], true, defaults), false);
});

test('file tag check fails closed without metadata when tag rules exist', () => {
    assert.equal(areFileTagsBlocked(null, false, defaults), true);
    const pathOnly = parseBlacklist('Secret/');
    assert.equal(areFileTagsBlocked(null, false, pathOnly), false);
});
