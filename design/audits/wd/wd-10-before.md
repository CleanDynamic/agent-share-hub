# WD-10 plan: hide optional details

Branch `claude/dreamy-archimedes-frrxxv` (the session's branch; the prompt names `wd-10-hide-optional`). WD-09 has merged (`09947e5`).

## Motion tokens (Part 0)

| Token (`src/lib/theme/motion.ts`) | Value | Within 50ms of 420 or 550? |
| --- | --- | --- |
| `FAST` | 150 | no |
| `BASE` | 200 | no |
| `REVEAL` | 450 | **420: yes (30ms)** |
| `STANDARD` | `cubic-bezier(.2,.6,.35,1)` | the site's one curve |

Nothing is within 50ms of 550. So hiding and bringing back use `REVEAL`; moving above the button adds `HIDE_MOVE` (550) beside the other build motion in `src/lib/build/buildMotion.ts`, with `HIDE_ALL_STAGGER` (90) and `SHOW_ALL_STAGGER` (70). The curve is `STANDARD`. The theme's rule "never animate a layout property" is about CSS transitions; Decision 16 asks for the height to close, so it is animated through the Web Animations API on one wrapper only, and nothing else about the window's height is animated.

## What exists today

Two optional mechanisms stand in the builder windows, and neither lets a builder hide a section:

| Mechanism | Where | Today |
| --- | --- | --- |
| `OptionalSection` (CA-28) | progression review's "More detail", the session's access, Details panel (`ExtraRows`) | One toggle row that opens every field; closed again on demand |
| `DetailRows` (SW-10) | prompt (More details), code, repo, result, retrieval, system prompt, decision | Closed rows with a chevron, filled ones first |
| `RebuildList` (WD-07) | dataset window: Version, Preparation, Access, Terms, Known gaps, Chunking | Rows of key and value, each with its state |
| Review rows | the six progressions | Each question one row with Edit |

## Every builder window: sections, needed or optional

Needed comes from the window's own save rule (`missingLabels`, `canSave`); where the save rule and the reference disagree, the save rule wins.

| Window | Needed (no Hide) | Optional (Hide while Not recorded) |
| --- | --- | --- |
| Prompt (maker) | Prompt, Attached, Part of, Output shape | Inputs, Response, Outputs, Facts, and each More details row (Model settings or Instructions, Started by, Event, Variables, Context, Job) |
| Dataset | Name, Source, What it is and how it was used | Version, Preparation, Access, Terms, Known gaps, Chunking (retrieval only) |
| Code | Source (the code) | Language, File path, Generated with (rows) |
| Repo | URL | Pin, key files, run, modifications (rows) |
| Result | Result type, URL or files | Caption and the rows under it |
| Retrieval | Name | Rows |
| System prompt | Name, text | Rows |
| Decision | Question or its options | Provider and the rows |
| Agent, Check, Manual, Team, Tool, Session (progressions) | Questions with `required` | Every other question's row in the review; More detail's fields |
| Reader windows | none | none: readers never see Hide |

Disagreements between a save rule and the reference: none found. The reference draws a prompt's five optional sections; the code's More details holds up to six rows, each now a section of the one list.

## Changes

| Place | Change |
| --- | --- |
| `src/lib/build/optionalSections.ts` | Pure: `arrange` (filled, hidden, above or below, the count), the copy, and what is hidden per tile for the visit |
| `useOptionalSections.ts` (re-exported from `modalRecipes.tsx`) | The one hook |
| `HideOptional.tsx` | `HideScope`, `HideSection`, `HideLink`, `HideButton`, `HiddenRow`, `useJoinScope`; one `Collapse` draws all three motions |
| `OptionalSection.tsx` | No fold: every field shows, each with Hide |
| `OptionalRows.tsx` (`DetailRows`, `OptionalRow`) | Rows are sections; Hide laid over the row |
| `FullPromptWindow.tsx` | `PROMPT_SECTIONS`; the body's sections wrapped; the button and Hidden row at its foot |
| `AddDatasetDialog.tsx`, `datasetParts.tsx` | Rebuild rows are sections |
| `ProgressionWindow.tsx` | Review rows are sections; hidden questions are skipped and not counted |
