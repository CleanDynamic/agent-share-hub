# MC-06: composed drafts

Branch `mc-06-composed-drafts`. Pull request title: **MC-06 create_draft, update_draft and the composer's source panel**.

Decisions 2 and 3 in the reference README. Picture `05-proposed-composed-draft.jpg`.

## Part 0: plan

Record how a draft is written today: `createBuild`, `materialiseProposal` in `src/lib/build/intake.ts`, the node tree, and which of these run only in the browser. Decide, and write down, the smallest constrained database function that writes an unpublished build and its nodes from an `openbuilds-build` document, owned by the caller.

## Part 1: writing a draft

- `public.create_composed_draft(doc jsonb)`: refuses unless `checkBuild` passed (the edge function passes the result), creates a build with `status` draft owned by `auth.uid()`, writes parts, sessions, steps, the pieces inside each step (with `made_by` and `order`, per the tile rule) and links by node id, using the same payload keys the composer writes, stores each value's source and `source_ref`, and returns the draft id. It cannot set published fields.
- `public.update_composed_draft(draft_id, base_revision, patches jsonb)`: changes pieces by stable id when the draft is the caller's and still a draft; a stale base returns the current revision and changes nothing.
- Both refuse when `connector_blocked()`.

## Part 2: the tools

- `openbuilds_create_draft(doc, source_ids?, bundles?)`: runs redaction on every string value, then `checkBuild`, then the function. Returns the draft id, the review link and the checker's counts. Write, not destructive, idempotent on an idempotency key.
- `openbuilds_update_draft(draft_id, base_revision, patches)`.
- `openbuilds_preview_draft(draft_id)`: the preview link and a short text outline (titles and counts only).
- `openbuilds_upload_files(draft_id?, files)`: returns narrow, expiring upload targets for declared name, type, size and hash; the bytes are checked on completion; nothing becomes public until the build is posted.
- All need the `drafts:write` scope (MC-09 sets it). Limits from the reference README.

## Part 3: the composer's source panel

When a draft was composed, the composer's right panel (where "Select a step to see its details" shows) opens on the panel in the picture: who composed it and when, sources and tools, values by source, gaps, each rebuilt prompt with Keep, marked rebuilt or Remove, and the secrets check. Text with `ai_written` is tagged where it sits ("Written by Claude"). Post stays where it is; the panel does not repeat it. All copy in a `*_COPY` object.

## Part 4: tests

A composed iht document becomes a draft that opens in the composer with the same steps, and every piece inside the step that made it (no output drawn as a step); a connector token cannot publish it (MC-01); an update against a stale revision changes nothing; a rebuilt prompt is flagged; a fake key in any value never reaches the database.

Migration: written, not applied. Until applied, `create_draft` answers that composing is not available yet.
