# Your AI and OpenBuilds: reference

For the RE series (`design/prompts/re-series/`).

## Pictures

Frames from a film made on the real pages, in the dusk theme, at 1280 wide, on 28 December 2026. The pages are the site. The parts named below were drawn on top with the site's own variables, and none of them works yet. The chat and terminal windows are plain stand-ins: they show what is said, not how any product looks.

| File | Where | New in it | Prompt |
| --- | --- | --- | --- |
| `01-start-on-drafts` | `/drafts` | Make a build from something finished, and its panel | RE-08 |
| `02-reading-with-nine-agents` | A harness | Every file listed, nine subjects read | RE-03, RE-05 |
| `03-breakdown-on-drafts` | `/drafts` | Questions, details and their steps, what readers will see | RE-08 |
| `04-draft-sent-back` | A harness | A missing detail, and a fresh AI's reading | RE-03, RE-07 |
| `05-composer-written-from-the-output` | `/compose/:id` | The composed panel's counts | RE-09 |
| `06-make-this-with-my-ai` | `/b2/:slug` | The button and its menu, above What you need | RE-13 |
| `07-check-beside-the-builders` | A harness | A Check, both results | RE-14 |
| `08-has-anyone-solved-this` | A harness | Matching steps, closest first | RE-11, RE-14 |
| `09-builds-youre-making` | `/library` | The list, and the selected one's side panel | RE-12 |
| `10-follow-on-a-phone` | `/b2/:slug` at 390 | Start, a step, a Check | RE-13 |
| `11-post-your-version` | `/b2/:slug` | Nothing: the rebuild viewer as it is | RE-15 |
| `12-suggestion` | `/b2/:slug` | Nothing: the suggestion viewer as it is | RE-16 |
| `13-catch-up` | A chat | What's new, with who made it | RE-17 |
| `14-collection` | A chat | Pieces used from a collection | RE-17 |

The pictures are the target for place, order and words. Where a size or colour differs from the site's own parts, the site wins. The tax figures and people are invented. Where a prompt gives different words from a picture, the prompt wins: the phone's Yes, No and Skip are As expected, Not as expected and Skip.

## Decisions

Miles, 28 December 2026:

1. **Builds you're making is a list of its own.** Not drafts, not rebuilds.
2. **Search may put the closest match first,** by the words typed.
3. **No old versions are kept** while the site is a prototype.
4. **AI prepares, a person posts.** Unchanged.

Taken as recommended, and still open to change:

5. The list lives in **Library**, under the words **builds you're making**.
6. Making stops at **every Check**.
7. A suggestion has **two states**, open and Used.

## What the research said, and what the code already had

A Perplexity report on seven ideas (28 December 2026) was checked against main at `438416a2e`. What matters here:

- It asked for a version history first. Making a build needs only a copy of what the person started from, taken when they start.
- It asked for nine new tools. This series adds five: `start_making`, `next_step`, `record_step`, `prepare_suggestion`, `get_feed`.
- It asked for a proposals system, revision-aware suggestions, pinned collections and a feed. `post_proposals`, comments with work, saved items and `following_posts` are there.
- It didn't see that `published_search` needs every word of a query in one step, applies English word endings to error text, and orders by date. RE-11 fixes that.
- A build page already has **What you need**. The button goes above it.
