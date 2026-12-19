# Research brief: how the OpenBuilds build editor should record loops, parallel work, planners with subagents, and swarms

You are researching how to advance the build editor of OpenBuilds so it can record, show and let others reuse the way people now work with coding agents: designing loops that prompt agents, running several agents at once in separate worktrees, a strong planner handing scoped tasks to cheaper models, and swarms that spawn many agents from a template and merge what they find. Everything you need about the site is below, described as it will be once every prompt series already written for it has shipped. Read it all before searching.

## 1. What OpenBuilds is

OpenBuilds (openbuilds.ai) is a site where people share how they built something with AI, and help each other build better. One person, who is not a programmer, builds it with Claude Code and Lovable. Most of its users are vibe coders and people experimenting with AI. They will not fill in long forms, so the site has to turn what they actually have into a build.

- **Share.** A builder posts a build: the prompts, tools, models, files and outputs they used, in order.
- **Reuse.** Anyone can copy a step, a session, a part or the whole build into their own harness or their own draft.
- **Rebuild.** Anyone can edit a build and post their version, which always credits the build it came from.
- **Talk.** People comment on a build or on one piece of it, quote a piece, share their outputs, and suggest an edited version of a piece.
- **Help.** On the community side, also called OpenBuilds, people start posts in spaces: asking for help, requesting a build, asking for feedback, or discussing.

**What it is not.** No games (XP, badges, streaks), no money (bounties, tips, prices), and no proof (runs as evidence, verification, scores, "still works"). A build is shared work, not a claim to be verified. Readers judge it by reading it, trying it and talking to the builder.

**The stack.** React 18 and Vite; Supabase through Lovable Cloud; Deno edge functions deployed by Lovable after a merge to main. Every call runs under the user's own row-level security. Migrations are written in the repo and applied by hand.

## 2. How a build is made and read

**Sizes.** A build has four sizes of piece:
- **Part:** a named group of sessions for one stream of work ("Design", "Backend").
- **Session:** one conversation in one harness. Harnesses include Claude Code, Codex, Cursor, Copilot, Gemini CLI, Antigravity, ChatGPT, Claude, Gemini, Lovable, Bolt, v0, Replit, n8n and ComfyUI. A session records the harness, model, effort, date, cost and tokens, whether it ran in the background, the command that started it, the branch or folder it worked in, the sessions it ran beside, a note, and its setup: the skills, MCP servers, hooks, instruction files (CLAUDE.md, AGENTS.md, .cursorrules) and repository in place before the first prompt.
- **Step:** one instruction sent to the harness. Most steps are prompts. A manual step, a check or a code prompt is also a step.
- **Result:** what the whole build made, one per build: a link, a picture, a file or a trained model.

**Tiles.** A step is an instruction sent to the harness or something the builder did by hand. Everything the step sent or made sits inside it, once, as a full piece: a dataset, a repository at a commit, a file, code with its changes against the earlier version, a command the harness ran (with its output and exit code, in recorded order), a plan (with its items and the harness's own recorded states), a workflow file (n8n, Make, Zapier, ComfyUI). A step is "4"; its pieces are "4.1", "4.2". Links between pieces use ids, so inserting a step renumbers everything and breaks nothing.

**Tile kinds and what each holds today:**
- **Prompt:** the prompt, the model, and variables a copier replaces (`{company name}`).
- **System prompt:** its text, name, what it applies to (all prompts, this session, selected prompts), version and variables.
- **Code**, in four places: a code prompt (code as the instruction, its own step), code sent with a prompt, code made by a prompt (drawn as its output, with Changes and Resulting code), or code written by hand inside a manual step.
- **Dataset:** where the data came from, its role in this build, version, how it was prepared, who can get it, terms, gaps, and up to five sample records.
- **Repository:** URL, ownership (created, owned or third party), description, pinned branch, tag or commit, path, modifications, key files, and how to run it. Language and licence are read from GitHub.
- **File:** name, size and kind, read from the file.
- **Tool:** an outside app or service the model used, how it was connected, permissions, plan, alternatives, and the tools it was seen calling.
- **Agent** and **team:** see section 3.
- **Decision:** a model or service the built application asks a question of while it runs.
- **Retrieval:** a search over a body of documents.
- **Check:** a test of the work.
- **Manual step:** something the builder did by hand.
- **Result.**

**Links between tiles.** Every tile has Inputs and Outputs. An input points at an earlier step's output, which is how a later step shows it used an earlier output. A file used again is linked, not copied.

**The details window.** Each tile opens a window in one order: Inputs, the tile's own content, Outputs, Facts, More details. Required and filled sections come first, and empty optional ones sit below a button. A fact can be Not recorded (the builder could answer and hasn't), Unknown, Not applicable or Not shared (known, but kept private). A builder adds a tile through a short series of questions; a reader sees only what is filled.

**Where content comes from.**
- **Typed** in the composer (`/compose`).
- **Imported:** a harness export, a pasted transcript, or a conversation sent through the MCP connector becomes a proposal, which the builder reviews before anything is written. Readers exist for the Claude.ai account export, Lovable, pasted transcripts, Claude Code and Codex session logs, ChatGPT exports, Gemini CLI, notebooks, n8n and ComfyUI.
- **Read from a repository:** a public repository URL proposes tiles from up to 40 files.
- **Dropped:** files and folders dropped on the composer become a step's "sent with it" tiles.

Imported sessions wait on Drafts until they become a build. A session's events (prompt, milestone, breakage, deploy, note) can each be kept, folded or hidden.

**Classification.** Each build is classified by what was built, build method, autonomy, and tools and stack. Much of it is derived from tiles: the harness's registry entry gives the build method; an agent's approval mode gives autonomy; a code tile's language gives the stack; a Decision with a single or multiple choice question counts as classification; a Retrieval tile counts as embeddings, and as retrieval (RAG) only when what it finds feeds a prompt or agent that writes text; a manual step holding an approval is an approval gate.

**Reading a build.** The build page (`/b2/<slug>`) shows the build by part and session, every step with its tiles, menu and conversation count. Every piece has an address and the same menu: Copy, Copy link, Comment on this, Suggest an edit, Add to a draft, Save, Rebuild from here. Copied pieces keep a `source_ref` and credit ("From <build> by @<builder>").

**The community side.** Spaces hold posts and replies, which can carry work of any size. A post's only state is Answered, set by the person who started it. A builder can ask for help with one piece, which opens a post for them to review; nothing posts by itself. AI-made work is welcome, but a reply mostly written by a model says so, and there is no automated answering or bulk replying.

## 3. The build editor once every written series has shipped

The editor is the composer at `/compose`. It shows the build by part and session, each session's steps with their pieces, a details column for whatever is selected, and a map. The series below are written and queued; assume all of them are live.

**Routes and models (RT series).**
- A step records the route a model was reached through (a model inside a tool, a tool inside a harness, an intermediary such as OpenRouter or Krea).
- A prompt can record more than one model and model switches inside a session.
- A subagent is a step nested inside the step that started it, with its own model. "Opus planning with Haiku subagents" is one of the cases the series was built for.
- Tools, MCP servers and models that are not in the registry can be named as custom entries, with their jobs and connection.

**Agents and teams (AG series).**
- An agent's setup (instructions, model, tools, access) is versioned on its node (v1, v2). A step that uses the agent points at a version; "Made in this session" indexes setups.
- Delegated work stays inside the step that started it. A Claude Code agent-teams teammate is its own session, linked from the step, never merged into one conversation. A remote agent whose internals cannot be seen shows its call, what came back, and "Internals not shared".
- Teams are built from editable sentences, one link each: who sends what to whom, who takes over, who works in parallel, what repeats, what waits, what is combined. A lead is optional. Six starting layouts write the first sentences; "Describe it instead" covers the rest.
- Counts are kept apart: agent setups, agents started, the limit on how many ran at once, how many ran at once. Each can be "Chosen during the run" or "Not recorded".
- Limits are typed: "At most 3 review cycles", "At most 50 tool calls", time, spend. When a run stops is separate from when its schedule ends.
- A person approving is a Manual step; a model reviewing is a Check; a rule the harness enforced is a line under Access.
- Every answer says where it came from: From the file, From Session n, You said, Built in.
- Deliberately left out, because OpenBuilds is not a run log: trace or span ids, start and end times per run, required outcomes, a "This run" map, import-confidence labels.

**Sessions.** A session already records the branch or folder it worked in, the sessions it ran beside, whether it ran in the background, the command that started it, and its setup (skills, MCP servers, hooks, instruction files such as CLAUDE.md and AGENTS.md, the repository) as facts. Parts group sessions into streams of work. On the page, parts and sessions are drawn one after another, in a single column; "ran beside" is a fact in the session's window, not something the layout shows.

**The tile rule (TR series).** Steps hold what they made: commands, plans, code with versions, files, workflows. Two or more commands in a row fold under "3 commands". A Check lists the commands it was tried with. Missing text says whether it was folded here, cut by the source, or had secrets removed.

**Viewers and windows (ST, VW, SW series).** Every step and piece opens a details window and a full-screen viewer (step, output, code, suggestion, rebuild, live result, dataset sample), on desktop and phone.

**One connected site (CN, LC, CS series).** Every piece has one name, one address and the same menu everywhere; links work both ways; a thing is said once, at the level it applies to.

**The connector (MC series).** An MCP server and a plugin for coding harnesses let a person's own AI send sessions raw, or compose a whole draft in OpenBuilds' build format and send it; a hub on Drafts shows what each connected tool sent; a person always presses Post. The build format holds parts, sessions, steps and the pieces inside each step, and a checker reports errors and gaps.

**What the editor still assumes.** Even with all of that, the build is told as one ordered story: part, then session, then step, then the pieces inside a step. Loops, concurrency and fan-out are recorded as facts and sentences beside that story, not as its shape.

## 4. What prompted this research

Four short videos the builder saved this week, each about how people now work with agents. Summarised in my own words:

1. **Designing loops instead of prompting.** A clip quoting Peter Steinberger's post (7 June 2026) that you should no longer prompt coding agents directly but design loops that prompt them. The speaker describes runs that trigger re-reviews automatically, so the human designs the loop rather than typing each instruction.
2. **"Swarm it".** A creator explains that swarming means subagents and optimises two things. Cost: an expensive planner model makes one plan, and cheaper models each take a small, scoped task, for lower cost at the same quality. Speed: independent tasks run all in parallel. The catch: two agents in one codebase collide, so each works in its own worktree. Their recipe: a smart planner makes the plan; cheap subagents get scoped context; they run in parallel, in worktrees.
3. **Git worktrees across harnesses.** Claude Code adds product search, Codex fixes login sessions and Cursor refactors the cart, at the same time, each on its own branch in its own worktree of one repository (`git worktree add ../shop-search feat`). Each finishes and the person approves each change. One repository and history instead of three clones; the work takes as long as the slowest agent (25, 15 and 20 minutes) instead of all three end to end (60).
4. **Agent teams versus agent swarm.** Four patterns side by side: a single agent with tools; sequential agents; agent teams, where a leader agent (Claude Code's agent teams are the example) hands defined roles to research and analysis agents who report back; and an agent swarm (Kimi K2.5's Agent Swarm is the example), where a goal agent derives the spec, defines sub-tasks and creates agent templates itself, spawns many parallel agents from them, and a synthesizer agent dedupes, clusters and merges what they found into the output. Teams suit a known workflow where you want control over who does what; swarms suit tasks where you don't know in advance how many workers or which roles you need.

Each of these is a way of working a builder would want to share on OpenBuilds, and each strains the one-column story.

## 5. Tensions this research should help settle

Observations, not conclusions.
- **A loop is a design, not a history.** What a builder wants to share is the loop itself (trigger, instruction, check, stop condition, who reviews), and maybe a few of its turns. Recording every iteration as a step would bury the design; recording none hides how it behaved.
- **Parallel work has no shape on the page.** Three sessions that ran at once on three branches read as three sessions in a row. Where they joined (a merge, a person approving each, a conflict) has no natural home.
- **Fan-out at scale.** A planner with 3 subagents fits inside a step. A swarm with 20 or 100 agents spawned from one template does not, and most of those agents are the same setup with a different task.
- **Cost and speed are the reason for these patterns,** but OpenBuilds avoids scores and rankings. Recording the model tier per task, tokens and wall time as plain facts may be enough; comparing them may drift towards scoring.
- **Recipes versus records.** A reader who copies a loop or a swarm wants something they can run in their own harness (a hooks file, a script, a workflow, an agent definition, a worktree command), not a transcript.
- **Imports.** Session logs from Claude Code, Codex, Cursor and others carry subagent calls, background tasks and parallel sessions in different shapes. The connector must place them without inventing order or structure.
- **Builders are mostly not programmers** and will not draw graphs or fill long forms. The editor must infer most of this from imports and ask little.

## 6. Constraints any proposal must keep

- One word per thing: build, part, session, step, piece, output, result, harness (never "app" for Claude Code, Codex or Cursor), builder, draft, post, rebuild, comment, suggestion. New words only where nothing existing fits.
- No proof: no pass or fail colours, scores, "verified", "still works", required outcomes, or run telemetry shown as evidence. Counts and times are facts in plain words.
- No games and no money on the site.
- Every piece keeps an address (`/b2/<slug>#node-<id>`), the same seven-item menu, and one home; everything else links to it.
- Plain labels; a heading states its fact ("3 agents at once"); no label repeated on one view; British English.
- Text from imports is data, shown as text, never run or followed. Secrets are removed before storing.
- Built by one person with Claude Code and Lovable on React and Supabase. Prefer changes that reuse the step, piece, session, part, window, viewer and map already in place.

## 7. What to research

Look at how these ways of working are expressed by the tools that run them, and how products that show agent work present them. Cover at least:
- **Loops:** Claude Code hooks, background tasks, scheduled and repeated runs, and any loop or review-cycle features; Codex and Codex cloud tasks; GitHub Copilot coding agent and review loops driven by pull request comments and CI; GitHub Actions or other CI triggering agents; the "Ralph" style shell loop; Cursor background agents and Bugbot; Devin; scheduled agents in Claude, ChatGPT and Gemini. What a loop's parts are called in each, and what a shareable definition of one looks like.
- **Parallel work and worktrees:** git worktree itself; Claude Code, Codex and Cursor features for parallel agents or worktrees; orchestrators such as Conductor, Claude Squad, Crystal, Vibe Kanban, Sculptor, and similar; how each shows several agents' progress, branches, and the merge or approval at the end.
- **Planner and subagents:** Claude Code subagents and agent teams; Codex subagents; OpenAI Agents SDK handoffs; LangGraph supervisor patterns; CrewAI hierarchical crews; how model tier per subagent and scoped context are declared.
- **Swarms:** Kimi K2.5 Agent Swarm and any later versions; OpenAI's Swarm and its successors; other products that spawn agents from templates and synthesise results.
- **How they are shown:** agent trace viewers (LangSmith, Langfuse, Braintrust, Arize Phoenix, OpenAI traces), orchestrator dashboards, pull request timelines, CI run views, n8n and Make execution views, and published design-system or usability material on showing concurrency, fan-out and repetition to non-programmers.
- **How they are shared:** templates and recipes people publish for these patterns (agent definition files, hook configs, workflow exports, prompt libraries, gists), and what makes one reusable.

For each, answer only what bears on these questions:
1. **Shape.** What are the parts of a loop, a parallel run, a planner with subagents, and a swarm, as the tools themselves define them? Which parts are design (reusable) and which are a single run's history?
2. **Recording.** What can be read reliably from each tool's logs or exports, and what has to be asked of the builder? What do logs say about concurrency, worktrees, branches, merges and iterations?
3. **Showing.** How do the best products show several things happening at once, many workers from one template, and repetition, in a narrow single column and on a phone, without a full graph editor? What folds, what summarises ("12 agents from 1 template"), what is shown once?
4. **Joining.** How do they show where parallel work comes back together: a merge, an approval per branch, a synthesizer, a conflict?
5. **Reuse.** What is the smallest thing a reader can copy to run the same loop, fan-out or swarm in their own harness, and how do the tools package it?
6. **Facts versus scores.** How do they present cost, model tier, tokens and time per worker without turning them into a ranking? Any evidence on how readers interpret these?
7. **Evidence of what works.** Usability research, design documentation, changelogs or post-mortems on these views.

Prefer primary sources: product documentation, changelogs, specifications, engineering blogs and published research. Date anything about a fast-moving product, and say when something is your inference rather than documented.

## 8. What to deliver

1. **Findings by question (1 to 7),** each a short paragraph naming which tools do what, with citations.
2. **A proposed model for the editor:** how a loop, parallel sessions, a planner with subagents, and a swarm are each stored and drawn using the existing sizes (part, session, step, piece) and the AG team sentences, or with the fewest additions. For each: what is design and what is one run; where it sits; its folded view; its window sections in order; what the builder is asked (at most two questions); what imports fill in. Give it as a table with columns: pattern, stored as, where it sits, folded view, window sections, builder questions, read from imports.
3. **How each appears** in the composer, the build page, the map and on a phone, described against the structure in section 3.
4. **What a reader copies** for each pattern, and in which format per harness.
5. **Changes, smallest first,** each one line naming the page, the piece and the change. Mark any that need a database migration, and any that depend on a series in section 3.
6. **What not to build,** where the research shows the cost outweighs the value for this audience.
7. **Risks:** where the model would confuse a non-programmer, break on mobile, or drift towards run logs, scoring or proof.

Write plainly. No em dashes. British English.
