<!-- Perplexity research, 19 December 2026. Signed upload links removed. -->

## Executive summary

OpenBuilds should keep its existing sizes and add a way to show relationships across them, rather than introduce a new hierarchy of runs, workers and traces.

The smallest coherent change is:

1. Keep the reusable design in an existing piece: a Workflow, Code, File, Prompt, Agent or Team.
2. Extend the AG team sentences so that “repeats”, “works beside”, “starts one agent for each” and “combines” can point to existing steps and sessions.
3. Draw those relationships as folded groups in the existing column, with the point where work comes together visible immediately below.
4. Keep recorded turns and delegated work addressable, but show repeated instructions and shared setups once.
5. Make Copy prefer the runnable definition and its requirements, not a transcript.

This builds on the queued editor, not on features it already supersedes. Nested subagents, separate teammate sessions, setup versions, typed limits, provenance and session worktree facts should remain as described in the brief. The missing capability is making those facts shape the reading experience. [the supplied brief]

The strongest recent product example is Claude Code’s dynamic workflows documentation, dated December 2026. It separates a saved orchestration script from an execution, groups agents into named phases with counts, and lets people drill into an individual agent. Braintrust’s current trace viewer independently uses a conversational presentation with folded intermediate work and subagent work nested beneath its initiating step. These support the direction, but neither establishes that a full trace interface suits OpenBuilds’ audience. [code.claude](https://code.claude.com/docs/en/workflows)

My recommendation is therefore: **relationships first**, reusable files second, richer visualisation last. Do not build an agent orchestrator or a trace dashboard.

## Scope, dates and important corrections

Research checked on 19 December 2026. Product documentation is a moving snapshot, not a guarantee about older exports. Recommendations below are proposals unless explicitly described as documented behaviour.

Three distinctions change the model materially:

- “Swarm” is not a dependable structural category. Kimi uses it for dynamically organised parallel work. OpenAI’s original Swarm was an educational framework built around agents and handoffs, and its repository now directs users to the Agents SDK. A handoff is not necessarily parallel work. [kimi](https://www.kimi.com/blog/kimi-k2-5.html)
- Worktrees isolate working files, not integration decisions. Git records separate working trees attached to one repository. Claude Code documents worktree isolation separately from delegation and coordination. Do not interpret “used worktrees” as “merged successfully” or “could not conflict later”. [git-scm](https://git-scm.com/docs/git-worktree/2.53.0)
- The claim “strong planner plus cheaper workers gives the same quality for less” is a motivation, not an importable fact. Tools support different model assignments, but Claude Code explicitly warns that large workflows can consume meaningfully more tokens than doing the task in conversation. Record the assignment and expenditure without endorsing the claimed saving. [code.claude](https://code.claude.com/docs/en/workflows)

Later Kimi documentation also matters: the K2.5 release describes up to 100 subagents; K2.6 documentation raises the advertised scale to 300. Neither number should become a limit, default or inferred count in OpenBuilds. [kimi](https://www.kimi.com/blog/kimi-k2-5.html)

## 1. Findings by question

### 1. Shape: distinguish the design from the work it produced

A reusable loop has an initiating event or schedule, instructions, context or state carried forward, a check or feedback source, a rule for continuing, and a stopping rule. Claude Code exposes lifecycle hooks and scheduled prompts; Ralph’s shell-loop implementation starts fresh agent instances and carries state through files; GitHub separates review requests, coding-agent changes and human review. Parallel work adds a split, independent work and a possible join. LangGraph explicitly describes orchestrator, dynamically created workers and synthesiser. These are composable relationships, not four mutually exclusive build types. [claude](https://code.claude.com/docs/en/hooks)

### 2. Recording: explicit relationships are stronger than apparent chronology

Claude Code documents subagent transcript locations and hook fields connecting the parent session, agent and child transcript. Its team configuration and task files expose a different structure, with some runtime configuration removed when the lead exits. Codex documentation exposes agent threads and configuration, while repository issue reports show that some child rollout files contain inherited parent history. Git’s machine-readable worktree list exposes paths, HEADs and branches, but not the builder’s reason for running sessions together. Imports should preserve explicit parentage and source order, deduplicate inherited history, and ask about intent only where the source cannot answer. [git-scm](https://git-scm.com/docs/git-worktree/2.53.0)

### 3. Showing: use an overview, then selected detail

The most relevant documented patterns are phase-and-count drill-down in Claude Code workflows; folded intermediate work and nested subagents in Braintrust; alternative conversation, tree and timeline views in LangSmith and Langfuse; and expandable parent-child trees in Phoenix. OpenBuilds should borrow their grouping and navigation, not their evaluation dashboards. A narrow column should state “12 agents from 1 setup”, show their differing tasks on expansion, and reserve full transcripts for individual viewers. This is a design inference supported by those implementations and general progressive-disclosure guidance, not a tested OpenBuilds result. [code.claude](https://code.claude.com/docs/en/workflows)

### 4. Joining: waiting, approving, merging and synthesising are different

LangGraph’s synthesiser consumes combined worker outputs. GitHub’s pull-request interface separates comments, changes, review and merge. Copilot code review and Copilot coding agent are also distinct: replies to a review comment do not themselves form a conversation with the reviewer, whereas a coding-agent request can initiate more changes. OpenBuilds should represent each actual join through an existing step with multiple Inputs, using a Manual step for a person’s approval and a Check for model review. “All workers finished” must not silently mean “all outputs were used”. [github](https://docs.github.com/copilot/how-tos/agents/copilot-coding-agent/reviewing-a-pull-request-created-by-copilot)

### 5. Reuse: copy the definition plus its dependencies

The reusable unit is usually smaller than a session but larger than one prompt: Claude Code agent Markdown and settings, a saved workflow script, Codex agent TOML, a Ralph script with its prompt and task-state format, an Actions workflow, an n8n workflow JSON or a Make blueprint. Make explicitly excludes connections from its blueprint, illustrating why “what you must supply” belongs beside every copyable definition. Preserve native formats and explain missing requirements rather than promise a universal executable export. [code.claude](https://code.claude.com/docs/en/workflows)

### 6. Facts versus scores: separate measurements from judgements

Braintrust exposes model, tokens, estimated cost and duration separately from scores, although its interface also includes evaluation features. Phoenix similarly distinguishes trace metrics from evaluation annotations. This demonstrates that factual and evaluative data can be stored separately, not that readers will interpret them neutrally. OpenBuilds should put optional quantities in Facts, identify reported versus estimated amounts, explain aggregation coverage, and avoid sorting workers by “best”, “cheapest” or “fastest”. I found no direct usability evidence establishing how OpenBuilds-like readers interpret worker-level cost displays. [braintrust](https://www.braintrust.dev/docs/observe/examine-traces)

### 7. Evidence of what works: implementation evidence is stronger than audience evidence

There is useful published design evidence: Langfuse’s August and November 2026 redesigns address large traces through overview and focused inspection; LangSmith’s September 2026 Trajectories provide a readable projection over the underlying execution tree; Braintrust documents folded conversation turns and mobile-specific view switching. General usability guidance supports deferring secondary complexity, while mobile design analysis warns that long accordions can make readers lose their place. There is not enough published comparative evidence here to declare a particular fan-out interface “best for non-programmers”. Treat the proposed column design as a hypothesis to test with builders. [braintrust](https://www.braintrust.dev/docs/observe/examine-traces)

## 2. What the tools actually contribute

### Loops, schedules and review cycles

These mechanisms should share some fields, but should not be collapsed into one meaning of “loop”.

| Tool or mechanism | Documented shape and reusable definition | Consequence for OpenBuilds |
|---|---|---|
| Claude Code hooks | An event invokes configured commands, endpoints, prompts or agents. `Stop` and `SubagentStop` can cause continuation. Hook inputs include session and transcript references. [claude](https://code.claude.com/docs/en/hooks) | Record event, handler, feedback and continuation rule. A hook firing is an occurrence, not the definition. |
| Claude Code `/loop` and scheduled tasks | Session-scoped repeated prompts differ from Desktop and cloud schedules in persistence, environment and access. Background work is another distinction. [claude](https://code.claude.com/docs/en/scheduled-tasks) | Keep schedule lifetime, one invocation’s stop rule, and background execution separate. |
| Claude Code dynamic workflows, December 2026 | A saved JavaScript script holds branching, repetition and intermediate results. `pipeline()` performs per-item work; `parallel()` waits for concurrent tasks. Phases group agent work. [code.claude](https://code.claude.com/docs/en/workflows) | This is an existing Workflow or Code piece, not a new conversation type. |
| Codex and scheduled tasks | Codex supports a plan, edit, tool, observe and repair cycle. Current scheduled-task documentation distinguishes standalone tasks that start a new chat per invocation and local project or worktree execution. [openai](https://developers.openai.com/blog/run-long-horizon-tasks-with-codex) | Do not merge several scheduled conversations into a single invented session. |
| GitHub Copilot and CI | Coding-agent work can be revised through PR requests. Code review has separate re-review behaviour. GitHub warns that Actions do not automatically run on every Copilot push by default. [github](https://docs.github.com/copilot/how-tos/agents/copilot-coding-agent/reviewing-a-pull-request-created-by-copilot) | A PR transcript alone does not establish an automatic CI repair loop. Read the actual trigger and workflow configuration. |
| GitHub Actions | The run view shows jobs and dependency lines, with job-level logs. [github](https://docs.github.com/en/actions/how-tos/monitor-workflows/use-the-visualization-graph) | Borrow explicit dependencies and drill-down, not status colours as a public judgement. |
| Ralph-style shell loops | The researched implementation packages a loop script, instructions, a PRD/task file and progress memory. Each iteration starts a fresh instance. [github](https://github.com/snarktank/ralph) | A loop can span many sessions. Neither “one loop = one session” nor “one turn = one new prompt by the builder” is safe. |
| Cursor cloud agents and Bugbot | Cloud agents run in isolated VMs. Bugbot reviews PR changes and can trigger a cloud agent to fix findings; Automations define triggers, prompts and allowed tools. [cursor](https://cursor.com/docs/cloud-agent) | Preserve review, fix and subsequent review as separate linked actions when recorded. |
| Devin | Current documentation moves scheduled work towards Automations and Playbooks towards Skills. Definitions and individual sessions remain distinct. [devin](https://docs.devin.ai/product-guides/scheduled-sessions) | Store the source’s version and native terminology as facts, without making old formats disappear. |
| Claude, ChatGPT and Gemini scheduling | Claude Cowork saves instructions and cadence; ChatGPT supports scheduled work; Gemini distinguishes task schedules from scheduled actions in chats. [claude](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork) | A portable description is usually instructions, schedule, inputs and required connections. Do not imply that a coding harness can execute it unchanged. |

A background command, a repeated check, a fresh daily session and a repair cycle are therefore four separate facts. They may occur together, but one does not establish the others.

### Parallel sessions and worktree orchestrators

The useful shared design is an overview of independent work, a way to inspect one item, and an explicit route into reviewing or integrating its changes.

- Claude Code documents separate worktrees, subagents, coordinated teams and a multi-session agent view. Its agent view isolates a session before it edits files. This is strong evidence against using “parallel agent” as one undifferentiated entity. [code.claude](https://code.claude.com/docs/en/worktrees)
- Codex exposes individual subagent threads and a background-agent panel. Current configuration allows a subagent model default and a cap on concurrent agent threads. [chatgpt](https://learn.chatgpt.com/docs/agent-configuration/subagents)
- Claude Squad uses a session list, preview and diff views, with a worktree and branch per task. Its documented “checkout” action commits changes and pauses the session. That is not equivalent to a generic “merge all”. [github](https://github.com/smtg-ai/claude-squad)
- Vibe Kanban centres planning, prompting and reviewing, and automates worktree creation and setup. Its board is useful inspiration for attention management, but OpenBuilds does not need task-board states to tell the resulting story. [vibekanban](https://www.vibekanban.com/)
- Sculptor’s current repository describes isolated worktree workspaces, multiple agents within a workspace, change review and merging back. A workspace is therefore not necessarily one agent or one conversation. [github](https://github.com/imbue-ai/sculptor)
- Crystal is a historical example, not a separate current direction: its repository says it was deprecated and replaced by Nimbalyst in February 2026. [github](https://github.com/stravu/crystal)
- Conductor’s current site emphasises cloud sandboxes and shared workspaces. This research did not establish a sufficiently complete primary-source account of its current merge interface to recommend copying that interaction exactly. [conductor](https://www.conductor.build)

There is practical counter-evidence to treating worktrees as a complete recipe. Claude Squad issue reports describe missing ignored dependencies and environment files, plus worktree cleanup problems. A Codex issue reports an environment setup inconsistency when creating a permanent worktree. These are reports about particular versions, not evidence that the products are generally broken. They do show why setup and cleanup requirements belong in reusable work. [github](https://github.com/smtg-ai/claude-squad/issues/260)

### Planners, subagents and swarms

| Mechanism | What is declared or generated | What should remain distinct |
|---|---|---|
| Claude Code subagent | Markdown instructions with frontmatter for model, tools, permissions, skills, hooks and optional worktree isolation. [code.claude](https://code.claude.com/docs/en/sub-agents) | Shared setup, invocation prompt, actual model and returned work. |
| Claude Code team | Lead session, teammate sessions, shared task list and mailboxes. Teammates have separate context. [code.claude](https://code.claude.com/docs/en/agent-teams) | Team definition, teammate conversations and messages between them. |
| Codex subagent | Agent configuration and separate agent threads, with model and reasoning settings. [chatgpt](https://learn.chatgpt.com/docs/agent-configuration/subagents) | A child thread’s own work versus inherited context. |
| OpenAI Agents SDK | Handoffs transfer the active conversation; `Agent.as_tool` is the documented alternative for a nested specialist that returns without taking over. [openai](https://openai.github.io/openai-agents-python/handoffs/) | “Takes over” versus “does a task and reports back”. |
| LangGraph | `Send` creates per-item workers with their own inputs; combined state feeds a later synthesiser. [langchain](https://docs.langchain.com/oss/python/langgraph/graph-api) | Creating workers, collecting their outputs and writing the synthesis. |
| CrewAI | A hierarchical crew specifies a manager model or manager agent, with separate planning configuration available. [crewai](https://docs.crewai.com/concepts/processes) | Planner, manager and worker models need not be the same role. |
| Kimi Agent Swarm | Dynamic task decomposition and self-created specialist agents, rather than a fixed human-authored organisation. [kimi](https://www.kimi.com/blog/kimi-k2-5.html) | The rule for creating workers versus the roles and tasks chosen on one occasion. |
| OpenAI Swarm | Agents and handoffs, now superseded by the Agents SDK. [github](https://github.com/openai/swarm) | The product name does not establish fan-out, templates or synthesis. |

For OpenBuilds, “swarm” should be a builder-facing description, not a schema requiring a goal agent, template creator and separate synthesiser. Those roles should appear only when recorded. Kimi’s documentation supports dynamic organisation, but does not establish that every invocation exposes an exportable template for every worker. [kimi](https://www.kimi.com/blog/kimi-k2-5.html)

## 3. Proposed editor model

### Keep ownership separate from relationships

Keep the existing canonical structure:

> build → part → session → step → pieces

Add relationships across it, without introducing another ownership hierarchy.

A piece still has one home. A session still means one conversation in one harness. A folded group is a presentation of existing references, not a fifth size of content.

The reusable design belongs wherever the builder actually has it:

- A script is Code or File.
- An exported automation is Workflow.
- A natural-language orchestration instruction is Prompt.
- An agent setup is Agent.
- Coordination instructions are the existing AG Team sentences.

A reusable loop does not need a fake Team when it uses one agent. A manually coordinated parallel effort does not need a fake planner.

### Minimal structured additions

Extend the existing relationship machinery to express:

| Relationship | Meaning |
|---|---|
| Repeats | These recorded steps or sessions are turns of this design. |
| Works beside | These sessions were intended to overlap, or the source records that they did. |
| Starts one for each | This setup is applied to an input list or a list chosen during the work. |
| Waits for | A later instruction waits for specified earlier work. |
| Combines | A step consumes several earlier outputs. |

“Intended to overlap” and “recorded as overlapping” must remain distinguishable. Use the existing provenance language, such as “From the file” and “You said”, rather than adding confidence scores. [the supplied brief]

Each structured statement needs stable references, its source, and, where applicable, the setup or definition version. Natural-language AG sentences remain the editing interface.

Do not put backward repeat edges into the existing Inputs system. Inputs continue to point to earlier outputs. A reusable instruction such as “repeat the review” is a design relationship, not a historical dependency cycle.

### Pattern table

In the table, “Content” means the piece’s own content, preserving the existing window order. Both builder questions are optional and asked only when imports leave a useful gap.

| Pattern | Stored as | Where it sits | Folded view | Window sections | Builder questions | Read from imports |
|---|---|---|---|---|---|---|
| Loop | Existing Prompt, Workflow, Code or File holds the definition. Recorded turns remain steps or sessions linked to that definition version. AG repeat sentences describe coordination when relevant. | Definition stays in setup if supplied before the session, or inside the step that created it. The group appears at the first included turn. | “Reviews repeat” with the stop rule; “4 turns recorded · 2 shown”. Never infer total turns from a partial transcript. | Inputs; Content: trigger → instruction → feedback → continue/stop, then linked turns; Outputs; Facts; More details. | “What makes it repeat or stop?” “Which recorded turns should readers see?” | Hook/config text, script, schedule, explicit continuation events, state-file references, related steps and outputs. Missing stop logic stays Not recorded. |
| Parallel sessions | Existing sessions plus a relationship set referencing them. Branch, folder and background fields remain session facts. Actual integration is an existing later step. | Sessions stay in their parts. A folded group replaces their sequential appearance where feasible; sessions elsewhere are linked, not duplicated. | “3 sessions ran beside each other”; task and harness per session; link to the combining step. With design only: “These sessions are set up to run together.” | Inputs; Content: session list and coordination sentences; Outputs; Facts; More details. | “Which sessions ran beside each other?” “Where did you bring their work together?” | Explicit orchestration links, worktree paths, branches, launch commands, matching repository references and recorded integration actions. |
| Planner with subagents | Existing planner step, Plan output, Agent versions and nested delegated steps. Team teammates remain separate linked sessions under AG. | Delegated work stays beneath the initiating step. Plan and final output retain their canonical homes. | “Plan → 3 delegated tasks → summary”; show model names where useful, without “strong” or “cheap” badges. | Inputs; Content: plan link, delegation sentences, task list and returned work; Outputs; Facts; More details. | “What did each agent receive?” “How were their replies used?” | Parent-child references, task prompts, model route, setup version, supplied context and returned outputs where exposed. |
| Swarm or large fan-out | Existing orchestration piece and Agent versions, plus per-worker references and counts. Keep individual recorded work addressable but folded. Generated setups are outputs of the step that created them. | Under the initiating step, with separately conversational workers represented as linked sessions where AG requires them. | “20 agents from 2 setups”; “Tasks chosen during the work”; visible link to synthesis. Use “1 setup” only when supported. | Inputs; Content: creation rule, setups, differing task inputs and worker list; Outputs; Facts; More details. | “Were roles fixed or chosen during the work?” “What combined the replies?” | Explicit worker creation, setup references, task inputs, outputs, limits and synthesis references. Reported counts without transcripts remain counts, not invented workers. |

These are proposed OpenBuilds representations. Their underlying distinctions follow the documented separation of reusable configuration, child work and orchestration in Claude Code, Codex and LangGraph. [code.claude](https://code.claude.com/docs/en/workflows)

### Counts need coverage, not just numbers

Preserve the AG separation between setups, agents started, concurrency limit and observed concurrency. Add no new headline count unless the reader can tell what it counts.

For example:

> 20 agents reported  
> 6 conversations included  
> 2 setups shared  
> How many ran at once: Not recorded

Do not change that to “20 agents at once”.

Similarly, show:

> 4 turns included. Earlier turns were cut by the source.

Not:

> 4-turn loop.

## 4. How each pattern appears

### Composer at `/compose`

Keep the parts, sessions, steps, details column and map described in the brief. Add folded relationship views inside that structure, not a replacement editor. [the supplied brief]

- Loop: a compact definition summary appears above its recorded turns. Editing the definition does not rewrite the historical instructions that were sent.
- Parallel sessions: a bracketed vertical list shows the participating sessions, their tasks and harnesses. Expanding one opens its existing steps.
- Planner and subagents: the initiating step shows the Plan once, then delegated tasks, then the returned summary or other output.
- Swarm: show shared setups once, followed by task differences. A searchable worker list opens on demand.

Use the existing proposal-review flow for imports. An inferred group should be an editable proposal with a source explanation, not silently committed structure.

Moving a session in the editorial story must not change its recorded worktree, relationships or source order.

### Build page at `/b2/<slug>`

Make the join visible before the reader opens every branch.

A parallel group could read:

```text
3 sessions ran beside each other

Product search
Claude Code · feat/search

Login sessions
Codex · fix/login

Cart refactor
Cursor · refactor/cart

Their changes were brought together in Step 12.
```

Each session name opens its canonical content. Step 12 is an ordinary addressable step with Inputs linking the actual changes.

A loop could read:

```text
Reviews repeat

After each change, review the diff.
Continue when the review asks for changes.
Stop after 3 reviews or when the builder stops it.

4 turns recorded
```

The apparent mismatch is acceptable: “at most 3 reviews” might coexist with another initiating or finishing turn. Do not reconcile unlike counts into a misleading total.

Every group is navigation around existing pieces. It must not acquire a second copy of their comments, outputs or menus.

### Map

Use the map already in place as an alternative view of the same references:

- Loop: one repeat connection around the reusable instruction/check relationship.
- Parallel sessions: a fork into session references and, when recorded, connections into a later combining step.
- Planner: planner or initiating step linked to delegated work.
- Swarm: a collapsed group labelled with known agent and setup counts, expandable by setup or task.

Distinguish a design relationship from recorded use through line style and text, not colour alone.

The map should never be required to read, edit or copy the build. Its labels should describe work, not expose “spans”, “root runs” or tracing IDs.

### Phone

Do not shrink the desktop map or three session columns into the viewport.

Use:

1. A summary.
2. A vertical list of tasks or sessions.
3. A visible link to the join.
4. One full-screen existing viewer for selected detail.

On returning, preserve scroll position and expanded state. Avoid deep horizontal indentation: use a short breadcrumb such as “Step 8 › Cart review” in the viewer.

Braintrust’s documented mobile view switching provides a concrete precedent for separate conversation and structure views. The recommendation to avoid long nested accordions is also informed by published mobile design analysis, but the exact OpenBuilds behaviour still needs testing. [braintrust](https://www.braintrust.dev/docs/observe/examine-traces)

## 5. Joining work without inventing success

A join is not a new piece kind. It is an actual step that uses earlier work.

| What happened | Existing representation |
|---|---|
| A person approved each branch | Separate Manual steps or separately addressable approval actions, each linked to the branch’s actual changes. |
| A person ran a merge | Manual step containing the recorded Command and resulting code or repository reference. |
| A harness merged changes | Command inside the step that requested it, with its recorded output and exit code. |
| A model reviewed several outputs | Check linked to those outputs. |
| A model wrote one combined answer | Prompt/delegated step with multiple Inputs and one output. |
| Conflicts were resolved | Recorded instruction or Manual step containing the relevant commands and changed code. |
| Some work was not used | Keep the worker’s output at its home. Link only the selected outputs into the combining step. |
| No join was included | “Where the work was combined: Not recorded”, or “Not applicable” if the streams remained independent. |

Also preserve the difference between:

- Waiting for all workers.
- Taking the first returned answer.
- Continuing with the workers that returned.
- A person selecting outputs.
- Deduplicating or synthesising outputs.
- Combining code branches.

LangGraph provides an explicit synthesiser example; GitHub provides distinct review and change-request interactions. Neither justifies automatically adding a human approval or synthesis step to every parallel group. [github](https://docs.github.com/copilot/how-tos/agents/copilot-coding-agent/reviewing-a-pull-request-created-by-copilot)

## 6. Import rules and limits

### What can be filled reliably

“Reliable” here means directly supported by the imported source, not guaranteed across every version of the harness.

| Source | Fill when explicitly present | Do not infer |
|---|---|---|
| Claude Code transcript plus child files | Parent delegation, child prompt, child transcript reference, returned output, tool calls and recorded model facts. Hooks provide explicit parent/child transcript fields. [claude](https://code.claude.com/docs/en/hooks) | Complete child work from the parent summary alone; historical setup from today’s configuration. |
| Claude Code team files | Members, recorded coordination, task state and mailbox messages if supplied. Some configuration is removed on normal lead exit. [code.claude](https://code.claude.com/docs/en/agent-teams) | That absent team files mean no team existed; that task completion means approval. |
| Codex logs and agent configuration | Explicit child threads, model configuration and recorded tool activity. [chatgpt](https://learn.chatgpt.com/docs/agent-configuration/subagents) | That all text in a child rollout was generated by that child. Issue reports document inherited parent history. [github](https://github.com/openai/codex/issues/36557) |
| Git worktree metadata | Worktree path, checked-out branch or detached HEAD and commit. The porcelain format is designed for machine parsing. [git-scm](https://git-scm.com/docs/git-worktree/2.53.0) | That separate branches ran simultaneously, or were later merged. |
| PR and review records | Comments, changes, review requests, explicit approval and integration references supplied by the source. [github](https://docs.github.com/copilot/how-tos/agents/copilot-coding-agent/reviewing-a-pull-request-created-by-copilot) | An automatic review-repair cycle from comments alone. |
| Actions workflow and run | Declared job dependencies plus the supplied run’s job records and logs. [github](https://docs.github.com/en/actions/how-tos/monitor-workflows/use-the-visualization-graph) | That every declared job ran or that all jobs were concurrent. |
| n8n export | Workflow nodes and configuration. Separate execution data describes an occurrence; workflow history describes versions. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) | That a per-item operation means concurrent workers. |
| Make blueprint and history | Blueprint modules, settings and mappings; execution details and processed bundles when separately supplied. [make](https://help.make.com/blueprints) | Connections from the blueprint, or an execution from the design alone. |
| Kimi shared output | Prompt, visible orchestration information and supplied outputs. [kimi](https://www.kimi.com/en/help/agent/agent-swarm) | Hidden worker prompts, native templates or a complete swarm transcript. |
| Pasted prose | The text and builder-confirmed relationships. | Execution structure merely because the speaker used “swarm”, “parallel” or “loop”. |

### Rules that prevent a run-log product

1. Preserve order within each source conversation. Do not construct one global message chronology from unrelated files.
2. Use explicit delegation and input references before timestamps to establish causal relationships.
3. Treat timestamp overlap as recorded overlap only when clock and event semantics are understood. An open session is not continuous agent activity.
4. Do not store per-worker start/end telemetry merely to draw a chart.
5. Preserve source identifiers privately where needed for deduplication. Do not make them public content or a new addressing scheme.
6. Redact before persistent storage, including commands, paths, prompts, outputs, configuration and source references.
7. Keep imported instructions inert, as required by the brief. [the supplied brief]

Claude Code’s documentation specifically warns that transcript writes can lag the current in-memory turn. That makes a capture hook’s execution time an unsafe substitute for the complete final transcript. [claude](https://code.claude.com/docs/en/hooks)

### Folded, omitted and absent remain different

Retain the existing missing-text distinctions and extend them to groups:

- “18 agents folded here.”
- “Only 6 agent conversations were supplied.”
- “Worker instructions were not shared.”
- “Earlier turns were cut by the source.”

Folding is a reader control. Omission is an editorial or source fact. Neither means the work did not happen.

## 7. What a reader copies

Keep the existing Copy menu item. Its viewer can show the definition, required files and replaceable variables without adding another permanent action to the seven-item menu.

### By pattern

| Pattern | Smallest useful copy |
|---|---|
| Loop | Trigger or launcher, instruction, check/feedback rule, continuation and stopping rules, plus any required state-file format. |
| Parallel sessions | Task prompts, repository/base reference, isolation/setup instructions, launch commands where shared, and instructions for bringing work together. |
| Planner with subagents | Planner instruction, agent definitions, delegated-input format and instructions for collecting or using replies. |
| Swarm | Rule for deriving tasks, worker setup or setup-generation instruction, per-task input format, limits and collection/synthesis instructions. |

A transcript may accompany these as an example, but should not substitute for them.

### By harness or framework

| Destination | Preserve this format | State plainly |
|---|---|---|
| Claude Code subagents | Agent Markdown/frontmatter, relevant settings and referenced instructions. [code.claude](https://code.claude.com/docs/en/sub-agents) | Required tools, skills, access and model substitutions. |
| Claude Code hooks | Settings JSON plus referenced scripts or other handlers. [claude](https://code.claude.com/docs/en/hooks) | Copying the configuration is not installing or running it. |
| Claude Code workflows | Saved JavaScript workflow file with its metadata and arguments. [code.claude](https://code.claude.com/docs/en/workflows) | Required Claude Code support and external setup. |
| Claude Code teams | Initiating prompt/skill and agent definitions that were actually shared. [code.claude](https://code.claude.com/docs/en/agent-teams) | Do not export runtime team config as a reusable definition. The docs say it contains runtime state and is overwritten. |
| Codex | Agent TOML, relevant configuration, `AGENTS.md` and orchestration instructions or script. [chatgpt](https://learn.chatgpt.com/docs/agent-configuration/subagents) | A configuration file alone may not encode the whole coordination process. |
| Cursor | Shared agent/rule files, prompts and any supplied automation configuration. [cursor](https://cursor.com/docs/subagents) | Do not advertise a native automation export unless the source actually supplies one. |
| GitHub Copilot and Actions | Repository instructions, workflow YAML, referenced scripts and PR-trigger instructions. [github](https://docs.github.com/en/copilot/tutorials/cloud-agent/get-the-best-results) | Required repository settings, permissions and human interaction. |
| Ralph | Script, prompt, task-file example/schema and progress-memory convention. [github](https://github.com/snarktank/ralph) | Do not copy a previous build’s completed task state as a fresh starting state. |
| Devin | Skill or legacy Playbook text, variables and separately supplied automation settings. [devin](https://docs.devin.ai/product-guides/using-playbooks) | Account/version differences during migration. |
| OpenAI Agents SDK | Python or TypeScript source and dependency information. [openai](https://openai.github.io/openai-agents-python/handoffs/) | Handoffs and nested specialist calls are not interchangeable. |
| LangGraph | Graph source, state/input schemas and worker definitions. [langchain](https://docs.langchain.com/oss/python/langgraph/graph-api) | A picture of the graph is not runnable source. |
| CrewAI | Supplied crew, agent and task definitions, plus custom code. [crewai](https://docs.crewai.com/concepts/crews) | Manager and planning settings are distinct. |
| n8n | Native workflow JSON and referenced dependencies. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) | Connections and installation requirements. |
| Make | Native blueprint JSON. [make](https://www.help.make.com/en/help/glossary) | Connections must be supplied by the copier. |
| Kimi, Claude, ChatGPT, Gemini | Prompt, native shared task/link when available, schedule description and required connections. [kimi](https://www.kimi.com/en/help/agent/agent-swarm) | A readable recipe is not a portable executable swarm or schedule. |

### Copy defaults

For a reusable definition, copy:

- Its source format and version.
- Referenced requirements.
- Variables to replace.
- The builder’s instructions.
- `source_ref` and credit.

Do not include worker transcripts, prior outputs, private paths or previous task state by default.

For an individual recorded turn or delegated task, Copy should continue to copy that selected piece. The definition should be linked, not silently substituted.

## 8. Cost, models, tokens and time

Put these in Facts, not in the folded group heading unless they are the subject of the build.

Recommended presentation:

> Planner model: recorded model name  
> Worker model: recorded model name  
> Tokens: 84,000 across the 6 included workers  
> Cost: builder reported; worker breakdown not supplied  
> Elapsed time: 28 minutes, as reported by the harness

Keep the following distinctions:

- Configured model versus recorded model used. Claude Code documents model substitution when a requested workflow model is blocked by an allowlist. [code.claude](https://code.claude.com/docs/en/workflows)
- Total agents started versus maximum agents active together.
- Elapsed time versus the sum of worker durations.
- Reported cost versus an estimate based on prices.
- Partial coverage versus a whole-group total.
- Input, output and cached tokens, where the source distinguishes them.

Do not add parent totals to their children. Braintrust explicitly propagates child cost into parent cost, so importing both as independent expenditure would double-count. [braintrust](https://www.braintrust.dev/docs/observe/examine-traces)

I would not calculate new monetary estimates in the first version. Preserve supplied cost facts, but avoid maintaining a historical pricing engine. This respects the brief’s existing cost fields without introducing payments, prices or financial incentives on the site. [the supplied brief]

Likewise, do not turn the video’s “25 rather than 60 minutes” illustration into an automatic saving. An observed parallel duration is a fact; the time the same work would have taken sequentially is a counterfactual unless separately measured.

## 9. Changes, smallest first

Migration flags are based on the model described in the brief, not an inspection of the current database.

| Order | Page, piece and change | Migration | Depends on |
|---|---|---|---|
| 1 | `/compose`, Agent/Team: show setup count, agents started and concurrency facts with distinct labels. | No, if AG fields exist as specified. | AG |
| 2 | `/compose` and build page, session: surface existing branch/folder and “ran beside” facts in compact session summaries. | No. | Sessions, ST/VW/SW |
| 3 | Details/viewer, reusable pieces: place source file, variables and requirements before recorded examples within Content. | No for existing fields. | TR, VW |
| 4 | Build page, join step: show multiple Inputs together and link back to contributing work. | No. | TR, CN/LC/CS |
| 5 | `/compose`, AG sentences: allow repeat, parallel, per-item and wait/combine statements to target existing steps and sessions. | Yes if current AG links cannot hold these targets and provenance. | AG, CN |
| 6 | Composer/build page, relationship groups: render existing referenced content as folded vertical groups without changing ownership. | No additional migration beyond relationship storage. | Step 5, ST/VW/SW |
| 7 | Import review, groups: propose relationships, included-content counts and missing-source explanations. | Possibly, for proposal-format changes. | MC, RT, AG, TR |
| 8 | Import readers, Claude Code/Codex: deduplicate inherited history and preserve explicit child-work boundaries. | Usually parser changes; migration only if required metadata has no home. | RT, AG, MC |
| 9 | Definition references, repeated/delegated work: pin uses to the relevant definition version, including non-Agent definitions. | Yes if file/code versions cannot already be referenced. | AG versioning, TR |
| 10 | Copy viewer, selected group: assemble native definitions and dependencies with attribution, excluding history by default. | No, unless dependency metadata is missing. | MC, CN/LC/CS |
| 11 | Map, relationships: draw repeat, split and combine connections over the same IDs. | No additional migration. | Step 5, existing map |
| 12 | Phone viewers, large groups: add searchable worker/task lists and preserve return position. | No. | ST/VW/SW |

For a one-person implementation, ship steps 1 to 4 before the relationship migration. They improve the existing editor even if the richer grouping takes longer.

Keep migrations in the repository and apply them through the existing manual process. Any new relationship rows and queries should remain subject to the same user-scoped access controls as the content they reference. [the supplied brief]

## 10. What not to build

- A new Run entity with per-worker timing, trace IDs and outcomes. It contradicts the brief and creates another product to maintain. [the supplied brief]
- A graph editor. Existing sentences and inferred proposals are a better first fit for the stated audience.
- A generic executable “OpenBuilds swarm format”. The researched tools differ in control transfer, state, isolation, scheduling and access. Preserve native definitions instead. [claude](https://code.claude.com/docs/en/scheduled-tasks)
- A new tile kind for every pattern. One workflow can contain repetition, fan-out, delegation and synthesis.
- A separate Synthesiser kind. It is an agent or step doing a particular job.
- An agent card for every claimed worker. Counts are sufficient when individual work was not supplied.
- A live dashboard that imitates orchestration products. OpenBuilds records and shares work; it does not need to operate it.
- A worktree manager or merge service. Describe and link recorded actions without performing them.
- Full trace import as the default publication. LangSmith’s readable projection and Braintrust’s folding both illustrate why raw execution structure is not the same as a readable account. [braintrust](https://www.braintrust.dev/docs/observe/examine-traces)
- Cost rankings or model-tier badges. “Cheap” and “strong” are contextual judgements, not stable model properties.
- Automatic harness-to-harness conversion. A prompt-level adaptation can be useful, but should not be presented as a native, runnable equivalent.

## 11. Risks and how to contain them

| Risk | Where confusion arises | Containment |
|---|---|---|
| Design mistaken for history | “Runs 20 agents” looks like “20 agents ran”. | Distinct wording: “Set up to…” versus “Recorded…”; retain provenance. |
| Accidental new hierarchy | A group becomes another owner of sessions or outputs. | Groups contain references only; canonical URLs and menus remain unchanged. |
| Definition changes rewrite history | Editing the loop makes old turns look different. | Pin recorded use to a definition version. |
| Resumed agents inflate counts | A resumed worker is counted as a new setup or agent without source support. | Keep setup identity, agent identity and repeated activity separate internally. |
| Parent history is republished as child work | Some Codex rollouts include inherited context. | Version-aware boundary handling and deduplication, not whole-file conversion. [github](https://github.com/openai/codex/issues/36557) |
| Phone becomes an endless accordion | Readers lose the group’s purpose and their place. | Short summaries, visible join, full-screen detail and preserved return position. [uxmatters](https://www.uxmatters.com/mt/archives/2020/05/designing-for-progressive-disclosure.php) |
| Missing work looks like failed work | Only selected workers were imported. | State coverage and omission reasons without outcome colours. |
| Worktrees appear to guarantee isolation | Shared services, dependencies or later code integration still matter. | Explain the recorded isolation boundary and include setup requirements. [github](https://github.com/smtg-ai/claude-squad/issues/260) |
| Synthesis looks like approval | One answer combines several others. | Separate “combined”, “reviewed” and “approved by the builder”. |
| Measurements become a leaderboard | Counts and costs dominate the folded view. | Put them in Facts, do not rank by them, and explain coverage. |
| Imports become instructions | A shared script or prompt is acted upon during import. | Treat it as inert data and preserve proposal review, as required. [the supplied brief] |
| Partial copying creates broken recipes | A file references missing scripts, tools or private connections. | Show requirements and omissions before Copy completes; do not silently invent replacements. |

### A small usability test before richer visualisation

Test the same sample builds as a plain column and as folded relationship groups. Ask builders to:

1. Find the instruction that makes a review repeat.
2. Identify which sessions ran beside each other.
3. Find where their work was combined.
4. Copy what another builder needs to reproduce the method.
5. Explain what is missing from a partial swarm import.

Watch for incorrect explanations, not just preference. In particular, check whether readers mistake agent counts for concurrency, synthesis for approval, or a displayed definition for something OpenBuilds ran.

This is a proposed validation method, not a claim that the design has already been tested.

## Conclusion

The research supports changing the shape of the story, not replacing the story with a trace.

OpenBuilds already has the right homes for prompts, setups, delegated work, files, commands and conversations. Its next addition should connect those homes: repetition, parallel work, per-item delegation and explicit combination. Show shared definitions once, keep recorded work addressable, make missing coverage plain, and copy native reusable material rather than execution noise.

That gives loops and swarms room to be understood without asking a non-programmer to become an orchestration engineer.