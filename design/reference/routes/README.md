# Routes and custom tools: the reference

The target for the RT series (`design/prompts/rt-series/`). Every picture is the real composer or build page, on the inheritance tax build (`e2e/fixtures/map-visualiser`, `iht`), in the dusk theme. The `today` pictures are main as it was on 16 December 2026. The `proposed` pictures are the same pages with the change drawn over them by `source/rt.js.txt`. Nothing in them is in the code yet.

The GitHub route and the two Haiku subagents on Step 6 are example data added for the pictures. The fixture does not hold them.

## Pictures

| Picture | Shows |
| --- | --- |
| `01-today-picker.jpg` | Add a tool refuses Higgsfield: "Higgsfield is an AI tool. Add it to a session or a prompt." |
| `01-proposed-picker.jpg` | Higgsfield picked, with its jobs under its name; below a rule, "Add another MCP server" and "Paste an MCP config". The question reads "Which tool?", Question 1 of 6. |
| `02-today-connection.jpg` | How was it connected?, as it is |
| `02-proposed-server.jpg` | The same screen with a "Which server" row: the maker's own server, or another by link, npm package or repo |
| `03-proposed-models.jpg` | New Question 3, "Which models did it run?": the tool's models as choices, Show all, Another model |
| `04-proposed-server-by-hand.jpg` | A server that isn't listed: Name, Link, Where it ran, Made by |
| `05-proposed-pasted-config.jpg` | A pasted `mcpServers` config: the servers found, which are listed, and "Not saved: the value of REPLICATE_API_TOKEN." |
| `06-today-step.jpg` | Step 6 in the composer, selected, with one Model row |
| `06-proposed-step.jpg` | Step 6 with its route line, its subagents as 6.3 and 6.4, the session head's tool marks, and Route in place of Model in the details panel, moved to the top |
| `07-proposed-model-picker.jpg` | The model picker grouped by the route ("Claude Code runs"), each model's role on the right, and Another model |
| `08-proposed-another-model.jpg` | A model that isn't listed: Name, Kind (Hosted, Checkpoint, Fine-tune, LoRA), Built on, Ran in, Link |
| `09-today-build-page.jpg`, `09-proposed-build-page.jpg` | The build page, desktop: the route under the step title, the subagents, the session head's marks and its model line |
| `10-today-phone.jpg`, `10-proposed-phone.jpg` | The same on a phone: the route wraps, each link stays whole |

## Measures and words (from the pictures)

- **Route line:** 13/18 `--font-ui`, `--text2`; logos 16; gap 6; links joined by "›" in the muted ink; each link and the "›" before it never break apart. It sits 6 under the step title, in the composer and on the build page.
- **Connection mark:** "MCP" (or "API", "CLI", "Plugin") in `--font-data` 11/15, 1px border in the line colour, radius 4, padding 0 4. It sits after the tool's name, never in place of its logo.
- **Session head:** the tools the session's steps used, as 14 logos with their connection mark, after the harness name.
- **Subagent:** a part of the step, drawn as the existing nested card ("6.2 Part of Step 6"): number, the model's 14 logo, "Subagent · <model>", title, then "Its own conversation: n messages." and what it returned.
- **Details panel:** a Route section directly under the head, with rows Harness, Through (one per tool, with its mark and where it ran), Model, Subagents.
- **Model picker:** groups headed "<harness> runs" and "Through <tool>" in 13/16 muted; each row 16 logo, name, and the role on the right in 13 muted; retired models muted with "Retired <date>"; a rule; "+ Another model".
- **Dialogs:** the existing progression window (`ProgressionWindow`), its rows and choices. New rows use the 120 label column the pictures show.

## Research

`research/` holds two research passes (Perplexity, 16 December 2026) and the four tables merged from them.

- `pass-1.md`, `pass-2.md`: the reports as received, with their sources.
- `products.csv`: one row per product or surface, with `jobs` in the series' numbering (below), each claim's source and `checked_date`. `on_site_today` says whether the registry already names it. `pass_` says which report it came from. Pass 1 used six jobs; they are mapped as 1→1, 2→2, 3→5, 4→6, 5→8, 6→9, with 3 and 4 added from its MCP columns.
- `models.csv`: one row per model or endpoint, with its id, release date, status with date, what it redirects to and where it runs.
- `combinations.csv`: real setups, each with its evidence kind (vendor docs, vendor tutorial, independent).
- `exports.csv`: how each harness exports a session, the format, and whether tool calls and model names are in it.

`U` means unverified, never "no". A doc page's date is not a release date.

The nine jobs:

1. Holds sessions.
2. Offers models.
3. MCP client: connects to MCP servers.
4. MCP server: has an official server that lets another harness operate it.
5. Other connection: API, CLI, plugin, extension, SDK.
6. Routes to other companies' models.
7. Runs work for others: sandbox, browser, container, GPU inference.
8. Hosts finished results.
9. Part of a finished product.

## Source

- `source/rt.js.txt`: the overlays that drew the proposed pictures.
- `source/frames.spec.ts.txt`: the walk that took every picture. Copy it under `e2e/` to run it; it needs the dev server.
- `source/merge.py.txt`: how the two passes were merged into the four tables.
