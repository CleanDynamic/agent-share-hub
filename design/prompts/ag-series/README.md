# Series AG-00 to AG-09: agents and teams without overload

This series makes the Agent and Team tiles record what really happened, and keeps the editor light.

Today the tiles mix four things:
- an agent's reusable setup;
- one run of it;
- who decides what happens next;
- where it ran.

The causes are in the code:
- **Every agent gets the same six screens.** One of them asks five things at once (`AddAgentDialog`).
- **Teams are blocked or forced.** A team is "Not available yet" from Add an agent. Teams must pick one of six exclusive patterns (`AGENT_PATTERNS`), with the first agent as the lead (`AddTeamDialog`).
- **Approvals are interpreted.** `APPROVAL_MODES` is four interpreted choices ("Asks before risky actions").
- **"How many at once" is capped** at 2 to 20 (`agentBehaviour.ts`).
- **Built-in tools aren't recorded.** And a tool's connection is one choice mixing four separate questions (`ToolConnection`).

The reference is `design/reference/agents/`. Its pictures are the target. Its README holds the measures and words. `research/agents-audit.md` is the audit behind it.

This file is `design/prompts/ag-series/README.md`. Every prompt sits beside it as `AG-nn-<name>.md`.

Every prompt reads these first:
- this file;
- `design/reference/agents/README.md`;
- `design/prompts/rt-series/README.md`;
- `design/prompts/cs-series/CONNECTIVITY.md`.

## When it runs

After RT-08 has merged. This series builds on:
- RT's route;
- RT's subagents (RT-06);
- RT's custom entries (RT-03);
- RT's jobs registry (RT-01).

AG-06 changes how a connection is stored, which RT-04 introduced. If RT-04 has not merged, stop at Part 0 and say so.

## How every prompt works

As the RT series README says, with these differences:
- branches are `ag-nn-<name>`;
- plan files go in `design/audits/ag/`;
- walks go under `e2e/agents/`.

These prompts were written against main at `a296b728a` (16 December 2026). Where the code differs, follow the code and list the difference.

## House rules

As the RT series README says, plus:
- **One thing a screen.** A question screen asks one question. Anything more than one field sits under "More detail" or appears only when an earlier answer needs it.
- **Say what follows.** Every path in the first question shows how many questions it leads to, worked out from the path's own list, never written by hand.
- **Read, never run.** A pasted or imported file is parsed as text. Never run its commands, import its modules, start its MCP servers, run its hooks, expand its shell substitutions or fetch its links.
- **Say where each answer came from.** From the file, From Session n, You said, or Built in. A value that was only configured is never shown as having happened.
- **Partial is fine.**
  - "Not shared" is an answer everywhere.
  - A record with the instructions not shared still posts, and says "Example of use. Not enough to recreate the agent."
  - Nothing blocks posting for being incomplete.
- **The harness's own words.** Native mode and tool names stay visible beside the plain line. Never claim two harnesses' modes are the same.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| AG-00 | Foundation: audit, the words, the facts that changed, the walk | no |
| AG-01 | An agent's setup and its runs: versions, "Made in this session", delegated work and teammates | no |
| AG-02 | "What are you recording?": one question picks the path | no |
| AG-03 | Paste its file: read agent files, answer only what's left | no |
| AG-04 | The review in four groups, each answer with its source | no |
| AG-05 | Access in the harness's own words | no |
| AG-06 | Tools used: built-in tools, the calls, and a connection split into its parts | no |
| AG-07 | The tile and the panel: a summary first | no |
| AG-08 | Teams: starting layouts that write sentences | no |
| AG-09 | Behind a link, the counts, the words, cleanup and the walk | no |

AG-02 to AG-05 run in order. AG-06 and AG-08 can run in parallel once AG-05 has merged.

## Decisions

1. **An agent's setup and its runs are separate.**
   - The setup (instructions, model, tools, access) is versioned on the agent's node: v1, v2.
   - A step that uses the agent points at a version.
   - Editing the setup makes a new version, and older steps keep theirs.
   - "Made in this session" lists setups with the step that made each. It is an index, never the only copy.
2. **Delegated work stays inside the step that started it.** A subagent is RT-06's nested step.
   - A Claude Code agent-teams teammate is its own session. Link it from the step, never merged into one conversation.
   - A remote agent whose internals can't be seen shows its call, what came back, and "Internals not shared".
3. **What the audit asks for that the site leaves out.** OpenBuilds records how something was made. It is not a run log or proof (CONNECTIVITY.md). So:
   - no trace or span ids shown;
   - no start and end times per run;
   - no required outcome;
   - no "This run" Map;
   - no six views per step;
   - no import-confidence labels shown to readers.

   How a run ended is an optional answer in the builder's words. The source of each answer (Rule: Say where it came from) is shown to the builder and in the panel. It is never a grade.
4. **Teams are built from sentences.**
   - The six patterns become starting layouts that write editable sentences. Each sentence is one link: who sends what to whom, who takes over, who works in parallel, what repeats, what waits, what is combined.
   - A lead is optional. Who decides what happens next is a person, code, a model or another service.
   - "Describe it instead" and "Custom coordination" (with a source link) cover the rest.
5. **Counts say what they count.** These are kept separately:
   - agent setups;
   - agents started;
   - the limit on how many ran at once;
   - how many ran at once.

   Each can be "Chosen during the run" or "Not recorded". The cap of 20 goes.
6. **A connection is four answers, not one.** These are recorded separately:
   - how it was called (built in, function, MCP, API, SDK, CLI, browser, by hand);
   - what it went through (native integration, plugin, n8n, Make, Zapier, a gateway, custom code);
   - where it ran;
   - how it signed in.

   RT-04's "How was it connected?" keeps its screen and stores the four.
7. **Approvals and reviews are told apart.**
   - A person approving is a Manual step.
   - A model reviewing is a Check.
   - A rule the harness enforced is a line under Access.

   The harness's own mode is stored with its plain line. The old four `APPROVAL_MODES` still read old payloads, labelled as they were.
8. **Limits are typed.**
   - "At most 3 times", "At most 50 tool calls", time, spend. "Times" fits any condition: "Until the tests pass, at most 3 times." "Review cycles" is only for a reviewer sending work back (AG-08's Review and improve).
   - When a run stops is separate from when its schedule ends.

## Words this series changes

Add these to CONNECTIVITY.md in AG-00.

| Today | Becomes |
| --- | --- |
| Helpers | Supporting model calls |
| Jobs (an agent's) | Tasks |
| Runs in | Where it ran |
| Built in this session | Made in this session |
| Orchestration pattern | How they worked together |
| At most n rounds | A typed limit: "At most 3 times"; "At most 3 review cycles" only where a reviewer sends work back |
