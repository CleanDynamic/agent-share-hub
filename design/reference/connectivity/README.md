# Connectivity additions: the reference

Real pages from main, filmed on 15 December 2026 at 1440 wide in Dusk. Each addition is built from that page's own components: a cloned row, link, menu item, pill or panel, put where the page already has that kind of thing. Nothing was drawn by hand.

The canvas: https://claude.ai/artifact/Ks5MVDZhmh2HFndLmg1kxu

- `page/<view>-today.jpg` and `page/<view>-proposed.jpg` show the whole page. Judge spacing and hierarchy here.
- `detail/` holds the first screen only.
- A view with no Today picture is an opened state: a menu, a panel or a flow step.

| View | Page | Additions |
| --- | --- | --- |
| `build-top` | Build page | H2: links in the byline |
| `build-rebuild` | Build page | H22: "Source changed Step 4" in the byline |
| `source-change` | Composer, from that link | H22: the three-way choice (CS-08's component) |
| `build-step` | Build page, Expand all | H8, H15, H26: the step's count row; H16: harness and model as links |
| `variants` | Build page, rebuilds opened | H26: the step in each rebuild (the same three-way component, read only) |
| `menu` | Step menu | H11: Discuss in a space; H29: Watch |
| `watch` | Step menu, Watch | H29: levels |
| `map` | Build page, Map | H33: the same selection as List |
| `window` | Step window | H26: rebuilds section |
| `mention` | Comment box | H19: references autocomplete |
| `comments` | Comments | H30: a new comment in place |
| `topic` | Topic | H10: Answer with a build; H20: a pasted link unfolds |
| `embed` | Another site | H21: the step card |
| `lineage-notes` | Lineage | H25: each branch says what changed |
| `home` | Home | H4: Your threads; H6: Following in the card meta |
| `home-answer` | Home | H3: one card for a build that answers a topic |
| `openbuilds` | OpenBuilds | H5: spaces listed, not ranked; H7: Still open defined on hover |
| `space` | Space | H9: Posts and Work |
| `builds-filter` | Builds | H16: arrived with one filter |
| `topic-page` | Topic page | H27, H28 |
| `search` | Search | H32: steps |
| `library` | Library | H12: edits only |
| `activity` | Activity | L2 removed |
| `profile` | Profile | H13: bell; H18: Suggestions; H31: where the work went |
| `drafts` | Drafts | H34: harness on each session |
| `composer` | Composer | H10: answering a topic |

## Already on main

Extend these; never build them twice.

- **Home:** "3 new since you looked".
- **Comments:** "Changed since this comment".
- **Lineage:** the tree and "Back to…".
- **Profile:** "Rebuilt from here 6 times".
- **Library:** saved and current versions, on the dev page only.
- **CS-08's three-way choice:** reused for H22 and H26.

## Source

- **`source/shoot.cjs` with `views2.js`:** the pages in place.
- **`VIEWS=./views3.js`:** the opened states.
- **`lib.js`:** the helpers.
- **Running it:** run from the repo root with a dev server on port 8080.
- **`source/ScratchOpenBuilds.tsx.txt`:** the scratch page that drew OpenBuilds and the space for these pictures, kept as a record. CN-00 replaced it with the fixture page `vision-openbuilds` (`src/pages/dev/VisionOpenBuilds.tsx`, `?view=space` for the space), which `views2.js` now opens.
- **`HYPOTHESIS.md`:** every addition, with what main showed.
