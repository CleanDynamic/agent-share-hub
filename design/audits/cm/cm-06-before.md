# CM-06 before: the reply box

Written against `claude/pensive-feynman-nsmfla` at main `779ed2e` (CM-05 merged).

## Assumptions

### The box today

- `src/pages/site/openbuilds/ReplyBox.tsx`: a module Card, `Avatar` 32, the textarea "Reply with words, work, or both", then Attach work (`AttachPicker` in reply mode), "Add image or file", "Make a step tile", CS-10's "Suggest an edit to <step>" when the reply is about a step, and Reply. The CM-02 reminder (`POST_CHECK_COPY.reminder`) is under it. A reply carries ONE attachment (`ReplyDraft.attachment` in `sendReply.ts`); `createReply` already takes an array (`post_attachments.position` 0 to 19).
- `StepTileEditor.tsx`: Prompt or Code, Harness and Model; says "Saved to Drafts" at its top right and "To reply with a session or a part, attach it from your drafts."
- `PhoneReplyBar.tsx`: the phone's pinned bar; its "+" opens `PhoneAttachSheet` (drafts and published builds at the Build size), and its own Make a step tile row.

### Make a step tile

- `makeReplyDraft(title, tile, topicId)` (`src/lib/openbuilds/replyDraft.ts`) makes a draft `Reply: <heading>` with one session and the tile (createBuild, addSessionCopy) and records `builds.made_for_topic_id`; `replyTileInput` attaches that draft's step. `ReplyBox.send` passes it as `sendReply`'s `attach`, so the draft is made first and the reply attaches its step, copied (attach.ts: a draft's step goes as a snapshot).

### Attaching

- `AttachPicker.tsx`: a 360 popover with a size switch (Build, Part, Session, Step), search, and groups (Your drafts, Your published builds, Your posts and replies, Other people's). In a reply someone else's rows are disabled with "Mention instead". It reads `listAttachableWork` and labels with `labelAttachable`.
- `attach.ts`: `attachmentPayload` references published work and copies a draft's piece into `snapshot` (`stepSnapshot` / `groupStepSnapshot`, `sessionSnapshot`, the part's sessions). The copy's `source` names the draft (`buildTitle`).
- Saved work: `listSavedItems` (`src/lib/library/savedItems.ts`), rows of kind step, session, part with `build_id`, `ref` and a snapshot whose `source.makerId` names the maker.

### The database

- `post_attachments_step_columns` (UX-04) requires a step attachment to name `build_id` and `node_id`. A step written in a reply with no draft cannot be stored today: **a migration is needed** (Decision 6).
- `check_post_attachment` (CS-10) returns early when `build_id` names no build ("the foreign key refuses it"), so a build-less row passes the trigger; only the constraint refuses it.

### Reply with a build

- The Wall's primary "Reply with a build" (`PostWall.tsx`) opens a second `ReplyBox` at the Wall's foot with the picker open at Build (`pick="build"`). It does not make a build: it attaches one the replier already has.
- The composer (`useComposePage` in `ComposePage.tsx`, used by both `ComposePage` and `SandboxPage`) publishes through `compose.publish()`; since CM-04 publishing posts nothing.
- The build page lists "Discussions about this build" (`DiscussedPosts.tsx`, `listTopicsAbout`), root posts only. Nothing says a build was shared in a reply; `listRebuildsMadeInReply` (connections.ts) is the nearest read.

### Suggestions (CS-07, CS-10)

- A suggestion is a reply's `step` attachment whose snapshot says `"suggestion": true` and keeps `was`; `used_at`, `used_by` say it was used (`use_post_suggestion`).
- The reply draws it through `PostReplies.tsx` / `PostPieceActions`; the words above the piece are CS-10's.

## Plan

- Part 1: the box's placeholder "Explain your idea, ask a question or share work that may help."; under it Attach work, Add a file, Add a step as buttons; Build a reply as a text action; Reply as the primary; the CM-02 reminder under the box. The phone bar says the same -> verified by: `ReplyBox.test.tsx`, `PhoneReplyBar.test.tsx`.
- Part 2: `AttachWorkMenu.tsx`, Attach work's menu in the window fill (radius 12, padding 8, the window shadow; rows 10 12, radius 6, 15/22 with a 13 line, the open row in `--control-on`): Your published work (builds, sessions and steps you've posted), Your drafts (each draft opens into its sessions and steps as checkbox rows, "<draft> · choose what to share"), Saved work (Library items that are the replier's own; another maker's say so and cannot be chosen), Paste a work link (a build, session or step address). The same content in the phone's sheet. A reply now carries a list of pieces; each shows as a well: its tag, its source ("From your draft Booking widget · Snapshot of 16 Dec"), for a draft piece the scope line, and Remove -> verified by: `AttachWorkMenu.test.tsx`, `workLink.test.ts`, `ReplyBox.test.tsx`.
- Part 3: Add a step writes the step into the box; on Reply it is stored as the reply's own snapshot attachment (no build). `supabase/migrations/20261217120000_cm06_reply_steps.sql` (written, not applied) lets a reply's step carry no build when its snapshot is marked `reply_step`. Until it is applied the box falls back, without saying so, to today's draft (`makeReplyDraft`). "Save to a draft" under a posted step of your own reply copies it into a draft with `source_ref` back to the reply. Existing replies read as today -> verified by: `replySteps.test.ts`, `cm06Migration.test.ts`, `ReplyBox.test.tsx`.
- Part 4: Build a reply opens `/compose/new?reply=<post id>`; the composer shows "Replying to '<title>'"; publishing posts the reply with the build attached, once (it checks for an existing one first). The build's page shows "Shared in reply to '<title>'". "Reply with a build" goes (the Wall's way in points at Build a reply until CM-07 replaces the Wall) -> verified by: `buildReply.test.ts`, a composer test.
- Part 5: a reply carrying a suggestion shows "Suggested edit" 13/500 `--text2` then "to Step 2 of <build>" above the piece; under it "Compare with the original" (CM-08's address, `?compare=`), "Open the original step", and once used "Used in <build>" only when the viewer may read that build -> verified by: `PostReplies` test.
- Checks: unit tests, lint, typecheck; Playwright `e2e/community/reply-box.spec.ts` beside `05-proposed-reply.jpg`, then at 390.
