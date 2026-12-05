# SW-00 inventory: windows, nesting, attachments, shared facts, places, imports, choosing

Checked on disk at `0071be4` (main, 5 December 2026, after CS-16). Nothing here changes code. Paths are under `src/` unless they start with `supabase/` or `design/`. "Folded" means the field sits inside `OptionalSection`, whose toggle reads "N optional details" (`OPTIONAL_COPY.details`, `pages/site/compose/OptionalSection.tsx:41`). "Required" means the field is in the window's `missingLabels` list, which holds Add back until it is filled.

## 1. Windows

### How the windows are built

- Every composer tile window is an Add dialog. Opened on a tile that is there, `TileEditDialog` (`pages/site/compose/TileEditDialog.tsx:449-482`) opens the same dialog in edit mode, filled from the tile's Details view, with "Edit" over its title and Save, and adds blocks before and after the dialog's own fields (`edit.before`, `edit.after`): a title row (`TitleRow`), Uses (`UsesBlock`), Makes (`MakesBlock`), Used by (`GoesBlock`) and the runtime blocks (`RuntimeBlocks`) (`TileEditDialog.tsx:128-136`, 154-480).
- A prompt opens `FullPromptWindow` (`components/build/FullPromptWindow.tsx`), maker or reader mode. A session opens `SessionDialog` in the composer and `PartWindow`'s session body on the build page.
- On the build page every other kind opens `PartWindow` (`components/build/PartWindow.tsx:572`): the kind's body (`TileBody`, 235-350), then `FieldRows`, one section of label and value per filled field (`partFieldsOf`, `components/build/partFields.ts:57-100`), then cost lines (`TileCostLines`), the conversation and Comment, Suggest an edit, Rebuild from here (CS-04).

Controls: `FieldInput` one line, `FieldArea` several lines, `SegmentedField` one of a row of choices, `ChoiceGrid` / `OptionGrid` a grid of choices, `ChoiceCards` cards, `ToolPicker` / `ModelPicker` a picker field (all in `pages/site/compose/modalRecipes.tsx` and beside it).

### Composer: `AddToolDialog` (`pages/site/compose/AddToolDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, tool) |
| --- | --- | --- | --- | --- | --- |
| App (110) | `ToolPicker`, apps list, the build's first | `lib/tools/registry` (`list="app"`) | yes (102) | no | `ToolTileBody` (`PartWindow.tsx:313`): the app, connection, what it did |
| Connection method (116) | `ChoiceGrid`; `PickMenu` on a phone | `TOOL_CONNECTIONS`, `CONNECTION_LABEL` (`lib/build/graph.ts`) | no | no | in `ToolTileBody` |
| Actions performed (125) | `FieldInput`; `FieldArea` on a phone | | no | no | in `ToolTileBody` |
| Permissions (133) | `SegmentedField` | `TOOL_PERMISSIONS`, `TOOL_PERMISSION_LABEL` (`lib/build/tileExtras.ts`) | no | no | in `ToolTileBody` |
| Required plan (142) | `FieldInput` | | no | no | in `ToolTileBody` |
| Setup steps (147) | `FieldArea`, one per line | | no | yes | not drawn |
| Alternatives (152) | `ToolPicker` adding tags | apps list | no | yes | not drawn |
| edit only: Where it ran (MCP), Tools used, Used by, runtime (`TileEditDialog.tsx:154-160`) | blocks | | no | no | not drawn |

The file's header comment still says all six facts are optional (lines 9-17); the code since Synth 09 folds only Setup steps and Alternatives.

### Composer: `AddAgentDialog` (`pages/site/compose/AddAgentDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, agent) |
| --- | --- | --- | --- | --- | --- |
| Type (229, Add only) | `ChoiceCards`: Single agent, Multi-agent team | `AGENT_DIALOG_COPY` (38) | no | no | — |
| Name (243) | `FieldInput` | | no | no | the window's title |
| Models (247, not for a team) | model rows (`parts.models`, `AgentSetupFields.tsx`) | `ModelPicker` | yes, "Models" (226) | no | Models section (`PartWindow.tsx:268`) |
| System instructions (251 phone, 260 computer) | `FieldArea` | | no | phone no, computer yes | System instructions well (`PartWindow.tsx:261`) |
| Available tools (266) | tool picker (`parts.tools`) | build's tools | no | yes | Available tools (`PartWindow.tsx:273`) |
| Trigger (271) | `SegmentedField` + Schedule / Triggering event line | `START_CHOICES` (78) | no | yes | Trigger (`triggerLine`, `PartWindow.tsx:264`) |
| Runs in (286) | harness or own code (`parts.host`) | `AGENT_SETUP_COPY`, tools registry | no | yes | "Ran in …" fact (`PartWindow.tsx:258`) |
| Memory (292) | `parts.memory` | | no | yes | Memory row (`partFields.ts:65`) |
| Helpers (299, Add only) | `HelpersField` | | no | yes | helper bodies (`AgentRuntimeBody`) |
| Limits (305) | `FieldArea` | | no | yes | What it must not do (`partFields.ts:67`) |
| Output and destination (311) | `FieldInput` | | no | yes | Where its output goes (`partFields.ts:68`) |
| Sample run (317) | trace link + transcript `FieldArea` | | no | yes | Sample run (`partFields.ts:72`) |
| Orchestration pattern (325, team) | `ChoiceGrid` | `AGENT_PATTERNS`, `AGENT_PATTERN_LABEL` (`tileExtras.ts`) | no | yes | How the agents work together (`partFields.ts:75`) |
| edit only: how it was run, runtime section (framework, models, routing, approvals, sandbox, role, tool permissions), team work (`TileEditDialog.tsx:303-330`) | blocks | `AgentRuntimeSection`, `TeamWorkFields` | no | no | role, install, handoffs, workspace rows (`partFields.ts:63-80`) |

### Composer: `AddCheckDialog` (`pages/site/compose/AddCheckDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, check) |
| --- | --- | --- | --- | --- | --- |
| Test description (225) | `FieldArea` | | yes (174) | no | Test description (`PartWindow.tsx:295`) |
| Pass criteria (230) | `FieldArea` | | yes | no | Pass criteria |
| Runs (235) | passed / total, rate bar | | yes, unless from cases | no | Runs (`PartWindow.tsx:304`) |
| Test cases (256) | case rows | | no | yes | Test cases count (`partFields.ts:89`) |
| Failure notes (260) | `FieldArea` | | no | yes | Failure notes |
| Last run date (264) | `FieldInput` | | no | yes | in the runs line |
| Test method (268) | `SegmentedField` | `CHECK_METHODS`, `CHECK_METHOD_LABEL` | no | yes | How it was tested (`partFields.ts:84`) |
| Reviewer (272) | `SegmentedField` | `CHECK_REVIEWERS`, `CHECK_REVIEWER_LABEL` | no | yes | Who judged it |
| Scoring method (276) | `SegmentedField` + Target | `SCORING_HOWS`, `SCORING_LABEL` | no | yes | Scored by |
| Model tested (281) | `ModelPicker` + Version | models registry | no | yes | Model tested |
| Output (286) | URL or file | `EVIDENCE_KIND_LABEL` | no | yes | Output |
| comparison and harness fields (299-300) | `comparisonFields`, `harnessFields` (`EvalHarnessFields.tsx`) | | no | yes | Cases in each run, Runs of each case |

### Composer: `AddCodeDialog` (`pages/site/compose/AddCodeDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, code) |
| --- | --- | --- | --- | --- | --- |
| Code (140) | code area, or Upload files ("Each file becomes its own step") | | yes, "Code" (135) | no | the code well and Copy code (`PartWindow.tsx:239-250`) |
| Language (164) | menu | `CODE_LANGUAGES` (`graph.ts`), `CODE_DIALOG_COPY.languages` | no | no | a fact |
| File path (179) | `FieldInput` | | no | yes | a fact |
| Generated with (182) | `ToolPicker` + `ModelPicker` | tools and models registries | no | yes | not drawn (only "How the model was run") |
| edit only: Uses, Makes, Used by, runtime (`TileEditDialog.tsx:214-218`) | blocks | | no | no | Belongs to, Runs where (`partFields.ts:58-61`) |

### Composer: `AddDatasetDialog` (`pages/site/compose/AddDatasetDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, dataset) |
| --- | --- | --- | --- | --- | --- |
| Name (145) | `FieldInput` | | yes (120) | no | the title |
| Description (150) | `FieldArea` | | yes | no | `DatasetTileBody` (`PartWindow.tsx:337`) |
| Use (155) | `ChoiceGrid` | `DATASET_USES`, `DATASET_USE_LABEL` (`lib/build/sourceTiles.ts:59`) | no | no | in the body |
| Format (161), Record count (165), Columns (172), Source (176), Sample records (180), Licence (185), Chunking (190) | `FieldInput`, `FieldArea` | | no | yes | in `DatasetTileBody` |

### Composer: `AddDecisionDialog` (`pages/site/compose/AddDecisionDialog.tsx`, fields in `DecisionFields.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, decision) |
| --- | --- | --- | --- | --- | --- |
| Model or service (348) | picker | models and tools registries | no | no | `DecisionBody` (`PartWindow.tsx:455`) |
| Version (351) | `FieldInput` | | no | no | in the body |
| Invocation (354) | `SegmentedField` Direct / Through an adapter | inline | no | no | in the body |
| Questions (359) | question rows: type (`SegmentedField`), field type (`ChoiceGrid`) | `EXTRACT_FIELDS`, `EXTRACT_FIELD_LABEL` | at least one, by `DecisionDraft` | no | Questions |
| Option descriptions (380), Import request and response (396), Calling code (419), Input (442), Recorded answer (456), Label set (477), Candidates from (487), How it covers the label set (498), Adaptation (516), Known limits (528), Installation command (533), Examples (537), Low-confidence handling (554) | rows, grids, areas | `DECISION_COPY` (64-150) | no | yes | Calling code, Input, Recorded answer and the rest drawn in `DecisionBody` |

### Composer: `AddManualStepDialog` (`pages/site/compose/AddManualStepDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, manual) |
| --- | --- | --- | --- | --- | --- |
| Where (140) | `SegmentedField`, then `ToolPicker` (App) or Website link | `WHERE_CHOICES` (54) | yes, App or Website link (111) | no | `ManualTileBody` (`PartWindow.tsx:331`) |
| What was done (152) | numbered line inputs | | yes | no | its lines |
| Picture (207; on a phone a block, 197) | file button | | no | yes | its picture |

### Composer: `AddRepoDialog` (`pages/site/compose/AddRepoDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, repo) |
| --- | --- | --- | --- | --- | --- |
| Repository URL (245) | `FieldInput`, then what GitHub returns | | yes (220) | no | `RepoTileBody` (`PartWindow.tsx:339`) |
| Ownership (255) | `SegmentedField` | `REPO_OWNERSHIPS`, `REPO_OWNERSHIP_LABEL` (`sourceTiles.ts`) | yes | no | in the body |
| Description (260) | `FieldArea` | | no | no | in the body |
| Author (267), Usage (271), third party only | `FieldInput`, `OptionGrid` (many) | `REPO_USAGES`, `REPO_USAGE_LABEL` (`sourceTiles.ts:118`) | no | no | in the body |
| Visibility (286), Generated with (295), Deployed URL (298), the builder's own only | `SegmentedField`, `ToolPicker`, `FieldInput` | `REPO_VISIBILITIES` | no | no | in the body |
| Pinned version (305), Path (310), Modifications (315), Key files (320), Run instructions (324) | rows | `REPO_PIN_KINDS` | no | yes | in the body |

Usage is offered only for a third-party repository (264-283), so "Provided as model context" cannot be said of the builder's own repository in the window, though `repoOf` reads `usage` for any (`sourceTiles.ts:227`).

### Composer: `AddResultDialog` (`pages/site/compose/AddResultDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader |
| --- | --- | --- | --- | --- | --- |
| Output type (290) | `ChoiceGrid` | `RESULT_CHOICES` (138) | yes, by kind (222) | no | the Result tile (`ResultCard`, `BuildList.tsx:2241`); no `PartWindow` body |
| By type: URL (295), Images and videos (302), Base model and Training method (314, 317), Channel (324), App (330), Value and Label (337, 340), Text, Audio, Data table | fields | `MESSAGE_CHANNELS` | the type's one field | no | the tile |
| Unit (360), Value before (365), Photo (370), Caption (379) | fields | | no | yes | the tile |

### Composer: `AddRetrievalDialog` (`pages/site/compose/AddRetrievalDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, retrieval) |
| --- | --- | --- | --- | --- | --- |
| What's indexed (102) | `FieldInput` | `RETRIEVAL_COPY` (`lib/build/retrieval.ts:34`) | yes (73) | no | `RetrievalTileBody` (`PartWindow.tsx:341`) |
| Embedding model (105), Vector index (108) | `FieldInput` | | no | no | in the body |
| Name (113), Items indexed (116), Query built from (119), Results returned (122), Recall@k (125), Also keyword search (146) | fields, `SegmentedField` | | no | yes | in the body |

### Composer: `AddSystemPromptDialog` (`pages/site/compose/AddSystemPromptDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, system prompt) |
| --- | --- | --- | --- | --- | --- |
| Name (108) | `FieldInput` | | yes (87) | no | the title |
| Text (113) | `FieldArea` | | yes | no | `SystemPromptTileBody full` (`PartWindow.tsx:335`) |
| Applies to (118) | `SegmentedField` All prompts / This session / Selected prompts | `SYSTEM_PROMPT_DIALOG_COPY` (25) | no | no | in the body |
| Model (146), Version (149), Variables (152) | `ModelPicker`, `FieldInput`, rows | | no | yes | in the body |

### Composer: `SessionDialog` (`pages/site/compose/SessionDialog.tsx`)

| Field | Control | Options from | Required | Folded | Reader (`PartWindow`, session, 538-558) |
| --- | --- | --- | --- | --- | --- |
| Harness (308) | `ToolPicker` | tools registry | no | no | a fact |
| Model (317) | model menu | models registry | no | no | a fact |
| Date (321) | `FieldInput` | | no | no | a fact (short day) |
| Worked until (358): condition, At most, Outcome (379), Measurable target (389) | areas, `SegmentedField` | `REACHED` | no | no | not drawn |
| Cost and tokens (397) | `CostControl` | | no | no | not drawn here; cost lines on a step (`TileCostLines`) |
| Model ID (404), Effort (407), Where it ran (410), Access (413), Cost (417), Time (421), Tokens (425), Trace (429), Messages (432), Compactions (435), Output links (438), Human review (441), How (444), Started with (447), Own copy (450), At the same time as (454) | controls from `SessionExtrasFields.tsx` | `ENVIRONMENTS`, `ISOLATIONS`, `ACCESS_SYSTEMS` (`lib/build/sessionAccess.ts`), `SESSION_EFFORTS` | no | yes | only the trace link (`PartWindow.tsx:547`); the rest is not drawn |
| Setup (471) | setup rows, Add to setup | `SETUP_KIND_LABEL` (`lib/build/setup.ts:28`) | no | no | "Setup · n items" (`PART_WINDOW_COPY.setup`) |
| Prompts shared (506) | checkboxes | | no | no | "Its steps" rows that each open the step |

The build page's session window draws far less than the composer's: of the folded session facts only the trace link reaches a reader. The session head on the List draws some as lines ("Produced: 1 commit", "Length: 1 message", "Own copy: …", see the `groups` pictures).

### Composer: `TileEditDialog` for every kind

The dialogs above in edit mode (`TileEditDialog.tsx:449-482`): tool, manual, code, check, decision, agent and team, result, system prompt, dataset, retrieval, repo; a session goes to `SessionDialog`; a prompt has no case (it opens `FullPromptWindow`); a file has no window of its own (`default: null`). Every edit window adds, after the fields, Uses, Makes (code, manual), Used by and the runtime blocks; a result adds Pictures and Trained on.

### Composer: `FullPromptWindow`, maker mode (`components/build/FullPromptWindow.tsx`)

| Field | Control | Options from | Required | Folded |
| --- | --- | --- | --- | --- |
| Title (605) | `RefinedTitleField` | | no | no |
| Attached (631) | `AttachedSection`: attach, order, remove, note, before or after the text | | no | no |
| Prompt (649) | the text box, Copy prompt, "A reader changes this" | | no | no |
| Response (676) | `ReplyField` | | no | no |
| Model (`PromptEdits`, `pages/site/compose/editKit.tsx:451`) | `ModelPicker`; hint "From session: <model>" when the prompt has none (`editKit.tsx:454`, `PROMPT_EDIT_COPY.fromSession` 427) | models registry | no | no |
| How it was run (461), Uses (466), Makes (467), Used by (468) | blocks | | no | no |
| Job (inside an agent, 439) | `JobFields` | | no | yes |
| Model settings (440): Model, Reasoning effort, Custom instructions | menu, `SegmentedField`, area | `EFFORTS`, `EFFORT_LABEL` (`tileExtras.ts`) | no | yes |
| What the app added (456) | `PromptContextFields`: Sent from, web search, memory, project files, earlier messages, connectors | `SENT_FROM` | no | yes |
| Variables (459) | one row per `{name}` | | no | yes |

### Build page: `FullPromptWindow`, reader mode

The title as the heading, the place line (`full-prompt-line`, 612) and the credit line (616); the attachment strip before or after the text (644, 673); the Prompt block; the Response (676); then `PromptReaderSections` (677): Model settings (model, effort, instructions), What the app added, Variables, each a section of label and value (`readerSectionsOf`, `components/build/readerSections.tsx:78-98`); Before you send it (713); the conversation, Comment, Suggest an edit, Rebuild from here (723). The optional section returns null for a reader (432). Under 768 it is the phone sheet with `StepProgress` ("Session 1 · 1 of 4", 521-531) and Back and Next.

### Build page: `PartWindow` for every kind

| Kind | Body (`PartWindow.tsx`) | Field rows (`partFields.ts`) |
| --- | --- | --- |
| code | facts, links, the code well, Copy code (239) | Belongs to, Runs where, How the model was run |
| agent | Ran in, trace, runtime, System instructions, Trigger, Models, Available tools (252) | Role, Installation command, Memory, How it tidies its notes, What it must not do, Where its output goes, Output rules, Hands off to, How the model was run, Sample run |
| team | Its agents, each a row that opens it (279) | How the agents work together, Team instructions, Shared workspace, Example run |
| check | Test description, Pass criteria, Failure notes, Runs (289) | How it was tested, Who judged it, Scored by, Model tested, Output, Test cases, Cases in each run, Runs of each case |
| decision | `DecisionBody` (455) | — |
| tool | `ToolTileBody` (313) | — |
| file | its facts or, sent with a step, its name and rows; About the file; Download (316) | — |
| manual, system prompt, dataset, repo, retrieval | their tile bodies (331-341) | — |
| a prompt sent with another step | tool, model, its text (343) | — |
| session | facts, trace, setup count, Its steps (538) | — |

## 2. Nesting: "Attach to the step above" and "Make it its own step"

| Question | Answer |
| --- | --- |
| The controls | `NestButtons` (`pages/site/compose/BuildList.tsx:739`): on a top-level tile after the first, `nest.move(id, above.id, MAX)`; on a tile inside one, `nest.move(id, null, after)`. Labels from `NEST_LIST_COPY` (695): "Attach to the step above", "Make it its own step", "Attached to {label}", "Copy together". CS-15 renamed "Send with" to "Attach to"; the SW README still says "Send with the step above" |
| How it is stored | `nestStep` (`lib/build/graph.ts:2793`) checks `nestRefusal`, then writes `nestMoves` (2767) through `reorderNodes`: the tile's `parent_id` becomes the step's id and its `position` its place among what the step holds (1, 2, 3); out again, `parent_id` null and a top-level slot. No other column changes, no id changes |
| Which kinds can go in | `isSentWithNode` (1178): a File, or any step node (prompt, agent, team, manual, code, check, decision, a tool, system prompt, dataset or repo tile with `step: true`, a retrieval tile). So a dataset, a repository, code and a picture (a File) can all sit inside a prompt today |
| Which cannot, and why | `nestRefusal` (2727) with `NEST_COPY` (2709): nothing goes inside itself or what it holds (cycle); inside a Result only the file a trained model was trained on; nothing inside a File; inside an agent only prompts; inside a team only agents; at most `NEST_DEPTH_MAX` = 50 levels (1175). A setup item (`payload.setup`) is not a step (`isSetupNode`, 681), so it cannot be nested |
| How the List reads it | `readStep` (1196): a step's children that pass `isSentWithNode` become `sentWith`, read the same way, each with `inside: { id, label }` and number "" (unnumbered: "Only top-level steps take numbers", 1226). An agent's children are its instructions (n.1) and prompts (n.2 …); a team's its agents (n.1 …), so "3.1" means something only inside an agent or team today |
| How the composer draws it | `SentWithList` (`BuildList.tsx:932`) under the tile draws each as `SentWithTile` (804): eyebrow "Attached to step 1", kind and title, its text (two lines) or code, its own `SentWithList`, and Make it its own step |
| How the build page draws it (CS-02) | The build page's List is `BuildList` read only (`ReaderContext`, `BuildList.tsx:148`), so the same `SentWithTile`s, without the drag handle and nest buttons. `readerSteps` keeps `sentWith` (`lib/build/readerSteps.ts:210`), and `pieceSlice.ts:28` counts nested tiles for "Show 12 steps" |

## 3. Attachments and outputs

| Question | Answer |
| --- | --- |
| What an attachment is | `lib/build/attachments.ts:1-9`: a File node at the top of the build (`parent_id` null), `payload.step: true` or `payload.attached: true`, not a setup item, made by no step, used by exactly one prompt as a `file` input (`attachmentOwners`, `graph.ts:1242-1265`). Order: the prompt's `uses` order. Where: `payload.attachments_at` on the prompt, "before" when absent. A placeholder is a File node with a name and no `media_id` |
| What it carries | `Attachment` (`attachments.ts:16-30`): name, media id, size, mime, kind (`fileKindOf`: text, code, pdf, picture, spreadsheet, other), note (140 characters), captured day. There is no role field; a role ("thing to edit") can only be the note |
| Which other kinds could be held the same way | None today: `attachmentOwners` takes only `FILE_TYPE` nodes (1248). A picture is a File (kind picture), so it can. A dataset (`dataset`), a repository (`repo`) and code (`code`) are other node types; they can be nested inside a prompt (table 2) but not attached. A link has no node kind of its own: it is a Result of type link or deployed, a repository URL, or a session output link |
| Where a Result is drawn | `ListResult` (`pages/site/compose/buildListModel.ts:25-34`), built in `SandboxPage.tsx:620-640` from each `result` node: title from `summary` or `url`, what it holds (`resultHoldsWord`), `from` = the number of the step its `output` use names. The List draws it at the foot (`ResultCard`, `BuildList.tsx:2241`); the build page from `readerResults` (`readerSteps.ts:725`). A build has results, not outputs per step |
| What says a file was made by a step | `payload.made_by` on a top-level File node (`madeByOf`, `graph.ts:531`; `madeFilesOf`, 535). The step stores nothing. The composer shows it in the step's window as Makes (`MakesBlock`, `editKit.tsx:131`); the List's tile does not draw it (see the `groups` pictures) |
| A prompt's reply | `payload.reply`, read into `Step.reply` (`graph.ts:1057`), drawn as the Response line |
| What a session made | `sessions_meta[key].outputs`: commit, pull request, deployment, document, ticket links, readers see them when `showOutputs` (`lib/build/sessionOutputs.ts:1-23`). They belong to the session, not to a step |
| What cannot be said today | Which step made an agent, a team or a commit; which of several made pictures was picked |

## 4. Shared facts: the session and each prompt

| Fact | On the session (`making.sessions_meta[key]`, `lib/build/making.ts:56-77`, `SessionExtras` in `lib/build/sessionFacts.ts:21-66`) | On each prompt (payload) | Stored twice |
| --- | --- | --- | --- |
| Harness | `tool` | `tool` (every prompt in the fixtures carries it) | yes |
| Model | `model` | `model`, and `settings.model` (`PromptSettings`, `tileExtras.ts:72-76`); `sentModelOf` prefers the settings' (`attachments.ts:103`) | yes, up to three places |
| Model ID | `model_id` | — | no |
| Effort | `effort` (`SESSION_EFFORTS`) | `settings.effort` (`EFFORTS`) | yes, two lists of efforts |
| Instructions | — (setup items) | `settings.instructions` ("Custom instructions or project knowledge that applied") | no |
| Where it ran, isolation, can install, access | `environment`, `isolation`, `can_install`, `access` (`sessionAccess.ts`) | — | no |
| Approvals | none: no session key. Only an agent has `approval_mode` (`lib/build/agentFields.ts:81`) | — | no |
| Setup | setup items: top-level nodes with `payload.setup = { session, kind }`, kind instructions, skill, server, rule, workflow or plugin (`setup.ts:1-25`). No kind for a repository | — | no |
| Date | `date` | — | no |
| Cost, tokens, time, cached, trace | `cost`, `currency`, `tokens`, `ms`, `cached`, `traceUrl` | — (a step's cost lines, `TileCostLines`, read the session) | no |
| Goal | `goal` (`SessionGoal`, `making.ts:89`) | — | no |
| Own copy | `ownCopy`: "the branch or folder it worked in" | — | no |
| What the app added | — | `context` (`PromptContext`, `tileExtras.ts:173`): sent from, web search, memory, project files, connectors | no |
| Earlier messages | `messages` (turns), `compactions` | `context.earlier` | partly: different meanings |
| Reading a missing model | | the maker's window shows "From session: <model>" when the prompt has none (`editKit.tsx:446-455`) | |

## 5. Every place a step is drawn

From `design/audits/connected/inventory.md` table 1 and `cs-16-audit.md` section 1. "Step 1" is the grouped build's: a prompt with a dataset and a repository nested in it, a picture attached, a reply, and a file it made (four tiles and more). The `everywhere` pictures show each place.

| Place | Component | Tile variant | What it shows of Step 1 |
| --- | --- | --- | --- |
| Composer, List | `BuildList` → `ListTile` / `StepCard`, `SentWithList` (`pages/site/compose/BuildList.tsx`) | `list` (`TileVariant`, 136) | The prompt, its attachment strip, the text on the notepad layer, the Response line, each nested tile as "Attached to step 1". Not the file it made |
| Build page, List (and phone) | `StepsList` (`pages/site/build/BuildSteps.tsx`) drawing `BuildList` read only | `list`, phone tiles under 768 | The same as the composer, without the drag handle and nest buttons |
| Map (composer and build page) | `StepTile` (`pages/site/compose/StepTile.tsx`) in `MapCanvas`, `MapStack` | `map` with `show` | The same tile with the parts in `show`; nested tiles are drawn; attachments only when `files` is shown (`useShows`, `BuildList.tsx:165-181`) |
| Comment, quote or suggestion | `WorkTile` (`components/social/CommentWork.tsx:319`) → `PieceView` | `list` (through `BuildList`) | Read live: the whole slice with its nested tiles (`pieceSlice.ts:33`). From the saved copy: the prompt alone, because a step snapshot keeps only text, model and tool (`PieceSnapshot`, `lib/social/work.ts:19-32`; `buildPieceDirectory`, `pages/site/build/commentPieces.ts:56`) |
| OpenBuilds post or reply, attachment | `AttachedStep` (`components/post/AttachedStep.tsx:28`) → `PieceView` | `list` | As a comment's quote |
| Library | `ItemRow` (`pages/site/library/LibraryView.tsx:376`) → `PieceView` | `list` | As a comment's quote, with "Prompt · today · Open in …" |
| Use this, suggestion editor, Add from Library | `UseThisPanel.tsx`, `SuggestionEditor.tsx`, `AddFromLibraryWindow.tsx` → `PieceView` | `list` | As a comment's quote |
| OpenBuilds post card, step strip | `StepStripTiles` (`components/vision/StepStripTiles.tsx`) in `PostCard`, `PostStepMenu` | its own `tileBox` | "1 · Prompt" over the title; nothing of what was sent with it, no count |
| Line up steps | `LineUpTable` (`pages/site/openbuilds/LineUpSteps.tsx:61`) | `tileBox` cells | One cell per top-level step; nothing of what was sent with it |
| Home, Builds | `HomeView`, `BuildsMapsView`, `BuildsTableView` | none | No step drawn (cs-16-audit: Home 0 tiles) |
| Activity | `ActivityView` | none | Names the step in words; no tile |

## 6. Imports

| Question | Answer |
| --- | --- |
| The readers | `supabase/functions/_shared/intake/readers/index.ts`: `INTAKE_READERS = [lovableReader, claudeReader, transcriptReader]` |
| Which record which files came with which message | Only `readers/claude.ts` (the Claude.ai `conversations.json` export). Decision 5 (line 50): `attachments[].extracted_content` is kept as text on its turn under `[attachment: <name>]`; `files[]` carries a name and no bytes, so the names are written on the turn as `[files on this turn: a.png, b.md]` (336-345), and warnings count both (380-387) |
| What the client does with that | `useComposePrompts.ts:588-597`: when a turn becomes a prompt, `namedFilesOf` (`attachments.ts:177`) takes the names off the text and each becomes a placeholder File node (`addFile … attached: true`) attached to the prompt (`addAttachmentUses`). `placeholderFor` (185) later fills one when the builder attaches a file of the same name (`SandboxPage.tsx:2187`). An `[attachment: …]` block stays inside the prompt's text |
| `lovable.ts`, `transcript.ts` | Adapters over `parse-lovable` and `parse-transcript`; neither reads attachments. The transcript parser only knows tool names such as codex as words (`parsers/transcript.ts:112`) |
| A harness log (Claude Code, Codex) | No reader. The only Claude Code file read is a result file, client side, for cost and tokens (`sessionFacts.ts:295-340`). The MCP connector (`supabase/functions/mcp/`) carries a harness conversation as turns; tool results are folded to a name (`sessionOutputs.ts:6`) |
| What `materialiseProposal` writes | `lib/build/intake.ts:311`: the proposal's events, then its nodes as proposed (`type`, `title`, `note`, `payload`, `source_ref` with `local_id`), position null. It writes no File node for an attached file: attachments arrive only as text inside the turn's payload, and placeholders are made later when a turn is added as a prompt |

## 7. Choosing several tiles

| Question | Answer |
| --- | --- |
| On a computer | Yes (`pages/site/compose/useBuildSelection.ts:1-10`, CA-20 P3): Cmd or Ctrl click adds or takes off, Shift click a range, Cmd or Ctrl A every tile, "Select all in this session" in the session menu, Escape ends it |
| On a phone | Yes: a long press anywhere on a tile but its grip starts choosing (`gripOnly`, `listNest.tsx:152-158`, Prompt 23); taps then add and take off |
| The computer's bar | `SelectionBar` (`pages/site/compose/removePieces.tsx:247`), words from `SELECTION_COPY` (`lib/build/buildSelection.ts:69-80`): "n selected", Move to… (sessions for tiles, parts for sessions), Duplicate, Group, Ungroup, Remove, Clear selection. Group and Ungroup are the map's reference groups (shown only when that bridge is available, `SandboxPage.tsx:2883-2884`), not nesting |
| The phone's bar | `phone-choose-bar` (`pages/site/compose/phone/PhoneEditor.tsx:401-408`), words from `PHONE_EDITOR_COPY` (`phone/phoneEditorModel.ts:11-20`): "n chosen", Move, Group, Colour, Duplicate, Remove. Colour calls the same `group` action as Group (406) |
| Sending several tiles with a step | Not offered: nothing in either bar nests the chosen tiles into a step |

## What the fixture had to do because of the tables

- The dataset and the repository sent with Step 1 are nested inside it (table 2); the screenshot is attached to it (table 3). Pictures sent with Step 5 are attachments, their roles written as notes.
- routing-plan.md and the four pictures are File nodes with `made_by`; the third picture's "picked" is only its note.
- The commit is Session 2's output link; the agent "Ticket router" is its own tile right after Step 2 (it is numbered Step 3), because nothing records which step made it.
- "Worked in owner/support-bot" is Session 2's own copy (`ownCopy`), because setup has no kind for a repository; CLAUDE.md is an instructions setup item.
- The repository's usage "Provided as model context" is stored with ownership "owned", which the window would not offer (table 1, `AddRepoDialog`).
- All three sessions are in the one part, Router: the prompt names one part and does not place Session 3 elsewhere.
