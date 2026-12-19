# Language and continuity: the reference

What the LC series (`design/prompts/lc-series/`) builds towards. Every picture is a real screen from main on 15 December 2026, 1440 wide. In each Proposed picture the new wording and the removals were put straight into the live page. Nothing was redrawn by hand.

The canvas: https://claude.ai/artifact/AMLfimxQnEunwtHdEnwgQK

## How to read the pictures

- `<name>-today.jpg`: the screen as main draws it. Repeats are outlined with a red dashed line.
- `<name>-proposed.jpg`: the same screen with the repeats taken out and the new words put in. New wording has a dotted underline. That underline only marks the change in these pictures and is not part of the design.
- Colour in a Proposed picture is an output's colour. One output keeps one colour from the step that makes it to every step that uses it.

## Pictures

| Pair | Surface | Fixture |
| --- | --- | --- |
| `c1-inputs` | Build editor, List: Step 1 with what is attached and its output | `/dev/kit/pages/sandbox?build=wd&theme=dusk` |
| `c2-untitled` | Build editor, List: an untitled step, an agent, a check | same, Step 2 shown untitled |
| `c3-menu` | Build editor, List: the step menu | same |
| `b1-step` | Build page, List, Expand all: Steps 4 and 5 | `/dev/kit/pages/connected?shot=page&theme=dusk` |
| `b1b-steps` | Build page, List: Steps 6 to 9 and the result | same |
| `b2-window` | Build page: a prompt's step window, top | `/dev/kit/pages/connected?shot=prompt&open=b4&theme=dusk` |
| `b2b-window` | Build page: the same window, bottom | same |
| `b3-result` | Build page: parts, sessions and the result | `/dev/kit/pages/connected?shot=menus&theme=dusk` |
| `p1-map` | Build page, Map: Sessions 2 and 3 | `/dev/kit/pages/connected?shot=page&theme=dusk`, then Map |
| `p2-map` | Build page, Map: Session 4 | same |
| `m1-mv` | Map visualiser: Part 1 | `/dev/map-visualiser` |
| `m2-mv` | Map visualiser: Session 3 | same, scrolled |
| `m3-mv` | Map visualiser: Sessions 6 and 8 | same, scrolled |

## Source

- `source/shoot.cjs`: the Playwright script that took every pair. Each view lists its swaps and removals (`ops`) and the colouring it applied (`POST`). Read it for the exact before and after of every string. Run it against a dev server on port 8080 with `node source/shoot.cjs`. `ONLY=c1-inputs,m2-mv` limits the run to the views you name.
- `source/compare.html`: the canvas page, which pairs each picture with its list of changes.

## Limits of the pictures

- They were made by editing the live page, so where a removal left a gap in a map with fixed tile heights (the map visualiser, the build page map), the gap and the old connector lines stay. The series lays the map out again; the pictures don't.
- The build editor's own map (the composer's Map lens) has no picture. LC-07 films it first.

## As built

LC-08 filmed all 13 pairs again on the finished series (`design/audits/lc/lc-08/`, `film.cjs`). Each `*-proposed-vs-built.jpg` puts the Proposed picture (left) beside the same view as built, at 1440 in Dusk (right). Every view was also filmed in Exhibition at 1440 and in Dusk at 390. The series accepted these differences from the Proposed pictures, each for the reason given:

| Pair | Difference as built | Why |
| --- | --- | --- |
| all | Output colours are not the pictures' greens: `routing-plan.md` is orange and `help-articles.json` blue, for example | R4 and the README: an output's colour is MV-03's file colour in moment order. Where a picture and a token disagree, the token wins. |
| `c1-inputs`, and every output two or more steps use | "Used in Steps 2 and 5", not "Used in Step 2 and Step 5" | Every list of steps on the site is written by one function (`stepsNote`), which also writes ranges ("Steps 8–10"). One form everywhere (R3) won over the README's example wording. |
| `c1-inputs`, `c2-untitled` | Attached items carry their kind's own facts ("Dataset · Examples", "CSV · 240 rows · 4 fields", "Not shared") | WD-11 to WD-14 gave every attached kind its own lines after the pictures were taken. The items keep LC-02's one height, padding and number position (R5). |
| `c2-untitled` | Step 2 still has its title | The WD fixture names every step. LC-04 tests Decision 4 on an untitled step in the fixture its own tests build, not on this one. |
| `c2-untitled`, `c3-menu` | 5.2 is an attached item under "1 attached", not a tile reading "Part of Step 5" | The Proposed picture was taken halfway through. LC-02's "n attached" heading says it once (R1). |
| `b1-step`, `b1b-steps` | Step 5 is a code prompt ("Code prompt · Claude Code") that shows "CSS · 8 lines" and Open code, not the code in full | WD-12 to WD-14 changed code steps on the build page after the pictures. The code is not on screen, so "8 lines" stays (R2). |
| `b1-step`, `b1b-steps` | A tag between steps is cut to its width ("Step 4 · Build the …") | `EdgeTabs` has a fixed tag width. The whole name is in its accessible name and its title. |
| `b1-step`, `b1b-steps` | "Response Used in Step 9 ·" opens the Response line on the step that makes the output | LC-03 and LC-07: the Response line carries its output's colour and where it is used. |
| `b2-window` | "Paste before you send it" and its chips come first, above Prompt, not after What Claude Code added | WD-04 orders a window's sections: what goes in, the prompt, then what came out. LC-05 kept that order (Decision 8). |
| `b2-window`, `b2b-window` | The model is in "Facts" ("Sonnet 5.5 · from Session 4"), not a "Model" row under Model settings | WD-05 and WD-06 moved the model to Facts, which says where it was set. Model settings keeps only what the step set itself. |
| `b3-result` | As Proposed | |
| `p1-map`, `p2-map` | "Used in Step 4" is text in the output's colour at the tile's top right, not a chip under the tile | LC-07: on its kind line's row, so the tile does not grow (R6). |
| `m1-mv` to `m3-mv` | The visualiser is filmed in Dusk, so its canvas is dark | The Proposed pictures used the visualiser's default light canvas. The Exhibition pictures are filmed beside them. |
| `m1-mv` to `m3-mv` | iht.ts is Step 6's output, not a tile of its own, so the steps after it are one lower | The fixture moved on after the pictures (WD-11). |

LC-08's sweep of every other surface (`design/audits/lc/lc-08/sweep-output.txt`) found no line the dev check outlines. It changed these places:

- **The build page's side panel, "Before you send it"** (and the phone's): "Paste what step 2 gave you" with "Homepage copy · Claude Code" under it and a "Step 2" link now reads "Paste Step 2 · Homepage copy", with the harness under it and the link "Open". Each group is headed "Step 4 · Build the homepage", not "Step 4". Inside an agent, "what 3.1 gives it" is "Step 3.1 · Lead" (R3).
- **Notifications:** "suggested an edit to Step 4 of Bakery homepage" names the step in full, "Step 4 · Build the homepage of …" (R3). An untitled prompt is named by its first words in quotes (Decision 4).
- **The attach picker:** an item reads "Step 1.2 · Dataset · tickets.csv" with its build beside it, as a step does, not "Part of Step 1" (R1).
- **Library:** a saved build's card says its type in its foot, so the line under it no longer starts with the type again (R1).
- **A step window's Outputs, on the phone and for builders:** the step's own result says only "Used in Step 2". The window's header already says "Step 1 · Prompt" (R1).

These stay, under R2:

- "Part of Step 2" on a post attachment of a tile alone, and on a Library tile whose step has no number of its own ("·"): nothing else on those screens says the step.
- A saved piece's kind on its Library line ("Prompt · Used in 2 · 2d ago"): its tile is drawn from the copy, and a copy that cannot be read draws no tile to say it.
- "on Step 4" over a comment: it links to the step whether or not the comment quotes it.
