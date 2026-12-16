# AG-06: tools used

Branch `ag-06-tools-used`. Pull request title: **AG-06 built-in tools, calls and connections in four parts**.

Decision 6. Match the tile line in `05-proposed-tile-and-panel.jpg` and `05-proposed-calls-opened.jpg`.

## Part 0

Plan file. Record:
- `ToolConnection`, `runs_at` and RT-04's server field;
- what imports keep about tool calls (RT-10);
- every reader of `connection`.

## Part 1: built-in tools

- Add `builtInTools` to each harness entry in the registry. Each tool has:
  - its native name;
  - a plain category: Read files, Write files, Shell, Web search, Web fetch, Delegate, Plan, Ask, Schedule, Browser, Code execution, Other;
  - its source.
- Fill Claude Code from its tools reference (`Read`, `Write`, `Edit`, `Bash`, `Grep`, `Glob`, `WebFetch`, `WebSearch`, `Agent`, `Skill` and the rest). Then Codex, Gemini CLI and the provider tools of the OpenAI and Gemini APIs from their docs.
- Keep native names exactly. Store the category separately.
- A call to `Agent` (or `Task`, per AG-00's changed facts) is a delegation. It makes or links RT-06's subagent; it is never a plain tool.

## Part 2: tools used on a step

- A step or agent stores `tools_used`: the native names and how many calls each.
- They come from imports, or are added by the builder from the harness's list.
- The tile's line ends "Used tools: <categories>", with delegations counted: "2 delegated agents".
- "Show calls" opens the calls when the import kept them:
  - the tool name in `--font-data`;
  - the target;
  - a last line saying where they came from ("from the imported session").
- With no calls kept, Show calls is not drawn.

## Part 3: a connection in four parts

The integration payload gains four optional fields beside `connection`:

| Field | Values |
| --- | --- |
| `called_as` | built_in, function, mcp, api, sdk, cli, browser, manual |
| `through` | native, plugin, n8n, make, zapier, gateway, custom_code (or a custom entry) |
| `ran_at` | local_process, local_http, remote, container, vm, managed |
| `signed_in_with` | none, oauth, api_key, workload_identity, browser_login, other |

- RT-04's "How was it connected?" keeps its one screen. Its nine choices fill these four by a fixed table. For example:
  - "MCP server, Remote" fills `called_as: mcp`, `ran_at: remote`;
  - "Zapier, Make or n8n" fills `through`;
  - "API key" fills `signed_in_with`.
- "More detail" on that screen shows the four as separate rows.
- `connection` stays, worked out from the four, so every existing reader works.
- Copying a file between products by hand is a Manual step with the file's lineage, not a connection. Keep the old choice readable on old payloads.

## Part 4: the review and panel

The panel's Setup row "Tools" lists the categories, with "Built in" under it. RT's Through rows show the four parts in one line: "MCP · Remote · OAuth".

## Checks

- **Unit tests:**
  - native names map to categories;
  - `Agent` makes a delegation;
  - the nine old choices fill the four fields as the table says;
  - `connection` is unchanged for old payloads;
  - Show calls hides when no calls are kept.
- **Playwright:** take `05` and the opened calls beside the reference.
