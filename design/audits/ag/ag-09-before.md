# AG-09: before

Read on 22 December 2026, on the branch the session was given (`claude/focused-planck-0mdahq`), with AG-08 merged. Columns: which path asks a field today, which path asks it after AG-09, which answer brings it up, and where it shows in the panel.

Paths: **used** (An agent I used), **made** (An agent I made), **file** (its file was pasted), **change** (A change to an agent), **own run** (A run that started on its own), **inside** (Work an agent did inside a step), **full** (an agent that is there, or one added inside a team).

## Every field the Agent progression can store

| Stored as | Asked today by | Asked after AG-09 by | Brought up by | In the panel |
| --- | --- | --- | --- | --- |
| title | used, made, file, own run (new), full | the same | always; own run only for "A new agent" | the head |
| `purpose` | used, made, file, full | the same | always | More: What it is for |
| `system_prompt` | made, file, change, full | the same | always; change when ticked | Work, Instructions |
| `harness`, `built_in_code` | used, made, file, change, full | the same | always; change when ticked | Setup, Harness |
| `model`, `models` | used, made, file, change, full | the same | always; change when ticked | Setup, Model |
| `tools`, `built_in_tools` | made, file, change, full | the same | always; change when ticked | Setup, Tools |
| `approval_mode`, `own_mode` | used, made, file, change, full | the same; `approval_mode` is no longer offered as a choice | always | Access |
| `starts` | file, own run, change, full | the same | always; change when ticked | Work, Starts |
| `schedule_ends` (new) | nobody | file, own run, full, change (under Starts) | Starts has a schedule or "All the time" | Work, Schedule ends |
| `finishes` | own run, change, full | the same | always; change when ticked | Work, Finishes |
| `finishes.limits` (was `at_most`) | with a condition or a goal | inside "What ends each run?" | "A limit is reached" | Work, Finishes: "At most 3 times" |
| `at_once`, `at_once_limit` | full | full | a schedule, an event or a script, or already stored | Work, How many ran at once / Limit at once |
| `memory` | full (with four other things) | own run, file, full | it starts on its own, its file names memory, or already stored | More: Memory |
| `helpers` | full (with four other things) | nobody | More detail | More: Supporting model calls |
| `output` | used, file, own run, full | the same | always | Output |
| `limits` (free lines) | used, file, own run, full, under Output | nobody | More detail, "What else limits it?" | Work, Limits |
| `sample`, trace link | used, file, own run, full, under Output | nobody | More detail | More: Sample transcript, Trace |
| `agent_file` | file | file | a pasted file | Setup, Source |
| channels in `runs.channels` | full | full | starts on an event or all the time | More |
| `answer_from`, `answer_state` | every question | every question | "Not shared" and the others under each | the line under each answer |
| subagent: `sent`, `returned` | inside | inside | always | its own window |
| subagent: name, model, `messages`, `teammate_session` | nobody | nobody | More detail | its own window |

## Every field the Team progression can store

| Stored as | Asked by | Brought up by | In the panel |
| --- | --- | --- | --- |
| title, its agents, `system_prompt` | Which agents are in it? | always | head; Work, Agents and Instructions |
| `pattern`, `links`, `decides`, `lead` | How did they work together? | always | Setup, How they worked together; Work, What happens |
| `workspace.kind` | Where do they work? | always | Access |
| `starts` | When does it start, and when does it finish? | always | Work, Starts |
| `schedule_ends` (new) | the same screen | Starts has a schedule or "All the time" | Work, Schedule ends |
| `finishes`, its limits | the same screen | always; limits on "A limit is reached" | Work, Finishes |
| `output` (`on_finish` before) | How is the output put together? | always | Output |
| `workspace.merge`, `merged_by` | the same screen | Combined by code | Access |
| `purpose` | nobody | More detail | More |
| `at_once` | nobody (kept as it was) | already stored | Work |

## What the prompt says that the file does not

- **The file is named** `AG-09-behind-a-link-and-cleanup.md`.
- **Already gone:** the Single agent / Multi-agent team cards and "The first is the lead." (AG-02, AG-08). One line in `addItems.ts` still says "Single agent or multi-agent team".
- **Already gone as a cap:** 2 to 20 (AG-08). Two comments still say it.
- **"Helpers"** is a heading nowhere (`HELPERS_LABEL` is "Supporting model calls"), but "2 helpers" and "Helpers cut about 310k tokens a run" are still on screen or copied.
- **`at_most` reads "at most 3 times" already** (`finishLabel`), not "at most 3 rounds".
- **An agent with nothing stored reads as "once" today.** AG-00's table says Not recorded, so that changes.

## Assumptions

- **What ends each run takes more than one answer.** "Until the tests pass, at most 3 times" is a condition and a limit. So it is ticks, as the starts are.
- **The limits sit on the screen that names one**, not on a screen of their own: they show once "A limit is reached" is ticked.
- **"More than one kind of schedule end" is not in the prompt.** It offers: it has no end, on a date, after a number of runs, when a condition is met, a person stops it.
- **A schedule's end follows its start**: an agent that follows its team's start follows its end.
- **"A run that started on its own" always asks Memory**, as the path itself says it started on its own. The schedule's end waits for a schedule, so the first screen says "5 or 6 questions".
- **A file that names memory** (Claude Code's `memory:`) fills the memory answer with the file's word and still asks it, since a scope does not say what is remembered.
- **The four approval answers go from the agent's windows only.** A session stores nothing but `approval_mode`, so its window still offers them; that is a question for the report.
- **Where a harness's modes are not known here**, its mode is typed, in the harness's own word.
- **Nothing stored is rewritten.** A finish is written in its new shape only when it is changed.

## Plan

- Part 2 first (the shape the screens need). `runLimit.ts` for kinds and words; `agentBehaviour.ts` for ends, limits and the schedule's end; every reader through it -> verified by: `runLimit.test.ts`, `agentBehaviour.test.ts` (each row of AG-00's table), the readers' tests.
- Part 1: paths, asides and conditional screens -> verified by: `AddAgentPaths.test.tsx`, `AddAgentPaste.test.tsx`, `AddAgentDialog.test.tsx`.
- Part 3: one pure list of copies and one row that draws it, in the composer and on the build page -> verified by: `agentCopies.test.ts`, `PartWindow.agent.test.tsx`.
- Part 4: words, comments, the four approvals -> verified by: `ag09Cleanup.test.ts` (the words are in no copy), the approvals tests.
- Part 5: `e2e/agents/walk.spec.ts` -> verified by: running it with every walk under `e2e/agents/`.
