# VW-00: foundation

Branch `vw-00-foundation`. Pull request title: **VW-00 viewers foundation**.

## Part 0: audit

First check that PV-05 and ST-03 have merged. If they have not, write the plan file saying so and stop.

Write `design/audits/vw/vw-00-before.md`. Record each item with its path and line.

**The frame and panels as they stand**
- PV's viewer: its layouts, its panel and its phone block.
- ST's viewer: its card, panel and block.
- `viewerRecipe.ts`.
- How the panel's height eases between items.

**The comment box today**
- The box inside `Comments`: whether it grows, and its Post button.
- Every place that draws a comment box: build page, step window, OpenBuilds posts, the viewers.

**What each new viewer needs, and where it is read:**
- **Suggestions:**
  - `versionsOf`, `choicesOf`, `resultOf` and `USE_THIS_COPY` (`src/lib/build/useThis.ts`);
  - `UseThisPanel` and `useUseThis`;
  - what Use this does today and from where.
- **Outputs:**
  - every output kind the data can hold: `MediaKind` in `src/lib/build/types.ts`, document nodes, code nodes, attachments, comment outputs (`media_path`, `media_kind`);
  - how each is drawn today;
  - signed sources.
- **The live result:**
  - result nodes: `payload.url`, `kind: "deployed"`, `uses`;
  - `ResultFrame`;
  - `tileBodies.tsx`'s deployed link.
- **Code:**
  - code nodes (`payload.source`, `filename`, `language`, `made_by`);
  - how a build holds two versions of one file, if it ever does.
- **Rebuilds:**
  - `src/lib/build/rebuild.ts` (`changeSet`, `matchNodes`, `serialiseChangeSet`);
  - `useRebuildDiff`, `RebuildsPanel`, `RebuildsBody`;
  - `ComparePage` at `/b2/:slug/compare/:otherSlug`.
- **Dataset samples:** dataset nodes (`columns`, `sample`, `rows`, `format`, `source`, `licence`, `use`, `description`).

**Running an artifact.** Whether the repo has a sandboxed frame or a separate origin for user HTML anywhere. There is no `sandbox=` frame today. Record what Decision 5 needs that does not exist.

## Part 1: the measures

Add these groups to `viewerRecipe.ts`:
- **`PANEL`:** the zones, gaps, type sizes, the 96 label column and the action row;
- **`BLOCK`:** the phone block and its pills;
- **`COMMENT_BOX`:** its sizes and its limits;
- one group per new viewer, with its stage sizes from the reference README.

Colours come from tokens and `shade.ts`.

## Part 2: the walks

Move these to `e2e/viewers/`:
- `design/reference/viewers/source/film-suggestions.spec.ts.txt`;
- `film-five-viewers.spec.ts.txt`;
- `panels.spec.ts.txt`.

Then:
- **Fixture:** move `fixture-suggestions.ts.txt` there as a test fixture. Mark it test-only and keep it out of the product.
- **The real viewers:** change the walks to drive the real viewers instead of the prototypes.
- **Skips:** each walk is skipped with a message until the prompt that builds its viewer has merged.
- **Assets:** the made-up assets are served from `design/reference/viewers/source/assets/` by `page.route`, as the walks do now.

## Checks

- `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
- The walks are listed and skip with their messages.
