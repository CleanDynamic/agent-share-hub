# LG-00 before: logo audit and the Lobe pack

## Assumptions (each checked)

- `ModelMark.tsx` (`src/components/brand/ModelMark.tsx`) owns every logo file: 61 from `@lobehub/icons-static-svg`, three from
  `src/assets/tool-logos/` (`bolt-color`, `canva-color`, `higgsfield`). Eleven are inlined, the rest use `?no-inline`.
- `LOGO_KEYS` (`src/lib/tools/registry.ts`) has 65 keys: those 64 files plus `mail`, which is the glyph, not a file.
- `markFor` (`src/lib/models/marks.ts`) resolves tool, then model (through `MODEL_MARKS`, 25 labs), then lab (`LAB_MARKS`).
- The repo had `@lobehub/icons-static-svg` `^1.95.1`, installed 1.95.1. 1.107.0 is on npm and has `muse-color` and `typesafeai`.
- `logos.csv` has 251 rows: 75 has it, 138 add, 38 missing, as its README says.
- Main is `62c0edf`. No commit since 16 December 2026 touches `tools/registry.ts`, `models/marks.ts`, `models/registry.ts`,
  `classify/taxonomy.ts` or `WorksWithPicker.tsx`.

## Plan

- Part 0: this audit -> verified by: the name diff below (script run against `TOOLS`, `MODEL_MARKS`, `STACK_VALUES` and the old picker).
- Part 1: `@lobehub/icons-static-svg` 1.95.1 -> 1.107.0, no key changed -> verified by: every `ModelMark` import resolving after the
  bump, before and after pictures with a hash per file, `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, `npm run build`.

## Where a logo is drawn today

Every caller of `ModelMark` or `markFor`:

| File | What it draws |
| --- | --- |
| `components/brand/ModelTag.tsx` | A model or tool tag (14), used by `components/build/readerSections.tsx` |
| `components/brand/ModelChip.tsx` | A model chip (20), used by `components/publish/AutoDetectedCard.tsx` |
| `components/brand/MadeWithMarks.tsx` | The "made with" row of marks (16) |
| `pages/site/compose/MadeWithLine.tsx` | The composer's made-with line (14) |
| `pages/site/compose/tileRecipes.tsx` | A tool tile's mark, else two letters |
| `pages/site/compose/ToolPicker.tsx` | The composer's tool picker: the chosen tool and each row |
| `pages/site/compose/SessionHead.tsx` | A session's harness, else the `layers` glyph |
| `pages/site/compose/refinedPieces.tsx` | Tool or model mark in refined pieces |
| `pages/site/build/MomentMap.tsx` | A session row's harness on the build page map |
| `pages/site/build/needIcon.tsx` | What you need: a harness, model or tool's mark, `mcp` for an unbranded server |
| `pages/dev/catalogue/ModelMarksSection.tsx` | The dev catalogue of every lab and tool mark |

## Where a tool, model, maker or stack name is drawn without one

| Surface | Where | Today |
| --- | --- | --- |
| Builds filters | `pages/site/builds/buildsModel.ts` (chips at 220, 222) | The Harness chip and every stack chip are text only. The table's `tools` column is data only and draws nothing. |
| Classification chips | `components/build/ClassificationSection.tsx`, `pages/site/builds/BuildsClassificationView.tsx` | Stack values are `labelFor` text only |
| Composer's classification picker | `pages/site/compose/ClassificationPicker.tsx` | Chosen, suggested and matched stack values are text only |
| What you need | `pages/site/build/needIcon.tsx` | Draws a mark only where `markFor` has a key; a tool with `logo: null` falls back to a glyph |
| Old picker on `/upload/blueprint` | `components/WorksWithPicker.tsx` | Every name is text only (no import of `ModelMark`) |
| Profiles | `pages/site/profile/` | The "Works in" list was removed in CS-14; no tool name is drawn, so nothing to add |
| OpenBuilds | `pages/site/openbuilds/CompareWindow.tsx` (78 to 88) | A version's Model and Harness are text only |

## Rows that have moved on

Each list on main was compared with `logos.csv`'s `name` column, ignoring case:

| List | Entries | Not in `logos.csv` |
| --- | --- | --- |
| `TOOLS` | 87 | none |
| `MODEL_MARKS` labs (same set as `LAB_MARKS` plus the rest) | 25 | none |
| `STACK_VALUES` | 162 | only the eight group headings (AI applications, Models, Languages, Frameworks, AI frameworks, Data and storage, Cloud and infrastructure, Applications and hardware), which are headings, not values |
| `WorksWithPicker` | 116 strings | only category labels and the "Any Tool" placeholder |

And no `logos.csv` row names something gone from all four lists. **No row was added or removed since 16 December 2026**, so no
new row needs a logo.

## Part 1 result: the pack

- `package.json` and `package-lock.json`: `@lobehub/icons-static-svg` `^1.107.0`, installed 1.107.0.
- Every key in `LOGO_KEYS` still has its file (64 files plus `mail`). No key changed.
- `muse-color.svg` and `typesafeai.svg` are in 1.107.0, for LG-01.
- Pictures: `pictures/before.png`, `pictures/after.png` (every logo the site draws, 40 px, one-colour files as a mask), with a
  hash per file in `pictures/before.json` and `pictures/after.json`.
- **Changed:** two files.
  - `kimi-color`: in 1.95.1 only the blue dot showed in an image (the K did not draw); in 1.107.0
    the K is drawn. This is a fix.
  - `qwen-color`: Qwen's mark moved from a purple to a blue gradient, as the brand did.
  - Side by side: `pictures/changed.png` (before, after, before, after).
