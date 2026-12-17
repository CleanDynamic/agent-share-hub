# CM-11 before: words, cleanup and the walk

Branch: this session's `claude/hopeful-mayer-j99y6z` (the prompt's `cm-11-words-and-cleanup`), on top of CM-10.

## Where an old word from the README's table is still on screen

Searched every `*.ts` and `*.tsx` under `src/` (copy objects, inline strings and phone views), and the tests and e2e specs that name them.

| Old word | Where it still shows | Becomes |
| --- | --- | --- |
| Your spaces / Everyone (the feed's tabs) | `OpenBuildsFeedView.tsx` desktop tabs and `PhoneFeed` tabs; `PageState` region "Your spaces"; the 761 to 1100 menu "All your spaces"; the empty line "Nothing new in your spaces." with "See everyone" | My spaces / All posts; "Nothing new in My spaces." with "See all posts" |
| Everyone (where a post goes with no space) | `NewPostWindow.tsx`: the Where picker's value, its "Everyone" item, and the place line "Posting in Everyone" | All posts |
| Post (the button) | `OpenBuildsFeedView.tsx` `FeedIntro` and the empty state's action; `OpenBuildsFeedFrame.tsx` (the loading frame's button) | Start a post |
| Still open (on a piece) | `PostCard.tsx`: the step strip's `openLabel` on the requested step | Help requested for this step |
| Still open (filter) | `HomeView.tsx`: Home's "Still open" section (region, heading, empty line) and `STILL_OPEN_PHRASE`; `buildsModel.ts`: the Builds filter "Still open" / "Has a still-open post", its chip, and the lens `unsolved`; `needsYou.ts`: "n posts still open" | Requests for help ("Has a request for help"; "n requests for help") |
| Thread (the switch) | `PostView.tsx`: the replies' region is still named "Thread" for screen readers | Replies |
| Discussed in n posts | `DiscussedSection.tsx`: `DISCUSSED_TITLE` "Discussed in OpenBuilds" (build page, phone build page) | Discussions about this build |
| Wall, Line up steps, Post here, Make a space, Made by (of a space), Busy spaces, Reply with a build, Make a step tile, Add image or file, Built something for this? | Nowhere on screen any more (comments only: `sharedWork.ts`, `AttachPicker.tsx`, `PostingWindows.tsx`, `SpaceWindow.tsx`, `DiscussedPosts.tsx`, `routeTable.ts`) | Comments tidied where they describe today's code |

Left as they are, with the reason:

- **The builder's own still-open marks in the composer** (`StillOpenTile.tsx`, `OpenRequestDialog.tsx` / `openRequestCopy.ts`, `SessionHead.tsx`, `PhoneEditor.tsx`) and the build page's gap list (`BreakageBody.tsx`, `GapMarker.tsx`). These name a builder's note of what is missing in their own build, not a post. CM-04 kept the marks ("Marks already stored stay on the build"); the community word "Help requested for this step" belongs to a piece that links to a post, which these do not. Listed as a question.
- **"Made by Step n"** (`placement.ts`, `codePlaces.ts`, `AddCodeDialog.tsx`, `PartWindow.tsx`) and **"Made by: @x"** in the map file: code a step made, and a build's maker. Not a space.
- **"Following / Everyone"** on Home (`HomeView.tsx`, `PhoneHome.tsx`) and profile visibility "Everyone" (`CustomiseProfile.tsx`): Home's own tabs and a privacy setting, not the OpenBuilds feed.
- **"Post"** as a noun (the phone top bar on a post, `PostGroup.tsx`, the viewer's "Post" eyebrow, page titles): it names a post, not the button.

Internal names that stay (renaming would only churn code; every old address keeps working):

- `topic` in URLs (`/openbuilds/topics/:id`, with `/openbuilds/posts/:id` also served), `openbuild_posts`, `stillOpen` on `Post` (now read from the kind), `GalleryLens` value `unsolved`, `?open=1` in the feed's address.
- `?view=wall` keeps redirecting to Shared work.

## Cleanup (Part 2)

Already gone before this prompt (checked): `LineUpSteps.tsx` (CM-08), `ReactionRow.tsx` (CM-01), the busy-spaces panel and `listBusySpaces` (CM-01), "Reply with a build" (CM-06). Their leftovers:

- `phoneChrome.test.tsx` still mocks `listBusySpaces`: remove the stale mock.
- `routeTable.ts`'s prefetch comment names the busy spaces: correct it.

Still to remove:

- `src/lib/openbuilds/stillOpen.ts`: a re-export of `stillOpenMarks.ts` since CM-04 took its publish call away. Its readers import from `stillOpenMarks` directly; remove the file, its test's import and its line in `index.ts`.
- The Still open pill: `PostCard` still falls back to "Not answered" from `card.stillOpen` when the card has no state; the pill itself went in CM-04. Keep the fallback (old posts without a kind) and say so.
- `openbuild_posts.still_open`: the client stops reading and writing it once the kinds are live. Before CM-03's migration the old column is still read (as today). `supabase/migrations/<ts>_cm11_still_open.sql` drops it, written and not applied. Before dropping it, it:
  - refuses to run unless CM-03's `kind` column is there;
  - gives any root post still without a kind its kind from `still_open` (CM-03's own mapping);
  - patches `create_post`, `posts_guard_update` and `delete_account_rows` from their live text (as CM-01 did), so none names the column;
  - redefines `still_open_topic_count` (and so `has_open_ask`) to count requests for help by kind, not answered;
  - drops `idx_posts_still_open_root`.

Kept: the readers of old posts without a kind or title (`headingOf`, the kind line drawn only when there is one), and the `?view=wall` redirect.

## The walk (Part 3)

`CM_FRAMES=1 CM_OVERLAY=0` on `e2e/community/frames.spec.ts` at 1440, 1180, 900 and 390, frames read beside `design/reference/community/01` to `10`. Check whether the spec has frames for a space and Find spaces; add them if not.

## Checks

`npm test` (compared with main's baseline of 23 failing files), `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, the walk.
