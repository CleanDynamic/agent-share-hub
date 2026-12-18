<!-- Perplexity research, 18 December 2026. Signed upload links removed. -->

## Executive summary

Support plans, but do not build a task-management system around them.

My recommendation is a **Plan** presentation variant of a text output: a readable, addressable document or checklist, backed by the same storage and rendering used for text and Markdown files. It should have the normal tile menu, attribution and links, without becoming a new structural size, a session state or a record of what was accomplished.

The proposal currently combines two different objects:

- An implementation plan: an approach, assumptions, proposed changes and sequencing.
- A working task list: items the agent updates while working.

The distinction is explicit in current tools. Codex’s source separates conversational Plan Mode from `update_plan`, calling the latter a TODO/checklist tool and rejecting it in Plan Mode. Claude Code separately exposes plan-mode tools and task-tracking tools. [github](https://github.com/openai/codex/blob/main/codex-rs/collaboration-mode-templates/templates/plan.md)

Three changes are essential:

1. Replace “what an agent decided before it worked” with “the approach or task list it shared before or during the work.” Planning can include investigation, and plans can change.
2. Replace “which were done” with “the item states recorded by the source.” A completed checkbox is a statement in a record, not OpenBuilds’ conclusion.
3. Do not treat the latest plan as a summary of what happened. It may omit abandoned approaches, unfinished work or unrecorded actions.

Plans deserve a first-class reading experience. They do not yet justify a separate, elaborate content system.

### Research date and limits

All cited sources were checked on **18 December 2026**. That is the access date for each source, not its publication date. Documentation and repository branches are changing sources.

The evidence is strong on supported features, formats and presentation patterns. It is weak on two questions: how often different user populations use plans, and whether a Plan tile improves readers’ understanding. I found examples and product design precedents, not a representative usage study or a controlled reader study.

## 1. Reality: what “plan” means in actual AI work

### There are at least four things to keep distinct

| Object | What it communicates | OpenBuilds treatment |
|---|---|---|
| Implementation plan | “Here is the proposed approach.” | Plan output. |
| Working task list | “Here is the agent’s current breakdown and recorded item states.” | Plan output, with a checklist presentation when available. |
| Requirements/specification | “Here is what the product must do.” | Keep as a document unless it also contains a useful implementation plan. |
| Retrospective walkthrough | “Here is what the agent says it changed and checked.” | Ordinary text/document output, not a Plan merely because it contains a list. |

Antigravity makes this distinction particularly clear: it documents implementation plans, task-list artifacts and a separate `walkthrough.md` written after work. [antigravity](https://antigravity.google/docs/implementation-plan/)

A plan may contain decisions, but it is not your existing Decision tile. Your Decision describes a question the built application asks at runtime. A plan describes the making of the application.

### Where plans show up now

| Harness | Current planning object | What this establishes |
|---|---|---|
| Claude Code | Plan-mode documents, plus separate Task tools or legacy `TodoWrite`. | Narrative planning and execution checklists are related but distinct records. [code.claude](https://code.claude.com/docs/en/tools-reference) |
| Codex | Conversational `<proposed_plan>` blocks; separate `update_plan` checklists. | A parser must not collapse both into one assumed schema. [github](https://github.com/openai/codex/blob/main/codex-rs/collaboration-mode-templates/templates/plan.md) |
| Copilot CLI | A structured Markdown plan saved as `plan.md` in the session directory. | The plan can exist outside the chat export. [github](https://docs.github.com/en/copilot/how-tos/copilot-cli/cli-best-practices) |
| Cursor | Editable Markdown plans, saved in the home directory by default and optionally moved into the workspace. | A repository-only import can miss the plan. [cursor](https://cursor.com/blog/plan-mode) |
| Antigravity | Reviewable implementation-plan artifacts and separate task-list artifacts. | Artifact type matters; not everything in the side panel is a plan. [antigravity](https://antigravity.google/docs/artifacts/) |
| Lovable | A dedicated Plan view, editable plans and saved project plan files. | Plans are relevant to OpenBuilds’ browser-first audience, not only terminal-agent users. [lovable](https://docs.lovable.dev/features/plan-mode) |

One important December 2026 correction: do not assume every current Claude Code session contains a written task list. Current documentation says task-tracking tools are available by default only on specified older model families; other models require opt-in. Absence of task events therefore does not mean that no planning occurred. [code.claude](https://code.claude.com/docs/en/tools-reference)

### Public examples and what they actually show

The public `simonw/liteparse` browser branch contains a substantial `plan.md`: goal, approach, testing sequence, implementation instructions and estimates. It illustrates why forcing a plan into an array of short tasks would lose useful material. It also illustrates why a plan’s proposed testing discipline must not be presented as evidence that the discipline was followed. The file alone does not establish who wrote every passage. [github](https://github.com/simonw/liteparse/blob/web/plan.md)

The public `simonw/moebius-web` plan combines model facts, a proposed browser architecture, inference-flow details and phased tasks. This is closer to an implementation handoff than a simple checklist. [github](https://github.com/simonw/moebius-web/blob/main/plan.md)

A public commit in `simonw/sqlite-history-json` adds an implementation plan for a batch-request API. Its existence as a committed artifact shows that plans can be retained alongside code and discussed independently of a session. It does not, by itself, prove agent authorship or implementation. [github](https://github.com/simonw/sqlite-history-json/commit/3c11f997a9ef3661234b21405b8496a8a544462d)

Antigravity’s official implementation-plan example supports comments attached to specific passages, followed by either revision or implementation. Lovable now documents passage-level plan revisions displayed as diffs. These are strong precedents for “suggest an edit to this piece,” not just for showing checkboxes. [antigravity](https://antigravity.google/docs/implementation-plan/)

### How common is it among vibe coders?

The defensible conclusion is that planning is a mainstream supported interaction across both developer-focused and browser-first AI builders. Lovable explicitly recommends planning larger changes, while Claude Code, Copilot, Cursor, Codex and Antigravity expose dedicated planning mechanisms. [github](https://github.com/openai/codex/blob/main/codex-rs/collaboration-mode-templates/templates/plan.md)

That does not establish frequency, nor a novice-versus-professional comparison.

My product inference: plans may be especially useful to readers who cannot comfortably inspect a large diff, but that is a hypothesis to test with OpenBuilds users. Do not justify the feature with an invented adoption percentage.

## 2. Are plans useful to readers—or just more agent noise?

The evidence points both ways.

### Why readers may benefit

Plans can expose scope, assumptions and proposed sequencing before those details become scattered across prompts and outputs. Cursor’s native design includes reviewing and editing the plan; Antigravity supports targeted annotations; Lovable provides a dedicated plan view. These interfaces demonstrate that vendors treat the plan as a reviewable communication artifact. They are not independent evidence that every plan is helpful. [antigravity](https://antigravity.google/docs/implementation-plan/)

SpecStory explicitly supports bringing a design discussion or plan from one repository into another through session handoff. That is directly relevant to OpenBuilds reuse: the plan can be valuable even when the original code is unsuitable. [specstory](https://docs.specstory.com/integrations/terminal-coding-agents/resume)

### Why readers may not benefit

Repeated status updates can be clutter. Agent of Empires pins the latest plan as a single progress summary and folds consecutive `TodoWrite` updates into an “updated N times” card. A different transcript-projection approach, VCC, strips tools such as `TodoWrite` from its compact view as noise. [agent-of-empires](https://www.agent-of-empires.com/docs/structured-view/interface/)

Those are different editorial judgments, not a contradiction to resolve by declaring one universally correct.

The implication for OpenBuilds is:

> Preserve plans that explain an approach; fold repetitive bookkeeping; let the builder hide task lists that add nothing.

Do not automatically promote every checklist tool call into a published tile.

### Evidence gap

I found no reliable study establishing that readers understand AI builds better when plans are shown, or that they prefer a plan over a well-edited sequence of prompts and outputs.

A modest product test would compare comprehension and reuse—not public scores: can readers identify the intended approach, spot a later scope change, and copy the useful plan without mistaking it for completed work?

## 3. Should it exist, and at what level?

### Recommendation: a lightweight text-output variant

Use Plan as the visible label. Internally, reuse text/Markdown content with an optional structured checklist.

For example, the implementation could distinguish:

```text
content format: Markdown or structured list
purpose: plan
form: implementation plan or task list
```

These are illustrative design fields, not proposed external API names.

| Option | Assessment |
|---|---|
| Text-output variant labeled Plan | Best starting point. Preserves prose, supports checklists and avoids another large form. |
| Fully separate tile kind | Reasonable later if plans develop genuinely distinct reuse needs. Not necessary to deliver the reading experience now. |
| State on a Step | Wrong: a step can contain a plan, a revision and other outputs; “planning” is not the document itself. |
| Session-only plan panel | Useful as navigation, but hides when the plan arose or changed. |
| File only | Preserve the source file, but add readable presentation; filename and size are not enough. |
| Nothing | Too dismissive. Real, reusable planning artifacts already exist. |

This differs from the Workflow recommendation for a reason. Workflow needs platform-specific structure and import behavior. A plan is usually readable text plus optional item-state metadata.

### Comparable tools: what to borrow

- Harnesses: editable documents and item-level detail. Borrow the readable artifact, not the implication that it governs execution. [antigravity](https://antigravity.google/docs/implementation-plan/)
- Session viewers: fold repeated updates, preserve access to history. [agent-of-empires](https://www.agent-of-empires.com/docs/structured-view/interface/)
- Session-sharing tools: preserve context and source attribution. Do not assume a compact export contains every plan revision. [specstory](https://docs.specstory.com/integrations/terminal-coding-agents/resume)
- Observability: preserve event identity and timing separately from the rendered document. Do not add a task-success dashboard. Langfuse’s observations are runtime records; a plan is declared intent. [langfuse](https://langfuse.com/docs/observability/sdk/instrumentation)
- Notebooks: keep narrative and outputs related but distinct. A checked Markdown box should not acquire the status of an executed cell or its output. [readthedocs](https://nbformat.readthedocs.io/en/latest/format_description.html)
- Workflow tools: do not turn a task list into an executable dependency graph. “Next” in prose is not an execution edge.

## 4. Proposed design

The recommendations below are product design judgments.

### Name and minimum content

Visible name: Plan.

Composer action:

> Add a plan

Hint:

> The approach or task list you or the AI wrote.

Do not require numbered items. Real plans contain headings, alternatives, assumptions, diagrams, tables and code references as well as lists. [github](https://github.com/simonw/liteparse/blob/web/plan.md)

Require only plan content. The title can default to “Plan for Step 4.” Everything else should come from the source or remain optional.

### Where it sits

| Situation | Placement |
|---|---|
| AI proposes an approach | Came back from the prompt Step. |
| AI revises the approach after feedback | A later revision made by the feedback Step. |
| Builder supplies an existing plan | Sent with the Step. |
| Builder writes or edits a plan independently | Inside a Manual step. |
| An existing plan is part of the starting context | Reference it from setup; do not duplicate it. |
| Plan is the build’s deliverable | The Result can reference it. |

The originating Step is containment/provenance, not a field the builder must fill again.

### Sections in the existing window order

| Section | Required? | One-line hint |
|---|---|---|
| Inputs | Optional | “Link the earlier work this plan was based on.” |
| Plan | Yes | “Keep the approach or task list as it was shared.” |
| Outputs | Optional | “Link later pieces explicitly made from this plan.” |
| Facts | Automatic where possible | “Who wrote it, where it came from and which version this is.” |
| More details | Optional | “Explain a change or anything the source does not record.” |

No separate required sections for scope, assumptions, milestones, outcomes or completion. Preserve those inside the document when present.

Facts should stay compact:

- Author/source: agent, builder, jointly edited, or unknown.
- Harness, when applicable.
- Source form: message, artifact, Markdown file or task events.
- Revision/snapshot.
- Capture limitation, when relevant: “Only the final saved version was available.”

Do not infer authorship from the filename `plan.md`.

### Folded and open

Illustrative example, not an observed session:

> 3.2 · Plan · Came back from Step 3  
> CSV import without duplicate contacts  
> Proposed approach · 4 items · Revised at Step 5

The folded tile should show the title and perhaps the first meaningful sentence—not “3/4 completed.”

Open:

> Start with a preview-only import. Normalize email addresses before matching contacts. Keep the existing contact when an email already exists.

1. Read the CSV headers and show a field-mapping preview.
2. Normalize email addresses and identify duplicates.
3. Add a dry-run preview before saving.
4. Save accepted rows in one request.

Facts:

- Written by: Claude Code.
- Source: plan document.
- Snapshot: as shared after Step 3.
- Later revision: 5.2.

The later revision could show:

> Changed at Step 5: use batches instead of one request.  
> Builder feedback: “Some files contain thousands of contacts.”

For a task-list source, offer “Recorded item states”:

| Item | Recorded state |
|---|---|
| Field-mapping preview | Marked completed by the agent |
| Duplicate detection | Marked completed by the agent |
| Dry-run preview | In progress in the last recorded update |
| Save in one request | Replaced in the later plan |

“Replaced” requires an explicit relationship or builder confirmation. If all the importer knows is that the item disappeared, say “Absent from the next recorded list.”

## 5. How to represent changes without rewriting history

### Preserve snapshots at their actual point in the build

Do not update an early tile in place until it displays the session’s final checklist.

At Step 3, readers should see the plan available at Step 3. If later states are shown, label their later source:

> Later update from Step 7.

A session-level “Plans” shortcut can open the latest captured version, but it must link back to its place in the sequence. It should not be titled “What happened.”

### Distinguish item state from editorial change

These are separate dimensions:

- Recorded state: pending, in progress, completed, deleted, or the source’s own vocabulary.
- Revision change: added, text changed, reordered, removed.
- Explanation: cancelled, deferred, split, replaced—only when explicitly recorded or confirmed.

A deletion is not necessarily a decision to abandon the work. It may be cleanup. An unchecked item in a final file is not proof that it was never attempted.

### Do not overpromise item identity

Claude’s Task tools provide stable task IDs. Codex’s documented `update_plan` shape provides step text and status but no per-item ID; its public SDK’s `todo_list` exposes text and a completion boolean. [claude](https://code.claude.com/docs/en/agent-sdk/typescript)

Therefore:

- Match stable IDs where available.
- Without IDs, preserve whole-list snapshots.
- Treat text matching as a suggested correspondence.
- Do not silently declare that a renamed item is the same task.
- Do not infer dropped work from a shortened list.

Also, dependencies are not necessarily a strict sequence. Claude tasks can have `addBlocks` and `addBlockedBy`. Display source order as source order, not a guaranteed execution schedule. [claude](https://code.claude.com/docs/en/agent-sdk/typescript)

## 6. What fills it: formats, fields and capture limits

### Harness-specific sources

| Source | Exact content and fields | What can be reconstructed | Important limit |
|---|---|---|---|
| Claude Code plan | Plan Markdown under the configured plans directory; SDK `ExitPlanModeOutput.plan`, `filePath`, `planWasEdited` and related fields. [code.claude](https://code.claude.com/docs/en/claude-directory) | The captured plan and any available file revisions. | A final file is not revision history; an exit-plan event is not automatically human approval. |
| Claude Task tools | `TaskCreateInput.subject`, `description`, `activeForm`; result `task.id`; `TaskUpdateInput.taskId`, optional text/status/dependency fields; result `success`, `updatedFields`, optional `statusChange`. [claude](https://code.claude.com/docs/en/agent-sdk/typescript) | Identity-preserving item updates when calls and results are captured. | Pair calls/results and distinguish requested changes from successful updates. |
| Claude legacy `TodoWrite` | `todos[].content`, `status`, `activeForm`. [claude](https://code.claude.com/docs/en/agent-sdk/typescript) | Successive recorded checklist snapshots. | No stable per-item ID in that documented shape. |
| Codex Plan Mode | Assistant Markdown inside `<proposed_plan>…</proposed_plan>`. Current source requires revised plans to be complete replacements. [github](https://github.com/openai/codex/blob/main/codex-rs/collaboration-mode-templates/templates/plan.md) | Whole-document revisions from captured messages. | Do not interpret quoted tags inside ordinary content as an actual plan event. |
| Codex checklist | `update_plan`: optional `explanation`, `plan[].step`, `plan[].status`; handler emits a plan-update event. [developers.openai](https://developers.openai.com/cookbook/examples/gpt-5/codex_prompting_guide) | List snapshots and explicit explanations. | Different from conversational Plan Mode. |
| Codex public SDK | `TodoListItem.id`, `type: "todo_list"`, `items[].text`, `items[].completed`. [github](https://github.com/openai/codex/blob/main/sdk/typescript/src/items.ts) | The state exposed by that interface. | The boolean does not preserve all distinctions available in a three-state source. |
| Copilot CLI | `~/.copilot/session-state/{session-id}/plan.md`; session event log in `events.jsonl`. [github](https://docs.github.com/en/copilot/how-tos/copilot-cli/cli-best-practices) | Saved plan plus whatever revisions are actually available. | Do not assume the event log contains every earlier byte of the file. |
| Copilot SDK | `session.rpc.plan.read()` returns plan availability/content/path; live `exit_plan_mode.requested` includes `planContent`, `summary`, `requestId`, `actions`. [github](https://docs.github.com/en/copilot/how-tos/copilot-sdk/troubleshooting/compatibility) | Exact current plan or live captured proposal. | Exit-plan events are documented as ephemeral. |
| Cursor | Markdown plans; home-directory storage by default, optionally saved to workspace. [cursor](https://cursor.com/blog/plan-mode) | The available Markdown and repository/file history. | No stable, comprehensive task-event export schema was established here. |
| Antigravity | Implementation-plan Markdown artifacts; separate Markdown task lists. SDK planning writes artifacts under `app_data_dir`. [antigravity](https://antigravity.google/docs/implementation-plan/) | Captured artifacts and explicit revisions. | Do not promise full status history from one final artifact. |
| Lovable | Plan view; `.lovable/plan.md` and documented archived plans under `.lovable/plan/`; native revision diffs. [lovable](https://docs.lovable.dev/changelog) | Saved versions and available revisions. | The UI having a diff does not guarantee every import route exposes that diff. |

### Two parser details worth getting right

Claude’s current documentation says streamed TaskUpdate inputs can contain aliases such as `id` or `task_id` rather than canonical `taskId`, and `active_form` rather than `activeForm`. Claude repairs some names before execution without changing the streamed call. Read defensively, and prefer paired results where possible. [code.claude](https://code.claude.com/docs/en/agent-sdk/todo-tracking)

Copilot’s `exit_plan_mode.completed` only says that a request was resolved; the documented payload identifies the request, not the human’s decision. Do not turn that event into “Approved by builder.” Copilot also supports plan-then-autopilot behavior that can proceed without waiting for human approval. [github](https://docs.github.com/en/copilot/how-tos/copilot-sdk/features/streaming-events)

### Section-by-section sourcing rules

| OpenBuilds field | Exact, inferred or confirmed? |
|---|---|
| Plan body | Exact from the visible document/message/task record; sanitize without silently summarizing. |
| Title | Read a heading; otherwise propose a short title for review. |
| Item order | Preserve source order. Do not infer execution order. |
| Recorded status | Read the literal field or checkbox; label who recorded it when known. |
| Revision | Exact when source versions/events exist; otherwise “captured snapshot.” |
| Changed/dropped explanation | Exact source explanation or builder confirmation. |
| Authorship | Explicit message/tool origin where available; file ownership alone is insufficient. |
| Inputs/Outputs | Exact source references or proposed links requiring confirmation. |
| Approval | Explicit action tied to the correct plan revision; never inferred from subsequent work alone. |
| Note | Optional builder text or clearly labeled imported explanation. |

No section needs mandatory manual typing beyond supplying content that does not already exist.

## 7. Is a builder’s plan the same thing?

Sometimes. Authorship and document purpose are separate.

- A builder’s ordered implementation approach belongs in the same Plan presentation.
- A PRD mainly specifies needs, behavior and constraints; do not relabel the whole document as a Plan simply because it has bullets.
- A prompt listing steps remains the instruction Step. It can be referenced as the supplied plan without duplicating it.
- A document combining requirements and implementation can remain intact, with a “contains implementation plan” presentation or a referenced section.
- A collaboratively edited agent plan should say so.

This last case is not rare in the supported interface design: Claude lets users edit the proposed plan in an editor; Cursor supports direct Markdown edits; Antigravity and Lovable support targeted changes. “The agent’s own words” is therefore not a safe blanket description. [antigravity](https://antigravity.google/docs/implementation-plan/)

Do not make model authorship the admission criterion. The reusable content is the plan; provenance explains how it came about.

## 8. Links, classification and connector composition

### Inputs and Outputs

Recommended relationships:

- Inputs: the brief, repository snapshot, dataset, earlier plan or other work used to formulate the plan.
- Outputs: later artifacts explicitly produced from it.
- Later prompts can use the Plan as an Input.
- Plan revisions should link to the earlier version.
- Item-level references can point to related steps without claiming the item caused or completed them.

A path mentioned in a plan is not automatically a File output. “Add `contacts.ts`” is proposed work until an actual file artifact exists.

### Approval remains a separate event

If the builder approves a plan, represent that as the existing Manual step holding an approval, linked to the exact plan revision.

Keep separate:

1. A plan exists.
2. The harness entered a planning mode.
3. The builder approved a particular revision.
4. The harness continued.
5. The work followed the plan.

Only the first four can sometimes be read directly from records. The fifth is not something OpenBuilds should infer or verify.

### Classification

A Plan should not automatically change:

- Build method.
- Autonomy.
- Tools/stack.
- Approval gates.
- Checks.
- Retrieval/RAG.
- Runtime Decisions.

A plan mentioning a model, framework or service records intent, not use. A planned test does not create an actual Check. “Wait for approval” written in a document does not establish that an approval happened.

Planning-mode metadata can remain a source fact. Do not derive permission guarantees from the word “plan”: Claude’s current documentation describes important exceptions involving shell commands and sidebar behavior. [code.claude](https://code.claude.com/docs/en/permission-modes)

### AI composition through the connector

Recommended behavior:

1. Find explicit plan artifacts, plan messages and supported task events.
2. Separate plan documents, task lists and retrospective summaries.
3. Pair tool calls with results.
4. Preserve source IDs, actor, session, order and snapshot boundaries.
5. Propose meaningful plan tiles; fold repetitive updates.
6. Suggest revision and later-use links.
7. Mark missing history explicitly.
8. Let the builder keep, fold, hide or correct before writing.

The connector must not generate a retrospective outline and publish it as “the agent’s plan.” A newly generated summary can be useful, but it must be labeled as a later summary.

Do not backdate the final `plan.md` to the first prompt merely because it describes the whole session.

### Reuse behavior

Default Copy should offer the reusable plan text without carrying over completion claims.

For checklist plans:

- “Copy as a fresh checklist” resets recorded states.
- “Copy recorded version” preserves them as quoted historical content.
- Add to a draft preserves attribution and distinguishes the original plan from a new adaptation.
- Rebuild from here does not carry approval or completed-item states into the new build.

Keep the exact source representation available where useful. A fresh checklist is a transformation, not a faithful archival copy.

## 9. Risks and controls

### Misleading completion signals

Do not use:

- Completion percentages.
- “Plan followed.”
- Build-wide success labels.
- Automatic green status chrome.
- “All tasks done” as a quality claim.

Use “Marked completed in source” or a small “Recorded states” label above the list. A quiet explanation in the details window is enough:

> Item states come from the shared record. They do not establish that the work was correct or the plan was followed.

Do not strike through removed items automatically: readers may interpret strike-through as completion. Label removals in a revision view.

### Privacy and sensitive content

Plans can expose repository paths, customer names, internal endpoints, security weaknesses, unreleased features, account details and copied secrets.

Review the body, code blocks, metadata, source paths and downloadable files—not just task labels. Copilot’s export reference explicitly warns that session transcripts can contain sensitive information; transcript viewers likewise warn about paths, file contents and secrets. [github](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-programmatic-reference)

Show home-relative or project-relative paths where possible. Do not publish a sanitized preview with an unsanitized source attachment.

### Prompt injection during reuse

Treat imported plans as untrusted source material.

A plan can contain commands such as “delete the old database” or instructions aimed at the next assistant. Reading or copying it must not authorize those actions.

Connector responses should distinguish:

- Source plan content.
- Attribution and provenance.
- The current user’s request.

Do not automatically promote a copied Plan to a system prompt, persistent instruction file or executable workflow.

### Plans are not hidden reasoning

Keep the feature scoped to visible, externalized artifacts: plan documents, public-facing messages and task records.

Do not import private reasoning traces into a Plan merely because they contain an apparent outline. Do not describe the artifact as a complete account of how the model reached its answer.

### Long documents and repetitive updates

Preserve the document, but use:

- Headings and an outline.
- A short folded preview.
- Optional revision differences.
- Grouped status-only updates.
- Search within long plans.
- Clear “excerpt” labeling if only part is published.

Do not require conversion into small tasks. The LiteParse example alone is a 386-line plan containing substantial technical context; flattening it into a checklist would remove much of its value. [github](https://github.com/simonw/liteparse/blob/web/plan.md)

## Conclusion

Keep the idea, but narrow its meaning.

A Plan should show the approach or task list someone actually shared at a particular point in the work. Give it a distinct label and the normal piece-level interactions, while implementing it as a lightweight text/Markdown variant with optional recorded checklist states.

The most important distinction is not “plan versus no plan.” It is:

> Proposed work, recorded task state, explicit approval and actual artifacts are different things.

Preserve those boundaries, and plans can make long builds easier to follow and reuse without turning OpenBuilds into a project manager—or treating an agent’s checked boxes as proof.