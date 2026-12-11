# Series CS-00 to CS-16: one connected site

OpenBuilds becomes one connected site. Someone posts a build, and others can read it, reuse it, comment on it and rebuild it. Every piece of a build (part, session, step) has the same tile, the same menu and an address on every page. The build page draws the composer's own List, with the builder's post above it, and every step opens the same window the composer uses, read-only, with every detail the builder gave it. Comments carry work: a quote, a suggested edit, an output. Rebuilds credit their source and can start from any piece. Games, money and proof go.

This file is `design/prompts/cs-series/README.md`. Every prompt of the series sits beside it as `CS-nn-<name>.md`. To run one, tell a session its file, for example "Run `design/prompts/cs-series/CS-00-foundation.md`". Every prompt reads this file and `CONNECTIVITY.md` first.

## What the series is built from

- **`CONNECTIVITY.md`** (beside this file): what the site is for, the one word for each thing, and how pieces connect. Copied from the `openbuilds-connectivity` skill, plus section 4b (one step tile, and the notepad layer). Where it and this README differ, **this README wins**. Where either differs from the code, **the code wins**: follow it, do the nearest correct thing, and report the difference.
- **`design/reference/connected/`**: the boards from the canvas "OpenBuilds proposed pages". They are pictures for shape and behaviour, not exact values. Sizes and colours come from the tokens and recipes named in each prompt, never from the pictures.

  | Picture | Shows | Used by |
  | --- | --- | --- |
  | `01-build-page-list.png` | The build page: title block, the post group, the composer's List with parts, sessions, colours, every kind of tile, the piece menu, comments, rebuilds, the post folded | CS-01 to CS-03, CS-05 |
  | `page-post.png`, `post-folded.png` | The post group open and folded, as drawn by the real `PostThread` | CS-03 |
  | `page-list.png` | The real `BuildList` on the build page, with the notepad layer, box rows, footer counts and the open piece menu | CS-01, CS-02, CS-05 |
  | `02-build-page-map.png` | The Map view: parts and sessions as frames, tiles, lines, the session menu, the phone stack | CS-02, CS-05 |
  | `03-piece-menu.png` | The piece menu at each size, everywhere it appears, and how origin travels | CS-05, CS-06 |
  | `04-comments.png` | A comment box in Suggest an edit mode, a posted suggestion with Use this, a quote marked Changed since, an output, a deleted comment whose replies stay | CS-07 |
  | `05-use-this-and-rebuild.png` | Use this with three versions, a rebuild draft with Changed, Added, Removed and Moved, the required note, the Post step with a secret blocked | CS-08, CS-09, CS-12 |
  | `06-openbuilds-post.png` | A post with an attached step, a suggestion reply, a session reply, Answered | CS-10 |
  | `07-home-activity-library.png` | Home, Activity with why-lines and Mute, Library, the notification table | CS-11, CS-13 |
  | `09-build-page-widths.png`, `split-window.png`, `stacked-page.png`, `stacked-window.png`, `phone-top.png`, `phone-steps.png`, `phone-window.png` | The build page at 1180, 900 and 390 wide, and the step window opening at each | CS-02, CS-04 |
| `08-step-windows.png` | The composer's prompt window with every optional detail open beside the build page's read-only window; both notepads; code, check, tool, Step 6 and session windows | CS-04 |
  | `editor-prompt-window.png`, `prompt-window.png`, `editor-notepad.png`, `page-notepad.png`, `code-window.png`, `check-window.png`, `tool-window.png`, `session-window.png`, `step6-window.png` | Each window on its own, from the real components | CS-04 |

- **`design/reference/connected/source/ProposalShots.tsx.txt`**: the dev page that drew the real-component pictures, with the bakery build as a fixture (two parts, four sessions, prompts with responses and settings, a code step with a colour, a check, a tool, a result, and a post with references and a picture). CS-00 turns it into the series' dev page and fixture. `bakery-home.html` is the picture the post shows.

## Order

Each prompt runs after the one before it has merged, one at a time, in number order.

| Prompt | What it does | Migration |
| --- | --- | --- |
| CS-00 | Foundation: inventory of every place a step is drawn, the fixture, the dev page | no |
| CS-01 | One step tile with the notepad layer, shared by every place a step is drawn | no |
| CS-02 | The build page draws the composer's List, read-only | no |
| CS-03 | The post group above the build: collapsible, in line with the tiles | no |
| CS-04 | Step and session windows on the build page: every detail, the notepad, credit | no |
| CS-05 | The piece menu on every piece of every size | no |
| CS-06 | Addresses for sessions, parts and comments; links open the piece | no |
| CS-07 | Comments carry work: quote, suggestion, output; counts on tiles; delete keeps replies | written, not applied |
| CS-08 | Use this: taking a suggestion, three versions, credit kept | written, not applied |
| CS-09 | Rebuilds start from any piece, need a note, and mark every change | no |
| CS-10 | OpenBuilds posts carry pieces with the same tile and menu | no |
| CS-11 | Notifications: new kinds, why-lines, Mute, grouping | written, not applied |
| CS-12 | Posting: secrets blocked, reuse stated | no |
| CS-13 | Home, Builds, Profile, Library and Activity show pieces the same way | no |
| CS-14 | Remove games, money and proof | written, not applied |
| CS-15 | Words: one term per thing across the site | no |
| CS-16 | Cleanup, audits and end-to-end tests | no |

### Why this order

1. **The tile first** (CS-01). Every later prompt draws steps; they all use the one tile, so it is settled before anything else.
2. **The build page next** (CS-02 to CS-04). It is where readers meet a build, and every other page links into it.
3. **Then the menu and addresses** (CS-05, CS-06), so every piece can be carried and linked to before comments, rebuilds and posts carry them.
4. **Then what carries pieces** (CS-07 to CS-10): comments, Use this, rebuilds, OpenBuilds.
5. **Then the places that report on them** (CS-11 to CS-13).
6. **Removal and words late** (CS-14, CS-15), when nothing new depends on the old parts. **Cleanup last** (CS-16).

## How every prompt works

- **One Claude Code session** on `CleanDynamic/agent-share-hub`, default branch. Pull main first: Lovable commits straight to main. Branch `cs-nn-<name>` (the prompt names it). Commit at the end of every part, with the prompt and part number in the message. Open one pull request at the end, titled as the prompt says.
- **Plan first.** Part 0 of every prompt ends by writing `design/audits/connected/cs-nn-before.md` with two lists:
  - `Assumptions`: each fact the prompt states about the code, checked, and what you found.
  - `Plan`: one line per part, `Part n: what changes -> verified by: which test`.
- **The file on disk wins.** These prompts were written against main at `eb807ba` (30 November 2026). If a name, file or behaviour differs, follow the code, do the nearest correct thing, and list the difference in the report. Never invent a table, a column, a function name or a token.
- **Reproduce first.** For a behaviour that is wrong, write the failing test, watch it fail, then fix it.
- **A missing premise is reported, not built.** If something a prompt relies on isn't there, say so and do the nearest correct thing.
- **Surgical.** Every changed line traces to the prompt. Match the style around it. Remove what your own change leaves unused. Dead code you didn't create goes under `Dead code seen` in the report for CS-16. Don't delete it.
- **Questions.** Miles isn't watching the session. Where you would ask, take the safer reading, carry on, and put the question in the report.
- **Short session.** If the session runs short, stop at the end of a finished part with every test green, commit, and report which parts are left.
- **The report** goes at the end of the pull request description, with these headings: `Done`, `Differences from the prompt`, `Questions`, `Dead code seen`, `Checks run` (each command and its result).

## House rules

- **Migrations are written, never applied.** A prompt marked "written, not applied" adds a file under `supabase/migrations/` with a timestamp after the newest one, and stops there. Never run it against the live database, never call `supabase db push`, never apply it through an MCP tool. The pull request says, at the top, "Migration to apply: `<file>`", what it changes, and what the code does until it is applied. The code must work before and after: read new columns only when they exist (`select` them by name and fall back when the column is missing), the way earlier series did.
- **Secrets never go in the repo or the bundle.** No service role key, keystore, service account, APNs key or token in any file or `VITE_` variable.
- **No new dependencies.** Use what `package.json` already has.
- **Tokens only.** Colours come from `t.<token>` in `@/lib/theme/tokens`, never a hex in a component. Measures live in recipe modules (`tileRecipes.tsx`, `workstreamRecipes.ts`, `modalRecipes.tsx` and the like).
- **One tile.** A step is drawn by the composer's tile everywhere (CONNECTIVITY.md 4b). If a page can't use it as it is, extract the presentational part into one shared component that the List and that page both use, with the List's tests still passing. Never copy the markup.
- **The notepad layer.** A step's key text sits on `t.notepad` with the `t.notepadEdge` ring, from one recipe in `tileRecipes.tsx` (CS-01). Nowhere else draws its own.
- **Detail lives in the window.** A tile shows its counts and nothing more of its conversation or credit. Credit, the used suggestion, comments and every optional detail are in the step's window (CS-04).
- **Copy.** Sentence case. No em dashes. Plain words. Headings state the fact ("14 comments"), with no label above them and no subtitle. No page repeats a word, so a heading never says what the tab or nav item beside it already says. Live copy never guesses a person's pronouns. Every user-facing string lives in a `*_COPY` object.
- **Words.** Use CONNECTIVITY.md section 3 and nothing else for the same things: builder, Post (a build), part (a group of sessions only), step, session, rebuild, comment, quote, suggestion, output, Use this, save, Report. Claude Code, Cursor and similar tools are harnesses, never apps. The words in its "Words that are out" list never appear on screen.
- **Never in the UI.** Gradients, glass, blur, glow, emoji, icons inside labelled buttons, hover fades, scroll reveals, coloured-border cards (a builder's own colour on a session or step outline is theirs, and stays).
- **Motion.** None beyond what the composer already uses. Reduced motion always changes at once.
- **Accessibility.** Every action works with the keyboard. Focus rings are never removed: the prompt box's accent green ring when a window opens is the focus ring, and stays. Announce moves and results through the existing live regions.
- **Tests.** `npm test` (vitest) after every part. `npm run lint` and `npx tsc --noEmit` before the pull request. The Playwright suite where the prompt names it.

## Decisions made for this series

1. **The build page uses `BuildList` read-only.** No new list. `BuildSteps.tsx` keeps its List | Map switch; the List side renders `BuildList` with no maker callbacks, as `StepTile.tsx` already does for the map (no-op handlers, no drag handle, no colour button). `ReaderMap.tsx` keeps the Map side.
2. **The post is a group of the List.** It is drawn above the parts with the part group's recipe (`WORKSTREAM_GROUP`, `WORKSTREAM_FRAME`), 24 above the build summary as parts are 24 apart, and folds like a part. Its body is `PostThread` with `PostRefsProvider`, as `BuildView.tsx` draws it today.
3. **Windows read every detail.** `FullPromptWindow` in reader mode shows each filled optional field as its own section of label and value (Model settings, What the app added, Variables), never a one-line summary plus a folded "Optional". `PartWindow` does the same for each kind.
4. **Credit is stored on the build that took the piece**, in the node's payload, not read from the comment, rebuild or draft it came from. `source_ref` keeps where a copied node came from.
5. **A suggestion has two states**, open and Used. No votes, ranking or deadlines.
6. **Two words stay as they are until Miles decides** (CONNECTIVITY.md section 11): Rebuild, and Use this. Keep them in one `*_COPY` constant each so the change is one line.
7. **Widths follow the site's tiers** (`BETWEEN` in `src/components/shell/useMinWidth.ts`, read in `BuildView.tsx`). 1280 and up: the List and Details side by side. 1024 to 1279: the same, the side track narrower. 768 to 1023: one column; Details is not drawn, so a click or Enter on a step opens its window at once. Under 768: the phone view; the post open (BP-01), phone tiles, and a tap opens the step as `FullPromptWindow`'s phone sheet, with Back and Next between the session's steps. At every width the window holds every detail (Decision 3).
8. **Removal keeps data.** CS-14 removes games, money and proof from the UI and stops writing them. Dropping tables or columns is a separate migration that the pull request lists for Miles to decide; it is written, never applied.

## Vocabulary

| Word | Means | Not |
| --- | --- | --- |
| build | Everything someone posted | project, blueprint |
| part | A named group of sessions (`making.workstreams`, `part_key`) | a single step |
| session | One conversation in one harness (`session_key`) | chat (on screen) |
| step | One node, numbered "Step 4" | part, tile (on screen) |
| piece | Any of the four, in code and prompts only | |
| tile | How a step is drawn, in code and prompts only | card |
| notepad layer | The `t.notepad` surface under a step's key text | well, box |
| window | A tile's modal (`FullPromptWindow`, `PartWindow`) | modal (on screen), dialog |
| builder | The person who posted a build | maker (on screen) |
| suggestion | A comment carrying an edited copy of one piece | proposal |

## Files the series creates

CONNECTIVITY.md
CS-00-foundation.md
CS-01-one-tile.md
CS-02-build-page-list.md
CS-03-post-group.md
CS-04-step-windows.md
CS-05-piece-menu.md
CS-06-addresses.md
CS-07-comments-carry-work.md
CS-08-use-this.md
CS-09-rebuilds.md
CS-10-openbuilds.md
CS-11-notifications.md
CS-12-posting.md
CS-13-site-pages.md
CS-14-remove-games-money-proof.md
CS-15-words.md
CS-16-cleanup.md
README.md
