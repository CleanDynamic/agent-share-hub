# Agents and teams: the reference

The target for the AG series (`design/prompts/ag-series/`). Every picture is the real composer on the inheritance tax build (`e2e/fixtures/map-visualiser`, `iht`), dusk theme.

- **`today` pictures:** main on 16 December 2026.
- **`proposed` pictures:** the same screens with the change drawn over them by `source/ag.js.txt`. None of it is in the code yet.

The agent is the build's own Estate letter drafter (Step 19, Session 8). Everything else in the proposed pictures is example content for the pictures:
- the pasted file;
- the tools and calls;
- the access lines;
- the team's agents and sentences.

## The aim

Record what really happened without overloading the builder:
- ask only what the first answer needs;
- fill what can be read from a file;
- show summaries first;
- keep everything else one link away.

## Pictures

| Picture | Shows |
| --- | --- |
| `01-today-first-question.jpg` | Question 1 of 6: Single agent or Multi-agent team ("Not available yet"), name, purpose, instructions |
| `01-proposed-what-are-you-recording.jpg` | One question with six answers, each with one line and how many questions follow; below a rule, "Paste its file instead" ("Read, never run") |
| `02-today-what-can-it-use.jpg` | Five things on one screen: models, harness, tools, memory, helpers |
| `02-proposed-pasted-file.jpg` | A pasted `.claude/agents` file; "Read from the file" (name, model, tools with "built in", instructions as a word count); "2 left to answer" |
| `03-proposed-review.jpg` | The review in four groups (Setup, Work, Access, Output); each line with where it came from (From the file, Session 8, You said); "Not shared" as an answer; one "Answer" link on what is missing |
| `04-today-approvals.jpg` | Four interpreted choices ("Asks before risky actions") |
| `04-proposed-approvals.jpg` | The harness's own modes in `--font-data`, each with one plain line; "Claude Code's own modes. Session 8 used acceptEdits."; "Not shared" |
| `05-today-tile-and-panel.jpg` | Step 19 and its details panel |
| `05-proposed-tile-and-panel.jpg` | The tile's added line (harness › model · "Used tools: …" · Show calls); "Agent · v1"; the panel's sections Setup, Access, Work, Output, each value with its source; "3 more: uses, used by, linked text" |
| `05-proposed-calls-opened.jpg` | Show calls opened: tool name in `--font-data`, then the target; "4 calls, from the imported session" |
| `06-proposed-team.jpg` | "How did they work together?": six starting layouts, "Describe it instead", then "What happens" as editable sentences with agents and limits as chips |

## Measures and words

- **Dialogs:** the existing `ProgressionWindow`, its rows, radios and choice grid. Answer rows:
  - 15/20 text;
  - a 13/18 muted line under it;
  - the question count right-aligned in 13 muted;
  - rows split by the line colour.
- **Source labels:** 12/16 (panel) or 13/18 (review) muted, right-aligned under or beside the value: "From the file", "From Session n", "You said", "Built in".
- **Tile line:** as RT's route line (13/18, `--text2`, logos 16, "›"), then "Used tools: …" and a "Show calls" text link.
- **Calls box:**
  - the well fill and a 1px line, radius 8;
  - rows 56 for the tool name in `--font-data`, then the target in `--text2`;
  - a muted last line saying where the calls came from.
- **Panel:**
  - sections Setup, Access, Work, Output, each headed 15/20 500;
  - rows as today's details rows, with the source under the value;
  - Access is plain lines, not label and value;
  - one link at the end for the rest.
- **Team sentences:** 15/30 text; agents, counts and limits as chips (control fill, radius 6, 13 500); "+ Add a sentence" muted.

## Research

`research/agents-audit.md` is the audit these proposals answer (Perplexity, 16 December 2026), with its sources. One expired signed download link was removed from its source list.

Where the audit's recommendations conflict with the site's purpose (CONNECTIVITY.md), the AG series README's Decisions say which way it goes. Run records, traces, outcomes as evidence and a "This run" map are left out.

## Source

- `source/ag.js.txt`: the overlays.
- `source/frames.spec.ts.txt`: the walk that took the proposed pictures. Copy it under `e2e/` to run it; it needs the dev server.
