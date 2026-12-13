# Series BP-00 to BP-08: the build page, folded to read and unfolded to use

The CS series made the build page draw the composer's List read-only, and the SW series made a step a group with its session holding what every step shares. The BP series changes how a reader moves through that page, inside the same look.

1. **Sessions open folded, the title and the post open.** Every session is one row, the height of a step, led by its harness's mark at a large size. A reader opens a session to see today's tiles, opens one step to read all of it in place, or presses Expand all.
2. **The head carries the actions a reader takes.** Rebuild, Copy, Download, Save and Share sit in one group of pills. Lineage shows only when there is a family. Like and Comment leave the build page.
3. **What you need and the steps answer each other.** What you need is grouped by kind, each row with its logo. Picking a harness, model, tool or file lights every step that uses it; picking a step lights everything it uses.
4. **The Map has Details beside it.** A click on a tile fills Details in the side column, which stays in view; a double click opens the step's window.
5. **Copy and Download say the build in words.** Copy puts the build's own words on the clipboard. Download gives one Markdown file written for an AI, starting with what OpenBuilds is.

This file is `design/prompts/bp-series/README.md`. Every prompt of the series sits beside it as `BP-nn-<name>.md`. To run one, tell a session its file, for example "Run `design/prompts/bp-series/BP-00-foundation.md`". Every prompt reads this file, `design/prompts/sw-series/README.md`, `design/prompts/cs-series/README.md` and `design/prompts/cs-series/CONNECTIVITY.md` first.

## The finished artefact

Everything this series builds was built once, working, on the real repo, and filmed. It is installed in `design/reference/build-page/`:

| Path | What it is |
| --- | --- |
| `desktop/0-top.jpg` to `4-expand-all.jpg` | The page at 1440: the top, every session folded, Session 3 open, Step 9 in full, Expand all |
| `phone/0-top.jpg` to `4-expand-all.jpg` | The same five states at 390 |
| `desktop/what-you-need.jpg`, `phone/what-you-need.jpg` | What you need, grouped by kind, with logos |
| `features/desk-01` to `desk-09` | Title and post open; post folded; title folded; a harness picked; its sessions and steps lit; a step picked; the Map with Details; a double click opening a step; the comments |
| `features/phone-01` to `phone-04` | Title and post open; both folded; a harness picked; its sessions lit |
| `outputs/copy.txt`, `outputs/download.md` | Exactly what Copy and Download give for the example build |
| `code/build-page.patch` | The working change, as a diff against main at `5ff7410` (7 December 2026) |
| `fixture/` | The example build (an inheritance tax desk calculator: 8 sessions in 4 parts, 6 harnesses, 26 tiles, a post with pictures, 3 comments) and the two Playwright walks that filmed it |
| `pictures/` | The post's pictures the fixture serves |

The design canvas with every picture side by side: https://claude.ai/artifact/Rac5Uod5NL5UyqY797PzTy

**How to use it.** The pictures are the target: match them. The patch shows one working way to get there, written before SW-02 to SW-11 merged, so its line numbers and some of its names will not match the code you find. Read it for behaviour and for where things live; never apply it blind. Where the patch and a prompt differ, the prompt wins. Where the patch marks something `SCRATCH`, the prompt says what the real version is.

## The series follows the SW series

- **Run BP-00 only after SW-11 has merged.** SW-02 to SW-05 change what a step is, how the List draws it and what the session head holds; this series changes how the build page folds and reads them. If an SW prompt this series touches has not merged, stop at Part 0 and say which.
- **Look comes from the CS series; grouping from the SW series; folding and reading from this one.** The BP series never restyles a tile, window, sheet or menu. Every surface it adds is built from the recipes the CS and SW series use: `tileRecipes.tsx`, `modalRecipes.tsx`, `workstreamRecipes.ts`, `detailsRecipes.ts`, the dialog primitive, `FullPromptWindow`'s phone sheet, `Notepad`, `PartWindow`, `PhoneRow`. Never a new colour, size, radius or shadow. Never a hex.
- **The build page only, unless a prompt says otherwise.** The composer keeps its own head, its List and its windows. Where a component is shared (`SessionHead.tsx`, `WorkstreamHead.tsx`, `BuildList.tsx`, `MapCanvas.tsx`), the change is behind the reader flag the page already passes (`onOpenWindow`, `props.reader`, `mode="reader"`), and the composer's tests stay green untouched.
- **Phone.** Under 768 the site's phone view applies. Every BP change is checked at 390 wide in both themes and must read as part of the current phone UI.
- **Every width.** A prompt that changes anything a reader sees checks it at 1440, 1180, 900 and 390, one width per CS tier.

## How every prompt works

As the CS README says ("How every prompt works", "House rules"), with these names: branch `bp-nn-<name>`, plan file `design/audits/bp/bp-nn-before.md`, pictures in `design/audits/bp/bp-nn/`, one pull request titled as the prompt says, the report at the end of its description under `Done`, `Differences from the prompt`, `Questions`, `Dead code seen`, `Checks run`.

The CS and SW house rules all hold: migrations written, never applied; no secrets in the repo or bundle; no new dependencies; tokens only; one tile; the notepad layer; detail lives in the window; sentence case, no em dashes, every string in a `*_COPY` object; CONNECTIVITY.md's words and nothing else; nothing from "Never in the UI"; no new motion; every action by keyboard; ids and keys stay; `npm test` after every part, `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit` before the pull request.

One more for this series:

- **Compare with the artefact.** Each prompt's last part films its states with the fixture at the widths above and puts each picture beside the matching one in `design/reference/build-page/`. A difference the prompt does not ask for is either fixed or listed under `Differences from the prompt` with the reason.

## Order

| Prompt | What it does | Migration | Done |
| --- | --- | --- | --- |
| BP-00 | Foundation: the fixture in `e2e/build-page/` and the dev kit, an audit of the page's head, sessions, What you need and Map, the baseline pictures | no | #591 |
| BP-01 | The head: the title folds, the title and post open by default, the breadcrumb clears the title, Copy, Download, Save, Share and Lineage as pills, no Like or Comment | no | #592 |
| BP-02 | Copy says the build's words; Download gives the Markdown file for an AI | no | #593 |
| BP-03 | Every session one row, folded by default, with its harness mark; part heads on a phone; Expand all | no | #594 |
| BP-04 | A step shown in full in place, with Show all and Show less | no | #595 |
| BP-05 | What you need grouped by kind, each row with its logo | no | #597 |
| BP-06 | Picking: What you need and the steps light each other | no | #598 |
| BP-07 | The Map with Details: a click fills Details, a double click opens | no | #599 |
| BP-08 | Words, cleanup, audits and end-to-end tests | no | BP-08 words and cleanup |

**The series is closed.** BP-08 wrote the final audit (`design/audits/bp/final.md`), the end-to-end walk (`e2e/build-page/build-page.spec.ts`) and the hand-off to an interactions series (`design/audits/bp/interactions.md`).

BP-01 and BP-02 touch the head; BP-03 and BP-04 the List; BP-05 to BP-07 What you need and the Map. Once BP-00 has merged, the three pairs can run on separate branches. Within each, run in order. BP-06 needs BP-05; BP-07 needs BP-06's shared selection. BP-08 runs last.

## Decisions made for this series

1. **The artefact is the target.** The pictures in `design/reference/build-page/` decide what each state looks like. The prompts decide behaviour, words and edge cases.
2. **Opening the page.** The title and the post start open at every width. Every session starts folded, at every width, including a build with one session. A fold the reader makes lasts for this visit only: nothing is kept in storage, so the next visit opens the same way. This replaces CS Decision 7's "the post folded" on a phone and `readPostFold` in `PostGroup.tsx`.
3. **One session row.** A session's head on the build page is one row whether the session is folded or open: the harness mark at 40 on a phone and 44 on desktop (the `ModelMark` at 28, scaled by its wrapper, or a 40 and 44 size added to `ModelMark` if its sizes are a fixed list), then three lines (the session's name, which opens its window, then its harness; its title; one line of model, date, count and its conversation counts), then Setup, the builder, the piece menu and a chevron. A click on the row's empty space folds or opens it. On a phone, the piece menu waits while the row is folded, so the three lines have room. The composer's session head does not change.
4. **A step in full stays on the page.** On the build page, a step can be shown in full in place: every line of its key text and every detail the tile clips, with Show all and Show less. The window stays exactly as it is, and a double click still opens it. The composer never gets Show all.
5. **Expand all opens everything.** It opens every part, every session and every step in full; it then reads Collapse all, which folds every session and puts every step back to its short form. It sits beside List and Map and leaves when the Map shows.
6. **The head's actions.** Rebuild (the main pill), Copy, Download, Save, Share, then Lineage when there is a family, then Compare with the original as now. Save and Share do what the engagement row's Save and Share do today, through one hook. Lineage shows only when the build is a rebuild (`parent_build_id`) or has at least one rebuild. On a phone, Rebuild is full width and the rest share one row.
7. **No Like and no Comment on the build page.** The comments are the section at the foot of the page, with their count as its heading. Like waits for a site-wide interactions series that decides what a like is for across builds, posts, comments, profiles and Activity. The engagement row on cards (Home, Builds, Profile, Library) does not change in this series; BP-08 lists every place it appears for that series.
8. **Copy is the build's words; Download is a file for an AI.** Copy gives the title, the outcome, the post and each step's number, title and prose, with no field names, code or ids. Download gives `<slug>.md`: first "What this file is" (what OpenBuilds is and how a build is laid out), then the post, then the whole build as `toMarkdown` writes it. The explanation is only in the file. The button says Copy.
9. **What you need is grouped by kind.** Harnesses, models, tools, files, each group headed by its count ("6 harnesses"), then the other groups (How it runs, Other parts, Details) under the same head style. Each harness, model and tool row leads with its logo in a tile; a file with a file or picture glyph; anything without a logo with its first letter. A row's second line says only what the group does not ("Opus 5.5 and Sonnet 5.5", "MCP server", "Made in step 2 · used in steps 6 and 9").
10. **Logos come from what the repo has.** `@lobehub/icons-static-svg` and `src/assets/tool-logos/`. Where the pack has a brand the registry has no logo for (GitHub, Cloudflare, Microsoft, MCP), the registry entry gains it. No new dependency, no logo drawn by hand.
11. **Picking is one thing at a time and goes both ways.** Picking a What you need row lights every step that uses it, and the head of every session that holds one; picking a step lights every row it uses. Picking one lets go of the other. Picking the same thing again lets go. The light is a 2px `t.brandAccent` ring on the tile and an inset ring on the session row, and the row's tinted ground in What you need. It works on a phone too.
12. **What a row uses is worked out, not stored.** `whatYouNeed` gives each row the ids of the steps that use it (`ids`) and, for a harness, the keys of its sessions (`sessions`), from the nodes it already reads. No migration.
13. **The Map has Details.** At 1024 and up with the Map showing, the side column is Details alone and stays in view as the page scrolls; a click on a tile fills it, a double click opens the step's window, and Details' Open Step n opens it too. Under 1024 a click opens the window, as CS Decision 7 says. Picking from What you need also lights tiles on the Map.

## Vocabulary added by this series

| Word | Means | Not |
| --- | --- | --- |
| Copy | The build's own words, on the clipboard | Copy for AI |
| Show all, Show less | A step's full text in place on the build page | Expand, More |
| Expand all, Collapse all | Every session and step open, or every session folded | Open all |
| What this file is | The first section of the downloaded file | About, Readme |

## Files the series creates

README.md
BP-00-foundation.md
BP-01-the-head.md
BP-02-copy-and-download.md
BP-03-sessions-folded.md
BP-04-a-step-in-full.md
BP-05-what-you-need.md
BP-06-picking.md
BP-07-map-and-details.md
BP-08-words-and-cleanup.md
