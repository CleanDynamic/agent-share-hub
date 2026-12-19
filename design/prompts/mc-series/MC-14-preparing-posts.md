# MC-14: preparing help posts and replies

Branch `mc-14-preparing-posts`. Pull request title: **MC-14 prepare help posts and replies, and the inbox**.

Runs after CM-06 and CM-09 have merged; otherwise stop at Part 0. Research 03, sections 5 and 8, is the specification.

## Part 1: proposals

`public.post_proposals`: owner-only, with kind (`help_post`, `reply`), target, body, piece references, attachments, `content_origin` (`model_drafted`, `human_supplied`, `mixed`), revision, status `needs_review`, expiry. Never visible to anyone else, never in feeds, never notifies.

## Part 2: the tools

- `openbuilds_prepare_help_post(space_id, title, problem, expected?, observed?, attempted?, piece_refs, attachment_ids?, content_origin, idempotency_key)`.
- `openbuilds_prepare_reply(thread_id, reply_to_id?, body, piece_refs?, attachment_ids?, content_origin, idempotency_key)`, only for a thread the builder names.
- `openbuilds_list_notifications(after?, limit≤50, kinds?)` and `openbuilds_get_notification_context(id)`: read-only; listing never marks anything read.
All need `proposals:write` (except the inbox). None posts.

## Part 3: posting in the browser

**Files a connected tool uploaded move here.** MC-06's `openbuilds_upload_files` keeps a draft's files in the private `draft-files` bucket (`public.draft_files`, state `checked`). Readers of a posted build cannot open them, so until this prompt Post stops with one line naming them (`refusePrivateFiles` in `src/lib/build/draftFiles.ts`, called by `publishBuild` and the composer's Post). This prompt moves each checked file into the build's own media when the builder posts (under the browser session, never the connector's token), points the build's pieces at the moved copy, and removes the private copy. Once it does, Post no longer stops for them: change `refusePrivateFiles` to stop only for files the move could not take, and say which.

The review shows where it will appear, the full public text, attachments, and the label "Mostly written with AI. Reviewed and posted by @name" preselected when `model_drafted`. Posting is bound to account, proposal, revision, target, attachments and label, used once; any edit is a new revision. The CM series' `create_post` path does the posting under the browser session; MC-01 already refuses it to connector tokens.

## Part 4: tests

Replays don't duplicate; an edit invalidates the pending post; a connector token can't post by any route; a notification never creates a draft reply.

Migration: written, not applied.
