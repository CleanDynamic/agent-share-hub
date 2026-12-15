# Connectivity additions: the reference

The CN series (`design/prompts/cn-series/`) builds towards these. Every picture is a real page from main as of 15 December 2026, 1440 wide, in Dusk. Each addition was put into the live page using the site's own components and type. Nothing was drawn by hand.

The canvas: https://claude.ai/artifact/Ks5MVDZhmh2HFndLmg1kxu

## How to read the pictures

- `page/<view>-proposed.jpg`: the whole page with the additions in place, top to bottom. This is where to judge spacing and hierarchy.
- `page/<view>-today.jpg`: the same page today, where something changes or goes.
- `detail/<view>-*.jpg`: the first screen only, at 1440×900.
- Green dashed outline: added. Red dashed outline: goes. The outlines are not part of the design.

## Views

| View | Page | Fixture | Additions |
| --- | --- | --- | --- |
| `home` | Home | `/dev/kit/pages/vision-home?theme=dusk` | H4, H6, H28 |
| `home-answer` | Home | same | H3 |
| `openbuilds` | OpenBuilds | `vision-scratch-openbuilds` (see Source) | H5, H7 |
| `space` | Space | same, changed in place | H9 |
| `topic` | Topic | `connected?shot=post&view=openbuilds` | H10, H20 |
| `build-top` | Build page | `connected?shot=page` | H2, H17, H24 link, H25 link, H29 |
| `build-rebuild` | Build page | same | H22 |
| `build-step` | Build page, Expand all | same | H8, H15, H16, H19, H26 |
| `menu` | Build page, step menu | same | H11 |
| `edits` | Build page, foot | same | H24, more by the builder, builds with this kind of result |
| `window` | Step window | `connected?shot=prompt&open=b4` | H19, H26, Open in the harness |
| `comments` | Comments | `connected?shot=comments` | H14, H30 |
| `map` | Build page, Map | `connected?shot=page`, then Map | H33 |
| `lineage` | Lineage | `lineage` | H25: already exists |
| `builds-filter` | Builds | `vision-builds-table` | H16, H17 |
| `search` | Search | same | H32 |
| `topic-page` | Topic page | same, changed in place | H27, H28 |
| `library` | Library | `vision-library` | H12 |
| `activity` | Activity | `activity` | H14, L2 |
| `profile` | Profile | `profile` | H13, H18, H31 |
| `drafts` | Drafts | `vision-drafts` | H34, the harness on sessions |
| `composer` | Composer | `sandbox?build=wd` | H10, a dataset used in other builds |

## Already on main

Each prompt's Part 0 checks these first, so they are extended, never built twice:

- Home: "3 new since you looked" (H15, on the feed).
- Comments: "Changed since this comment" (H23).
- Lineage: the family tree and "Back to…" (H25, H17).
- Profile: "Rebuilt from here 6 times" (H31).
- Library: saved and current versions side by side, on the dev page only. Not live (H12).

## Not drawn

- **H1:** a data read with no screen of its own.
- **H21:** previews that show outside the site.
- **L1:** `CompletenessPanel` renders only inside `ComposeFrame`, and no current page uses it.
- **L3, L4:** a redirect and a decision.

The eleven cast-list items in CN-12 have no pictures yet. That prompt films them first.

## Source

- **`source/shoot.cjs`, `views.js`, `lib.js`:** the Playwright script that films every view. `views.js` holds each view's exact changes, so it is the precise before and after. Run it from the repo root with `node design/reference/connectivity/source/shoot.cjs`, with a dev server on port 8080. `ONLY=home,menu` films only the views you name.
- **`source/ScratchOpenBuilds.tsx.txt`:** the scratch dev page that draws the real `OpenBuildsFeedView` with sample posts. Main has no OpenBuilds fixture, and the live page needs Supabase. To film `openbuilds` and `space`:
  1. Copy the file to `src/pages/dev/ScratchOpenBuilds.tsx`.
  2. Add `"vision-scratch-openbuilds": lazy(() => import("./ScratchOpenBuilds")),` to the `PAGES` map in `KitPages.tsx`.
  3. Never commit it.

  CN-00 replaces it with a proper fixture.
- **`HYPOTHESIS.md`:** every addition, with what was seen in main.
