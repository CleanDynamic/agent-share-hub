# CS-09 · Rebuilds

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-08 has merged. Read `CONNECTIVITY.md` section 6. Look at the middle of `05-use-this-and-rebuild.png`. Pull main. Branch `cs-09-rebuilds`. Open one pull request titled `CS-09 rebuilds`.

A rebuild can start from any piece, needs a note from its builder, and marks every change.

## Part 0: plan

The README's audit file and plan. Read `startRebuild`, `getRebuildDraft`, `changeSet`, `matchNodes`, `serialiseChangeSet` and `rebuildReadiness` in `src/lib/build/rebuild.ts`, `RebuildCredit.tsx`, and the `/rebuild/<slug>` route in `src/pages/site/rebuild/`.

## Part 1: start anywhere, no stop page

- Rebuild from here (CS-05) on a step, session or part calls `startRebuild` for the whole build and opens the copy in the composer scrolled to and selecting that piece. The menu item's hint says the whole build is copied.
- `/rebuild/<slug>` goes straight to the composer (reusing an existing draft through `getRebuildDraft`), with no page in between.

## Part 2: marks on every step

In the rebuild's composer, each step carries one tag in its head beside the `···`: Changed, Added, Removed (shown in a "1 step removed: <title> · Restore" line, since it has no tile), Moved ("Moved from Step 5"). Unchanged steps carry "Unchanged" in `t.label` or nothing (pick one and report). Where `matchNodes` is not sure two steps are the same, the step says so in `t.lit` with "Pair it" and "Keep it as new".

## Part 3: the note

- Posting a rebuild needs a one-line note: "What you changed and why", required, shown beside the Δ lines in the Post step.
- A rebuild whose only changes are its title or description can be posted, but is not shown in the feed or on Builds (filter where those lists are built).
- The note and the first Δ line travel with the rebuild: on its page under `RebuildCredit`, in the source's Rebuilds list, on Home cards, in the source builder's Activity, on profiles.

## Part 4: answering a comment

A rebuild started from a comment or a suggestion offers "Reply to @sam's comment with this rebuild" on Post. Posting again after edits updates that reply; it never posts a second.

## Part 5: the source lists its rebuilds

Under the build page's comments: "3 rebuilds", newest first, each a card with title, builder, note and first Δ line. Lineage and Compare stay. No counts move between builds, and nothing is ranked.

## Part 6: check

Tests for the readiness rule with the note, the title-only filter and the reply update. Playwright: rebuild from a session; see the marks; post with a note. `npm test`, `npm run lint`, `npx tsc --noEmit`.
