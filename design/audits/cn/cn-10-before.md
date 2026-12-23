# CN-10 before: where a person's work went

Pictures: `cn-10/`. The "before" ones are CN-09's last pictures of the same page.

## What is there

- `ProfileFeed` draws a `Segmented` (tabs on a phone, `ProfilePhone`): All, Builds, Posts, Replies. `feedOptions` hides one that is empty.
- `ProfileSide`'s section "What others did with it" is a list of links, `othersLines`: "Rebuilt from here 6 times" alone, gone at zero.
- A used suggestion is `build_comments.used_at` (a comment) or `post_attachments.used_at` (a reply). Nothing on a profile reads either.
- A step added to another build keeps where it came from in `source_ref.node_id` (indexed since SV-17). A rebuild copies every step.

## F0

| Addition | Choice | Host |
|---|---|---|
| H18 the pill | 4, one more option | the feed's own filter |
| H18 the feed's rows | 4, the feed's `article`, a post's heading step and the line step | `ProfileFeed` |
| H31 two items | 2, the list | `ProfileSide`'s list |

## Assumptions

- "Used in n builds" counts other posted builds, not a rebuild of that build: a rebuild holds every step, and the line above counts it.
- "Rebuilt from here" stays first and nothing is ordered by its count. The step named is the one used in the most builds; there is no list of the others.
- A suggestion is not a thing of its own to pin, so its rows have no menu.
- The filter a profile opens on (Customise profile) does not offer Suggestions: the prompt asks for a pill.
- CS-13 took the count of steps added off profiles as "not a social count". CN-10 asks for one step's count, so it is back in that form only.

## Plan

- Part 1: `whereItWent.ts` reads the used suggestions and the most reused step -> verified by: `whereItWent.test.ts`, and the function on a scratch database.
- Part 2: the pill, its feed and the two lines -> verified by: `cn10.test.tsx`, `ux10.p6.test.tsx`.
- Part 3: films with and without reuse -> verified by: `cn-10/fit.json`.

## Fit

| Addition | F0 | Host | Spacing token | Type step | Host height before / after | F0 to F8 |
|---|---|---|---|---|---|---|
| Suggestions pill | 4 | the filter | the filter's 8 | 13/500, the filter's | unchanged at 1440; on a phone the tabs scroll sideways, as they do for any long row | holds |
| Suggestion rows | 4 | the feed | 12 above and below, 4 between | 15/600 over 13/400 label | a view of its own | holds |
| Two lines | 2 | "What others did with it" | the list's 8 | 15/400, the list's | 332 / 388 at 1440 (28 each); phone 464 / 576, two rows of 56 | holds |

The page is as tall as before at 1440 (2206), and 112 taller on a phone (2258 to 2370). With no reuse it is as it was: 2206 and 2258.

What `fit.cjs` flags, and why it stands: `type` and `gap` are read off the whole side panel, which was named so its height is measured: its heading is not the size of the feed's pill beside it, and on a phone it is the page's next section. Neither is new.
