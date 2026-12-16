# Local Vault MCP

An Obsidian desktop plugin that runs a Model Context Protocol (MCP) server for the vault it is installed in. AI clients on the same computer can read, search, and edit notes in that vault.

- Listens on `127.0.0.1` only. It is not reachable from other computers.
- Every request needs a bearer token.
- Requests with a `Host` header other than `127.0.0.1:<port>` or `localhost:<port>` are refused, and so is any request that has an `Origin` header. This blocks web pages, including DNS-rebinding attacks.
- Only files inside the vault are reachable. Paths with `:`, `\`, a leading `/`, `.` or `..` segments, hidden segments (such as `.obsidian` or `.git`), or invisible characters (zero-width characters, variation selectors, soft hyphens, non-ASCII spaces) are refused. Notes whose names contain such characters are not reachable.
- The plugin makes no outbound network connections.

## Build

Requirements: Node.js 22 or later, and pnpm.

```sh
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

`pnpm build` writes `main.js` to the project root.

## Install

1. Create the folder `<vault>/.obsidian/plugins/local-vault-mcp/`.
2. Copy `main.js` and `manifest.json` into it.
3. In Obsidian, open Settings > Community plugins and turn on "Local Vault MCP".

## Settings

- **Server port**: default `27123`. The server restarts when you change it.
- **Auth token**: generated on first start (64 hex characters). Copy it from the settings tab. "Regenerate" replaces it, and clients using the old token stop working. The token is stored in `<vault>/.obsidian/plugins/local-vault-mcp/data.json`. Keep that file out of any sync or backup that leaves this computer.
- **Blacklist**: one rule per line, case-insensitive.
  - A path rule such as `Secret/` blocks every path that starts with `Secret`.
  - A tag rule such as `#secret` blocks notes tagged `#secret` or a nested tag such as `#secret/project`.
  - While tag rules exist, a note that Obsidian has not indexed yet is blocked.

## Client configuration

Endpoint: `http://127.0.0.1:<port>/mcp` (Streamable HTTP, stateless, POST only).

Header: `Authorization: Bearer <token>`

Example for a client that takes a JSON server list:

```json
{
  "mcpServers": {
    "vault": {
      "type": "http",
      "url": "http://127.0.0.1:27123/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

## Tools

| Tool | Purpose |
|------|---------|
| `read_note` | Read a file by vault-relative path. |
| `create_note` | Create a new `.md` note. Missing parent folders are created. Fails if the path is taken. |
| `edit_note` | Replace the content of an existing `.md` note. |
| `append_note` | Append or prepend text to an existing `.md` note. |
| `patch_note` | Replace one exact, unique occurrence of a string in a `.md` note. |
| `rename_note` | Rename or move a `.md` note to a new `.md` path. Refused when a blocked note links to it, because Obsidian would rewrite that link. |
| `delete_note` | Move a `.md` note to the trash. |
| `create_folder` | Create a folder, including missing parents. |
| `list_folder` | List a folder (default: root), with optional sorting, extension filter, and recursion (depth 10 or less, 2000 items or fewer). |
| `search_content` | Case-insensitive plain-text search in notes, optionally inside one folder. |
| `list_all_tags` | Tags used in accessible notes, with counts. |
| `list_recent_notes` | Most recently modified notes. |
| `get_note_metadata` | Frontmatter, tags, headings, and links of a note. |
| `get_active_file` | Content of the note open in Obsidian. |

Every tool applies the blacklist. A denied, missing, or failed request returns the same message: "Access denied or resource not found."

## License

MIT. See `LICENSE`.
