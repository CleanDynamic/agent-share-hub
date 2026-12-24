# Series VW-00 to VW-08: the viewers and their one panel

This series adds six full-screen viewers and gives all eight one panel.

**The six new viewers:**
- **Suggestions:** Current and Suggested, with Use this.
- **Outputs:** any output (text, HTML artifact, picture, document, audio, video).
- **The live result:** the app itself, on a phone or a desktop.
- **Code:** file tabs and the change, like a pull request.
- **Rebuilds:** the changed steps, side by side.
- **Dataset samples:** a full table.

**The one panel** goes on all eight viewers, the picture viewer (PV) and step viewer (ST) included. It has the same four zones, icon-only actions, and a comment box that sits above the comments and grows with what is typed.

The reference is `design/reference/viewers/`. Its README holds every measurement and the content rule for each viewer. Its pictures are the target for the panel and the phone block; its films are the target for each stage and its movement.

This file is `design/prompts/vw-series/README.md`. Every prompt sits beside it as `VW-nn-<name>.md`.

Every prompt reads these first:
- this file;
- `design/reference/viewers/README.md`;
- `design/prompts/pv-series/README.md` and `design/reference/picture-viewer/README.md`;
- `design/prompts/st-series/README.md`;
- `design/prompts/cs-series/CONNECTIVITY.md`.

## When it runs

After PV-05 and ST-03 have merged: this series reuses their frame, track, stage, panel movement and `viewerRecipe.ts`. If they have not merged, stop at Part 0 and say so in the report.

## How every prompt works

- **One Claude Code session** on `CleanDynamic/agent-share-hub`, default branch. Pull main first: Lovable commits straight to main.
- **Branches and pull requests:** branch `vw-nn-<name>`, a commit at the end of every part, and one pull request titled as the prompt says.
- **Plan first.** Part 0 of every prompt writes `design/audits/vw/vw-nn-before.md` with two lists:
  - `Assumptions`: each fact the prompt states about the code, checked, and what you found;
  - `Plan`: one line per part, `Part n: what changes -> verified by: which test`.
- **The file on disk wins.** These prompts were written against main at `a929249` (16 December 2026). Where a name or behaviour differs, follow the code, do the nearest correct thing, and list the difference. Never invent a table, a column, a function or a token.
- **Surgical.** Every changed line traces to the prompt. Dead code you did not create goes under `Dead code seen`.
- **Questions.** Miles is not watching. Take the safer reading, carry on, and put the question in the report.
- **Pictures.** Take the frames in one walk and read them as contact sheets, not one picture at a time.
- **Never apply a migration to the live database.** Write it for Miles to apply.
- **The report** goes at the end of the pull request description, under these headings:
  - `Done`;
  - `Differences from the prompt`;
  - `Questions`;
  - `Dead code seen`;
  - `Checks run`;
  - `Pictures`, beside the reference picture each matches.

## House rules

- **Reuse the site's own parts.**
  - **The frame:** PV's frame and movement.
  - **The step's parts:** ST's card parts (number badge, prompt box, response line, code block).
  - **Marks:** `markChanges` and the suggestion marks for added and removed words.
  - **The conversation:** `Comments` and `StepConversation`.
  - **Icons:** `MobileIcon` and `Glyph`.
  - **Fills:** the page's control fill, card surface and primary fill.

  No new colour, radius or shadow, and no hex. Measures live in `viewerRecipe.ts`, in a `PANEL` group and one group per viewer.
- **No new dependencies.** Audio waveforms, PDF pages and the table are drawn with what the repo has. If a document kind cannot be drawn without a new library, say so and show its first page as a picture where one exists.
- **Copy:**
  - Sentence case, no em dashes.
  - Every string in a `*_COPY` object; reuse `USE_THIS_COPY`, `STEP_WINDOW_COPY` and the PV and ST copy where the words exist.
  - CONNECTIVITY.md's words.
  - No panel repeats a label.
- **Motion:** PV's timings and easing. Under reduced motion every change is immediate.
- **Accessibility:**
  - Each viewer is a dialog titled with its item.
  - Focus stays inside and returns to what was pressed.
  - Escape closes. Left and Right move on desktop; Up and Down on the phone.
  - Icon-only actions keep their names as accessible names and tooltips.
  - Tabs are tabs (`role="tablist"`).
  - The Keep my later edit tick is a checkbox.
  - The table has real headers.
- **Scope:** one build's items only. Never another build's, never a feed's next post.
- **Tests:** run `npm test` after every part. Before the pull request, run `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit` and the walks the prompt names.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| VW-00 | Foundation: audit, the `PANEL` measures, the walks moved under `e2e/viewers/` | no |
| VW-01 | The one panel and the growing comment box, on the picture and step viewers | no |
| VW-02 | The suggestion viewer | no |
| VW-03 | The output viewer: text, HTML artifact, picture, document, audio, video | maybe (see Decision 5) |
| VW-04 | The live result | no |
| VW-05 | The code viewer | no |
| VW-06 | The rebuild viewer | no |
| VW-07 | The dataset sample viewer | no |
| VW-08 | Every way in, words, cleanup, and the walks filmed again against the reference | no |

VW-02 to VW-07 can run on separate branches once VW-01 has merged.

## Decisions

1. **One frame, eight contents.** Every viewer is PV's frame given a different item kind. Below 768 it draws the phone layout; from 768, the desktop layout. One way in (`useMediaViewer`, or the hook PV and ST settled on) opens any of them with a build and an item.
2. **One panel.** `ViewerPanel` (desktop) and `ViewerBlock` (phone) take the same description of an item:
   - context, title, meta;
   - story (text, rows, list);
   - four actions;
   - the conversation (count, comments, placeholder).

   No viewer draws its own panel.
3. **The comment box sits above the comments.**
   - **Desktop:** in the panel, under the count heading. **Phone:** pinned to the foot, and above the comments in the sheet.
   - It grows with what is typed until it would pass the window, then scrolls inside.
   - It is one component, `GrowingCommentBox`, used by `Comments` too, so the build page's box behaves the same.
4. **Actions are icons only.** Four per viewer, each with its name as its accessible name and tooltip. The phone's pills are 38 high with 18 icons.
5. **An HTML artifact runs, but never with the site's rights.** CONNECTIVITY says the platform never runs shared code, and running an artifact is an exception to that, so it is fenced:
   - **It runs from a separate address (decided by Miles after VW-00):** a second Netlify site that serves one static page from the folder `artifact-frame/`. Its `netlify.app` address is enough. The site's own policy already allows `https:` frames.
   - The viewer frames that page with `sandbox="allow-scripts"` and nothing else (never `allow-same-origin`, never top navigation), and posts the HTML to it.
   - The page has its own policy: inline scripts allowed; no network requests, forms or top navigation; and only OpenBuilds may frame it (`frame-ancestors`).
   - The secret scan (`supabase/functions/_shared/secrets/`) is passed before the artifact is shown.
   - The page's address is one setting, `VITE_ARTIFACT_FRAME_URL`. VW-03 builds the page and the viewer against it. Miles creates the Netlify site and sets it.
   - **Until it is set,** the viewer shows the artifact's picture if there is one, otherwise the file's card, with Download. **Never "Open in a new tab", and never an artifact opened from the site's own address:** a `blob:` page opened from OpenBuilds runs as OpenBuilds and could read the reader's sign-in.
6. **The live result runs the deployed address, not stored code.** It frames the result's `payload.url` (a `kind: "deployed"` result) in the same sandbox. Sites that refuse framing (`X-Frame-Options`, `frame-ancestors`) fall back to the result's picture and Open. The caption names the step that deployed it: the result's `uses`, or the step that made the file it points at.
7. **"The earlier version" of a file is the build's own.** Builds have no version history, so:
   - a code output's earlier version is the previous output in the same build with the same file name, made by an earlier step;
   - with none, the file shows whole, with its line count.

   The prototype's earlier `iht.ts` was made up for the film.
8. **Rebuilds use the rebuild code that exists.** `changeSet`, `matchNodes` and `serialiseChangeSet` decide which steps changed and how. The viewer shows changed steps only, first to last. The Compare page stays for the whole comparison.
9. **Dataset samples show what the node holds.** The table is `payload.columns` and `payload.sample`; the panel is `payload.source`, `licence`, `use`, `format` and `rows`. Nothing is fetched to fill a sample out.
