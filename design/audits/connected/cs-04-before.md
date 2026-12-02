# CS-04 plan

## Part 0: the optional fields of the composer's prompt window, and what reader mode showed of each

Checked on disk at `74589b8` on main (CS-03 merged). Maker mode is `PromptEdits` plus `PromptOptional` (`OptionalSection`) in `FullPromptWindow.tsx`; reader mode was `PromptOptional`'s `OptionalRows` branch (one grey summary line and a folded "Optional" with a count), plus `MessageMetaLine` under the prompt for a prompt recorded as a message.

| Composer field | Stored in | Reader mode before CS-04 |
| --- | --- | --- |
| Model settings: Model | `payload.settings.model` (else `payload.model`, else the session's) | a folded row "Model settings", summary "Sonnet 5.5 · High effort · ..." |
| Model settings: Effort | `payload.settings.effort` (`EFFORT_LABEL`) | same folded row |
| Model settings: Instructions (a titled box) | `payload.settings.instructions` | same folded row, no notepad |
| What the app added: Sent from, its name | `payload.context.from`, `from_name` (`SENT_FROM_LABEL`) | only in `MessageMetaLine`, for a message; one dot-joined line |
| What the app added: Web search, Memory, Project files | `payload.context.web_search`, `memory`, `project_files` | same line ("web search on") |
| What the app added: Earlier messages | `payload.context.earlier` | same line |
| What the app added: Connectors used | `payload.context.connectors` | same line |
| Variables | `payload.variables` (name, description) | a folded row "Variables" with `{name}` in the summary |
| Titled boxes (Response, Instructions) | `payload.box_titles` by field name | a titled row on the tile opens the `Notepad`; the window had no Expand |
| Response | `payload.reply` | a "Response" block, plain text, no box title, no Expand |

The fixture's `box_titles` has `Model settings` for the instructions box; the composer names that box by its aria-label (`FULL_PROMPT_COPY.instructions`). The window reads either key.

## Assumptions (checked at `74589b8`)

- `FullPromptWindow` mounts in `BuildSteps.tsx` (reader) with `renderBefore`; `PartWindow` mounts beside it. Both are Radix dialogs; Escape closes and focus returns through `useWindowFocus` / `onCloseAutoFocus`. Found as stated.
- `Notepad` is `src/components/brand/Notepad.tsx` (the prompt says "the read-only `Notepad`"). Read only when `onDone` is absent; on a phone it is `PhoneNotepad`, a bottom sheet. Found as stated.
- The build page's comment box takes `attachRequest: { nodeId, at }` (`Comments.tsx`) and `BuildPage.tsx` passes `null`. "Comment on Step 4" therefore sets `attachRequest`; a signed-out reader gets the box's Sign in. Found.
- Comment rows have `nodeId` (a step) but no session key, no quote, no suggestion and no output (CS-07 adds them). "Comment on this session" has no stored target until CS-06 adds addresses: it opens the comment box with the session's first step attached, the nearest correct thing. A session's comment count is the sum of its steps' counts.
- The node's credit (`payload.credit`) is written by CS-07 and CS-08, which have not merged, so its shape is not fixed. This prompt reads `payload.credit` as `{ kind: "suggested" | "from", by, build?, at?, reason?, was? }` when present, and otherwise `source_ref` (`{ build, by }`) for "From <build> by @<builder>". Written down here so CS-07 and CS-08 can match or change it.
- `StepsList` hands `FullPromptWindow` no comment or credit data. A new context, `StepWindowKit`, is read by both windows; absent (the composer) the windows draw exactly as before.
- `npx tsc --noEmit` checks nothing (`tsconfig.json` has `files: []`); the check that means something is `npx tsc -p tsconfig.app.json --noEmit`.

## Plan

- Part 1: `FullPromptWindow` reader mode draws Model settings, What the app added and Variables as sections of label and value, no summary, no folded Optional; the Response and the instructions get Expand -> `Notepad` -> verified by: `FullPromptWindow.sections.test.tsx` additions.
- Part 2: `StepWindowKit` context; credit under the place line; the conversation block; footer Suggest an edit / Edit -> verified by: `StepConversation.test.tsx`.
- Part 3: `PartWindow` fields per kind, credit line, Comment on this step, Suggest an edit; session: Comment on this session, Rebuild from here, comment count -> verified by: `PartWindow.fields.test.tsx`.
- Part 4: widths: the sheet on a phone carries the same sections, conversation and footer -> verified by: Playwright at 1180, 900, 390.
- Part 5: dev states `?shot=prompt`, `?shot=part`, Playwright Tab and Escape, screenshots, `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.

## Differences from the prompt (found while building)

- Composer `?step=<id>`: the composer did not read a step address, so `SandboxPage.tsx` now selects `?step=<node id>` once, which is what Edit opens.
- "Comment on this session" has no stored session target before CS-06/CS-07; it sets the comment box to the session's first step.
- "Rebuild from here" goes to `/rebuild/<slug>#session-<key>`; the rebuild route does not read the hash until CS-09.
- Suggest an edit opens the comment box set to the step until CS-07, as the prompt says.
- The part window's per-kind fields (`partFields.ts`) cover code, agent, team and check; tool, file, manual, decision, system prompt, dataset, repo and retrieval use their existing bodies (`tileBodies.tsx`). A Result is not a step kind the part window opens, so it has no window here.
- `npx tsc --noEmit` checks nothing here (`files: []`); `npx tsc -p tsconfig.app.json --noEmit` shows 30 errors before and after, none in a file this prompt touches.
- `src/pages/site/compose/ca21.p7.test.tsx` ("reduced motion") fails on main as well.
