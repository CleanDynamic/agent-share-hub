# WD-05: The prompt window

Read `design/prompts/wd-series/README.md` (Decision 11) first. Match `design/reference/step-windows/proposed/prompt-reader-with-tile.png` (reader) and `prompt-builder-grown.png` (builder).

Pull request title: **WD-05 prompt window**. Branch `wd-05-prompt-window`.

## Part 1: what it holds

- `reply_kind` in a prompt's payload: `verbatim` or `summary`, optional. Register its cleaner beside the prompt's others and read it through one function next to where `step.reply` is read. A prompt without it reads as today.
- No other new key.

## Part 2: builder

In order, after the header: Inputs (WD-04); **Prompt · n words** with Copy, the prompt in the growing box on the notepad layer (`Notepad`'s colours, as today); **Response**: Verbatim or Summary as a two-button choice, then the field, labelled "Response" for verbatim or "Response summary" for summary; Outputs; Facts (Model, from the session through `effectiveSettings`, with "Changed for this step" when it is); More details, labelled by what it holds ("More details: temperature, tools, notes"). Footer: "Saved · just now" and Done. The title field reads "Untitled prompt" when empty; no "Title · optional" label.

## Part 3: reader

After the header: a gaps line when something a rebuilder needs wasn't recorded ("Not recorded: the full response"), at meta size on the well colour; Inputs; **Prompt · n words** as plain text with Copy, never a box; **Response** or **Response summary** with, for a summary, "Written by the builder. The full output is the file below." when an output exists; Outputs; Facts as key and value rows (Model, Harness, Date); comment count and Suggest an edit in the footer.

A prompt without `reply_kind` shows "Response" and no gaps line for it.

## Part 4: the rest of the site

Copy and Download (BP-02) say "Response summary" for a summary. A quote or suggestion of a prompt in a comment shows the same label. The map's inside view (`mapInside.ts`) uses the same words.

## Part 5: compare and check

Film the WD fixture's Step 1 at the widths in the README, both modes, both themes, into `design/audits/wd/wd-05/`. Run A-31 and A-32 (audit B-03 closes). Tests: the label follows `reply_kind`; an old prompt reads unchanged; Copy copies the prompt's words exactly.
