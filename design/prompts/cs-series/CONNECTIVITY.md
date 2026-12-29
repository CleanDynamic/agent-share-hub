<!-- Copied from the openbuilds-connectivity skill on 1 December 2026, with section 4b added. The README beside this file wins where they differ. -->

# OpenBuilds: one connected site

Read this before designing, naming, writing copy for, or coding any page or feature of OpenBuilds (the repo is `agent-share-hub`). It sets what the site is for, the one word for each thing, and how every piece of a build connects to every page. When the repo and this skill disagree on a name, check the repo first, then follow this skill's word for anything a reader sees.

## 1. What OpenBuilds is

OpenBuilds is where people share how they built something with AI, and help each other build better.

- **Share.** A builder posts a build: the prompts, tools, models, files and outputs they used, in order, grouped into sessions.
- **Reuse.** Anyone can copy a step, a session, a part or the whole build into their own harness or their own draft.
- **Rebuild.** Anyone can edit a build and post their version. A rebuild always credits the build it came from.
- **Talk.** People comment on a build or on one piece of it, share their outputs, quote a piece, and suggest an edited version of a piece.
- **Help.** In OpenBuilds, the community side, people post open conversations: asking for a better prompt, asking for help with a step, showing similar work.

That's all. The site is about sharing work and improving it together.

## 2. What OpenBuilds is not

These ideas are out. Don't design for them, don't name them, and when a task touches code that implements them, flag it for removal rather than extending it.

| Out | Where it is in the repo today |
| --- | --- |
| Games, XP, levels, badges, trophies, challenges, streaks, skill trees | `src/components/streaks/`, `src/components/brand/StreakDay.tsx`, `src/components/brand/ActivityGrid.tsx`, `src/components/ambient/GamificationToasts.tsx` (mounted in `Layout.tsx`), `src/components/trophies/`, `src/components/skilltree/`, `src/lib/progress/weekly.ts`, migrations `rc_xp_*` and `rc_badge_catalogue` |
| Money: bounties, rewards, prices, tips, donations, subscriptions | Bounty migrations and routes (already redirected to `/openbuilds`), `openbuild_posts.reward_gbp` and `closes_at`, the Stripe edge functions (`create-checkout-session`, `create-donation-session`, `create-subscription-session` and the rest) |
| Proof: runs as evidence, reproductions, re-confirming, "whether it still works", scores shown to readers | `build_reproductions`, `builds.reproduction_count`, the `run_reported` and `build_reconfirmed` XP reasons, the page title and description in `index.html` ("whether they still work", "the proof attached"), the Completeness score shown on the build page |

A build is shared work, not a claim to be verified. Readers judge it by reading it, trying it, and talking to the builder.

Removing these needs migrations and a decision on existing data. Never apply a migration to the live database: write it, and leave applying it to Miles.

## 3. The terms

One word per thing, everywhere: on screen, in copy, in code comments, in prompts. If a screen needs a word that isn't here, add it here first.

### A build and its pieces

A build has four sizes of piece, from largest to smallest. The repo already uses exactly these four (`WorkSize = "build" | "part" | "session" | "step"` in `src/lib/openbuilds/types.ts`).

| Word | Means | In the data |
| --- | --- | --- |
| Build | Everything someone made and shared: title, description, parts, sessions, steps, files, result | `builds`, with its node tree |
| Part | A named group of sessions inside a build, for one stream of work ("Design", "Backend") | `part_key`, stored workstreams |
| Session | One conversation in one harness, with its steps in order | `session_key` |
| Step | One instruction sent to the session's harness (a prompt or a code prompt), or one thing the builder did by hand (a manual step, a check, an approval, or a command they ran). What was sent with it and what came back sit inside it. Numbered Step 1; a piece inside it is 1.1 | A group of nodes, headed by the instruction's `node_id` |
| Piece | Any of the four, when a rule applies to all of them. A word for designers and prompts, not for the screen | |

SW-02: a step is a group (`stepGroups` in `src/lib/build/stepGroups.ts`). Its instruction is the step, "Step 1"; each tile sent with it and then each output is 1.1, 1.2 and on (TR-02), and is still its own tile with its own window. A manual step and a check are steps of their own. A comment on a tile inside a step says "on Step 1.2".

| Word | Means | Not |
| --- | --- | --- |
| Step 1.2, or 1.2 on the piece itself | The piece number: the second piece inside Step 1. Worked out when drawn, never stored | a sub-step |
| Inside Step n | Where a piece sits | Made by Step n, on a piece that is inside that step |
| Sent with it | The tiles sent with the instruction | attachments (on screen) |
| Output | What came back from the step | result (one per build) |
| Setup | What was in place for a whole session | context |
| Made in this session | Agents, teams and other pieces a session made | Built in this session, children |
| Trigger | The event that started a step with no words, such as a new ticket | run |
| Describe it | The optional first screen of a window that asks one question per screen; the builder's own words fill the answers it finds | AI fill |
| progression | A window that asks one question per screen. A word for code and prompts only, never on screen | wizard (on screen) |

SW-05: the instruction is a Prompt for every harness, and a step started by an event with no words is a Trigger, its event as its title (`STEP_KIND_COPY` in `src/lib/build/stepKind.ts`). Setup sits on the session's head; what a session made sits below its steps, unnumbered, "v1, made in Step 3" (AG-01) (`placementOf` in `src/lib/build/placement.ts`). A piece without a number is named by its title and where it sits: "Ticket router · Made in Session 2", "CLAUDE.md · Session 2 setup" (`pieceLabel`).

"Part" means only a group of sessions. The comments panel today labels any node "on part 7" (from `numberParts`); that is the old meaning and must go. A comment on a step says "on Step 4", on a session "on Session 2", on a part "on Part 1 · Design".

### What is inside a step

| Word | Means |
| --- | --- |
| Prompt | The words sent to a model |
| Harness | The app the session ran in: Claude Code, Cursor, ChatGPT and others. Never "app" or "tool" for these |
| Model | The model used: Sonnet 5.5, Opus 5.5 |
| Tool | Something a model called: a search, a file write, an MCP server |
| Output | What a step produced: text, an image, a file, a link |
| Result | What the whole build made. A build can make more than one; the builder marks one as main |
| Route | The chain a step went through: harness, then tools with how each was connected, then the model |
| Through | A tool on the route, in the details panel ("Through: GitHub · MCP · Remote") |
| Subagent | An agent a step started, with its own model and conversation, drawn as a part of the step |
| Another model, another MCP server | The entries a maker adds when the registry doesn't list it |

### Pieces inside a step (TR series)

What makes something a step is the tile rule (`design/reference/tile-rule/README.md`): it was sent to the harness, or the builder did it by hand. Everything else sent or made during a step is a piece inside it, however large.

| Word | Means | Not |
| --- | --- | --- |
| Command | A command run in a terminal, and what it printed | Test, Run |
| Text | Text that came back from a step and is not a file | Note, Response |
| Plan | A Text holding a proposed approach or a recorded task list | |
| Workflow | A File holding an automation's nodes and what it needs to run | Automation |
| Before Step n | When a reader pastes, attaches or connects something ("Before you send it") | Paste what step n gave you |
| Came back from | The step a piece came back from, where the piece is shown apart from it: in its window, Details or a list of versions | Made by Step n |
| Used in | The later steps that take this piece as an input | |
| Tried with, Listed in | A Check's commands, and the Checks that list a command | Proves, Passed |
| Order not recorded | The source gave no order inside the step | |
| Order set by the builder | The builder put the pieces of a step in this order | |
| Producing step not recorded | The source gave no step for a piece, so it has no number until the builder places it | Unassigned |
| Folded here, Cut by the source, Secrets removed | The three kinds of missing text: hidden on this page, never captured, taken out on import | Truncated |
| Recorded item states | A plan's states, in the source's own words | Completed, as a total |
| Added, was 5.4 | In the composer, a step added since the page was opened, and the number a piece had then | New |

"Output" is never the line over a piece: the line says its kind ("Code · TypeScript · 61 lines"). A count of them is "7 outputs".

### Agents and teams (AG series)

These replace the older words in the last column. AG-00 changed the words here; each screen changes in the AG prompt that redraws it, so until AG-09 a screen may still say the older one. "Made in this session", in the table of pieces above, replaces "Built in this session" the same way.

| Word | Means | Replaces |
| --- | --- | --- |
| Supporting model calls | Models an agent called for one small job: summarise, compress, extract, classify or decide | Helpers |
| Tasks | What an agent was asked to do, each with what it delivered and where it went | Jobs (an agent's) |
| Where it ran | The harness, framework or code an agent ran in | Runs in |
| How they worked together | Who sent what to whom in a team, who took over, and what repeated or waited | Orchestration pattern |
| At most 3 times | A limit that says what it counts: times, tool calls, minutes, spend; review cycles only where a reviewer sends work back | At most n rounds |

### Loops, parallel sessions and fan-out (LP series)

How pieces relate across a build. None of these is a new kind of piece: a group holds references to steps and sessions that keep their own home. LP-00 added the words; each screen changes in the LP prompt that draws it.

| Word | Means | Not |
| --- | --- | --- |
| Ran beside | Sessions that ran at the same time ("3 sessions ran beside each other") | Swarm |
| Repeats | A design that ran turns ("Reviews repeat") | Loop, as a kind |
| Turn | One go round a loop | Run, Iteration |
| Starts one for each | One setup applied to every item in a list | |
| Agents this step started | A fan-out's counts, setups and tasks | Swarm, Workers |
| Came together in | The step that used the earlier work as its inputs | Synthesiser |
| Set up to, Recorded | The design, and what happened | |
| Included | How many of the reported pieces were supplied ("6 conversations included") | |
| Tasks chosen during the work | The roles or tasks were not fixed beforehand | |
| Brought together in, Combined in | Where sessions' changes, or agents' replies, came together | Approved, Checked |
| Not supplied | Conversations that were reported and did not come with the build | Missing, Failed |
| Setup not recorded | Conversations in a list of tasks whose setup nobody said | |

### Step windows (WD series)

| Word | Means | Not |
| --- | --- | --- |
| Inputs | The pieces a step took in, as the tabs on its tile's top edge | Uses, Attached |
| Outputs | What a step made, as the tab on its tile's bottom edge | Makes, Output of n, Used by |
| Source | Where a dataset came from: a link, an earlier step, a file, or not shared | |
| Role | What a dataset was for in this build: Evaluation, Retrieval, Examples, Training, Analysis, Other | Use |
| Not recorded, Unknown, Not applicable, Not shared | A fact's four states | empty, N/A, hidden |
| Verbatim, Summary | Whether a prompt's response is the model's words or the builder's summary | |
| Read from the file | A fact the browser worked out from the dataset's file | Worked out from the file |
| Hide, Hide n optional, Hidden, Show all | Hiding empty optional sections in a builder window, and bringing them back | Collapse, Remove, Undo |
| Code prompt | Code sent as the instruction: a step of its own | Code step |
| Code | Code sent with a prompt, that came back from it, or written by hand in a manual step | Code step, snippet |
| Whole file, Part of a file, Changes to a file, Not sure | What a piece of code is | |
| Changes, Resulting code | The difference from the earlier version, and this version in full | Diff (on screen) |
| Changed after the AI wrote it? | Whether made code was edited before use: Used without changes, Changed by a person, Changed with more AI help, Changed by a person and AI, Not sure | Edited by me |

### Classification (CL series)

The words below replace the old ones, on screen and in prompts.

| Today | Becomes |
| --- | --- |
| Field | Subject |
| What was built | Result |
| Setting | Use context (with Audience, Research context and Organisation type) |
| Role of AI | AI to make it, and AI when used |
| Modality | Inputs and outputs |
| Build method | How it was built |
| Autonomy | Actions without approval |
| Tools and stack | Tools |
| Data handled | Information |
| Human oversight | Review |
| Age suitability | Content notices |
| Skill needed | Code changes, and Setup |
| Cost to run, Cost to use | Paid service |
| Regulated area | Sensitive use |
| Facets shown | Labels shown |
| Classification (the filters group) | About the build |

How classification reads:
- **Every label says what it describes and where it came from.** What it describes is one of Made with (how the work was made), Result (what was made and how it behaves when used) or To rebuild (what a reader needs). Where it came from is You said, From n steps, Corrected or From the file.
- **Missing is never no.** A rule that can't tell gives no value. "No review", "No code changes needed" or "No paid service required" is only ever the builder's answer, or the result of a complete route the builder confirmed.
- **An answer has four states, never values in a list:** Not recorded (nobody said), Unknown (the builder said they don't know), Not applicable, Not shared.

### People and actions

| Word | Means |
| --- | --- |
| Builder | The person who posted a build. Shown as "by @maya". Replaces "maker" |
| Draft | A build that isn't posted yet. Lives on `/drafts` |
| Post (a build) | Make a draft public. The button says Post. Replaces "publish" on screen |
| Rebuild | A build made by editing someone else's build and posting it. Always shows "Rebuilt from <build> by @<builder>". See section 11 |
| Comment | Words on a build or on one piece of it. One level of replies |
| Quote | A comment that carries a piece of the build, unedited, so the comment can point at it exactly |
| Suggestion | A comment that carries an edited copy of a piece, offered to the builder as an alternative |
| Output (in a comment) | An image, file or text a reader got from the build, attached to their comment |
| Use this | The builder's action on a suggestion: put the edited piece into their build, with credit. See section 11 |
| Save | Keep a build or a piece in your Library |
| Collection | A named group of saved things in the Library |
| Like, Follow | As everywhere else |
| Repost | Pass on a build, session, step or post, with or without words. See "Reposts and threads" |
| Report | Only the moderation report to admins. Never "it didn't work" |

### Reading a build (BP series)

| Word | Means | Not |
| --- | --- | --- |
| Copy | The build's own words on the clipboard: the title, the outcome, the post and each step's number, title and prose | Copy for AI |
| Show all, Show less | A step's full text, and every detail its tile clips, in place on the build page, and back to its short form | Expand, More |
| Expand all, Collapse all | Every part, session and step open in full on the build page; every session folded and every step back to its short form | Open all |

### OpenBuilds, the community side

| Word | Means |
| --- | --- |
| Space | A community area, made and run by its members |
| Post (in OpenBuilds) | A conversation started in a space. Can carry work of any size |
| Reply | An answer to a post. Can carry work of any size |
| Answered | Set by the person who started the post, when they got what they asked for. They can undo it. The only state a post has |

CM series (`design/prompts/cm-series/`): words the community side changes. Each is one word on screen, everywhere.

| Today | Becomes |
| --- | --- |
| Still open (filter) | Requests for help, with Not answered |
| Still open (on a piece) | Help requested for this step (session, part) |
| Thread (the switch) | Replies |
| Wall | Shared work |
| Line up steps | Compare |
| Your spaces / Everyone | My spaces / All posts |
| Post (the button) | Start a post |
| Post here | Start a post |
| Make a space | Find spaces, and Propose a space |
| Made by | Run by (Created by stays in About) |
| Busy spaces | (removed) |
| Reply with a build | Build a reply |
| Make a step tile | Add a step |
| Add image or file | Add a file |
| Discussed in n posts | Discussions about this build |
| Built something for this? | Have a step, session or build to share? |

| New word | Means |
| --- | --- |
| Ask for help, Request a build, Ask for feedback, Discuss | The four kinds of post. The first three can be Answered; Discuss cannot |
| Your threads | The posts the reader started or replied in, with why each is listed |
| Waiting for a first reply | A public list of posts with no reply yet, oldest first. Not a staff queue |
| Space information | A space's purpose, rules, who runs it and its policy, in one place |
| Shared from a draft on <date> | The label on a piece copied from a draft when it was shared |
| Suggested edit | A reply's edited copy of a step, shown beside the step it came from |
| What helped? | The question asked when a post is marked Answered |
| Report this work | Reporting a piece of shared work to the space's moderators |

Nothing ranks on the community side: posts, replies, spaces and people are ordered by time or by name, never by likes, replies, members or activity. The counts shown are comments, suggestions, rebuilds, reposts, saves, likes, followers and, on a post, replies. No dislike, no rating, no member count, no "popular" or "busy".

### Reposts and threads (RP series)

RP series (`design/prompts/rp-series/`, `design/reference/reposts/README.md`). RP-02's tables have been there since 25 December 2026. The words are in `REPOST_COPY` (`src/lib/reposts/copy.ts`), and a test fails on any that is out.

| Word | Means |
| --- | --- |
| Repost | Pass on a build, session, step or post, with or without words |
| Thread | Several posts by one person, joined |
| Earlier post | Words further back, under someone's words |
| Attach work | Put your own build, session or step in a post, reply or comment |
| Snapshot | The copy of a draft's piece, with its day |

On screen: Repost, Undo repost, Add your words, Add another post, Add to the thread, Attach work, This step, This session, Whole build, Their post, This post, Followers, Post 3 of 3, 1 earlier post, Hide earlier posts, Reposts (a profile's filter), Next post, Delete post, Delete thread, Remove my work from this post, Open step, Open session, Open build, Open rebuild, Open post, End of session, Previous session, Next session, Back to the session. "Tom Okafor reposted", "Tom Okafor and Ana Reyes reposted", "Tom Okafor and 4 others reposted", "You reposted", "Reposted by the builder".

When what was reposted isn't as it was: Changed since, 5 steps now, This step changed. When it can't be shown: Step removed, Session removed, Build removed, Removed by the builder, Post removed, Post hidden, Step hidden, Post unavailable, Post from someone you blocked. The last names nobody, and "unavailable" is all that someone who was blocked is told.

"Quote" stays the word for a comment that quotes a piece. A post's replies used to be called its thread; that switch says Replies since CM, so Thread is free to mean this.

### The connector

MC series (`design/prompts/mc-series/`, `design/reference/connector/README.md`): the words for what the builder's AI tools send in, compose and read.

| Word | Means |
| --- | --- |
| Source | Anything sent in: a session, an export, a file, a bundle. Lives in the hub on Drafts |
| Raw | Unchanged from the tool that made it, apart from secrets removed |
| Compose | What an AI does to write a draft from sources |
| Composed draft | A draft written by an AI, linked to its sources, waiting for the builder to post |
| Connected tool | A harness or chat app the builder has connected. Never "app" for a harness |
| Group | Sources the hub thinks belong to one build, with the reasons |
| Rebuilt | A prompt the AI wrote from memory because no source held it |
| Gap | Something the sources don't record, listed as such |

From the RE series (`design/prompts/re-series/`), for builds made from a finished project and for making someone else's:

| Word | Means |
| --- | --- |
| Breakdown | The private record of what a project holds and where each detail went |
| Detail | One thing that has to be true of a copy |
| Open | A detail with no home, a unit nobody read, or a question nobody answered |
| Output | The finished thing. In the document, `result` |
| Written from the output | Where such a prompt came from. On screen: "Written by Claude from the output" to the builder; "Written from the output" to a reader, in a step's Facts and the step viewer |
| Making | Following someone else's build to make it yourself. "3 builds you're making". Never "following", which on this site is what you do to a person |
| As expected, Not as expected, Not looked at, Skipped | What a Check showed the person making it. Never "passed" or "failed" |
| Your version | What someone made from a build. It becomes a rebuild only when they post it |
| Builds you're making | The private list of them, in Library. Not drafts and not rebuilds. The builder is never told who is making their build, or how it is going |
| Prepared suggestion | A suggested edit of one step that a connected tool wrote. Private until its person reads both versions and presses Send suggestion |
| Closest match | The first in a search: by the words typed, then newest. Never by likes, saves, rebuilds or who posted it |
| Caught up | The time someone last pressed Mark as caught up, in Activity. What's new from people they follow starts there |

How a build goes out and comes back: Make this with my AI, or Follow on this page, starts a making. It stops at every Check, with what the builder saw beside what they got. Post your version makes a draft with credit to the builder, and a person posts it. A suggestion is the small way back: one step, sent by a person, used or not by the builder.

Never on screen, from the RE series: "forensic", "reverse engineer", "deconstruct", "ledger", "obligation", "unit", "home". Never "route" for this: that is the RT series' word.

### Words that are out

proof, evidence (on screen), sub-step, attachments (on screen), run, reproduction, reproduced, re-confirm, still works, verified, score, completeness (on screen), XP, level, streak, badge, trophy, challenge, bounty, reward, prize, tip, donate, price, earn, maker, publish (on screen), part (for a single node), anatomy, topic (use post).

From the LP series: swarm (as a kind or a heading), synthesiser (as a kind), orchestrator, run, trace, span, worker (on screen), strong, cheap, saving.

From the RP series: reblog, retweet, quote post, share (as a synonym for repost), QRT, viral, reach, impressions.

`t.evidence` is a colour token name in the theme. It can stay in code; it never becomes a word on screen.

## 4. Every piece has an address, a menu and an origin

This is the core rule. Whatever page a piece appears on, it behaves the same way.

### Address

| Piece | Address |
| --- | --- |
| Build | `/b2/<slug>` |
| Step | `/b2/<slug>#node-<id>` (the build page already reads it) |
| Session | `/b2/<slug>#session-<key>` (new) |
| Part | `/b2/<slug>#part-<key>` (new) |
| Comment | `/b2/<slug>#comment-<id>` (new) |
| The comments | `/b2/<slug>#comments` (exists) |

Any link to a piece opens the build page with that piece selected and in view. Notifications, feed items, Library items and post attachments link to the piece, never to the top of the page. If the piece has since been removed from the build, the link opens the build with a line saying so, and shows the snapshot the link was made from when there is one.

### The piece menu

One menu, the same items in the same order, on every piece of every size, on every page where pieces appear: the build page, a quote or suggestion inside a comment, an attachment in an OpenBuilds post, a Library item, the map.

1. Copy (the prompt or the piece's text)
2. Copy link
3. Repost (RP series: posted pieces only, a build, session or step; never a draft's)
4. Comment on this <step|session|part>
5. Suggest an edit
6. Discuss in a space (CN-03: a post of the kind Discuss with the piece attached; its question is required)
7. Add to a draft
8. Save
9. Watch (CN-03: Everything, Suggestions only, Only when mentioned or Mute, the chosen one ticked)
10. Rebuild from here

The builder of the build sees Edit in place of Suggest an edit. Items that don't apply to a size are left out, never shown greyed; today Discuss in a space and Watch are on a step only (and Watch on the build). OpenBuilds posts already have a step menu (`PostStepMenu.tsx`: Reply on this step, Show replies on this step, Add to a draft) and the Add to a draft menu (`AddToDraft.tsx`); build pieces get the same menu, and the two converge on the list above. Today steps on the build page have only Copy.

### Origin and credit

A piece carried anywhere keeps where it came from: build, builder, and the piece's own id.

- **Published work is referenced, drafts are copied.** The rule `src/lib/openbuilds/attach.ts` already follows for post attachments applies to every carry: a published piece is stored as a reference (`build_id` plus `node_id`, `session_key` or `part_key`); a draft piece is copied into a snapshot, because readers can't open someone else's draft.
- **A quote or suggestion also keeps what the piece looked like.** Builds are edited in place with no version numbers, so a bare reference can silently change meaning when the builder edits. A quote or suggestion stores a snapshot of the piece as it was when the comment was posted, beside the reference. When the live piece differs, the comment shows the snapshot with "Changed since" and a link to the current piece.
- **Copied nodes keep `source_ref`.** When a piece lands in a draft (Add to a draft, Rebuild, Use this), its nodes carry `source_ref` back to where they came from.
- **Credit is shown, not hidden.** A rebuild shows "Rebuilt from … by @…". A piece added from someone else's build shows "From <build> by @<builder>" on the piece in the composer and on the posted build. A used suggestion shows "Suggested by @<name>" on the step.
- **Credit outlives the thing that earned it.** Credit is stored on the build that took the piece, not read from the comment, rebuild or draft it came from. Deleting the suggestion or the rebuild later doesn't remove it.
- **Posting a build means others may reuse it.** The Post step says so in one line: anyone can copy it, quote it, suggest edits to it and rebuild it, with credit. Without a stated permission, reuse and credit have nothing to stand on.

## 4b. One step tile, everywhere

Every place a step appears draws the composer's own tile (`BuildList.tsx`, `tileRecipes.tsx`, `StepTile.tsx`), never a second design: the build page, the map, a quote or suggestion in a comment, an attachment in an OpenBuilds post or reply, Line up steps, a Home or Builds card that shows steps, a Library item, Activity.

The tile's key text sits on the notepad colour, the tile's top tonal layer:

| Layer, bottom to top | Token | Holds |
| --- | --- | --- |
| Page | the page surface, as the site draws it | |
| Panel | the column surface the List sits on | |
| Part outline | `t.hairline`, 1px, radius 14 | a part's group |
| Tile | `t.module`, radius 12 | number, kind, title, Uses, footer |
| Control | `t.control` | number badge, Uses chips, titled box rows, code well |
| **Notepad** | `t.notepad`, edge `inset 0 0 0 1px t.notepadEdge`, radius `r.card` | **the step's key text**: a prompt's words, a system prompt's words, an agent's instructions, a manual step's lines, a quoted or suggested piece's text |
| Selected | `SELECT_RING` (`t.brandAccent`) | the selected tile's ring and filled badge |

The Response line stays under the notepad layer in `t.text2`. The notepad window itself (`Notepad.tsx`) already uses `t.notepad`, so a titled box row on a tile opens a window of the same colour as the words it came from.

A tile carries no more than its counts. Credit ("Suggested by", "From … by @…"), the used suggestion, comments and every optional detail are read in the step's window, the way a builder adds them in the composer's window.

## 5. Comments carry work, not just words

Today the comments panel (`src/components/social/Comments.tsx`, table `build_comments`) holds text only: oldest first, replies one level deep, Reply, Report, Edit and Delete. Keep all of that. Add work.

A comment can carry one of these, chosen in the comment box:

| Carries | How it's made | How it shows |
| --- | --- | --- |
| Nothing | Type and post | Text, as today |
| A quote | Comment on this step (or session, part) from the piece menu | The piece as a small tile above the text, linking to its address |
| A suggestion | Suggest an edit from the piece menu: the piece opens editable in the box; change the prompt, model, tool or text; add a note | The edited piece as a tile with its changes marked against the original, then the note. The builder sees Use this |
| An output | Attach an image, file or text the build produced for you | The output under the text, with the step it came from if picked |

Rules:

- A suggestion is for one piece. A whole new version is a rebuild. If a suggestion covers more than one part, offer Rebuild from here instead.
- Use this opens the builder's build in the composer with the suggested piece beside their own, paired by `matchNodes`. They post the edit as usual. The suggestion then shows "Used" and the step shows "Suggested by @<name>".
- If the piece has changed since the suggestion was made, Use this shows three versions: the piece as it was, the suggestion, and the piece as it is now. The builder picks. A later edit is never overwritten silently, and the change can be undone like any other edit in the composer.
- A suggestion has two states only: open, and Used. No votes, no ranking, no resolve deadline.
- A used suggestion is shown on the step itself, not only in the thread. A reader shouldn't have to read the comments in time order to find what changed a step.
- Each piece shows its own conversation count where the piece is: "3 comments · 1 suggestion", or nothing when there are none. The counts per node are already fetched (`usePartCommentCounts`) and drawn nowhere today.
- Comments stay in time order. No likes, pins or Top sort on comments.
- Deleting a comment never deletes other people's work. Today deleting a comment deletes its replies; once replies can carry suggestions, outputs and rebuilds, deleting a comment removes its own words and keeps the replies, under "Comment deleted".
- Moderation stays as it is: Report, five reasons, `content_reports`, admin `resolve_report`, `is_hidden`.

The storage should reuse the post attachment shape (kind, `build_id`, `node_id` or `session_key` or `part_key`, snapshot) rather than invent a new one, plus a flag that marks a suggestion and `used_at`, `used_by`. That needs a migration; write it, don't apply it.

## 6. Rebuilds credit their source and can start anywhere

Keep the mechanics in `src/lib/build/rebuild.ts`: `startRebuild` forks and freezes the credit, `getRebuildDraft` stops a second draft of the same build, `changeSet` and `matchNodes` compute what changed, `serialiseChangeSet` writes the Δ lines ("Δ Changed the prompt 'Build the homepage'"), `rebuildReadiness` refuses an unchanged copy, and `RebuildCredit` shows "Rebuilt from … by @…".

- **Start from any piece.** Rebuild from here on a step, session or part copies the whole build and opens the copy in the composer at that piece. The menu says so, so nobody expects only the remaining steps.
- **No stop page.** `/rebuild/<slug>` goes straight to the composer.
- **Say what changed.** A rebuild is posted with a one-line note from its builder saying what they changed and why, beside the Δ lines. A rebuild whose only changes are its title or description can be posted, but isn't shown in the feed or on Builds.
- **Mark every kind of change.** The composer marks steps Changed, Added, Removed or Moved. Where `matchNodes` isn't sure two steps are the same, it says so instead of guessing.
- **Show what changed everywhere.** The builder's note and the first Δ line travel with the rebuild: on its page, in the feed, in the source builder's Activity, on profiles, in the source's Rebuilds list. The full list of changes is one click away, not repeated on every card.
- **A rebuild can answer a comment.** When it started from a comment or a suggestion, posting it can reply there with the rebuild attached. Posting it again after edits updates that reply; it never posts a second one.
- **The source lists its rebuilds** under the build, newest first, each with its builder, note and first Δ line. Lineage (`/b2/<slug>/lineage`) and Compare (`/b2/<slug>/compare/<other>`) stay.

No counts move between a build and its rebuilds, and nothing is ranked as better.

## 7. OpenBuilds is for open conversations

OpenBuilds (`/openbuilds`) is where talk that isn't about one build goes: asking for a better prompt, asking for help with a step, sharing similar work, comparing approaches.

- A post or reply can attach work of any size: build, part, session, step (`AttachPicker.tsx` already offers all four), or an output.
- Attached work uses the same piece menu, so a reader can quote it, suggest an edit, add it to a draft or rebuild from it straight from the conversation.
- Compare starts with one pair: a suggested edit beside the step it came from, matched by its recorded origin (the suggestion's target and `source_ref`), never by position. Line up steps goes. Comparing many builds waits until correspondence is recorded and people ask for it.
- Four kinds of post (Ask for help, Request a build, Ask for feedback, Discuss). Prompts, models, harness bugs, news, LoRAs and papers are subjects, not kinds: they are tags.
- Requests for help replace Still open. A builder asks from a piece's menu; nothing is posted when a build is posted.
- Marking a post answered asks "What helped?": the starter may pick replies, add a note, or neither. Replies stay in time order.
- A reply owns its step: Add a step writes the step into the reply as a snapshot. No draft is made to hold it.
- A post about a build links to it, and the build lists "Discussed in <n> posts".
- A post has one state, Answered, set by the person who started it. No rewards, no closing dates, no prices.

## 8. Where each thing shows up

Every page shows the same piece the same way and links to its address.

| Page | Shows |
| --- | --- |
| Build page `/b2/<slug>` | The title and the post, open, each able to fold; in the head Rebuild, Copy, Download (`<slug>.md` for an AI, or the file to import), Save and Share, then Lineage only when there is a family, and Compare with the original on a rebuild; no Like and no Comment. The build by part and session, every session one row and folded, opened one at a time or by Expand all; every step with its menu and count, shown in full in place with Show all; any suggestion used on it. What you need grouped by kind, each row with its logo; picking a row lights the steps that use it, picking a step lights what it uses. The Map with Details beside it at 1024 and up: a click fills Details, a double click opens the step. The comments at the foot, their count as the heading; the build's rebuilds |
| Composer `/compose` | Your drafts, with pieces added from others marked "From … by @…"; suggestions to use side by side; rebuilds with Changed, Added, Removed and Moved marked on each step |
| Drafts `/drafts` | Your drafts, and Sessions sent in by the connector |
| Home `/` | Builds, rebuilds (with their note and first Δ line) and posts from people you follow or everyone; in Following, also what they reposted, once each with who did in a line over it. Reposts with words are in both. One item per build for new comments, shown only to the builder and to people who commented on that build |
| Builds `/builds` | Every build; filters by what was built, harness, model; a Rebuilt view |
| OpenBuilds `/openbuilds` | Spaces, posts and replies, carrying work of any size |
| Library `/library` | Saved builds and pieces, in collections, each linking to its address; an "edited" note when a saved build changes |
| Profile `/profile/<handle>` | A person's builds, rebuilds, posts, reposts and replies |
| Activity `/notifications` | What happened to your work, each row linking to the piece |
| The connector `/connect` | An MCP server that sends a harness conversation to Sessions on Drafts |

Counts shown anywhere are social counts only: comments, suggestions, rebuilds, reposts, saves, likes, followers. Each shows on the thing it counts, in the same words on every page, and only when it's above zero.

One exception: a Library item says "Used in n" (the builds, and topics, a saved piece has been put into). It is about the saver's own work, not how popular a thing is, so it stays.

The build page and the composer share components, tiles and ids. They don't have to share a layout: the build page is for reading and reusing, the composer for making. Show enough of each step on the build page to follow the build without selecting anything.

## 9. Notifications

Tell the people a thing is about, and link to the piece.

| When | Who | Words |
| --- | --- | --- |
| A comment on your build | The builder | commented on your build |
| A reply to your comment | The comment's author | replied to your comment |
| A suggestion on your build | The builder | suggested an edit to Step 4 of <build> |
| Your suggestion was used | The suggester | used your suggestion in <build> |
| A rebuild of your build | The builder | rebuilt your build, with its note |
| A piece of your build added to someone's draft and posted | The builder | used Step 4 of your build in <build> |
| A reply to your post | The post's author | replied to your post |

`comment`, `reply` and `rebuilt` exist in `rc_notify` today; the others are new kinds.

- People who saved a build hear only that it was edited (Library's existing "edited" event), never its comments.
- Every notification row says why the person got it. Each build has Mute, so its builder or a commenter can stop hearing about it.
- Repeated events on one build group into one row.
- Moderation runs before notifications go out, so a hidden comment never notifies anyone.

## 10. Shared work can carry secrets

Builds come from real conversations, and comments carry outputs and files.

- Scan everything that arrives through the connector, an import or an attachment for keys, tokens and passwords, and ask the person to remove them before anything is posted.
- Never run a shared prompt, tool or file on the platform. Readers run builds in their own harness.
- A file in a build or comment shows its name, size and kind before download.

## 11. Two words still to decide

Comparable sites use different words for two of this skill's choices (research of December 2026). Decide each once, then update section 3 and remove the row here.

| This skill | Established elsewhere | Why it matters |
| --- | --- | --- |
| Rebuild | Remix (Replit, Thingiverse, Figma), Fork (CodePen, Observable), Copy & Edit (Kaggle), Duplicate (Hugging Face) | "Rebuild" can read as running the same build again rather than changing it |
| Use this | Accept (Google Docs, Notion), Apply (GitHub), Merge (Observable) | "Accept" is the word people already know for taking a suggested edit |

## 12. Words on the screen

- Name each thing by what it is, using the terms above. No creative labels.
- A heading states its fact ("14 comments", "3 rebuilds"), with no label above it and no subtitle under it.
- No page repeats a word: the nav item and the page heading don't both say the same thing.
- No em dashes. No buzzwords. Plain verbs on buttons: Post, Comment, Suggest an edit, Use this, Rebuild from here, Add to a draft, Save.
- Show only what the repo does or what this skill specifies. Mark anything proposed as proposed.

## 13. Check every change against these questions

1. Does it help someone share work, reuse it, rebuild it, talk about it, or help someone else? If not, it doesn't belong.
2. Does it use only the terms in section 3?
3. Does every piece it shows have its address, the piece menu, and its origin?
4. Does carried work keep its credit and its snapshot, and is published work referenced rather than copied?
5. Does every link open the piece it's about, and cope with a piece that has since changed or gone?
6. Is any count it shows a social count, on the thing it counts, hidden at zero?
7. Can deleting or editing anything remove someone else's work or credit? It mustn't.
8. Does it add anything from section 2? Then it's out.
9. Does it need a migration? Write it for Miles to apply; never apply it yourself.