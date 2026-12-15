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
