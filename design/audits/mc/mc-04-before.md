# MC-04 before: the build format

Branch `claude/festive-noether-o681oh` (the session's branch stands in for `mc-04-build-format`). Written against main at `35f208f`: the prompts' `0d1c38e1f`, plus MC-00 to MC-03 merged.

## Assumptions

| The prompt says | Found |
| --- | --- |
| The reference README's outline is the starting point | `design/reference/connector/README.md`, "The build format, outline". Taken as written, with the additions listed under "Fields the outline lacks" below |
| Pieces use the kinds in `src/lib/build/tileSections.ts` and their section keys | `TILE_KINDS` is `prompt, manual, code, check, decision, file, tool, agent, team, result, system_prompt, dataset, retrieval, repo, session`. `prompt`, `manual` and `check` are steps (the tile rule, questions 1 and 2); `result` is the build's Result; `session` is the session. The kinds a step can hold are the other ten, plus the tile rule's `command` and `text` |
| Section keys per kind | Read from `sectionsOf(kind)`. Sections that are relations worked out from other tiles (`uses`, `outputs`, `madeBy`, `place`, `inside`, `versions`, `together`, `prompts`, `setup`, `extras`) are links in the format, not fields. A vitest test holds the schema's field keys to `sectionsOf` |
| `_shared/redact` is shared with `src/` | It is, by relative path: `src/lib/secrets/scan.ts` imports `../../../supabase/functions/_shared/secrets/kinds.ts`, and `src/test/secretCases.test.ts` imports `_shared/redact/index.ts`. `_shared/format/` uses the same path, and imports only `../redact/` |
| Lovable bundles a function from its folder and `_shared/` only | `src/test/edgeBundles.test.ts` holds it. It bundles TypeScript; nothing says it carries `.md` or `.json` files beside them, and `supabase/config.toml` sets no `static_files`. So the edge function reads the format's files from `_shared/format/files.ts`, a module generated from them by `scripts/format-files.mjs`, and a test fails if the two differ |
| JSON Schema 2020-12 | No 2020-12 validator is a dependency (the only `ajv` is eslint's, version 6, draft-07). No dependency is added: `_shared/format/validate.ts` reads the keywords the schema uses, and a test fails if the schema uses one it does not read |
| The tools are registered in the contract's order | Format comes first in the contract's tool table, so `get_build_format` and `check_build` are registered before `whoami` |
| One resource today, `buildgallery://node-types` | Kept. The format adds five: `openbuilds://format/openbuilds-build/v1/` + `schema.json`, `guide.md`, `style.md`, `examples/iht.json`, `examples/n8n.json` |
| One prompt today, `extract` | Kept. The five ready-made prompts are added beside it |
| The iht build from the fixture | `e2e/build-page/build.ts` (BP-00), which `e2e/fixtures/map-visualiser` re-exports as `seedFor("iht")`. Its step 9 holds a code file but no plan or commands; the example adds a plan and three commands inside step 9, hypothetical as the rest of the fixture is, so the example holds what Part 4 asks |
| Composed drafts, Sources, `list_my_work` | Not built yet (MC-05, MC-06, MC-08). The prompts name only tools that exist today, and say what to do until a draft can be created: give the builder the checked document |

## Where each outline field lives today

| Outline field | Lives today | Live |
| --- | --- | --- |
| `title` | `builds.title` | yes |
| `description` | `builds.outcome` | yes |
| `made_for` | `builds.made_for` (and `made_for_topic_id`) | yes |
| `result.summary`, `result.url`, `result.kind` | a `result` node: `payload.summary`, `payload.url` (or `builds.live_url`), `payload.kind` | yes |
| `result.files` | none: a result node names pictures (`build_media.node_id`), not files. In the format, piece keys | no home |
| `parts[].key`, `parts[].name` | `builds.making.workstreams[].key`, `.name` | yes |
| `parts[].sessions` | `making.sessions_meta[key].workstream` (the session names its part, not the other way round) | yes, inverted |
| `sessions[].key` | `build_sessions.session_key` (`typed-<uuid>` or an import id) | yes |
| `harness`, `model`, `date` | `making.sessions_meta[key].tool`, `.model`, `.date` | yes |
| `effort`, `cost`, `tokens` | `sessions_meta[key].effort`, `.cost` (+ `.currency`), `.tokens` (`SessionExtras`, `src/lib/build/sessionFacts.ts`) | yes |
| `setup[]` | a top-level node with `payload.setup = { session, kind }` (`src/lib/build/setup.ts`), kinds `instructions, skill, server, rule, workflow, plugin` | yes, other words: `instruction` is `instructions`, `mcp` is `server`, `hook` is `rule`; `agent` and `repository` have no setup kind; `workflow` and `plugin` have no format kind |
| `setup[].state` | none | no home |
| `steps[]` | `build_nodes` of type `prompt`, `manual_step`, `eval_run` (Check), in `position` order per `payload.session` | yes |
| `steps[].kind` `code_prompt` | a `prompt` node whose body is code (no separate type) | yes, as a reading |
| `steps[].text`, `model` | `payload.text`, `payload.model` | yes |
| `steps[].pieces` | nodes nested by `parent_id` (sent) or naming the step in `payload.made_by` (came back) — SW-02, SW-04 | yes |
| `steps[].events` | `build_events` (`kind` `milestone`, `breakage`, `deploy`, `note`; `produced_node_id`) | yes |
| `pieces[].role` | `parent_id` (sent) or `payload.made_by` (came back) | yes, as a reading |
| `pieces[].order` | `build_nodes.position` within the step; "Order not recorded" has no home | partly |
| `links` | `payload.uses: [{ kind: "output", node_id }]` on the step that uses a piece | yes |
| `classification.built`, `method`, `autonomy`, `stack` | `builds.classification`, derived in `src/lib/classify/derive.ts` (facets `built`, `method`, `autonomy`, `stack`) | yes |
| `gaps` | `build_nodes.is_gap` and the `gap` node type are a different thing (a problem left unsolved). Something the sources do not record has no home | no home |
| `{ value, source, source_ref }` | `build_nodes.source_ref` per node (`_shared/intake/source-ref.ts`), not per value; no `source` value per field | no home per value |

## Stored fields the outline lacks

Added to the format, each optional: a session's `title` (`sessions_meta.title`), its `currency` beside `cost`; a step's `fields` (the rest of its sections: a prompt's `response`, `settings`, `variables`; a Check's `passing`, `cases` and the rest); a piece's `name`; `pieces` on a session for a piece no step made; `key` on a setup item; a step's `command` for a command the builder ran by hand (TR Decision 6). Left out, as the composer's own: colours, `withAbove`, collapsed state, the map's keys, `contributor_id`, `open` requests, `post_doc`, cover and media, likes and counts.

## The tile rule's stored shapes

| Shape | In the format | Live today |
| --- | --- | --- |
| `command` payload | piece kind `command`, its `command` object (`text`, `shell`, `where`, `requested_by`, `harness`, `end`, `duration_ms`, `output`), `order` on the piece | no: no `command` node type, no reader of it (TR not run) |
| `text` payload, Plan variant | piece kind `text`, its `text` object (`variant`, `heading`, `body`, `plan.kind`, `plan.items[].recorded_state`, `states_from`, `states_at`, `revision_of`) | no: no `text` node type |
| A File's `workflow` | piece kind `file`, its `workflow` object (`platform`, `nodes`, `edges`, `to_use`, `importable`) | no: nothing reads `payload.workflow` |
| A Check's `tried_with` | a check step's `tried_with: [piece key]` | no |
| `completeness` | a piece's `completeness` (`cut_by_source`, `secrets_removed`, `unknown`) | no: `builds.completeness` is the old score, a different thing, never shown by the connector |
| `made_by`, `order` | a piece's place inside its step, and its `order` | `made_by` yes; `order` no |

## Plan

- Part 0: this file -> verified by: reading it against the code.
- Part 1: `supabase/functions/_shared/format/` with `schema.json`, `guide.md`, `style.md`, `examples/iht.json`, `examples/n8n.json`, `limits.ts`, and `files.ts` generated from them by `scripts/format-files.mjs`, which also writes the public copies -> verified by: `src/test/buildFormat.test.ts` (files.ts and the public copies match the files; the schema's field keys match `sectionsOf`; `src/` imports the module), `edgeBundles.test.ts`.
- Part 2: `validate.ts` (the schema's keywords) and `check.ts` (`checkBuild`) -> verified by: `_shared/format/check.test.ts` (Deno).
- Part 3: `openbuilds_get_build_format`, `openbuilds_check_build`, five resources, five prompts, the public copies under `public/format/openbuilds-build/v1/` -> verified by: `mcp/index.test.ts` (tool order, annotations, nothing stored, prompts name only real tools, nothing said asks for chat history).
- Part 4: the tests the prompt lists -> verified by: `check.test.ts` and `index.test.ts`.
