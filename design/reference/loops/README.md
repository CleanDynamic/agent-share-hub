# Loops, parallel sessions, planners and fan-out

The reference for the LP series (`design/prompts/lp-series/`). It holds the decisions, the stored shape, the words, the counts rules, the join table, the import rules, what Copy gives, and the pictures.

- `pictures/`: the CLI fixture build redrawn with the proposal on the real pages. `01` to `10` are reading (build page, windows, the composer's proposal); `11` to `21` are making by hand in the composer; `22` and `23` are the phone. Each is a screenshot of the real page with the change drawn in by `source/groups.js.txt` and `source/making.js.txt`.
- **Wording that replaces the pictures.** Pictures `04` and `05` say "Codex, Cursor and Claude Code work beside each other". The page says "Sessions 4, 5 and 6 ran beside each other". The group is made of sessions, two can share a tool, and the rows above already show each one's tool. The numbers are written together, and each is its own chip that opens its session. The link stores each session's key, never its number, so the chips stay right when sessions move. A team's sentences still name agents.
- `research/00-brief.md`: the brief sent to Perplexity. `research/01-loops-parallel-fanout.md`: its report, 19 December 2026, signed links removed. Where this README and the report differ, this README wins.
- `source/`: the scripts and specs that drew the pictures. Reference only.
- **Where the pictures and the page differ.** The page shows what the fixture holds, so step counts and dates differ from the pictures. A session a builder described is "The builder said" to a reader and "You said" to the builder.

## What changes

The build keeps its one story: part, session, step, the pieces inside a step. What it lacks is a way to say how those pieces relate across the story. This series adds that, shows it as folded groups in the column, gives each a way to be made by hand, and makes Copy hand over what runs.

## Decisions

1. **No new size and no new home.** A group is a view over pieces that keep their one home, address, menu and comments. It holds references only.
2. **The design lives in a piece that already exists.** A hook config or script is Code or File; an automation export is a Workflow (TR-07); an orchestration instruction is a Prompt; an agent setup is an Agent (AG-01); coordination is sentences. A loop with one agent needs no Team. A hand-run parallel effort needs no planner.
3. **Five links, in the AG-08 shape.** `repeats`, `parallel` (shown as "works beside"), `each` (new: "starts one for each"), `waits` and `combines`. AG-08's link shape is used as it is; its parts may now be steps (node id) and sessions (session key) as well as agents. Links that belong to a team stay on the team. Links across the build go in `builds.making.links`, beside `sessions_meta`. No table and no migration unless LP-00 finds a reason.
4. **Sessions that ran at the same time use `parallelWith`.** `sessionFacts.ts` already stores `parallelWith` (the other sessions' keys) and `ownCopy` (the branch or folder). A group of sessions is worked out from them. "Set up to run together" and "recorded as overlapping" stay apart through each link's source.
5. **Every link says where it came from.** From the file, From Session n, You said, Built in (AG's labels). Never a confidence score.
6. **Design and history apart.** "Set up to start 20" and "20 recorded" are different sentences. A recorded turn or delegated task points at the version of the definition it used (AG-01 for agents; LP-09 for files and code). Editing a definition never rewrites the turns. It never rewrites a loop's four lines either: they stay as they are, and say which version of the file they were read from, until the builder reads them again and confirms (`rule_from`, LP-09).
7. **A join is an ordinary step.** It is the step that uses the earlier work as inputs (TR-04). What happened decides its kind (table below). Nothing adds a join, an approval or a synthesis on its own.
8. **Counts say what they count.** Reported, included and at once are separate. Coverage is said ("6 conversations included"). Counts never reconcile into a made-up total.
9. **Groups follow parts.** Sessions next to each other in one part fold under their group. A session in another part stays in its part and the group links to it ("in Part 3"). Moving a session in the story never changes its facts or links.
10. **Everything has a hand path.** Imports propose; the builder confirms. Every group and link can also be made in the composer, one question per screen, from the session menu, the step menu or Add step. The reader's seven-item menu does not grow.
11. **Copy gives what runs.** The definition in its own format, what it needs, the variables to replace, credit. Recorded turns, outputs, private paths and earlier task state are left out by default.
12. **Facts, not scores.** Models, tokens, time and cost go in Facts, never in a group's heading, never ranked, never badged "strong" or "cheap". Elapsed time is never the sum of the workers. A parent's total is never added to its children's.
13. **Not built.** A run entity, per-agent start and end times, trace ids, a graph editor, a live dashboard, a Swarm or Synthesiser kind, a card per claimed agent, a merge service, cost rankings, automatic conversion between harnesses.

## Stored shape

```
builds.making.links: [
  {
    id: string,                        // stable, for comments and the map
    kind: "repeats" | "parallel" | "each" | "waits" | "combines" | <AG-08 kinds>,
    parts: [{ type: "step", node: id } | { type: "session", key } | { type: "agent", node: id, version?, count? } | { type: "person" } | { type: "code" } | { type: "custom", text }],
    definition?: { node: id, version?: string },   // the piece that holds the design
    what?: string,                     // `repeats` only: what repeats, as plain text ("reviews")
    until?: string, limit?: Limit,                 // AG-08's typed limits ("At most 3 review cycles")
    rule?: { when?: string, then?: string, continue?: string, stop?: string },   // a loop's four lines
    rule_from?: { node: id, version: string },     // LP-09: the file the lines were read from, and its version. Left out when the builder typed them
    counts?: { reported?: number | "not_recorded" | "chosen_during", included?: number, at_once?: number | "not_recorded" },
    tasks?: "chosen_during" | string[],
    joined_in?: id | "not_recorded" | "not_applicable",
    source: "file" | "session" | "you_said" | "built_in", source_session?: key,
    intent: "set_up" | "recorded"
  }
]
builds.making.links_answered: [string]   // LP-07: the proposals already answered, by the pieces each was about, so none is asked twice
```

An agent part's `count` is how many started from that setup ("14 issue readers"). Sessions whose facts say they ran beside each other (`parallelWith`) make a group with no stored link; it is worked out as the page is read, and its id starts with `facts:`.

`what` is AG-08's own field, kept for `repeats` and no other kind. The heading is worked out from it and never stored: "Reviews repeat". With no `what` the heading is "These steps repeat". A name is never guessed from a file.

`rule_from` and `definition.version` answer different questions, and neither is worked out from the other. `rule_from.version` is the version the four lines describe. `definition.version` is the version recorded turns used, and LP-09 sets it when turns are recorded or confirmed.

A definition piece is marked by `payload.defines: [link id]` on the File, Code, Workflow or Prompt that holds it, so Copy knows what to hand over.

## Words

Added to `design/prompts/cs-series/CONNECTIVITY.md` in LP-00.

| Word | Means |
| --- | --- |
| Ran beside | Sessions that ran at the same time ("3 sessions ran beside each other") |
| Repeats | A design that ran turns ("Reviews repeat") |
| Turn | One go round a loop |
| Starts one for each | One setup applied to every item in a list |
| Agents this step started | A fan-out's counts, setups and tasks |
| Came together in | The join step |
| Set up to / Recorded | Design / what happened |
| Included | How many of the reported pieces were supplied |
| Tasks chosen during the work | The roles or tasks were not fixed beforehand |
| Brought together in / Combined in | Where sessions' changes, or agents' replies, came together. Neither says anybody approved them |
| Not supplied | Conversations that were reported and did not come with the build |
| Setup not recorded | Conversations in a list of tasks whose setup nobody said |

Out: swarm (as a kind or heading), synthesiser (as a kind), orchestrator, run, trace, span, worker (on screen), strong, cheap, saving.

## Joins

| What happened | Drawn as |
| --- | --- |
| A person approved or merged | Manual step, with any commands inside it (TR-05) |
| The harness merged | A command inside the step that asked for it |
| A model reviewed several outputs | Check linked to them (TR-08) |
| A model wrote one combined answer | A step with several inputs and one output |
| Some work was not used | Only the used outputs are inputs; the rest stay home |
| Nothing recorded | "Where it came together: Not recorded", or "Not applicable" when the work stayed separate |

Waiting for all, taking the first answer, continuing with those that returned, a person picking, combining, and merging branches stay different sentences.

## Import rules

- Order is kept within each source conversation; no global chronology is built from unrelated files.
- Explicit parent links and inputs come before timestamps.
- Overlapping times are "recorded as overlapping" only when the source's clock is understood. An open session is not activity.
- No per-agent start or end times are stored to draw a chart.
- Codex child logs can repeat their parent's history: remove the repeat, keep the child's own turns.
- Worktree paths and branches say where work was kept apart, not that it ran at once or was merged.
- Pasted prose never makes a group because it says "swarm", "parallel" or "loop".
- Every group an import finds is a proposal the builder confirms (picture 10).

## Copy, per harness

| Harness | What Copy gives |
| --- | --- |
| Claude Code | Agent Markdown, `settings.json` hooks with their scripts, a saved workflow file, skills, `CLAUDE.md` |
| Codex | Agent TOML, `AGENTS.md`, orchestration instructions or script |
| Cursor | Rules, agent files, prompts, automation config when supplied |
| GitHub | Workflow YAML, scripts, repository instructions |
| n8n, Make | The native JSON; connections listed under What you need |
| Shell loop | The script, its prompt, the task-file format, empty task state |
| Chat harnesses | The prompt and schedule as text; "Readable, not runnable as is" |

Every copy also has a `README.md` written for it: the group's own lines, its files, what they need and the credit. A group that nothing defines (sessions beside each other) gives that file alone.

## Sample data the pictures show

The CLI fixture build:
- **Session 1 · Claude Code:** Step 1, Opus 5.5, plans (1.1), three Haiku 5.5 subagents read src/commands, src/config and test/ (1.2 to 1.4), config-audit.md combines them (1.5). Tokens 84,000 across 3 subagents.
- **Session 2 · Cursor:** Step 3 starts 20 agents from 2 setups (Issue reader v1, 14; Repro writer v1, 6), tasks chosen during the work, 6 conversations included, how many at once not recorded; config-issues.md combines them.
- **Sessions 4, 5 and 6** ran beside each other: Codex on feat/wire-commands, Cursor on test/v1-fixtures, Claude Code on fix/error-messages (Session 6 is in Part 3). Step 14, a manual step in Session 5, merges the three branches; one conflict, fixed by hand.
- **Session 6:** Reviews repeat. When Claude Code stops after a change, a review agent reads the diff; continue when it asks for changes; stop after 3 reviews or when the builder stops it. Defined in `.claude/settings.json` (version 2) and `.claude/agents/review.md`. 4 turns recorded, 2 shown.
