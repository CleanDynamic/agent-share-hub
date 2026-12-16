## Executive verdict

Keep your source-led editing, session defaults, List and Map views, and four missing-information states. Change what the Agent and Team tiles represent.

Your current model combines four different things:

1. An agent’s reusable **definition**.
2. A particular **run** of that agent.
3. The **workflow** that decides which agents, tools and people act next.
4. The environment and services in which that work happens.

These are not interchangeable. OpenAI distinguishes an agent configuration from its runner, sessions and traces. LangSmith distinguishes a trace of one operation from a thread containing several operations. Claude Code distinguishes subagents within a session from agent-team teammates that are separate sessions. [1508][1510][1575][1512]

My recommendation is:

> A numbered step records an action in the builder’s account of the work. An agent or team run belongs to the action that started it. Its reusable definition is a separately versioned item that the run references. A workflow describes how runs, tools, data and approvals connect.

That preserves your existing editor without making every automatically spawned worker look like a separate instruction from the builder.

I treated the attachment as the proposed specification, not as evidence that the design or named capabilities are correct. [1506]

### The changes I would make before extending the progressions

| Current rule | Verdict | Recommended change |
|---|---|---|
| An agent the builder set up and used is a step | Sometimes correct | Use an Agent run as a top-level step only when that is the action the builder is recording. Automatically delegated work stays inside its initiating step. |
| Agents generated during a session belong under “Built in this session” | Incorrect for spawned workers | A generated definition can be an output. A spawned worker is an execution, even if its instructions were created dynamically. |
| A team has one of six patterns | Insufficient | Keep the six as starter layouts. Compose control, data sharing, repetition, aggregation and waiting independently. |
| The first agent is the lead | Incorrect as a general rule | Record entry point, controller and optional lead separately. A sequential pipeline or peer handoff system need not have a lead agent. |
| An agent contains its instructions and “jobs”, all numbered as inner steps | Mixes configuration with history | Instructions belong to the definition. Task inputs and messages belong to runs. A named task template can be reusable configuration. |
| One to twenty agents at once | Incorrect universal limit | Separate total participants, dynamically created instances, concurrency limit and observed peak concurrency. |
| Session date and cost are inherited | Misleading | Dates and measured costs belong to occurrences. A session can provide a date range, pricing context and budget, not the timestamp or cost of every child. |
| Deployment tiles are always outside the steps | Only partly correct | The deployed resource can live outside the timeline. Creating, configuring, publishing, updating or removing it is an action in the timeline. |
| Reviewer-agent approval is a manual step | Incorrect | Distinguish human approval, automated review and policy enforcement. |
| Built-in tools are not tools in OpenBuilds | Major omission | Record them using the same capability and call model as external tools, with a built-in connection type. |

The evidence behind these recommendations is developed below. All product and specification observations in this report were checked on December 16, 2026. This is a documentation and source-format audit, not a claim that I executed each vendor’s product or tested the proposed interface with users.

***

## 1. Important December corrections

These are especially relevant because copying an older configuration can silently change behaviour.

| Item | Current finding | Timing |
|---|---|---|
| Claude Code `Task` as the subagent tool | The current canonical tool is `Agent`. Task-tracking tools such as `TaskCreate` are different. The tool reference also lists `Workflow`, `Monitor`, scheduling, messaging and resource tools. [1] | Current. Exact rename date not established here. |
| Claude Code nesting | Current documentation permits subagents to spawn subagents. The SDK documents separate depth, concurrency and spend controls. Do not retain the old blanket statement that subagents cannot nest. [2][1590] | Current. Exact introduction date not established. |
| Claude Code agent teams | Current, experimental and disabled by default. Teammates are separate Claude Code sessions, not ordinary subagents. The runtime team configuration is generated state, not a reusable project configuration file. [1512] | Current experimental feature. |
| AutoGen | Microsoft’s repository was archived on November 20, 2026. Its top-level notice says it is no longer maintained and directs new users to Microsoft Agent Framework. Some older text further down still says maintenance mode. [1637] | Changed within the last six months. |
| OpenAI Agent Builder | Shut down on November 30, 2026. It is not a current editor to emulate as an available product. Its migration targets are Agents SDK or ChatGPT Workspace Agents. [1628] | Changed within the last six months. |
| OpenAI saved prompt objects in Agents SDK | The SDK says support ended November 30, 2026. Instructions, inputs, model settings and tools now need to be represented in application configuration/code. [1508] | Changed within the last six months. |
| MCP sampling | The current specification marks sampling deprecated as of protocol version `2026-07-28`. Preserve it for historical and compatible imports, but do not assume every current server can request model sampling through its client. [1522] | Changed within the last six months. |
| Zapier Agents | Zapier is migrating standalone Agents into AI by Zapier steps. Migration documentation warns that knowledge-source support and behaviour are not identical. [1598][1602][1605] | Current migration. Exact rollout date not established. |
| Deep Agents planning | Current documentation says task planning became opt-in in v0.7. A generated `create_deep_agent(...)` snippet must not imply that planning middleware is always present. [3] | Versioned change. Calendar date unverified. |
| Windsurf | The desktop product became Devin Desktop on June 2, 2026. Devin Local, plugins and cloud execution are separate surfaces. [4][5] | Earlier than the six-month window. |
| ChatGPT agent mode | The old mode is no longer available as that surface. Current documentation describes work capabilities and scheduled tasks within ChatGPT. [6][1607] | Current replacement. Exact transition date not established. |
| Vertex AI naming | Google’s current name map uses Gemini platform, Studio and Agent runtime, with historical Vertex names retained in APIs and documentation. [7] | Current naming. Exact migration date not established. |

Do not hard-code these December observations as timeless truths. Preserve the harness version, surface, provider and capture date on imported records.

***

## 2. What practitioners mean by the words

There is no single universally accepted definition of “agent”. Anthropic distinguishes predefined workflows from systems in which a model directs its own process. OpenAI’s SDK uses “agent” for a configured model with instructions, tools and optional runtime behaviour. Your interface should explain the recorded control mechanism rather than trying to settle that terminology dispute. [1511][1508]

### Terms readers need to distinguish

| Term | Source-grounded meaning | What OpenBuilds should show |
|---|---|---|
| Agent | A configured AI participant that can produce responses and, in agentic execution, choose actions or delegate work. The exact boundary varies by framework. [1511][1508] | Its identity, configuration, control mechanism and actual work. |
| Subagent | A delegated participant/run under another agent. Often has separate context, but forked subagents can inherit conversation history. [2][1515] | Parent, task briefing, context received, tools, model and returned work. |
| Team or crew | A collection of participants coordinated towards work. “Crew” is CrewAI’s particular abstraction with agents, tasks and a process. [1558][1681] | Participants and coordination. Preserve “Crew” as the source term when applicable. |
| Workflow | Predetermined or code-defined control paths, potentially containing model-directed agents inside them. [1511][1572] | The rules and transitions, not a forced agent identity. |
| Orchestrator | Whatever coordinates work. It may be an LLM agent or ordinary code. LangGraph explicitly demonstrates code-controlled worker dispatch. [1640] | “Who decides what happens next?” with person, code, model or external service. |
| Supervisor | Usually a central agent coordinating specialists, commonly invoking them as tools and collecting their results. [1513] | Delegation and return links. |
| Agent as a tool | A specialist is invoked and returns a result while the caller retains control. [1508][1553] | A nested run attached to a tool invocation. |
| Handoff | Control moves to another participant. The receiving context is configurable and is not necessarily just the prior agent’s final output. [1509][1570] | Who took over, what context was forwarded and whether control returned. |
| Swarm | Overloaded vocabulary. LangGraph’s swarm package uses dynamic handoffs and remembers the active agent. Antigravity’s `/swarm` uses named parallel workers and a shared message board. [1641][1663] | Describe the actual coordination. Keep “Swarm” as an optional source label. |
| Router | A decision selects one or more downstream routes. It can be code, a classifier or a generative model. [1511][1513] | Decision rule, candidates, selected route and fallback. |
| Background agent | Work continues without blocking the foreground interaction. This says nothing by itself about where it runs. [2][1665] | Blocking/background separately from execution location. |
| Cloud agent | Work runs on remote infrastructure. It can still be interactive and directly steered. [8][6] | Execution host, workspace and interaction mechanism. |
| Long-running agent | Work persists over an extended period, potentially including waits, restarts or human responses. It is not synonymous with an infinite model loop. [1560][1562] | Lifetime, active runs, waits, recovery and stopping rules. |
| Skill | A reusable package of instructions and optionally scripts, references and assets. It is not necessarily a tool or a separate agent. [1668][1578] | Package/source/version, activation and any executable components. |
| Hook | Behaviour triggered at lifecycle events. Claude Code hooks can run commands, HTTP requests, MCP calls, model prompts or subagents. [1579] | Trigger, handler, scope and effect. Not just “an instruction file”. |
| Plugin | A distribution package that can install several kinds of capability. Claude Code plugins can contain skills, agents, hooks and MCP servers. [1580] | Package identity plus the components actually loaded. |
| MCP server | A protocol endpoint exposing capabilities such as tools, resources and prompt templates. It is not itself one indivisible callable tool. [1521][1666][1667] | Server connection and individual operations/resources used. |
| A2A remote agent | A remote agent service discovered/described through an Agent Card and contacted through A2A messages/tasks. Its internal implementation can remain opaque. [1516][1685] | Remote identity, card/version, task/context IDs, messages and returned artifacts. |

Two terminology corrections matter immediately:

- Replace “LangGraph calls this a swarm” with “Some frameworks call this a swarm”. The present statement implies a universal equivalence that does not exist. [1641][1663]
- Replace “A harness hosts an agent; a framework is a library” with a less rigid explanation. Deep Agents explicitly calls itself a harness available through an SDK, and Microsoft Agent Framework contains orchestration/runtime abstractions. “Harness” and “library” are not mutually exclusive product categories. [1565][3]

Also distinguish an A2A `AgentSkill`, which describes a remote service capability, from an Agent Skills `SKILL.md` package. They share a word, not a file format or execution model. [1685][1668]

***

## 3. Orchestration coverage: where the six patterns fail

### How to read the verdicts

I assessed what your structured fields capture, not what a builder could theoretically describe in an unrestricted text box.

- Covered: the basic structure is expressible.
- Covered wrongly: a superficially matching choice exists, but it hides or misstates important semantics.
- Not covered: the structure needs additional fields or relationships.

For every pattern, use the same six reproduction questions:

1. Who chooses the next action?
2. What information is passed?
3. What makes it stop?
4. How are outputs selected or combined?
5. Where does state live?
6. What happens when work fails, is cancelled or waits?

Your six pattern choices answer only part of question 1 and occasionally question 4.

### Pattern-by-pattern verdict and Map requirements

| Pattern | Current verdict | What must be recorded beyond a name | Recommended representation and Map |
|---|---|---|---|
| Fixed prompt chain | Covered | Order; input/output mapping; intermediate checks; final output; carried state. It need not contain agents. [1511] | Sequence starter. Draw ordered stages and labelled data links. |
| Conditional branches | Not covered | Condition owner; branch rules; exclusive versus multiple branches; default/error route; state read. [1511][1640] | Branch node with labelled exits. |
| Classification/router to specialists | Covered wrongly | Router may not be an agent; selected candidates; uncertainty threshold; fallback; forwarded payload. [1513][1036] | Decision component, not a mandatory lead agent. |
| Parallel sectioning | Covered | Different work packages; concurrency; dependencies; wait policy; aggregation; shared-state rules. [1511] | Parallel block with split and join. |
| Parallel voting | Covered wrongly | Same question sampled repeatedly; number of samples; variation; vote/judge rule; tie handling. [1511] | Parallel block plus explicit selection/vote stage. |
| Self-consistency | Covered wrongly | Sampling and answer aggregation may be multiple model calls, not multiple autonomous agents. [1645] | Repeated model attempts with a selector. Do not force “team”. |
| Map-reduce over items | Not covered | Collection source; per-item input; dynamic population; ordering; partial failures; reducer. [1640][1593] | Repeated-worker template, `× N`, then combine. |
| Fixed lead and delegates | Covered | Task briefing; delegated context; return behaviour; permissions; final synthesis. [1508] | Delegate-and-return edges. |
| Dynamic orchestrator-workers | Covered wrongly | Worker count and tasks emerge at runtime; role templates differ from instances; controller decides when to spawn more. [1511][1640] | Controller plus worker template and observed-instance expansion. |
| Supervisor with agents as tools | Covered wrongly | Caller retains control; delegate output schema; context filter; failure/timeout return. [1508][1553] | Tool-call edge containing a child agent run. |
| Hierarchical teams | Not covered | Multiple controller levels; team references; delegation boundaries; result propagation. [1557] | Nested groups that can expand beyond one fixed depth. |
| Plan then execute | Not covered | Planner output; plan version; executor; dependency order; replanning triggers. [1568] | Plan artifact feeding an execution stage, with optional return loop. |
| Writer and reviewer | Covered | Criteria; what is reviewed; acceptance owner; revision limit; final selection. [1640] | Produce, review and optional revise loop. |
| Self-reflection | Covered wrongly | The same agent/model may assess its own work. A separate reviewer is not always present. [1511][1640] | Loop on one participant, with review activity shown separately. |
| Peer handoffs | Covered wrongly | Transfer of control versus task return; allowed destinations; forwarded history; active participant; termination. [1509][1556] | Directed transfer edges, including return paths. |
| Round-robin group chat | Covered wrongly | Fixed speaker order; shared transcript; stopping condition; final output owner. [1555] | Shared conversation hub with ordered turn policy. |
| Model-selected group chat | Covered wrongly | Selector model/prompt; eligible speakers; repeated-speaker rules; termination. [1555] | Conversation hub with a selector component. |
| Manager-selected group chat | Covered wrongly | Manager may be code or an agent; selection policy; broadcast visibility; output rule. [1563][1569] | Hub with explicit controller, not an assumed first participant. |
| Debate | Covered wrongly | Independent initial positions; who sees which responses; rounds; judge/vote; ties; early stop. [1542] | Discussion rounds followed by decision/selection. |
| Mixture of agents | Not covered | Layers; each layer’s participants; previous-layer outputs provided; synthesis rules. [1643][1652] | Layered fan-out and synthesis. |
| Shared blackboard | Not covered | Shared store; read/write rights; update notifications; conflict rules; completion ownership. [1543][1663] | Shared-state node, with separate read/write/message edges. |
| Consensus | Covered wrongly | Decision protocol, not merely “they agree”; quorum/threshold; disagreement; timeout; failure handling. [1542] | Agreement gate with its rule visible. |
| Auction or market allocation | Not covered | Task announcement; bids; allocation rule; winner; reassignment; limits. This is a real distributed-systems pattern, but not a mainstream default in the audited harnesses. [1644][1542] | Optional custom allocation stage, not a prominent beginner preset. |
| Event-driven/pub-sub | Not covered | Event schema; subscriptions; routing; correlation; delivery/retry rules; state; deduplication. [1596][1561] | Event source/bus with subscriptions, not a sequence of imagined prompts. |
| Remote A2A collaboration | Not covered | Agent Card; protocol/version; task and context IDs; remote wait states; artifacts; cancellation. [1516] | Remote participant with an opaque boundary and task link. |
| Scheduled service | Covered wrongly | Schedule lifetime differs from each run’s termination; timezone; payload; overlapping runs; missed-run behaviour. [1607][1609] | Schedule attached to a definition, producing separate run instances. |
| Always-on service | Covered wrongly | Listener/process lifetime; event/session boundaries; reconnect/restart; individual task completion. [1596][1660] | Service plus event-triggered runs, not one endless run. |
| Durable pause/resume | Not covered | Checkpoint identity; persisted state; wait reason; resume input; retry/replay semantics. [1514][1560] | Paused run with a wait/gate, then continuation of that run. |
| Human intervention anywhere | Covered wrongly | Approval, correction, missing information and takeover are different; record the exact affected action and response. [1514][1686] | Gate or intervention event on any edge/activity. |
| Recursive delegation | Not covered | Parent-child lineage; depth limits; concurrency; shared budget; result flow. [1590][1557] | Expandable nested runs with stable IDs. |
| Hybrid systems | Not covered | Different phases can use different patterns and different controllers. [1513][1664] | Compose the above structures. Never require one exclusive team pattern. |

### One pattern per team is not enough

This is not just a theoretical objection.

Antigravity documents dynamic workflows combining sequential and parallel phases, separately from its shared-board swarm. Its swarm can also add verifier workers and move a waiting worker to another model. [1664][1663]

LangChain explicitly permits one pattern inside another, including subagents that invoke custom workflows or routers. [1513]

Therefore:

- One pattern is enough as a summary label for a simple system.
- One pattern is not enough as its stored structure.
- A team can display “Parallel research with review”, while its underlying phases remain explicit.

### Replace the exclusive pattern selector with composable building blocks

I recommend these primitives:

| Building block | Plain question |
|---|---|
| Sequence | What happens next? |
| Choice | Which route is taken? |
| Parallel work | What can happen at the same time? |
| Repeat | What is repeated, and when does it stop? |
| Delegate and return | Who does this part and reports back? |
| Transfer control | Who takes over? |
| Shared conversation | Who can speak, and who sees the messages? |
| Shared state | What do they read or update together? |
| Wait | What must happen before work continues? |
| Combine or choose | How is the output assembled or selected? |
| Custom coordination | Where are the rules defined? |

Keep your six patterns as shortcuts that prefill these structures. Let builders add phases or switch to “Custom coordination”.

A graph does not magically capture arbitrary code. Where routing or state transformations are defined in code, retain the source reference and mark unexpanded behaviour rather than drawing a falsely complete graph.

***

## 4. Every tool kind: verdict and reuse requirements

Your current Tool tile is a useful starting point for external services, but it uses “tool” for the service, connection, capability and invocation at once.

Separate them:

```text
Service or capability
    connected through
Connection / adapter
    exposes
Operation
    used in
Tool call
```

For example:

```text
Supabase
    via its remote MCP server
    exposes apply_migration
    called with a particular migration in this run
```

An MCP server can also supply resources and prompts, which should not be mislabelled as action calls. [1521][1666][1667]

### Tool-kind coverage table

| Kind | Current verdict | Reuse details | Publication risk and automatic extraction |
|---|---|---|---|
| Built-in harness tools | Not covered | Canonical tool ID, harness version, availability, workspace scope and permission policy. | Arguments/results can contain code, paths and secrets. Extract IDs and observed calls from structured transcripts. [1] |
| Hosted provider tools | Not covered | Provider, API/tool type, model compatibility, configuration, execution host, stores/containers and charges. | Uploaded files, retrieval results and generated files can be sensitive. API requests establish configuration; responses establish calls. [9][1585] |
| MCP tools | Covered wrongly | Server publisher/version, endpoint or command, protocol/transport, authentication mechanism, operation ID/schema and allowed subset. | Config may contain tokens or executable commands. Resource and prompt capabilities must remain distinct. [1582][1584][1666] |
| Native connectors | Partly covered | Product integration, connected account category, scope, configuration and supported actions. | A connector’s existence does not establish that it was invoked. Import connection and invocation records separately. [10][11] |
| Custom function tools | Covered wrongly | Function/schema, implementation reference, dependencies, execution location and error behaviour. | Schemas do not reveal implementation side effects. Read code statically, but do not claim to have proved behaviour. [1587][1508] |
| Browser/computer use | Not covered | Browser/computer provider, local/cloud location, profile/state, allowed sites/actions, screenshots and intervention rules. | Cookies, signed-in accounts, screenshots and downloads can expose sensitive information. Model-proposed actions and actual execution are separate. [12][1581] |
| Code execution sandbox | Covered wrongly | Runtime/image, packages, mounts, network, filesystem rules, lifetime and produced files. | “Sandbox” is not a complete access description. Some tools/hooks can execute outside it. [1520][1585] |
| Retrieval/file search | Partly covered | Corpus version, included sources, indexing/chunking/embedding settings where available, filters, query and retrieved items. | Source text and document identifiers can be private. A store ID alone is insufficient for another person to recreate the knowledge. [9][1581] |
| Memory tools | Covered wrongly | Memory type, scope, initial snapshot, read/write access, retention, reset and sharing. | Memory can carry private facts and hidden instructions. Checkpoint state differs from cross-thread memory. [1642][1660] |
| Other agents as tools | Covered wrongly | Referenced definition/service, delegated input, context, timeout, return contract and child run. | A short tool result can hide substantial internal work. Preserve an opaque boundary if internals are unavailable. [1508][1516] |
| Human-interaction tools | Covered wrongly | Question/approval type, intended responder, proposed action, permitted responses, timeout and continuation. | Human responses can contain personal data. “Respond” can supply a synthetic tool result without performing the proposed tool action. [1686] |
| Skills | Covered wrongly | Package/source/version, instructions, dependencies, activation, bundled files and scripts. | Skills can contain executable code or dynamic shell substitution. Parse them as data without activating them. [1668][1578] |
| Plugins | Covered wrongly | Package/version, enabled scope and component inventory. | Installing one package can add agents, commands, hooks and MCP connections. Do not represent it as one callable operation. [1580] |
| Hooks | Partly covered as setup only | Event, matcher, handler, model/code reference, blocking behaviour, failure policy and observed execution. | Hooks can run code or agents without a normal user prompt. A hook is not necessarily model-selected. [1579] |
| Automation actions/workflows | Partly covered | Scenario/workflow version, operation, input mapping, credentials category, retries, execution ID and result retrieval. | Tool-call timeout need not mean the underlying automation stopped. Make documents this explicitly. [1595] |
| Direct model helpers | Covered wrongly | Model and task type, input/output schema, where called, decision thresholds and downstream effect. | A classifier/compressor is not automatically an agent. Jev explicitly leaves control flow in software. [1036][1202] |
| Manual transfer | Covered wrongly as a connection | Source artifact, destination, selected content, transformation and person who transferred it. | It is a human action, not a model calling a tool. Preserve artifact lineage. |

### Your nine “connection ways” mix independent axes

| Current option | What it actually describes |
|---|---|
| MCP local/remote | Protocol, transport and deployment location |
| Native integration | Product integration mechanism |
| Custom code | Implementation ownership |
| Browser extension | Packaging/client surface |
| API key | Authentication |
| Zapier/Make/n8n | An intermediary and execution platform |
| Plugin or skill | Two different kinds of package/configuration |
| CLI | Invocation interface |
| Manual copy and paste | Human transfer |

A CLI can call an API using a key, through a gateway, inside a container. A plugin can install a local MCP server. A local MCP process can operate a remote service. These are not exclusive choices. MCP itself distinguishes stdio from Streamable HTTP, while its HTTP authorisation model is a separate concern. [1583][1584][1580]

Use these independent fields instead:

| Axis | Suggested values |
|---|---|
| How it was invoked | Built-in, function, MCP operation, HTTP/API, SDK, CLI, browser/computer action, manual |
| Adapter/intermediary | Native integration, named plugin, custom code, n8n, Make, Zapier, gateway |
| Where it ran | Local process, local HTTP service, remote service, container, VM, managed runtime |
| How it authenticated | None, OAuth, API key, workload identity, existing browser login, other |
| Whose authority | Builder, named team/shared identity, service identity, end-user delegation, unknown |
| What it could reach | Files/paths, repositories, sites, databases, projects, accounts |
| What it could do | Read, create, update, delete, execute, send/publish, spend, delegate |
| Approval policy | Exact native mode/rules plus a plain explanation |

### Permissions need more than read versus write

Keep read/write as a readable summary, but not as the permission model.

Store separately:

- Capability scope.
- Credential/account scope.
- Approval policy.
- Isolation/enforcement.
- Tool-declared risk hints.
- Actual decision for this call.

MCP annotations include `readOnlyHint`, `destructiveHint`, `idempotentHint` and `openWorldHint`. The specification explicitly says these are hints, not guarantees, and must not be trusted blindly from untrusted servers. [1582]

OAuth scopes describe granted authority, not whether a particular action needed a human’s approval. Harness modes describe another layer. Claude Code’s `acceptEdits`, for example, is not a general “asks before risky actions” contract; it automatically accepts particular edits/filesystem commands. [1584][1519]

### Where access belongs

Use four levels, with the original native configuration retained:

1. Session: connections and general policy available in that session.
2. Agent definition/run: capabilities selected for that participant.
3. Task: restrictions or additions for a specific piece of work.
4. Tool call: the resolved operation, target, identity and approval outcome.

CrewAI supports task-specific tools. Deep Agents supports per-subagent tool and approval overrides. These are real reasons not to put all access solely on the session. [1681][1515]

Do not implement one universal inheritance algorithm and claim it matches every harness. For example, Deep Agents documents fields that replace inherited tools or permissions, while Claude Code adds or filters capabilities according to its own rules. [1515][1]

***

## 5. Built-in tool names and sets

Yes, shared builds should record built-in tools when they matter to understanding or reusing the work. They should not require a separate top-level tile for every file read.

### Claude Code

The current tool reference includes these groups:

| Group | Current canonical names |
|---|---|
| Files and code | `Read`, `Write`, `Edit`, `NotebookEdit`, `LSP`, `Glob`, `Grep` |
| Command execution | `Bash`, `PowerShell`, `Monitor`, `REPL` |
| Delegation and coordination | `Agent`, `Workflow`, `SendMessage`, `ListAgents`, `SubagentHandback` |
| Questions and planning | `AskUserQuestion`, `EnterPlanMode`, `ExitPlanMode` |
| Task tracking | `TaskCreate`, `TaskGet`, `TaskList`, `TaskUpdate`, `TodoWrite` |
| Background control | `TaskStop` |
| Scheduling | `CronCreate`, `CronDelete`, `CronList`, `ScheduleWakeup`, `RemoteTrigger` |
| Worktrees | `EnterWorktree`, `ExitWorktree` |
| Web | `WebFetch`, `WebSearch` |
| MCP discovery/resources | `ToolSearch`, `WaitForMcpServers`, `ListMcpResourcesTool`, `ReadMcpResourceTool` |
| Skills/plugins | `Skill`, `ListSkills`, `SearchSkills`, `SuggestSkills`, `propose_skills`, `ListPlugins`, `SearchPlugins`, `SuggestPluginInstall` |
| Artifacts and delivery | `Artifact`, `SendUserFile`, `PushNotification`, `ShareOnboardingGuide` |
| Other lifecycle/reporting | `ReportFindings`, `SendFeedback`, `EndConversation` |

This is a documentation inventory, not a claim every session receives every tool. The reference explicitly makes availability dependent on platform, provider, settings, model and version. It also says `TaskOutput` was removed in v2.1.277, with background output read through `Read` instead.[1]

Important consequences:

- Preserve original tool names in historical imports.
- Store a normalised category separately.
- A call to `Agent` may launch a subagent, a teammate or a fork depending on configuration.
- Do not infer the result from the tool name alone. [1512][1]

### OpenAI provider tools

The current tool guide covers custom functions, web search, remote MCP, skills, shell, computer use, video understanding, image generation, file search, tool search and Programmatic Tool Calling. Separate guides document `code_interpreter` and `apply_patch`. [1585][1586][9]

Do not label all of these “OpenAI hosted tools”:

- Code Interpreter runs Python in a provider container.
- `apply_patch` proposes structured operations that the integration applies.
- Shell can use hosted containers or a local runtime.
- Computer-use execution also requires a runtime/harness. [1585][1586][9]

Record the API tool type and where execution actually happened.

### Gemini provider tools

The current Gemini guide lists:

- Google Search.
- Google Maps.
- Code Execution.
- URL Context.
- Computer Use.
- File Search.
- Tool Retrieval, in preview. [1581]

Its guide distinguishes managed built-in execution from client-executed Computer Use. Custom function calls likewise provide a requested function and arguments for the application to execute. [1581][1587]

### Display recommendation

For a normal prompt step, show:

> Used tools: Read files, Shell, Web search, 2 delegated agents

Expand to exact calls only when requested. Retain canonical IDs, arguments, results and provenance in the underlying record.

***

## 6. Recommended underlying structure

This is a proposed OpenBuilds data model, not a requirement imposed by any one framework.

```text
Build
├─ Parts
│  └─ Sessions
│     └─ Numbered narrative steps
│        ├─ Input and attached items
│        ├─ Activity / run references
│        └─ Outputs
│
├─ Reusable items
│  ├─ Agent definition versions
│  ├─ Team / workflow definition versions
│  ├─ Tools, connections and packages
│  └─ Files, datasets and state snapshots
│
└─ Runtime and deployment resources
   ├─ Execution environments
   ├─ Hosted results
   ├─ Knowledge and memory services
   └─ Channels, monitoring and other services
```

Runs form a separate linked structure:

```text
Run
├─ Referenced definition version
├─ Initiating step / event
├─ Session or external context
├─ Configuration snapshot and overrides
├─ Inputs and context references
├─ Child runs and tool calls
├─ Messages, handoffs, waits and approvals
├─ Outputs and changed artifacts
└─ Outcome, timing and usage
```

This separation is consistent with the distinction made by tracing systems between reusable agent identity and individual nested operations. It also accommodates multiple runs within one conversation, which Pydantic AI explicitly supports. [1510][1575][1661]

### Do not require the builder to understand this schema

The visible entry point can remain simple:

> What are you recording?

- An agent or team I used.
- An agent or team I made.
- A change to an existing agent or team.
- A background run or scheduled task.
- An agent’s work inside another step.

The answer determines placement and which questions appear.

***

## 7. Agent definition: required and optional parts

### Recommended sections

| Section | Details | How entered | Missing-information states |
|---|---|---|---|
| Identity | Name, purpose, source-native type, definition/version ID | Builder; file import; linked prior output | Name required. Other unknown/source fields use states. |
| Source and instructions | Config/code/package reference, authored instructions, dependencies, instruction assembly | Imported where possible; builder adds explanation | All four states. In particular, instructions can be Not shared. |
| How it works | Harness surface, optional framework/runtime, model selection, output contract | File/config; session defaults; builder | All four states. |
| Capabilities | Tool-operation references, skills, hooks, knowledge, memory | Config/import; linked resources; builder | All four states. Distinguish empty from unrecorded. |
| Controls | Approval rules, filesystem/network scope, account category, limits, allowed delegation | Config/import; builder | All four states. No unsafe silent defaults. |
| Reuse | Installation/setup, key names, supported inputs, example invocation, compatibility notes | Builder plus imported package metadata | All four states. Compatibility remains builder-reported. |

### Model fields

Remove the four-row limit. Separate:

- Configured/default model.
- Model selector/router and its rule.
- Model role within the execution.
- Actual observed model for each model call.
- Serving provider/endpoint and service tier.
- Model/effort changes over time.
- Fallbacks and attempts.

Several models do not necessarily mean several agents. Antigravity documents one conversation with a planner and executor model, while other workflows launch separate agent conversations. [1664]

Conversely, many agents can use one model. Manus Wide Research documents one independent context per item, potentially across hundreds of workers. [1593]

### Replace “Helpers”

Use “Supporting model calls”.

Possible roles:

- Summarises context.
- Compresses context.
- Extracts fields.
- Classifies or chooses a route.
- Checks an action.
- Embeds or ranks material.
- Other.

These are operations, not automatically agents. TypeSafe explicitly describes Jev as structured decisions inside software that retains control. [1036]

***

## 8. Agent run: what happened this time

An Agent run should reference a definition rather than copy it.

### Minimum run record

| Detail | Required to post? | Source |
|---|---|---|
| Agent identity or short description | Yes | Definition reference or builder |
| What started this run | Yes, allowing Unknown | Prompt, event, schedule, parent delegation, script or manual action |
| Task input and attachments | Record or explicitly withhold | Transcript, source step, builder |
| Session/external context | Record or explicitly Unknown | Harness export/API/trace |
| Effective configuration changes | Only if present or known | Runtime metadata; builder |
| What it did | At least a short summary | Transcript/trace or builder account |
| Outputs and changed artifacts | Record or state unavailable | Files, tool results, links, builder |
| Outcome | Yes | Completed, partial, failed, cancelled, paused, still running or Unknown |
| Run evidence | Optional | Trace, structured transcript, selected excerpt, screenshots, builder description |
| Timing and usage | Optional | Run metadata or builder estimate |

A partial run must not become “completed” simply because it returned text. Claude’s SDK, for example, documents partial outputs at a turn limit and budget-related termination. [1590]

### The minimum useful transcript

A reader needs:

1. The initiating task.
2. Which participant acted.
3. Significant delegation and handoff events.
4. Significant tool operations and outcomes.
5. The information passed between participants.
6. Approvals or corrections that changed the outcome.
7. Outputs and the final run status.

This is a product recommendation, not a demand for hidden chain-of-thought. Capture visible messages, published decision summaries and execution events. Do not imply that a “reasoning” panel exposes every internal computation.

### Trace fields worth preserving

Use stable IDs, not display numbers, for:

```text
run_id
definition_version_id
parent_run_id
initiating_step_id
session_id
external_thread_id
trace_id / span_id / parent_span_id
tool_call_id
handoff_source / handoff_target
input and output references
started_at / ended_at
status / raw_source_status
model request and resolved identity
usage and cost scope
```

Also preserve cross-links such as:

- Depends on.
- Returned to.
- Resumed from.
- Retried from.
- Continued as.
- Produced artifact.
- Used artifact.

A parent-child tree is insufficient for all dependencies and cross-agent messages. Keep the tree for ownership/delegation, with additional edges for data and coordination.

***

## 9. Team and workflow definitions

### Do not make a lead mandatory

Record these separately:

- Entry point: where input first arrives.
- Controller: person, code, model or external system deciding what happens next.
- Lead: an optional named agent with coordination responsibility.
- Output owner: the participant or rule producing the final output.

A fixed sequence has an order, but not necessarily a lead. Group chat can use a selection function rather than a lead participant. Handoff systems can make local routing decisions without a central orchestrator. [1555][1556][1570]

### Do teams require at least two agents?

Use a precise distinction:

- “Multi-agent” should mean at least two participating agent instances in the described system.
- It does not require two different models or two different reusable definitions.
- A run of a dynamically defined team may launch zero or one worker before stopping.
- A workflow containing one agent and several ordinary functions is not automatically multi-agent.
- A manager implemented in code is not another agent just because it coordinates agents.

CrewAI itself shows a crew configuration with one agent, so do not equate every source-native “crew” with your “multi-agent” count. [1684]

### Recommended team/workflow sections

| Section | Details | Entry method |
|---|---|---|
| Purpose and source | Name, intended output, native framework term, source/config version | Builder/import |
| Participants | Agent/team references, roles, fixed versus dynamic membership, worker templates | Import/linked definitions |
| Coordination | Entry point, controller, allowed delegation/handoffs, phases | Source plus Map |
| Information sharing | Task briefs, shared/full/filtered history, files, state stores, messages | Source plus Map |
| Completion | Stop rule, combine/select method, acceptance, partial results | Builder/source |
| Execution controls | Concurrency, recursion, budget/time, retries, cancellation and waits | Source/config |
| Reuse | Dependencies, setup and example invocation | Builder/import |

### Separate four different counts

Do not ask “How many at once?” as a proxy for team size.

Store:

1. Number of reusable participant definitions.
2. Number of agent instances created in this run.
3. Maximum allowed concurrent runs.
4. Peak observed concurrent runs.

Support “Chosen during the run” and “Not recorded”.

Your proposed upper bound of twenty would exclude Manus’s documented Wide Research behaviour and would conflate a UI entry limit with an execution limit. [1593]

### Completion is not necessarily merging code

Replace “What happens when it finishes?” choices with:

> How is the output put together?

- One participant produces the final output.
- Outputs are combined by code.
- A person combines or chooses them.
- Outputs are voted on or scored.
- Outputs remain separate.
- Another workflow continues the work.
- Other or not recorded.

Keep Git merging as a specialised file-integration detail, not the universal meaning of combining results.

***

## 10. Placement inside sessions, parts and steps

Your existing definition of a step as one instruction sent to a harness works for conversational prompts. It does not cover every event-driven run.

I would broaden it slightly:

> A step records one action that moved the build forward, together with its inputs, work and outputs.

A typed prompt is one kind of action. A scheduled invocation, external event, approved continuation or manually started run is another.

### Placement rules

| Situation | Recommended placement |
|---|---|
| A prompt causes a Claude Code subagent to investigate files | Keep one parent step. Put the delegation and child run inside its activity. It is not “Built in this session”. Claude documents these as subagents within one session. [2] |
| Claude Code starts agent-team teammates | Keep the initiating team run under its step. Link each teammate’s separate session. Do not flatten their full transcripts into one invented conversation. [1512] |
| A team uses Claude Code and Codex | Each real conversation keeps its harness/session identity. A team-run overlay links the runs and handoffs across those sessions. |
| An agent definition is written in Session 2 and used in Session 5 | The definition is an output of the creation step. “Built in Session 2” is a provenance link. Session 5 records a new run referencing that version. |
| An existing definition is edited | Record the change at its step and create a new definition version. Earlier runs retain their original reference. |
| A scheduled agent runs after publication | Record the schedule/deployment as configured at publication. Add later runs only as dated updates. Do not imply the build page is a live monitor. |
| A background agent opens a PR and the builder later merges it | Agent run produces the PR artifact. Human review/merge is a later action, linked to that PR and commit. |
| Nested teams | Reference team/workflow definitions recursively. Show expandable groups, with an explicit recursion limit only when the source has one. |
| One agent is reused across parts | One versioned definition, referenced from multiple runs. Do not duplicate its configuration. |
| A remote agent exposes no internal transcript | Show the remote call, task status and returned artifacts. Mark internal work Unknown or Not shared. A2A does not require disclosure of implementation internals. [1516] |
| One ongoing agent conversation launches scheduled/background tasks | Preserve the ongoing session and attach distinct run IDs. Do not equate thread lifetime with task lifetime. Gemini and Perplexity document precisely this distinction. [1615][13] |

### Keep numbering as navigation, not execution truth

Display numbers such as `3.1` and `3.1.2` are fine for reading order.

Do not use them as:

- Stable database identifiers.
- Proof of chronological completion.
- A limit on nesting.
- The identity of a reusable agent.
- The identity of an agent instance across several steps.

Parallel activities need start/end times and dependency edges. Their display order is a reading order, not a claim that one happened before another.

### “Built in this session”

Keep it as an automatically assembled output index.

Each item should link back to its creation or modification step:

> Ticket router  
> Definition v2, made in Step 4

Do not relocate the only copy of an output below the session and lose the action that produced it.

### Deployment tiles

Separate the resource from its timeline:

```text
Resource: Supplier research service
    created by Step 7
    configured by Step 9
    invoked by Step 12
    stopped by Step 16
```

“Memory”, “Voice”, “Monitoring” and “Billing” are resource roles, not necessarily deployments. A local memory directory is not a hosted service; a voice model is not necessarily a channel.

***

## 11. Session defaults and overrides

Your inheritance idea is good for authoring convenience, but the display must distinguish configured defaults from observed execution.

### Safe to use as session defaults

- Harness surface and version.
- Main model selection.
- Default effort.
- Initial workspace.
- Connections and installed packages.
- Approval policy.
- Execution environment.
- Repository and initial revision.
- Session-level goal.

### Do not simply inherit as factual run values

- Run timestamp.
- Measured run cost.
- Actual model chosen by a router.
- Actual account used by a particular connection.
- Current repository revision after edits.
- Current memory contents.
- Effective subagent instructions.
- Actual permissions after native overrides.

For example, Codex assembles instructions from global and directory-scoped files. Cursor rules can activate based on glob matches or the agent’s relevance decision. The presence of a file in setup is not proof its contents were included in every request. [1588][14]

Use three displays:

- “Default from Session 2”.
- “Changed for this run”.
- “Observed in this run”.

If a value was only configured, do not label it observed.

### Four missing-information states

Retain all four:

| State | Meaning |
|---|---|
| Not recorded | The builder has not supplied this fact. |
| Unknown | The builder/source cannot establish it. |
| Not applicable | This concept does not apply here. |
| Not shared | The detail is intentionally withheld. |

Additionally distinguish:

- Empty list: explicitly no tools/memory/handoffs.
- Inherited: a reference to another recorded value.
- Dynamic: chosen during execution, with the rule known or unknown.
- Partial: only some content/events are included.

These are not replacements for the four states. They describe value resolution or completeness.

***

## 12. Approvals, stopping and isolation

### Your approval presets should not claim semantic equivalence

The phrase:

> Asks before risky actions · acceptEdits

is misleading. “Risky” is your interpretation, while `acceptEdits` has specific native behaviour. Current Claude modes also include `default`, `plan`, `auto`, `dontAsk` and `bypassPermissions`. `dontAsk` can deny calls rather than grant full autonomy. [1519]

Use:

> Native permission mode: acceptEdits  
> File edits can run without asking. Other rules still apply.

For unknown modes:

> Permission rules were configured. Details not shared.

### Model review is not human approval

Represent an approval/review record as:

```text
Proposed action
Reviewer or decision-maker
Policy/check used
Decision: approve / edit / reject / respond / escalate
Changed arguments, if any
What continued
What actually executed
```

OpenAI and Deep Agents distinguish various guardrails and tool approvals; Deep Agents explicitly supports editing arguments or supplying a response without executing the tool. [1508][1686]

Do not label every gate “Manual step”. A reviewer model produces an automated review event. A person’s approval is a human action. A runtime’s enforcement is a policy decision.

### Replace “Once” as a stopping rule

“Run once” describes scheduling frequency, not how the agent’s internal loop ends.

Ask separately:

1. When can a new run start?
2. What ends each run?
3. When does the schedule/listener end?

Possible run endings:

- Returns its output.
- A named condition is met.
- A person or caller stops it.
- A limit is reached.
- It fails.
- It pauses for input.
- Still running.

### Replace generic “rounds” with a typed limit

Use:

> Limit: 12 model turns

or:

> Limit: 3 review cycles

or:

> Limit: 50 tool calls

Other independent limits include elapsed time, tokens, spend, retries, nesting depth and concurrent workers.

“Rounds” has different meanings in a group chat, an evaluator loop and a model/tool loop. Microsoft’s Magentic orchestration, for example, separates coordination rounds, stalls and plan resets. [1568]

### Sandbox is not one choice

Replace the single enum with:

- Where it ran.
- What isolation was used.
- What that isolation covered.
- Files it could read.
- Files it could change.
- Network access.
- Whether work could escape or be approved outside the boundary.

Claude Code documents that built-in file tools, command hooks and local MCP servers are not all constrained by its Bash sandbox. “Container” or “vendor cloud” alone cannot describe this. [1520]

A Git worktree is a separate working copy, not a security sandbox.

***

## 13. What the real harnesses expose

The following tables are the field-by-field implementation audit. “Capture” means what a builder should preserve for reuse, not a requirement to publish proprietary material.

### Coding harnesses and SDKs

| Product/surface | Configuration and supported structure | What is exposed after work | What OpenBuilds should capture |
|---|---|---|---|
| Claude Code | Markdown/YAML subagents in `.claude/agents/` or user scope; JSON session definitions; skills; settings/hooks; plugin packages. Subagents, forks, dynamic workflows and experimental teams have different semantics. [2][1512][1578][1580] | Delegation rows, child transcripts, team messages, files and structured session records. Availability differs by mode/version. [1][15] | Exact definition source/scope, effective model, task brief, context mode, tools, permissions and child-run links. |
| Claude Agent SDK | `agents`/`AgentDefinition`, query options, hooks, permissions, sessions and MCP. It supports depth, concurrency and query spend limits. [1589][1590] | Streamed messages, subagent metadata/results and query cost. Subagent spend is included in query cost. [1590] | SDK/runtime versions, options, loaded settings, session IDs, nested lineage and whether cost is inclusive. |
| Codex CLI/local harness | `config.toml`, custom-agent TOML under `.codex/agents/`, global agents and directory-scoped `AGENTS.md`. Different models/effort can be selected for children. [1591][1588] | Agent threads, results, local artifacts and App Server events. [1591][16] | Custom-agent files plus global config and the actual instruction chain. `AGENTS.md` alone is not an agent definition. |
| Codex IDE | Uses the local Codex harness/configuration surface, with IDE context layered around it. [17][18] | IDE conversation and underlying harness state; do not assume the rendered view contains every event. | Local configuration plus IDE attachments/context and session/run IDs. |
| Codex cloud tasks | Managed remote coding work, distinct from local execution policy and filesystem. [19] | Task results, repository changes and cloud review artifacts. [20] | Cloud environment, repository revision, setup, network policy and actual task/model metadata. |
| OpenAI Agents SDK | Code-defined `Agent`, `Runner`, tools, handoffs, guardrails, session/history and hooks. Instructions can be dynamic functions. [1508][1509] | Run items and hierarchical traces of agent/model/tool/handoff/guardrail operations. [1510] | Source/config, callback references, run input, history filtering, exact tools, guardrail scope and trace IDs. |
| Cursor editor/CLI/cloud | `.cursor/agents/*.md` with YAML; `.cursor/rules/*.mdc`; `AGENTS.md`; inline SDK agent definitions. Home-folder definitions do not load everywhere cloud/project files do. [21][14][22] | Child agent work and cloud activity; enterprise content/tool export can be redacted/truncated. [23] | Surface/version, committed definitions, active rules, model parameters, workspace and child records. |
| Copilot IDE/CLI custom agents | Markdown/YAML profiles with model, tool and target fields. Some properties such as `mcp-servers` are not used in IDE custom agents. [1592] | Sessions/tool activity; VS Code telemetry propagates parent trace context to subagents. [1550] | Exact client/target, profile, loaded tools, scope and request/resolved model. |
| Copilot cloud/coding agent | Issue/PR/task initiation, custom agents, repository MCP and remote execution. [24][25] | Session log, code changes, tests and PR. [26][27] | Issue/task snapshot, selected agent/model, environment, tool policy and resulting PR/commit. |
| Devin Local/Desktop | Markdown subagent profiles under `agents/<name>.md` or `agents/<name>/AGENT.md`; separate conversation chains, worktrees, sandboxing and permissions. [5] | Subagent work and sanitised share transcripts; CLI can export ATIF. [5][28] | Profile, native settings, parent-child chain, worktree/commit, exported trace and redaction state. |
| Antigravity | `.agents/agents/*.md` or global definitions, YAML settings, transient definitions, subagents, scripted workflows, swarm and teamwork. [1665][1664] | Individual worker conversations, phases, structured results, shared-board communication and artifacts. [1663][1664] | Exact orchestration command/script, model changes, briefing, workspace mode, board/task links and review gates. |

Do not generalise current nesting limits between products. Claude’s SDK and Antigravity expose different controls, while Make currently documents only one level of agent nesting. [1590][1665][1622]

### App builders

| Harness | What is established | What to record without inventing internals |
|---|---|---|
| Lovable | Temporary read-only subagents investigate with fresh context, can run in parallel and report to the main agent. They do not edit the project; the main agent does. Their activity rows expose inspected files, searches, tools and findings. [29] | Parent prompt, visible task briefs/activity, findings, model if disclosed, and which main-agent action changed files. Do not attribute edits to research workers. |
| Replit | Modes, models and effort are separately controlled. Chats can delegate work, and model availability controls are not spend caps. [1683][1290] | Mode/model/effort, delegated task ID, project snapshot, visible activity and publication. Arbitrary internal-team configuration remains unverified. |
| Bolt | Prompts can be queued in order; each queued prompt retains its chosen agent. Files and selected UI elements can accompany prompts. [1314] | Per-prompt agent selection, attached context, queue order and version changes. Do not invent a reusable team definition from the builder’s hidden execution. |
| v0 | API chats/messages, streamed generation, generated files and isolated preview are exposed. [1301] | Request, selected settings where exposed, persisted message IDs, generated files and preview/deployment. Internal delegation is Unknown unless actually disclosed. |
| Base44 | Modes, Auto/manual model selection, effort, approvals, locked files, rules and version diffs are exposed. “Compare models” builds the same prompt with two models and lets the user choose. Discuss uses its own model. [1011] | Per-message mode/model, comparison branches, chosen version, credit usage and file differences. Do not treat all calls as using the selected building model. |

Base44’s comparison is an especially useful counterexample: two model-produced branches plus human selection are not automatically a reusable “multi-agent team”. [1011]

### Agent products and automation

| Product | Configuration and execution model | What a builder should preserve |
|---|---|---|
| Manus | Wide Research decomposes items and launches independent parallel workers, then synthesises results. Tool access uses configured connectors or API credentials. [1593][11] | Input collection, decomposition, worker/template distinction, available tools and returned per-item results. |
| OpenClaw | JSON configuration routes channel/account events through bindings to isolated agents with separate workspaces/state/session stores. Shared plugin storage is not automatically isolated per agent. [1596] | Bindings, channel/account categories, workspace instruction files, model/fallbacks, memory scope and actual agent/session IDs. |
| Hermes Agent | Named agents have models, memory, skills, routines and chats; isolated subagents and group interactions are documented. [30] | Agent configuration/package, evolving skill/memory versions, delegate inputs, routines and exported trajectory when available. |
| ChatGPT | Current work and scheduled tasks can run once, recur or monitor changes. Copied tasks need the recipient’s own model, product and connected-account access. [6][1607] | Instructions, selected surface/mode/model, schedule, connections, approvals and individual run outputs. Internal worker definitions may remain Unknown. |
| Gemini | Ongoing agent chat, task threads and schedules are distinct. Some tasks started in the ongoing agent thread appear in Activity View rather than as separate sidebar threads. [1612][1615] | Ongoing conversation identity, task/run identity, schedule, device/runtime requirements and visible steps. |
| Perplexity Computer | A thread can contain follow-ups, subagent waits and scheduled work. Model/mode can change on follow-up; MCP task state is separately trackable. [13] | Thread, call/task ID, chosen model/effort, pending questions and work initiated by schedules versus the current request. |
| n8n | AI Agent Tool nodes support agents-as-tools and multiple layers. Current first-class agents also support published subagents and schedules. [1669][1671] | Workflow/agent version, input mappings, model and tool subnodes, memory, concurrency and execution data. |
| Zapier | Standalone Agents are migrating into agentic AI by Zapier steps. Current history can expose tools, data, model tier and task consumption. [1598][1605] | Both pre/post-migration configuration when relevant, knowledge-source support, connections and the actual run log. |
| Make | Agents run as scenario modules, with modules/scenarios/MCP/other agents as tools. Execution metadata includes chronological steps and token usage; nesting is limited. [1622][1623] | Blueprint, agent configuration, connection requirements, thread mapping, execution steps and timeout/result retrieval. |

***

## 14. Frameworks: what is configuration, and what must remain source-linked

| Framework/runtime | Supported structure and source format | Copy/import implications |
|---|---|---|
| LangGraph | Python/JS graphs with nodes, conditional edges, dynamic `Send`, subgraphs, reducers, checkpointers and stores. [1640][1642] | A static parser cannot prove the graph produced by arbitrary code. Accept exported graph metadata plus source and run traces. |
| LangGraph supervisor/swarm patterns | Supervisor-style tools and swarm handoffs are distinct; the swarm package retains the active agent through checkpointed state. [1513][1641] | Record state propagation and active-agent rules, not just “handoff”. |
| Deep Agents | Harness SDK with filesystem/context, optional planning, isolated/forked subagents and asynchronous delegation. Subagent fields have specific inheritance/replacement rules. [3][1515] | Record version, middleware/profile, subagent mode and dependencies. A generic generated call is not a faithful reconstruction. |
| CrewAI | Agents, tasks and sequential/hierarchical processes; hierarchical requires a manager model or manager agent. Classic YAML remains supported alongside code/current specifications. [1558][1684] | Import agent/task configuration and process together. A task’s context/tools/guardrails matter as much as its prose. |
| CrewAI Flows | Event/listener/router logic, persisted state and human feedback can surround agents or crews. [1559] | A crew is not the whole application. Preserve flow code, state schema and continuation behaviour. |
| Microsoft AutoGen | Legacy AgentChat includes selector, round-robin and swarm patterns; repository now archived. [1555][1556][1637] | Support historical imports with exact versions. Do not generate “current AutoGen” code without explaining archival status. |
| AG2 | Separate project with `GroupChat`, `GroupChatManager` and constrained speaker-selection rules. [1563][1638] | Do not merge its package/version identity with Microsoft AutoGen. Capture manager configuration and carry-over/history rules. |
| Microsoft Agent Framework | Sequential, concurrent, handoff, group-chat and Magentic builders; custom workflows add state, requests and gates. [1565][1571] | Import exact builder/configuration and limits. “Sequential” alone does not imply free-form human feedback between stages. |
| Semantic Kernel | Its documented orchestration APIs cover concurrent, sequential, handoff, group chat and Magentic, with experimental status on that documentation surface. [1574] | Preserve original package/API names and versions. Do not silently rewrite an SK example as Agent Framework. |
| Google ADK | Code or YAML Agent Config; `SequentialAgent`, `ParallelAgent`, `LoopAgent`, transfer and `AgentTool`; shared session state and artifacts. [1557][1662] | Capture state keys, `output_key`, transfer scope and `max_iterations`/escalation. Shared state does not mean shared full context. |
| Pydantic AI | Code or YAML/JSON Agent Specs; tool delegation, programmatic handoff, typed graphs and separate durability options. [1553][1661] | Dynamic callbacks remain source references. Preserve message history and dependencies, not just instructions/model. |
| Mastra | TypeScript agents/workflows; stored/browser-authored agents also exist. Results include tool calls/results, steps and usage. [1554] | Capture source or stored configuration, memory adapter, dynamic configuration and workflow links. |
| smolagents | `CodeAgent`/`ToolCallingAgent`, with managed agents passed through `managed_agents`. [1639] | Preserve the Python definitions, tool implementations, model adapter and code-execution/import restrictions. |
| Letta | Stateful agent identity can span many conversations/machines, with MemFS, shared memory, skills, schedules and background reflection. [1660] | A conversation export does not equal the complete agent state. Reference the memory version and operating environment. |
| LlamaIndex | `AgentWorkflow` handoffs, orchestrator agents using specialists as tools, and custom orchestration. [1564] | Capture root agent, allowed handoffs, state and tool-return semantics. |
| Temporal | Durable workflows resume after failure or long waits; activities and workflow state are separate execution concepts. [1560] | Record workflow/version, activity boundaries, retries, checkpoints/history references and external side-effect safeguards. |
| Inngest | Durable steps save results, wait for time/events and retry independently. Steps do not make an external action exactly-once. [1561] | Preserve stable step IDs, event schemas, retry policy and idempotency keys where used. |

A durable runtime is an orthogonal property, not another team pattern. Pydantic AI’s durability documentation explicitly distinguishes persisted agent state from an engine taking over scheduling/replay. [1562]

***

## 15. What can be read automatically, and how reliably

Use confidence about extraction, not confidence about the agent’s truthfulness.

### Recommended import labels

- Read from source.
- Read from transcript.
- Builder supplied.
- Inferred, needs review.
- Not available from this source.

Never label something “Read from code” if it was guessed from a function name or generated summary.

### Import matrix

| Source | Reliably readable without execution | What remains uncertain |
|---|---|---|
| `.claude/agents/*.md` | Literal frontmatter, prompt body, tool/model fields, referenced skills, hooks and MCP definitions. [2] | Which scope won, runtime overrides, actual loaded tools, dynamic instructions and whether it was invoked. |
| Claude settings/plugins | Literal rules, enabled packages, MCP commands/URLs and hook handlers. [1519][1580] | Enterprise policy, runtime feature availability, environment expansion and code effects. |
| Claude transcript/SDK stream | Observed call IDs, messages, child identifiers and reported outcome/usage where present. [15][1590] | Missing/redacted child work and unpublished provider internals. |
| Codex custom-agent TOML | Literal profile model, instructions and tools/configuration. [1591] | Resolved aliases, actual instruction assembly and runtime policy. |
| `AGENTS.md`/`CLAUDE.md` | File content, path, revision and references. [1588][2] | Whether every relevant portion reached a particular participant/request. |
| Cursor agents/rules | YAML/MDC fields, prompts, model options and activation rules. [21][14] | Runtime intelligent-rule selection and admin substitutions. |
| Copilot profiles | Literal YAML/Markdown, target and tool/model configuration. [1592] | Surface-specific ignored fields and inherited repository policy. |
| CrewAI YAML/specification | Roles/goals/tasks, expected outputs, assigned agents, context and explicit settings. [1681][1684] | Python callbacks, factories, dynamic task creation and effective environment. |
| LangGraph code | Literal declarations and source references; optional exported graph. [1640] | Arbitrary computed graph structure and actual paths. Do not execute code to discover them. |
| ADK YAML | Agent types, model/instructions, subagent files, declared tools and state-related configuration. [1662] | Referenced Python function behaviour and runtime context. |
| Pydantic AI YAML/JSON | Declared model, instructions and capabilities. [1661] | Resolved dynamic functions/capabilities and application dependencies. |
| n8n JSON | Nodes, node versions, connections, mappings, expressions, configured models and credential references. [1278] | Expression results and actual model/tool paths without execution data. |
| Make blueprint | Modules, settings and mapped values. Connections still need to be created by the importing user. [1658] | Account state, credentials and actual execution results. |
| MCP configuration | Server command/arguments or URL, authentication mechanism/key names, declared filters. [1583][1584] | Actual server tool inventory/version and effective authorisation. |
| MCP discovery snapshot | Advertised operations/resources/prompts and schemas at capture time. [1521][1666][1667] | Whether hints faithfully describe behaviour or that inventory still exists later. |
| A2A Agent Card | Advertised identity, version, capabilities, skills and security requirements. [1685] | Internal agent definitions and task execution. |
| Structured trace | Observed spans/events, timestamps, identifiers, model metadata and content if captured. [1510][1577] | Whether capture was complete, scrubbed, sampled or truncated. |
| Screenshots/rendered shares | Visible labels/content only | Hidden tool calls, full prompts, schema, complete context and precise model identity. |

### Importing must not activate anything

Your “read literal values only” rule is correct and should apply beyond helpers.

Do not:

- Run configuration commands.
- Import Python/JS modules.
- Render skill shell substitutions.
- Start MCP servers.
- Execute hooks.
- Resolve arbitrary remote URLs automatically.
- Treat template expressions as code to evaluate.

Skills and hooks can contain executable behaviour, and MCP configuration can start processes. Those are not inert just because they arrived in a “configuration” file. [1578][1579][1583]

For source formats that cannot be fully read statically, show the preserved source and an incomplete extraction, not a confident reconstruction.

***

## 16. How observability should inform OpenBuilds

Observability tools provide a useful separation of views, but OpenBuilds should not become a production monitoring console.

| System | Relevant model |
|---|---|
| LangSmith | Runs are operations; traces contain nested runs; threads group traces; trajectories flatten messages for reading. [1575] |
| Langfuse | Nested observations sit in traces; sessions group related traces. [1576] |
| OpenAI traces | Agent, generation, function, guardrail and handoff spans have timing and parent relationships. [1510] |
| Phoenix | Parent/span/trace IDs form an execution tree; LLM and retrieval spans have different detail views. [1577] |
| OpenTelemetry GenAI | Separate create-agent, invoke-agent, planning and execute-tool concepts. Current GenAI conventions remain Development and have moved repositories. [1544][1545] |

### Recommended OpenBuilds views

Within a step, offer:

- Summary: what happened.
- Messages: readable conversation.
- Activity: tools, child agents, waits and approvals.
- Files: inputs, outputs and changes.
- Setup: definition and effective configuration.
- Source: original imported material and capture limitations.

The Map should have separate modes:

1. Structure: configured participants and possible routes.
2. This run: observed work, timing and selected routes.

Do not put configured possibilities and observed actions on one undifferentiated canvas.

A configured tool that was never called should not look executed. An edge not visible in an incomplete trace should not be labelled “did not happen”.

### Cost

Store:

- Measured versus estimated.
- Currency or vendor credits.
- Included operations.
- Inclusive versus exclusive child cost.
- Pricing/capture date.
- Any unknown portions.

Do not add a parent total to child totals when the parent already includes them. Claude’s SDK explicitly includes subagent requests in the query’s cost. [1590]

***

## 17. List, Map and editor design

### What comparable editors actually establish

| Editor | Relevant documented behaviour | Lesson for OpenBuilds |
|---|---|---|
| n8n | Workflow nodes, trigger nodes, per-node settings and execution behaviour. [1636] | Show control flow and operational settings separately from node descriptions. |
| Make | Canvas-based agents expose execution details separately from configuration. Blueprints are reusable recipes, not transferred account connections. [1626][1658] | Separate the shared recipe from a particular run and account setup. |
| LangSmith Studio | Graph and chat modes, thread/state inspection and time travel. [1631] | The same work needs both conversational and structural views. |
| Flowise Agentflow V2 | Explicit control edges plus separately referenced outputs/shared flow state. [1632] | Data flow is not identical to the next-step arrow. |
| Langflow | Typed components, ports, edges, Playground and tool-call inspection. [1633] | Make edge meaning visible and keep detailed activity expandable. |
| Crew Studio | Natural-language and visual editing share state; execution has timeline/log views; source ZIP export is one-way. [1634] | Assisted description can prefill structure, but round-trip fidelity must be stated. |
| Copilot Studio | Natural-language creation suggests instructions, triggers, knowledge, tools and agents for review. [1630] | “Describe it” is appropriate as assisted entry, not authoritative import. |
| OpenAI Agent Builder | Retired November 30. [1628] | Historical design reference only. |
| Google ADK Visual Builder | Graphical editing writes YAML agent configuration and Python tool files. [1635] | Preserve the actual generated artifacts, not just the visible canvas. |
| Google cloud platform | Current naming distinguishes Studio and agent runtime; exact current designer feature set was not fully audited here. [7] | Avoid using the older umbrella “Vertex AI Agent Builder” as a precise editor identity. |
| Dify | Serial/parallel composition and reusable agent nodes; current documentation distinguishes a classic model-with-tools node from a newer published-worker node. [1676][1629] | Definition reuse and run isolation need explicit representation. |

These documents demonstrate product patterns. They are not comparative usability evidence that one canvas or wizard is best for your users.

### Keep progressions for facts, not topology

A good Agent progression:

1. What are you recording?
2. Where did the agent come from?
3. What was it asked to do?
4. What could it use?
5. What access and approval rules applied?
6. What happened?
7. Review.

Only ask schedule, memory, limits and advanced configuration when relevant.

A good Team progression:

1. What work did they do?
2. Which participants or worker templates were involved?
3. What started the work?
4. Choose a starter layout or describe the coordination.
5. Review the Map and information passed.
6. What stopped the work and produced the output?
7. Review.

Do not send users through a complete Agent progression for every observed worker instance. Let them import or define a reusable worker once, then add task-specific differences.

### The Map must show more than containment

Minimum visual vocabulary:

- Participant/run nodes.
- Non-agent decision/code nodes.
- Trigger and wait nodes.
- Input/output artifacts.
- Shared-state stores.
- Human gates.
- Remote/opaque boundaries.
- Named edge types.

Suggested edge labels:

- Starts.
- Delegates to.
- Returns to.
- Hands over to.
- Sends message to.
- Reads.
- Writes.
- Uses output from.
- Waits for.
- Combines.
- Chooses.

For accessibility and non-canvas users, every connection must also be editable as a sentence in the List:

> Researcher sends its findings to Writer.

> Reviewer sends rejected work back to Writer.

> All worker outputs go to Combine results.

### Do not rely on every detail opening as label/value

A label/value layout works for setup. It is weak for:

- A conversation.
- A sequence of handoffs.
- File diffs.
- Conditional branches.
- Parallel work.
- Approval edits.
- State changes.

Use the appropriate presentation inside the window, while retaining a readable summary.

***

## 18. Two-line tiles

Use the title to identify the work. Use the second line for the most important execution fact.

Do not begin with “Agent · model” as if the model uniquely identifies the agent.

### Agent run

```text
Agent run · Review checkout changes
Claude Code · 2 delegated runs · Completed
```

### Agent definition

```text
Agent · Checkout reviewer
Definition v2 · Instructions and tools shared
```

### Fixed team run

```text
Team run · Research suppliers
3 agents · Parallel research and review
```

### Dynamic population

```text
Team run · Check 120 suppliers
1 worker template × 120 runs · 2 failed
```

### Opaque managed delegation

```text
Delegated work · Inspect notifications
Lovable · Read-only research · Completed
```

### Scheduled service definition

```text
Agent · Weekly stock report
Every Monday · Gmail and Sheets required
```

### A particular scheduled run

```text
Agent run · Weekly stock report
16 Dec, 08:00 · Waiting for approval
```

Counts should say what is counted. “Three agents” should not silently mean three model calls, three definitions or three currently visible cards.

Avoid “2 prompts · 1 helper” as the principal summary. It says little about what happened and can conceal a large delegated execution.

***

## 19. The smallest reusable agent and team records

### Smallest agent record that is genuinely useful to copy

For an agent definition:

1. Name and purpose.
2. Exact source artifact/version, or complete shared instructions/configuration.
3. Harness/runtime and applicable version.
4. Model selection and necessary capabilities.
5. Required tools/data and setup instructions.
6. Access/approval requirements.
7. One example input and expected form of output.

For its use in a build, add:

8. The actual task input, or an explicitly sanitised substitute.
9. The output/outcome.
10. A link to the definition version used.

This is my proposed minimum, not a claim that these fields guarantee reproduction.

If source or essential instructions are Not shared, the record can still be valuable. Label it:

> Example of use. Not enough detail to recreate the agent.

Do not block publication merely because it is not fully reusable. Your product is shared work, not a certification service.

### Smallest team record

1. Purpose.
2. Participant definitions or dynamic worker templates.
3. Entry point and who chooses subsequent work.
4. What is passed between participants.
5. Sequence/parallel/handoff structure.
6. Stopping and combine/select rules.
7. Shared state and required setup.
8. An example run with input and output.

No mandatory lead, shared folder, Git merge or second model.

### Copy actions

Offer distinct actions:

- Copy instructions.
- Copy configuration.
- Copy task input.
- Copy shared files.
- Copy setup checklist.
- Copy a starting-point description.

Keep “Copy the builder’s code” only for the actual referenced code.

For generated starting points, say:

> Generated from the recorded details. Not the builder’s original code.

Do not emit a plausible `create_deep_agent(...)` call that omits required middleware, checkpointing or custom functions. Deep Agents documents that human approval requires checkpointing and that planning is version/configuration dependent. [1686][3]

***

## 20. Why copied agents fail, and what evidence supports the minimum

There is good evidence for failure categories, but not for a precise claim that a particular small form prevents “most” copying failures.

The peer-reviewed MAST work analyses more than 1,600 annotated traces across seven multi-agent frameworks and identifies fourteen failure modes in system design, inter-agent misalignment and task verification. It is evidence that instructions, coordination and checking matter. It is not a study of OpenBuilds-style copying interfaces. Earlier versions report different counts, so the final proceedings version should be cited rather than mixing numbers. [1533][1526]

Vendor sharing/migration evidence supplies more direct reuse examples:

| Failure | Evidence | Field that helps |
|---|---|---|
| Credentials/connections do not transfer | Make blueprints require users to create their own account connections. [1658] | Setup checklist and account category. |
| Hidden authentication in exported material | n8n warns that workflow JSON can contain credential names and authentication headers. [1278] | Sanitised connection manifest and publication review. |
| Missing model/tool node | n8n documents failures from missing chat-model subnodes and older memory-node versions. [1674] | Dependency and node-version manifest. |
| Product access differs | Shared ChatGPT tasks require the recipient’s own model/product/app access. [6] | Surface, plan and model requirements. |
| Migration changes available knowledge | Zapier warns about unsupported or incompletely loaded sources after migration. [1602] | Knowledge snapshot/source list and a small test input. |
| History/state is missing | LangGraph swarm warns that without checkpointing it loses the active agent and conversation history. [1641] | State/checkpoint requirements. |
| Tool/model behaviour differs | OpenAI warns that forced tool use with only state-changing tools can cause changes even for a read-only request. [1508] | Exact tool set and tool-choice settings. |
| Retried work repeats side effects | Inngest states that durable steps do not make external actions exactly-once. [1561] | Retry/idempotency behaviour. |
| Agent messages fail to coordinate | MAST identifies inter-agent alignment and verification failures. [1533] | Handoff payload, output contract and acceptance checks. |

My priority order for preventing avoidable reuse failures is:

1. Actual source/configuration.
2. Required tools/data/accounts.
3. Exact runtime/model selection.
4. Input/output contract.
5. Coordination and state rules.
6. Permissions and limits.
7. One small example with a visible outcome.

Test this order with your users before making more fields mandatory.

***

## 21. Safety, privacy and honest presentation

Secret scanning is necessary, but it is not a sufficient publication review.

Agent material can expose sensitive information through ordinary text, retrieved documents, paths, URLs, screenshots, memory, tool arguments and tool results. OpenAI tracing captures generation/function input and output by default unless configured otherwise. LangSmith warns that public trace links make the trace accessible to anyone with the link. [1510][1659]

### Recommended publication controls

1. Allow recording an agent’s existence and role without publishing its instructions.
2. Permit partial transcripts and selected run events.
3. Record what was omitted and why at a coarse level.
4. Separate the private upload from the public, sanitised representation.
5. Preview all published text, files, URLs and screenshots.
6. Inspect query strings, embedded headers, environment blocks and connection strings.
7. Redact personal/customer data separately from secret-token detection.
8. Preserve “Not shared” rather than inserting invented replacement instructions.
9. Make generated sanitised examples visibly different from original inputs.
10. Do not use green “safe” or “verified” badges merely because scanning passed.

### Show risk without certifying it

A useful access summary is:

```text
Can change repository files and run shell commands
Uses a separate service account
Human approval required before publishing
Container isolation recorded
Network restrictions not recorded
```

A poor summary is:

```text
Safe sandbox · Read/write · Acts as builder
```

Also record whether constraints were:

- Instructions to the model.
- Harness permission rules.
- Tool/server enforcement.
- Account/OAuth restrictions.
- Operating-system/runtime restrictions.
- Reported by the builder, with mechanism Unknown.

These are different levels of enforcement. Claude’s documentation explicitly separates permission decisions from sandbox restrictions and warns that no system is immune to prompt injection. [1519][1520][1680]

### MCP-specific cautions

- Tool annotations are untrusted hints.
- Authentication and user approval are different.
- Form elicitation must not request passwords, API keys or payment credentials; the specification uses URL mode for sensitive out-of-band interaction.
- Imported server URLs and authorisation URLs must not automatically trigger network access or browser execution.
- An MCP connection must not be mistaken for an OpenBuilds conversational session. [1582][1523][1678]

### Do not demand hidden reasoning

The minimum evidence should be the action trail, not private internal reasoning.

A builder can share:

> The reviewer rejected the change because the migration removed a required index.

without sharing proprietary system instructions, private customer data or an internal reasoning transcript.

***

## 22. Recommended wording in British English

These are proposed interface labels. Native technical names remain visible in secondary detail.

### Core labels

| Current | Recommended |
|---|---|
| Agent, when recording use | Agent run |
| Agent, when sharing configuration | Agent |
| Multi-agent team | Team, with “Multi-agent” in technical details |
| Host platform | Harness |
| Runs in | Where it ran |
| Framework | Framework or SDK, with help: “The code toolkit used to build it” |
| Helpers | Supporting model calls |
| Jobs | Tasks or Task inputs |
| Primary model | Default model |
| Compatible models | Other models the builder says work |
| Model routing | How the model was chosen |
| Sandbox | Isolation and access limits |
| Approvals | Permission and approval rules |
| Built in this session | Made in this session |
| Output rules and rules followed | Output requirements, and Checks applied |
| Role in a team | Role |
| At most … rounds | A typed limit, such as “At most 3 review cycles” |

### Coordination labels

| Technical/source wording | Plain label |
|---|---|
| Sequential | One after another |
| Fan-out/fan-in | Work in parallel, then combine |
| Orchestrator-workers | A coordinator assigns the work |
| Agent as tool | Delegate a task and return |
| Handoff | Pass control to another agent |
| Evaluator-optimizer | Review and improve |
| Group chat | Discuss in one shared conversation |
| Blackboard | Work through shared notes or state |
| Map-reduce | Repeat for each item, then combine |
| Consensus | Continue when the agreement rule is met |
| Durable execution | Save progress and resume |
| A2A | Remote agent connection, with “A2A” beside it |

### Agent progression questions

1. What are you recording?
2. What is the agent called, and what does it do?
3. Where did its instructions or configuration come from?
4. What was it asked to do in this run?
5. Which harness and models did it use?
6. What tools, files and knowledge could it use?
7. What could it do without asking?
8. What limits applied?
9. What did it produce, and how did the run end?

Conditional questions:

- What started the run?
- What information did it receive from the parent?
- What did it remember from earlier work?
- Could it start other agents?
- Where did its files and code run?
- What was changed for this run?

### Team progression questions

1. What work did the team do?
2. Which agents or worker types were involved?
3. Who decided what happened next?
4. How was information passed between them?
5. What ran in parallel or repeated?
6. When did the work stop?
7. How were the outputs combined or chosen?
8. Where were shared files and state kept?
9. What happened if an agent failed or needed help?

Do not require all nine as separate screens. Import first, ask only unanswered consequential questions, then show a review grouped into source, work, coordination, access and output.

***

## Final recommendation

The current tiles are closest to a reusable-agent configuration form with a few run details attached. They are not yet a faithful universal record of agent work.

The smallest coherent redesign is:

1. Separate definition, run and coordination.
2. Keep automatically delegated activity inside its initiating step.
3. Link real child sessions rather than inventing one combined conversation.
4. Treat patterns as composable layouts, not exclusive team types.
5. Add built-in tools and distinguish connections from operations and calls.
6. Separate access, approval, identity and isolation.
7. Preserve configuration and observed execution as different evidence.
8. Make partial sharing first-class.
9. Keep exact source vocabulary and versions behind plain labels.
10. Let the Map explain structure while the List remains a complete, editable account.

That lets a reader answer the questions your current design sometimes obscures:

> What was defined? What actually ran? Who chose the next action? What information and authority did it have? What came back? What would I need to change to try it myself?

Sources
[1] Tools reference https://code.claude.com/docs/en/tools-reference.md
[2] Create custom subagents - Claude Code Docs https://code.claude.com/docs/en/sub-agents
[3] Deep Agents overview - Docs by LangChain https://docs.langchain.com/oss/python/deepagents/overview
[4] Devin Desktop FAQ - Devin Docs https://docs.devin.ai/desktop/devin-desktop-faq
[5] Devin Desktop - Devin Local https://docs.devin.ai/desktop/devin-local/overview
[6] ChatGPT Work and Codex | OpenAI Help Center https://help.openai.com/en/articles/11752874-chatgpt-agent
[7] Name changes from previous versions | Gemini platform | Google Cloud Documentation https://docs.cloud.google.com/gemini/platform/name-changes
[8] Cloud Agents | Cursor Docs https://cursor.com/docs/cloud-agent
[9] Using tools | OpenAI API https://developers.openai.com/api/docs/guides/tools
[10] MCP Connectors - Manus Documentation https://manus.im/docs/integrations/mcp-connectors
[11] Connectors https://manus.im/docs/integrations/connectors.md
[12] Using cloud browser in ChatGPT - OpenAI Help Center https://help.openai.com/en/articles/20001280-using-cloud-browser-in-chatgpt
[13] Perplexity Computer MCP Server - Perplexity https://docs.perplexity.ai/docs/getting-started/integrations/computer-mcp-server
[14] Rules | SpaceXSI Docs https://cursor.com/docs/rules
[15] Manage sessions - Claude Code Docs https://code.claude.com/docs/en/sessions
[16] Codex App Server https://developers.openai.com/codex/app-server
[17] Advanced Configuration | ChatGPT Learn https://developers.openai.com/codex/config-file/config-advanced
[18] Code generation | OpenAI API https://developers.openai.com/api/docs/guides/code-generation
[19] Set up core capabilities | Admin setup training https://developers.openai.com/training/courses/admin/admin-work
[20] Build Code Review with the Codex SDK https://developers.openai.com/cookbook/examples/codex/build_code_review_with_codex_sdk
[21] Agents Window subagents | SpaceXSI Docs https://cursor.com/docs/subagents
[22] Cursor TypeScript SDK | Cursor Documentation https://cursor.com/docs/sdk/typescript
[23] OpenTelemetry Export | Cursor Docs https://cursor.com/docs/enterprise/opentelemetry-export
[24] GitHub Copilot cloud agent https://docs.github.com/copilot/using-github-copilot/coding-agent
[25] Configure MCP servers for your repository - GitHub Docs https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/configure-mcp-servers
[26] Troubleshooting GitHub Copilot cloud agent https://docs.github.com/copilot/how-tos/use-copilot-agents/coding-agent/troubleshoot-coding-agent
[27] Managing agent sessions - GitHub Docs https://docs.github.com/copilot/how-tos/copilot-on-github/use-copilot-agents/manage-and-track-agents
[28] Commands & Flags - Devin Docs https://docs.devin.ai/cli/reference/commands
[29] Subagents - Lovable Documentation https://docs.lovable.dev/features/subagents
[30] Hermes Agent Docs (Official) | Nous Research https://hermes-agent.nousresearch.com/docs/
[31] Using the AI Chat in Base44 - Base44 Support Documentation https://docs.base44.com/Building-your-app/AI-chat-modes
[32] How to build with TypeSafe - TypeSafe https://docs.typesafe.ai/concepts/how-to-build-with-system-one
[33] Introduction - ScaleDown https://docs.scaledown.ai/introduction
[34] Export and import | Build https://docs.n8n.io/build/manage-workflows/export-and-import
[35] Chats - Replit https://docs.replit.com/chat/chats
[36] Quickstart | v0 Docs https://v0.app/docs/api/v2/quickstart
[37] Chat tools and shortcuts - Bolt https://support.bolt.new/building/chat-tools
[39] Agents - OpenAI Agents SDK https://openai.github.io/openai-agents-python/agents/
[40] Handoffs - OpenAI Agents SDK https://openai.github.io/openai-agents-python/handoffs/
[41] Tracing - OpenAI Agents SDK https://openai.github.io/openai-agents-python/tracing/
[42] Building effective agents https://www.anthropic.com/engineering/building-effective-agents
[43] Orchestrate teams of Claude Code sessions - Claude Code Docs https://code.claude.com/docs/en/agent-teams
[44] Multi-agent - Docs by LangChain https://docs.langchain.com/oss/python/langchain/multi-agent
[45] Interrupts - Docs by LangChain https://docs.langchain.com/oss/python/langgraph/interrupts
[46] Subagents - Docs by LangChain https://docs.langchain.com/oss/python/deepagents/subagents
[47] Agent2Agent (A2A) Protocol Specification https://a2a-protocol.org/latest/specification/
[48] Moved: Generative AI semantic conventions | OpenTelemetry https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-agent-spans/
[49] Moved: Generative AI semantic conventions https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-spans/
[50] Configure permissions - Claude Code Docs https://code.claude.com/docs/en/permissions
[51] Bash sandboxing overview - Claude Code Docs https://code.claude.com/docs/en/sandboxing
[52] Tools - Model Context Protocol https://modelcontextprotocol.io/specification/latest/server/tools
[53] Sampling - Model Context Protocol https://modelcontextprotocol.io/specification/latest/client/sampling
[54] Elicitation - Model Context Protocol https://modelcontextprotocol.io/specification/latest/client/elicitation
[55] Why Do Multi-Agent LLM Systems Fail? https://arxiv.org/abs/2503.13657
[56] Why Do Multi-Agent LLM Systems Fail? https://openreview.net/forum?id=fAjbYBmonr
[57] Why Do Multiagent Systems Fail? https://iclr.cc/virtual/2025/33314
[58] Why Do Multi-Agent LLM Systems Fail? https://bibbase.org/network/publication/cemri-pan-yang-agrawal-chopra-tiwari-keutzer-parameswaran-etal-whydomultiagentllmsystemsfail-2025
[59] Why Do Multi-Agent LLM Systems Fail? https://neurips.cc/media/neurips-2025/Slides/121528_lmjNn1F.pdf
[60] Why Multi-Agent LLM Systems Fail: The Failure Modes, Mapped https://tacnode.io/post/why-multi-agent-systems-fail
[61] Why Do Multi-Agent LLM Systems Fail? The Research, the Case Studies, and the Fixes https://agentswarms.fyi/blog/why-do-multi-agent-llm-systems-fail
[62] Why Do Multi-Agent LLM Systems Fail? https://www.arxivisual.org/abs/2503.13657
[63] Why do multi-agent LLM systems fail? | Proceedings of the 39th International Conference on Neural Information Processing Systems https://dl.acm.org/doi/10.52202/085713-4082
[64] Why Do Multi-Agent LLM Systems Fail? https://proceedings.neurips.cc/paper_files/paper/2025/hash/b1041e52d3be19f0a9bc491657488e4a-Abstract-Datasets_and_Benchmarks_Track.html
[65] Multi-Agent Debate: Framework & Applications https://www.emergentmind.com/topics/multi-agent-debate-approach
[66] Multi-Agent Debate Frameworks https://www.emergentmind.com/topics/multi-agent-debate-mad-frameworks
[67] AAAI.2026 - Multiagent Systems https://papers.cool/venue/AAAI.2026?group=Multiagent%20Systems
[68] AI Agents of the Week: Papers You Should Know About https://www.llmwatch.com/p/ai-agents-of-the-week-papers-you-afa
[69] Multi-Agent LLM Debate Unveils the Premise Left Unsaid https://www.researchgate.net/publication/394274401_Multi-Agent_LLM_Debate_Unveils_the_Premise_Left_Unsaid
[70] [Literature Review] LLM Multi-Agent Systems: Challenges and Open Problems https://www.themoonlight.io/en/review/llm-multi-agent-systems-challenges-and-open-problems
[71] (PDF) Agentic and Multi-agent Systems: A Systematic Review of Tool Use, ... https://www.researchgate.net/publication/405434833_Agentic_and_Multi-agent_Systems_A_Systematic_Review_of_Tool_Use_Benchmarks_and_Governance
[72] AI Agents of the Week: Papers You Should Know About https://www.llmwatch.com/p/ai-agents-of-the-week-papers-you-d94
[73] From Language Models to Agentic AI: A Survey of Autonomous, Action-Enabled, and Collaborative LLM Agents https://link.springer.com/article/10.1007/s12559-026-10619-1
[74] A Communication-Centric Survey of LLM-Based Multi-Agent Systems https://arxiv.org/html/2502.14321v1
[75] semantic-conventions-genai/docs/gen-ai/gen-ai-agent-spans.md at main · open-telemetry/semantic-conventions-genai https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md
[76] GitHub - open-telemetry/semantic-conventions-genai https://github.com/open-telemetry/semantic-conventions-genai
[77] Gen AI | OpenTelemetry https://opentelemetry.io/docs/specs/semconv/registry/attributes/gen-ai/
[78] OpenTelemetry GenAI semantic conventions: spans, attributes https://hashspan.dev/blog/opentelemetry-genai-semantic-conventions
[79] OpenTelemetry GenAI Semantic Conventions: Tracing LLM Calls ... https://safeguard.sh/resources/blog/opentelemetry-genai-semantic-conventions-explained-tracing-llm-calls-and-agents
[80] OpenTelemetry GenAI Semantic Conventions (2026) - agnost.ai https://agnost.ai/blog/opentelemetry-genai-semantic-conventions/
[81] Monitor agent usage with OpenTelemetry https://code.visualstudio.com/docs/agents/guides/monitoring-agents
[82] opentelemetry.io https://opentelemetry.io/docs/specs/semconv/registry/attributes/gen-ai/index.md
[83] semantic-conventions/docs/gen-ai/gen-ai-agent-spans.md at v1.39.0 · open-telemetry/semantic-conventions https://github.com/open-telemetry/semantic-conventions/blob/v1.39.0/docs/gen-ai/gen-ai-agent-spans.md
[84] Multi-agent Applications | Pydantic Docs https://ai.pydantic.dev/multi-agent-applications/
[85] Agents | Mastra Docs https://mastra.ai/docs/agents/overview
[86] Selector Group Chat — AutoGen https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html
[87] Swarm https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/swarm.html
[88] Multi-agent systems - Agent Development Kit (ADK) https://google.github.io/adk-docs/agents/multi-agents/
[89] Processes - CrewAI https://docs.crewai.com/en/concepts/processes
[90] Flows - CrewAI https://docs.crewai.com/en/concepts/flows
[91] Durable AI | Temporal Documentation https://docs.temporal.io/ai
[92] Steps & Primitives | Durable Units of Work - Inngest Docs https://www.inngest.com/docs/learn/inngest-steps
[93] Durable Execution | Pydantic Docs https://ai.pydantic.dev/durable_execution/overview/
[94] AG2 - GroupChat https://docs.ag2.ai/latest/docs/user-guide/advanced-concepts/groupchat/groupchat/
[95] Multi-agent workflows - LlamaIndex https://docs.llamaindex.ai/en/stable/understanding/agent/multi_agent/
[96] Workflow orchestrations in Agent Framework | Microsoft Learn https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/
[97] AI Agent Orchestration Patterns - Azure Architecture Center https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns
[98] Workflow capabilities | Microsoft Learn https://learn.microsoft.com/en-us/agent-framework/workflows/
[99] Microsoft Agent Framework Workflows Orchestrations - Magentic https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/magentic
[100] Microsoft Agent Framework Workflows Orchestrations - Group Chat https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/group-chat
[101] Microsoft Agent Framework Workflows Orchestrations - Handoff https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/handoff
[102] Microsoft Agent Framework Workflows Orchestrations - Sequential https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/sequential
[103] Workflows | Microsoft Learn https://learn.microsoft.com/en-us/agent-framework/journey/workflows
[104] Workflow capabilities https://learn.microsoft.com/en-gb/agent-framework/user-guide/workflows/overview/
[105] Semantic Kernel Agent Orchestration https://learn.microsoft.com/en-gb/semantic-kernel/frameworks/agent/agent-orchestration/
[106] Observability concepts - Docs by LangChain https://docs.langchain.com/langsmith/observability-concepts
[107] Observability Data Model - Langfuse https://langfuse.com/docs/observability/data-model
[108] Traces - Phoenix https://arize.com/docs/phoenix/tracing/concepts-tracing/what-are-traces
[109] Extend Claude with skills - Claude Code Docs https://code.claude.com/docs/en/skills
[110] Hooks reference - Claude Code Docs https://code.claude.com/docs/en/hooks
[111] Plugins overview - Claude Code Docs https://code.claude.com/docs/en/plugins
[112] Using tools with Gemini API | Google AI for Developers https://ai.google.dev/gemini-api/docs/tools
[113] Schema Reference - Model Context Protocol https://modelcontextprotocol.io/specification/latest/schema
[114] Overview - Model Context Protocol https://modelcontextprotocol.io/specification/latest/basic/transports
[115] Authorization - Model Context Protocol https://modelcontextprotocol.io/specification/latest/basic/authorization
[116] Code Interpreter | OpenAI API https://developers.openai.com/api/docs/guides/tools-code-interpreter
[117] Apply Patch | OpenAI API https://developers.openai.com/api/docs/guides/tools-apply-patch
[118] Function calling with the Gemini API https://ai.google.dev/gemini-api/docs/function-calling
[119] Custom instructions with AGENTS.md | ChatGPT Learn https://developers.openai.com/codex/guides/agents-md
[120] Agent SDK overview - Claude Code Docs https://code.claude.com/docs/en/agent-sdk/overview
[121] Subagents in the SDK - Claude Code Docs https://code.claude.com/docs/en/agent-sdk/subagents
[122] Subagents | ChatGPT Learn https://developers.openai.com/codex/multi-agent
[123] Custom agents configuration - GitHub Docs https://docs.github.com/en/copilot/reference/custom-agents-configuration
[124] Wide Research - Manus Documentation https://manus.im/docs/features/wide-research
[125] AI Agent | Nodes https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent/
[126] mcp-server https://developers.make.com/mcp-server/
[127] Multi-agent routing · OpenClaw https://docs.openclaw.ai/concepts/multi-agent
[128] Build an agent in Zapier Agents https://help.zapier.com/hc/en-us/articles/24393442652557-Build-an-agent-in-Zapier-Agents
[129] Migrating from Agents to AI by Zapier https://help.zapier.com/hc/en-us/articles/47402591569805-Migrating-from-Agents-to-AI-by-Zapier
[130] Set up your agent's trigger https://help.zapier.com/hc/en-us/articles/45394909914381-Set-up-your-agent-s-trigger
[131] Best practices for working with Zapier Agents https://help.zapier.com/hc/en-us/articles/24593355420429-Best-practices-for-working-with-Zapier-Agents
[132] Review your agent's activity – Zapier https://help.zapier.com/hc/en-us/articles/33336184962573-Review-your-agent-s-activity
[133] Best practices for migrating from Agents to AI by Zapier https://help.zapier.com/hc/en-us/articles/49098615354765-Best-practices-for-migrating-from-Agents-to-AI-by-Zapier
[134] Export or delete your Zapier account data https://help.zapier.com/hc/en-us/articles/8496289406349-Export-or-delete-your-Zapier-account-data
[135] Start an agent from a Zap – Zapier https://help.zapier.com/hc/en-us/articles/35859160812685-Start-an-agent-from-a-Zap
[136] Use AI by Zapier to analyze and return data https://help.zapier.com/hc/en-us/articles/8496342944013-Use-AI-by-Zapier-to-analyze-and-return-data
[137] Get started with Sidekick – Zapier https://help.zapier.com/hc/en-us/articles/45884588103309-Get-started-with-Sidekick
[138] Scheduled tasks in ChatGPT | OpenAI Help Center https://help.openai.com/en/articles/10291617-scheduled-tasks-in-chatgpt
[139] Schedules in Gemini Apps https://support.google.com/gemini/answer/16316416?hl=en&co=GENIE.Platform=Desktop
[140] Create & manage schedules for tasks in Gemini - Computer ... https://support.google.com/gemini/answer/17094710?hl=en&co=GENIE.Platform=Desktop
[141] Scheduled Actions Failing to Run - Gemini Apps Community https://support.google.com/gemini/thread/405847915/scheduled-actions-failing-to-run?hl=en
[142] Manage your tasks & workflows in Gemini Apps https://support.google.com/gemini/answer/17094507
[143] Gemini scheduled actions - Gemini Apps Community - Google Help https://support.google.com/gemini/thread/366078341/gemini-scheduled-actions?hl=en
[144] Use & manage your agent in Gemini Apps https://support.google.com/gemini/answer/19051148?hl=en-GB
[145] Use Gemini Agent for multi-step tasks in Gemini Apps https://support.google.com/gemini/answer/16596215?hl=en-GB
[146] Make AI Agents app - Help Center https://help.make.com/make-ai-agents-app
