# AG-05: access in the harness's own words

Branch `ag-05-access`. Pull request title: **AG-05 native approval modes and the access summary**.

Decision 7. Match `04-proposed-approvals.jpg` and the Access section of `05-proposed-tile-and-panel.jpg`.

## Part 0

Plan file. Record:
- `APPROVAL_MODES`, `APPROVALS_COPY` and how each harness's own mode note is found today;
- `facts.defaults.approval_mode` in the tool registry;
- `ApprovalForm`.

## Part 1: each harness's own modes

- Add `modes` to the registry's harness entries. Each mode has:
  - its native name;
  - one plain line;
  - a source and the month it was read.
- Fill only from each harness's own docs. Claude Code's are `default`, `acceptEdits`, `plan`, `auto`, `dontAsk` and `bypassPermissions`.
- Fill Codex, Cursor, Copilot, Devin, Antigravity and Gemini CLI where their docs list modes.
- A harness with no sourced modes falls back to today's four choices, labelled as they are.
- The plain line says only what the docs say. For example, acceptEdits: "Edits files without asking. Other actions follow your rules." Never "risky".

## Part 2: the question

- "What could it do without asking?" lists the harness's own modes: the native name in `--font-data`, the plain line under it.
- Above them, a muted line with the harness mark: "<harness>'s own modes. Session <n> used <mode>.", when the session recorded one.
- Then "Not shared".
- Old payloads with one of the four keep their label, shown as "Recorded as: Asks before risky actions".

## Part 3: approvals and reviews told apart

- A model that reviewed work is a Check with a reviewer model (the existing check reviewer).
- A person who approved is a Manual step.
- Where `APPROVAL_MODES` `reviewer` ("AI reviewer, then asks you when unsure") is set, keep it, and offer "Add the reviewer as a Check" in the panel.

## Part 4: the access summary

- The panel's Access section is plain lines, built from the answers. For example:
  - "Can change files in the letters folder";
  - "Edits run without asking (acceptEdits)";
  - "Uses a separate service account";
  - "Network access not recorded".
- Each line comes from one stored answer:
  - what it could reach;
  - what it could do;
  - the mode;
  - whose account;
  - isolation and network.
- A missing one shows as "<thing> not recorded", muted.
- No "safe" or "verified" wording, and no colour for risk.
- Where the source says how a limit was enforced (an instruction, a harness rule, the account, the system), add it after the line in muted text.

## Checks

- **Unit tests:**
  - modes come from the registry with sources;
  - old payloads keep their label;
  - the summary lines;
  - "not recorded" for each missing piece.
- **Playwright:** take `04` beside the reference.
