# BP series, final audit

Every state in `design/reference/build-page/` filmed again on this branch with the fixture (`e2e/build-page/bp-08.spec.ts`), at 1440 and 390 in both themes. The pictures are in `design/audits/bp/bp-08/` as `<width>-<theme>-<state>.png`. Each `compare-<desktop|phone>-<state>.jpg` puts the artefact (left) beside today's dark (middle) and light (right). The artefact was filmed in dark only, so the light column is compared for the same layout and the light-theme tokens.

## Differences every picture shares

These come from the SW series, which merged after the artefact was filmed (the artefact's patch is against `5ff7410`). The BP README says the prompts win over the patch, so these are not BP differences to fix:

- **Step numbers.** A tile sent with a step is numbered inside it (SW-02: "Step 6.2", "Part of Step 6"), so the artefact's Step 9 is today's Step 6, and "9 prompts" in the List's heading is "22 steps". The fixture's Step 9 (`N[9]`) is the same node in both.
- **A rebuild's datasets and its repository** are tiles inside the prompts that use them (SW-02), so they are no longer standalone steps and no longer listed under Other parts.
- **The kind line** under the title reads "starts when something happens" (SW-05's Trigger words) where the artefact reads "runs when something happens".

## Desktop, 1440

| State | Artefact | Today, dark and light |
| --- | --- | --- |
| 0 The top; desk-01 the title and post open | `desktop/0-top.jpg`, `features/desk-01-…` | Matches: breadcrumb, title with its chevron, the pills Rebuild, Copy, Download, Save, Share, the post open, What you need grouped by kind with logos. |
| desk-02 The post folded | `features/desk-02-post-folded.jpg` | Matches: the post one row with its first line and "4 posts". |
| desk-03 The title folded | `features/desk-03-title-folded.jpg` | Matches: the title alone with its chevron turned, the pills kept, the post still folded. |
| 1 Every session folded | `desktop/1-sessions-folded.jpg` | Matches: eight one-row sessions, each led by its harness mark at 44, with Expand all beside List and Map. The heading reads "22 steps" (shared difference). |
| 2 Session 3 open | `desktop/2-session-open.jpg` | Matches the row and the facts under it. The repository is Step 6.2 inside the prompt, not a step of its own above it (shared difference). |
| 3 Step 9 in full | `desktop/3-step-in-full.jpg` | Matches: the whole key text, the response in full, Show less at 28 under the step. The step is numbered 6 (shared difference). |
| 4 Expand all | `desktop/4-expand-all.jpg` | Matches: every session open, every step in full, Collapse all in Expand all's place. |
| What you need | `desktop/what-you-need.jpg` | Matches for harnesses, models, tools and files, with logos and second lines. It differs in three places. The group reads "How it starts" where the artefact reads "How it runs" (BP-05's open question, still open). An "Accounts, keys and installs" group appears for the repository; the artefact had none, because its repository was a step. Other parts no longer list the datasets and the repository (shared difference). |
| desk-04 A harness picked | `features/desk-04-pick-a-harness.jpg` | Matches: Claude Code's row tinted, with its ring. |
| desk-05 Its sessions and steps lit | `features/desk-05-its-sessions-and-steps-lit.jpg` | Matches: Session 3's row ringed, and every tile in it ringed at 2px, including Step 6.2 inside Step 6. |
| desk-06 A step picked | `features/desk-06-pick-a-step.jpg` | Matches: Details shows Step 6 with Open Step 6; Claude Code is lit in What you need. |
| desk-07 The Map, a click filling Details | `features/desk-07-map-click-details.jpg` | Matches: the side column is Details alone, kept in view, and the clicked tile is ringed. The fixture's tile is Step 4, the prompt, where the artefact clicked Step 4, the dataset. That dataset is now Step 4.2 inside that prompt. |
| desk-08 A double click opening the step | `features/desk-08-map-double-click-opens.jpg` | Matches the behaviour: the step's window opens over the Map. Today's window is the prompt's full window (SW-06 to SW-11), where the artefact opened a dataset's small window. |
| desk-09 The comments | `features/desk-09-comments.jpg` | Matches: "3 comments" as the heading, the box, the three comments with the suggestion on "Step 6". Ages differ ("10 days ago") because the clock is today's. |

## Phone, 390

| State | Artefact | Today, dark and light |
| --- | --- | --- |
| 0 The top; phone-01 the title and post open | `phone/0-top.jpg`, `features/phone-01-…` | Matches: Rebuild full width, then Copy, Download, Save and Share in one row, the post open. |
| phone-02 Both folded | `features/phone-02-title-and-post-folded.jpg` | Matches. |
| 1 Every session folded | `phone/1-sessions-folded.jpg` | Matches: rows with the mark at 40, List and Map with Expand all, part heads. |
| 2 Session 3 open | `phone/2-session-open.jpg` | Matches the row (its piece menu shows once open). The repository is Step 6.2 inside the prompt (shared difference). |
| 3 Step 9 in full | `phone/3-step-in-full.jpg` | Matches: the whole text and response; Show less full width at 36. |
| 4 Expand all | `phone/4-expand-all.jpg` | Matches: Collapse all, every session open, its title cut short to leave room for the menu, as in the artefact. |
| What you need | `phone/what-you-need.jpg` | As desktop's What you need, with the same three differences. |
| phone-03 A harness picked | `features/phone-03-pick-a-harness.jpg` | Matches. |
| phone-04 Its sessions lit | `features/phone-04-its-sessions-lit.jpg` | Matches the light on Sessions 3 and 8. The picture is scrolled to Session 3 rather than the List's head. |

## Copy and Download

- **Download** matches `outputs/download.md` in shape: `<slug>.md`, starting with "## What this file is", then the post, then the build.
- **Copy** is checked word for word against `e2e/build-page/copy.expected.txt`, not against `outputs/copy.txt`. The artefact's file numbers the steps in its own way, before SW-02. It writes "null" for a tile with no title of its own, where today uses the file's or the tool's name. It also adds a step's model on its own line ("Gemini 3.1 Pro", "GPT Image 2"), and README Decision 8 leaves models out of Copy. Every line of prose is the same in both files.

## The series

BP-00 to BP-08 are merged or in this pull request. The README's Order table says so.
