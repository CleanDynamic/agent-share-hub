# CL-05: before

Read against main at `7fb30df` (20 December 2026). The series was written against `359d41508`; where the code differs it is listed under Differences. CL-04 has merged (`ce8a312` is on main), so CL-05 does not wait on it.

## Assumptions

### The Result tile's payload (`src/lib/build/graph.ts`)

- A result is a `RESULT_TYPE` node (`"result"`), top-level, with `uses: [{ kind: "output", node_id }]` naming the step it came from. Confirmed.
- `resultFactsOf(node)` reads `link` (`url`), `mediaIds` (`media_ids`, or the one `media_id`), `file` (`file_name` + `media_id`, kind from `fileKindOf`), `model` (`kind === TRAINED_MODEL`), `detail` (the newer kinds) and `caption`. At most one of link, media, file and model is set. Confirmed.
- `RESULT_KINDS` is the eight newer output types stored in `payload.kind`: text, audio, deployed, table, message, external_change, metric, offline. `ResultDetail` is their parsed form. Confirmed.
- `TRAINED_MODEL` is `"trained-model"`, the one kind a result states outright; `isTrainedModel` and `trainedModelOf` read it, with `base_model` and `method`. Confirmed.
- `fileKindOf` gives `text | code | pdf | picture | spreadsheet | other`. An `.html` and a `.json` are both `code`; an `.ipynb` is `other`. So the kind suggestion reads the file name's extension itself, not only `fileKindOf`.
- No payload key `counts`, `main` or a result kind of the register's `built` list exists today. `setNodeFields` allows only `summary, url, media_id, kind, base_model, method` on a result, and refuses a `kind` that is not `TRAINED_MODEL`.

### How a build lists its results today

- `ListResult` (`buildListModel.ts`) is `{ id, title, holds, facts, from }`; `from` is the number of the step named by the result's first `output` use. The List, the Map and the sandbox build it from the tree (`SandboxPage.tsx` `listFacts`, the fixtures). It carries no answer about whether the result counts.
- A result's session is the session of the step it came from: `sessionGroups(steps, making.sessions, making.session_tools, making.sessions_meta)` gives each group its top-level `stepNumbers`.

### Every reader of `built`

- **derive** (`derive.ts`, "What was built"): today every result gives a value by what it holds (pictures, video, audio, text or pdf, table or metric, trained model), a dataset File tile gives Dataset, scheduled agents plus tools give Automation workflow, prompt-only builds with a system role or variables give Prompt library, code with nothing deployed gives Script or tool. A deployed result that opens a page only suggests Web app (CL-02).
- **The card lines** (`lines.ts`): `classificationLines` and `classificationFacts` read `shownValues(c, "built").values[0]`, so the first value is the one shown.
- **`shapeFromBuilt`** (`facets.ts`): the old `shape` from the first value that maps (`SHAPE_OF_BUILT`), on Save (`useClassificationCard.ts`).
- `ruleTests.test.ts` keeps the 16 `built` rows as `it.todo` under "waits for CL-05".

## Differences

- **A third field.** Part 2 says each counted result's kind is confirmed by the builder, so the confirmed kind is stored too: `built`, a register `built` id, beside `counts` and `main`. Without it the confirmation had nowhere to go.
- **Old builds read as today.** Part 1 says old builds read as today; Part 3 says a result whose `counts` is absent gives suggestions, never values. Both hold only if the new rule starts once the builder has answered: a build where no result carries `counts` derives exactly as today (and gets the suggestions beside it); once any result is answered, the What was built list comes only from results with `counts: true`. Until CL-07 draws the window, no build is answered, so nothing on the site changes. Put under Questions.
- **AG has not merged.** "An agent's saved setup (AG)" and "AG teams marked as the result" have no tile yet. Those kinds come only from the builder's own `built` mark; nothing suggests them from the tiles.

## Plan

- Part 0: this file -> verified by: reading the code (no test).
- Part 1: `src/lib/classify/results.ts`: `resultMarksOf` reads `counts`, `main` and `built` from a result's payload; `mainResultOf` gives at most one main (the first, by position); `markMain` writes `main` on one and takes it off the rest; `suggestedCounts` gives, for a build with results and none answered, `true` for each session's last output and `false` for a picture that says it shows the build -> verified by: `results.test.ts`.
- Part 2: `suggestResultKind` reads what the tile holds into a register `built` id with its alternatives -> verified by: `results.test.ts` (every row of the table, and a remote MCP server with no repository).
- Part 3: `deriveClassification` gives What was built from counted results by their kind (`scope: result`), the main result first; unanswered results give suggestions; `counts: false` gives nothing; a build with no answer derives as today. Turn on the 16 `built` rows of `ruleTests.test.ts` -> verified by: `derive.test.ts`, `ruleTests.test.ts`, `facets.test.ts` (shape), `lines` via the card line test.
- Checks: `npm test`, lint, typecheck.
