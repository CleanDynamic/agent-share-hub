# RT-03: custom entries

Branch `rt-03-custom-entries`. Pull request title: **RT-03 servers, tools and models that aren't listed**.

Decision 7. Match:
- `01-proposed-picker.jpg`: its two rows "Add another MCP server" and "Paste an MCP config";
- `04-proposed-server-by-hand.jpg`;
- `05-proposed-pasted-config.jpg`;
- `08-proposed-another-model.jpg`.

## Part 0

Plan file. Record:
- how a typed tool name is stored today (`service` as typed) and how it is drawn (initials in `tileRecipes`);
- how a typed model is stored (`MODEL_TYPED_MAX`);
- what the redaction module removes.

## Part 1: the shape

- A custom entry lives in the payload where the name would go. It is an object with `custom: true` and these fields:
  - `name` (up to 60 characters);
  - `link` (optional: URL, npm package or repo);
  - `kind`: `harness`, `tool`, `server` or `model`;
  - for a server: `runs_at` (`local` or `web`) and `made_by` (`maker` or `other`);
  - for a model: `model_kind` (`hosted`, `checkpoint`, `fine_tune` or `lora`), `built_on` (a model id or another custom model) and `ran_in` (a tool id or custom tool).
- Readers that expect a string get the name through one function, `labelOf`. Old payloads with a plain string still read as they do.

## Part 2: a server that isn't listed

- Add "Add another MCP server" under the tool picker's list, after a rule.
- It opens a screen in the same progression window, titled "Which MCP server?", with rows:
  - Name;
  - Link;
  - Where it ran (Local (stdio), Remote (HTTP));
  - Made by (the app's maker, Someone else).
- Next continues to Add a tool's next question, with MCP server already chosen.

## Part 3: a pasted config

- Add "Paste an MCP config". It opens a screen with a text area.
- It reads the `mcpServers` object of Claude's, Cursor's or a `.mcp.json` config, and the shape the other harnesses in `research/exports.csv` document where they differ. For each server it keeps:
  - the name;
  - `url`, or `command` and `args`.
- It drops every value under `env` and `headers`, and any argument that looks like a key (use the redaction module's patterns).
- Below the text area it lists the servers it found:
  - each with its mark, where it ran, and whether the registry lists it;
  - then one line "Not saved: the value of NAME" for each value dropped.
- The primary button reads "Add n". It adds one Tool tile per server.

## Part 4: a model that isn't listed

- `ModelPicker`'s typed row becomes "Another model". It opens a screen titled "Which model?" with rows:
  - Name;
  - Kind;
  - Built on (a `ModelPicker`);
  - Ran in (a `ToolPicker`);
  - Link (optional).
- A plain typed name with nothing else still saves as today.

## Part 5: drawing custom entries

- A custom entry draws its initials in the tile's logo place (the existing initials), with its connection mark after the name where it has one.
- Its link shows in the details panel.

## Part 6: saved for reuse

- Write a migration (do not apply it) for `custom_entries`. It has:
  - `id`;
  - `user_id` (references auth users);
  - `kind`;
  - `name`;
  - `normalised_name`;
  - `fields` (jsonb);
  - `created_at`, `last_used_at`.

  RLS lets an owner read and write their own rows only. Add an index on `(user_id, kind, normalised_name)`.
- The pickers show the maker's own custom entries under the build's own. If the table doesn't exist yet, skip that group without an error.

## Checks

- **Unit tests:**
  - the config parser keeps names, URLs and commands, drops every `env` and `headers` value, and reports each by name;
  - a custom entry round-trips through the payload;
  - `labelOf` reads old string payloads.
- **Playwright:** `e2e/routes/custom.spec.ts` takes `04`, `05` and `08` beside the reference pictures.
