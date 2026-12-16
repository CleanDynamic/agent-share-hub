# CM-11: words, cleanup and the walk

Branch `cm-11-words-and-cleanup`. Pull request title: **CM-11 community words, cleanup and the walk**.

## Part 0

Plan file. Record every place that still shows an old word from the series README's table. Search the copy objects, the tests and the phone views.

## Part 1: the words

- Change every remaining old word on screen.
- Keep internal names (`topic` in URLs, `openbuild_posts`) where renaming them would only churn code, and say so.
- Old addresses keep working: `/openbuilds/posts/`, `/openbuilds/topics/`, `?view=wall`.

## Part 2: cleanup

Once nothing reads them, remove:
- `stillOpen.ts` and its publish call;
- the Still open pill;
- `LineUpSteps.tsx`;
- `ReactionRow.tsx`;
- the busy-spaces panel;
- "Reply with a build".

Write `supabase/migrations/<timestamp>_cm11_still_open.sql`, which drops `openbuild_posts.still_open` once CM-03's backfill is applied. Never apply it.

Keep:
- the readers of old posts without a kind or title;
- the redirect from `?view=wall`.

## Part 3: the walk

Run `CM_FRAMES=1` on `e2e/community/frames.spec.ts` with the CM-00 world, at 1440, 1180, 900 and 390. Read every frame beside its reference picture:
- the landing page;
- Start a post;
- the post page;
- Shared work;
- the reply box;
- Mark answered;
- Compare;
- Ask for help with this piece;
- a space;
- Find spaces.

Fix differences the series asked for. List the rest with a reason.

## Checks

`npm test`, lint, typecheck, and the walk.
