<!-- Perplexity research, 18 December 2026. Signed upload links removed. -->

## Executive summary

OpenBuilds should distinguish a step from the things used or produced during that step, rather than treating every substantial thing as another step.

My recommendation is:

1. A step records an instruction or an explicit builder action.
2. Files, code, plans and workflows have one canonical home, normally inside the step that produced them.
3. A command the harness ran is a nested, addressable command record, not automatically another numbered step.
4. Reusing an output creates a reference to that particular version, not another copy of its content.
5. Numbers describe position. IDs provide identity.
6. Readers get a concise account by default, with the recorded detail available on demand.

This combines the most relevant patterns from notebooks, agent traces and developer histories. Jupyter associates typed outputs with a cell; Codex distinguishes a request from the items produced during it; LangSmith now offers a deduplicated conversation alongside its execution tree; Lovable links a saved version back to the message that produced it. None requires a generated file to become a second instruction merely because it deserves its own address or detailed view. [readthedocs](https://nbformat.readthedocs.io/en/latest/format_description.html)

The most consequential change to the working proposals is therefore to stop making Workflow and harness-run Command automatic top-level steps. Plan should remain a typed text output. These are recommendations for OpenBuilds, not universal rules stated by the comparison products.

I have treated your supplied description as the account of the real OpenBuilds pages, not as a substitute for inspecting a repository or conducting a live interface audit. Agent, Team and Tool internals, dataset design, classification, community behaviour and import routes remain outside this report’s redesign scope. [the supplied brief]

## 1. Findings by question

### 1. The unit

The clearest systems separate a container for work from its contents. Codex explicitly defines Thread → Turn → Item: a turn is one user request and the agent work that follows, while items include messages, commands, file changes and tool calls. Claude Code preserves messages, tool calls and results in its transcript; Gemini CLI records prompts, responses and tool inputs and outputs; Copilot separates session logs from the commits those sessions produce. Jupyter has three cell types, with code cells holding source, execution count and an output array; Deepnote similarly gives blocks their own IDs, content and outputs. In contrast, an iFixit guide step combines instructional bullets with supporting media, rather than modelling a full input/output exchange. The useful commonality is an identifiable parent with typed contents, not a requirement that every visible object be a peer. [readthedocs](https://nbformat.readthedocs.io/en/latest/format_description.html)

### 2. Nesting rule

Documented nesting usually follows causality, containment or explicit composition. Phoenix child spans point to their parent operation; Langfuse observations nest to reflect application structure; OpenAI tracing uses parent span IDs. Jupyter embeds outputs in the cell that generated them, whereas Node-RED explicitly turns selected nodes into a reusable subflow. Instructables keeps supporting files attached to the relevant instructional step. Particularly relevant to OpenBuilds, LangSmith distinguishes its full run tree from a trajectory in which each exchanged message appears once, and Braintrust’s grouped thread view similarly keeps tool calls with the request that started them. These support one canonical object with several ways to find it. They do not establish an industry-wide rule for “promoting” an output into a separate step. [readthedocs](https://nbformat.readthedocs.io/en/latest/format_description.html)

### 3. Kinds

Small structural vocabularies coexist with large presentation vocabularies. Jupyter has three cell types and four output types, with MIME bundles supporting richer representations. Notion uses one block envelope with typed payloads, parent information and optional children. Langfuse specialises observations; Phoenix specialises spans; Langflow groups components by purpose or provider; Node-RED extends a node palette; Flowise provides specialised nodes within a common flow model. Make distinguishes four broad module types rather than making every integration a new structural concept. Exact catalogue counts are not usefully comparable because plugins, integrations and product versions change them. For OpenBuilds, Command, Workflow and Plan need recognisable presentations, but not three new structural sizes or three unrelated storage systems. [readthedocs](https://nbformat.readthedocs.io/en/latest/format_description.html)

### 4. Folded view

The strongest documented pattern is content-specific summarisation with recoverable detail. Claude Code can show a command and output line count, collapse repeated MCP calls into a line such as “Called slack 3 times”, and expose a fuller transcript. Hex automatically collapses tool calls after an agent response while retaining links to the underlying cells; its notebooks also support labelled, collapsible sections. GitHub Actions supports titled log groups and step-level expansion. Colab separates showing, hiding and clearing output; Observable separately controls pinned code and hidden output; marimo separates code visibility from the visual output. These products do not share a documented eyebrow/title/footer grammar. OpenBuilds should define that grammar itself rather than infer one from screenshots. [code.claude](https://code.claude.com/docs/en/interactive-mode)

### 5. Numbering and addresses

Identity and position should be separate. Jupyter introduced required cell IDs to support identifying cells independently of their contents and placement; Deepnote explicitly stores both a block ID and a sorting key; Notion blocks use UUIDs. Schema.org likewise distinguishes an entity from its position in an ordered list. Braintrust documents object-ID permalinks because name-based experiment URLs can break after renaming, while Linear redirects old issue links after an issue identifier changes. GitHub adds another important distinction: a permanent code link identifies a particular version and line range, not simply the current file at that path. OpenBuilds should follow both lessons: stable piece IDs and explicit version references. [deepnote](https://deepnote.com/docs/deepnote-format)

### 6. Records versus instructions

The comparison products expose different operations for inspecting history and creating new work. Langfuse opens a recorded generation in a playground with its messages and model settings; Hex lets some no-code cells be duplicated as code; Kaggle makes saved notebook outputs available as inputs to later notebooks. Cursor documents checkpoints associated with requests and changes; Replit checkpoints capture development state; Bolt, v0 and Lovable expose version histories and restoration, with v0 explicitly creating a new latest version when older code is restored. These are useful distinctions, but their execution statuses and restoration promises should not transfer wholesale to OpenBuilds. A command’s exit code describes an occurrence; copying its command prepares a new occurrence. A workflow definition is not the same object as an execution of that workflow. [lovable](https://docs.lovable.dev/features/projects/history)

### 7. Imported versus authored

Provenance is often available as metadata rather than a universal visual badge. Jupyter AI records metadata about generated cells; Braintrust’s Codex integration records the origin and relevant tool versions of reconstructed spans; Linear can show document authors and version history. Deepnote makes an especially useful distinction between a shortened API preview and output that was truncated during execution and no longer exists in storage. OpenAI tracing can omit sensitive inputs and outputs, while Langfuse supports masking before export. OpenBuilds should distinguish source, authorship, extraction and subsequent editing, then separately distinguish display folding, source truncation and redaction. An “Imported” badge alone cannot explain all of those. [github](https://openai.github.io/openai-agents-python/tracing/)

### 8. Links and mobile

Workflow products make dependencies explicit, but not always in the same way. ComfyUI links output ports to input ports; Langflow uses typed ports; Node-RED uses wires; Make uses routes. Flowise V2 explicitly distinguishes the visual control path from data references to earlier outputs, which is an important warning against treating every line as “this file flowed here”. Hex shows returned variables beneath cells and reveals their downstream references. Mobile evidence is thinner: Bolt documents a reduced mobile version-history interaction without desktop preview, while an Observable migration discussion reports controls becoming inaccessible on a handheld screen. My inference is that OpenBuilds should make a readable list of named dependencies primary on phones, with its map as an alternative view rather than a prerequisite for understanding the build. [langflow](https://docs.langflow.org/concepts-components)

### 9. Evidence of what works

There is relevant usability research, but it does not validate a particular OpenBuilds card height or two-line clamp. Rule and colleagues’ notebook research found a tension between exploratory work and explanatory documents; their annotated-folding study involved 32 students and a multi-week deployment with three experienced analysts, finding benefits for navigation, comprehension and reuse. InterLink’s CHI 2025 research reports benefits from making relationships between explanatory text, code and outputs easier to navigate. Product documentation and changelogs provide weaker, complementary evidence: Braintrust describes a content-first trace redesign, and GitHub documents the limitation that log search includes only expanded steps. The defensible conclusion is to support lightweight grouping, recoverable folding and explicit relationships, then test the exact OpenBuilds presentation with its own readers. [braintrust](https://docs.braintrust.dev/changelog)

## 2. Proposed tile model

### 2.1 Separate structure, content and placement

Use two implementation families, without exposing a new vocabulary to builders:

| Implementation family | What it represents | Examples |
|---|---|---|
| Step | An instruction sent to a harness, or an explicit builder action | Prompt, code prompt, manual step, Check, manual Approval |
| Content | Something supplied, returned, configured or linked | Code, File, Dataset, Repository, Plan, Workflow, command record, system prompt, Tool, Agent, Team, Decision, Retrieval |

These are implementation families, not two replacement labels in the interface. Readers still see “Prompt”, “Command”, “Workflow” and the other familiar kinds.

Placement is a separate relationship:

- Sent with a step.
- Came back from a step.
- In place before a session.
- Used again by a later step.
- Selected as the build’s Result.

This is the same general separation seen in notebook cells and typed outputs, and in block or span envelopes with specialised payloads. The precise two-family model is my proposal for OpenBuilds. [readthedocs](https://nbformat.readthedocs.io/en/latest/format_description.html)

Crucially, “output” describes how something relates to a step. It does not have to be a separate file format or a fifth size of work.

### 2.2 The step-versus-output rule

Apply this decision in order:

1. Was an instruction sent to the harness?  
   Create a step.

2. Did the builder explicitly do something by hand, including a manual check or approval?  
   Create a step of the appropriate existing kind.

3. Was something supplied or returned during that work?  
   Put it inside that step as addressable content.

4. Was the same thing used later?  
   Link the later step to the existing version.

5. Was it configured before the conversation began?  
   Keep it in session setup, linked to the steps it applies to.

6. Is it what the whole build made?  
   Let Result point to it, without inserting another chronological step.

Size, importance, number of downstream uses and having a detailed window are not reasons to create a step.

This changes the three working proposals as follows:

| Working proposal | Recommended placement |
|---|---|
| Command the harness ran during Step 9 | A nested Command in Step 9, with its own address and menu |
| Command the builder ran independently | A Manual step with the Command presentation |
| Workflow exported by Step 13 | A nested Workflow output of Step 13 |
| Workflow supplied to a later step | A reference under that step’s Inputs |
| Plan proposed during Step 7 | A nested Plan output of Step 7 |
| Revised Plan returned during Step 9 | A new Plan version in Step 9, linked to the earlier one |

The command record contains an operation and its recorded response. It is not being reclassified as a generated file. Nesting preserves its causal relationship to the prompt, as agent trace models do, while keeping the main reading order at the level of builder instructions. [openai](https://developers.openai.com/codex/app-server/)

Do not place a command after some code merely because that makes the story look tidy. A command may have run before, between or after edits. Preserve the recorded order inside the step; use “Order not recorded” where the source does not establish it.

### 2.3 One canonical home, several references

A generated output should have one full tile in the chronological account: inside its producing step.

Elsewhere:

- The right-hand panel lists a reference to it.
- A later step lists it as an input.
- The map links to it.
- Result can select it.
- A comment or suggestion targets it directly.

These references open the same object and share its conversation count. They do not create separate content, comments or output counts.

For imported material whose producing step is unknown, allow a builder-reviewed placement within a session, labelled “Producing step not recorded”. Do not invent a prompt or a manual action to satisfy the structure.

Notion’s synced-block references demonstrate the underlying distinction between an original and another location referring to it, but OpenBuilds should not copy Notion’s live-sync behaviour across published rebuilds. A copied piece should retain a particular source version and credit, not silently change when its source changes. [notion](https://developers.notion.com/reference/block)

### 2.4 Card grammar

Use the same responsibilities across kinds:

| Area | Rule |
|---|---|
| Number | Position only. Never the database key. |
| Eyebrow | Kind plus at most two short, useful identifying facts. |
| Title | The thing’s name or the action’s subject. |
| Folded body | A short sample of the actual content, or a faithful structural preview. |
| Footer line | Relationship, reuse requirement or recorded circumstance, whichever matters most here. |
| Open control | One consistent way to open the details window. |
| Menu | The existing seven actions, on every addressable piece. |

Do not spend the title and body saying the same thing.

For a prompt without an authored title, use its first non-empty line as the title and start the body preview after it. Keep the unaltered full prompt in the window. An automatically suggested title is acceptable only as an editable description, not as a substitute for the recorded instruction.

For a nested output, its parent already establishes where it came from. Do not repeat “Made by Step 9” in its eyebrow, body and footer. Show that relationship once in the window, and on references outside the parent.

### 2.5 Kind-by-kind specification

The following tables form one specification, split for readability.

In the window column, every sequence starts with Inputs and ends with Facts → More details. Outputs appears where the piece has outgoing content or reuse links. Empty optional sections stay hidden as they do now.

“Copy as recorded” always means the shareable record after required secret removal, never an unredacted source.

#### Instructions and builder actions

| Base kind | Variant | Own step or nested | Eyebrow | Title | Folded body | Footer line | Window sections in order | Copy modes |
|---|---|---|---|---|---|---|---|---|
| Step | Prompt | Own step | Prompt; model only when it differs from session default | Authored title, otherwise first line | Next two lines of prompt | Variable count, when present | Inputs → Prompt → Variables → Outputs → Facts → More details | Prompt; with referenced inputs |
| Step | Code prompt | Own step | Code prompt · language | Authored title, otherwise first meaningful line | Up to three code lines | Variables or required context, when present | Inputs → Code prompt → Variables → Outputs → Facts → More details | Code; with referenced inputs |
| Step | Manual step | Own step | Manual step | What the builder did | Up to two lines of explanation | Location or prerequisite, if useful | Inputs → What the builder did → Outputs → Facts → More details | Instructions; with referenced inputs |
| Step | Manual command | Own step, as a Manual step variant | Command · shell, if recorded | Command in mono | Builder’s short explanation, if present | Ran locally · exit code · duration, when recorded | Inputs → Command → Output → Outputs → Facts → More details | Command; output; shareable record |
| Step | Check | Own step | Check | What was checked | Recorded criteria or method, not a site verdict | Number of linked commands, when present | Inputs → Check → Criteria → How it was tried → Recorded observations → Outputs → Facts → More details | Check instructions; recorded observations |
| Step | Approval | Own step when an explicit builder action | Manual step · Approval | What the builder approved | Recorded action or words | Scope of approval | Inputs → Approval → Outputs → Facts → More details | Recorded action |

#### Returned or supplied content

| Base kind | Variant | Own step or nested | Eyebrow | Title | Folded body | Footer line | Window sections in order | Copy modes |
|---|---|---|---|---|---|---|---|---|
| Content | Command record | Nested in requesting step | Command · harness | Command in mono | Optional short output excerpt | Exit code 1 · 1.8 s · 31 lines, where recorded | Inputs → Command → Output → Outputs → Facts → More details | Command; output; shareable record |
| Content | Text | Nested | Text | Supplied heading or neutral name | Up to two lines | Revision relation, if any | Inputs → Text → Revisions → Outputs → Facts → More details | Text; Markdown when available |
| Content | Plan | Nested in producing step | Plan · Proposed approach, or Recorded task list | Plan heading | First two items | 4 items · revised at Step 9 | Inputs → Plan → Recorded item states → Revisions → Outputs → Facts → More details | As recorded; as a fresh checklist |
| Content | Code | Nested as input or output; inside Manual step if hand-written | Code · language | Filename or code name | Up to three code lines | Recorded change count or revision relation | Inputs → Changes → Resulting code → Outputs → Facts → More details | Resulting code; patch when available |
| Content | File | Nested as input or output | File · format · size | Filename | Thumbnail or useful preview, otherwise no body | Reuse requirement, if any | Inputs → File preview → Outputs → Facts → More details | Relevant text or link; download separately |
| Content | Workflow | Nested as input or output | Workflow · platform · node count | Workflow name | Up to three node names, then “2 more” | Connect Notion and Mailchimp | Inputs → Workflow → To use it → Outputs → Facts → More details | Native definition when available; setup instructions; download separately |
| Content | Dataset | Nested or referenced | Dataset · format or source | Dataset name | Recorded role, not a new sample-card design | Access condition | Inputs → Existing dataset content → Outputs → Facts → More details | Existing dataset copy modes |
| Content | Repository | Nested or referenced | Repository · host | Repository name | Description and relevant path | Pinned commit or “Version not pinned” | Inputs → Repository → Relevant files → To use it → Outputs → Facts → More details | Pinned reference; setup instructions |

#### Definitions, setup and Result

| Base kind | Variant | Own step or nested | Eyebrow | Title | Folded body | Footer line | Window sections in order | Copy modes |
|---|---|---|---|---|---|---|---|---|
| Content | System prompt | Session setup or explicit supplied/returned content | System prompt · scope | Recorded name | Up to two lines | Version or variables | Inputs → System prompt → Applies to → Variables → Outputs → Facts → More details | Text; with variables |
| Content | Tool | Session setup or referenced content | Tool · connection kind | Tool name | Existing short description | Existing connection note | Inputs → Existing Tool sections → Outputs → Facts → More details | Existing modes |
| Content | Agent or Team | Setup, supplied content or returned definition | Agent or Team · recorded pattern | Name | Existing role or member summary | Existing limits or prerequisites | Inputs → Separately redesigned content → Outputs → Facts → More details | Existing modes |
| Content | Decision | Application configuration, attached or referenced | Decision · question form | Question or decision name | Recorded choices or response shape | Model or service used | Inputs → Question → Choices or response shape → Outputs → Facts → More details | Configuration; question |
| Content | Retrieval | Application configuration, attached or referenced | Retrieval · source | Retrieval name | What is searched and what comes back | Access or setup requirement | Inputs → Retrieval → To use it → Outputs → Facts → More details | Configuration; query when available |
| Content reference | Result | Build level, not another chronological step | Result · medium | Result name | Appropriate preview | Access condition | Inputs → Result preview → To use it → Outputs → Facts → More details | Relevant link or content; download separately |

Two qualifications matter:

- “Changes” exists only where a trustworthy earlier version is available. Do not manufacture a patch from incomplete excerpts.
- Workflow previews must preserve branching and loops. A chip strip with arrows is suitable only for a genuinely linear path. ComfyUI and Flowise document graphs whose meaning cannot be reduced to a simple left-to-right sequence. [flowiseai](https://docs.flowiseai.com/using-flowise/agentflowv2)

### 2.6 Numbering and addresses

Keep the existing address form:

```text
/b2/<slug>#node-<id>
```

Give every step and nested piece its own immutable ID.

Use:

- `7` for the step.
- `7.1`, `7.2`, `7.3` for its addressable child pieces in display order.
- Plain group headings such as “2 inputs” and “3 outputs” to explain their roles.
- A reference to an existing piece’s label when it is used again, not a new number that suggests a new object.

Additional rules:

1. Compute display numbers from the current published order.
2. Store comment and suggestion targets by ID.
3. Store inserted references as IDs and render their current labels.
4. Preserve a revision identifier and quoted excerpt for comments about exact content.
5. Preserve old piece IDs when removing duplicate representations.
6. Give a genuinely removed piece an addressable notice, without retaining redacted secrets.
7. Do not try to repair arbitrary prose such as “see step eleven” automatically.

If both duplicate File cards already have comments, merge their discussion targets through an alias mapping. Do not discard one set of comments.

Jupyter and Deepnote provide strong precedents for separating identity from order; GitHub’s version-specific permalinks provide the precedent for distinguishing a stable object from a particular state of it. [deepnote](https://deepnote.com/docs/deepnote-format)

### 2.7 Long builds and mobile

Use three reading depths, not a new navigation system:

- Session overview: session title, harness and a concise count such as “5 steps · 8 outputs”.
- Folded steps: the standard card grammar above.
- Detail: the existing window.

Within a step, collapse repetitive imported activity into a labelled group such as “6 commands”. The group is a display convenience, not another addressable size. Each command inside retains its address.

At 375 pixels:

- Stack number, eyebrow and title rather than forcing everything into one header row.
- Keep the menu reachable without hover.
- Show a short vertical node list for workflows.
- Wrap dependency references, then offer “3 more inputs”.
- Open the details window as a full-width sheet or page.
- Keep horizontal scrolling inside code and terminal content, not across the whole page.
- Make the session outline available through a compact contents control.
- Expand ancestor groups automatically when opening a deep link.

Search must include folded recorded content and open the relevant group when a result is selected. GitHub Actions’ expanded-only search is a documented limitation to avoid, not a pattern to copy. [github](https://docs.github.com/en/actions/how-tos/monitor-workflows/use-workflow-run-logs)

These are proposed defaults to test. The research supports annotated folding and navigable relationships, not these exact line limits. [hal](https://hal.science/hal-01863692v1/file/aiding-reuse-computational-author-version.pdf)

## 3. Recommendations on the two open decisions

### Plan’s home

Use Plan as a presentation variant of a text output, sharing text/Markdown storage and optional file backing, but do not require a fictitious file or list every inline plan under “files”. This retains a readable, addressable plan and its recorded revisions without conflating a proposed approach with a task tracker or implying that recorded completion states establish accomplishment; Claude Code itself distinguishes plan files from its task list. [code.claude](https://code.claude.com/docs/en/interactive-mode)

### Command and Check

Store one relationship from the Check to each relevant Command, then derive the Command’s “Listed in” backlink, allowing several Checks to reference the same Command. This gives readers two-way navigation without maintaining two competing relationship lists, and the wording must remain “Listed in”, not “Proves”, because the link expresses the builder’s association rather than a site judgement.

## 4. What to change on the real pages

The list below starts with presentational changes and progresses towards persistence changes. Migration requirements are conditional where the supplied brief does not reveal the existing database schema. [the supplied brief]

1. `/b2/<slug>` · step header · apply one eyebrow/title/body/footer grammar and remove repeated facts.
2. `/b2/<slug>` · prompt preview · stop repeating the first line as both title and body.
3. `/b2/<slug>` · nested outputs · give each nested piece the same menu and conversation affordance as a top-level card.
4. `/b2/<slug>` · duplicate output cards · render one canonical nested output and replace the second full card with a reference during transition.
5. `/b2/<slug>` · Command · place harness-run commands inside their requesting step rather than automatically inserting numbered steps.
6. `/b2/<slug>` · Workflow · render the exported workflow once inside its producing step.
7. `/b2/<slug>` · workflow preview · replace a universal arrow strip with a short node list, preserving branch information.
8. `/b2/<slug>` · session header · use one concise step/output count and move “Length: 8 messages” into session details.
9. `/b2/<slug>` · sessions · add collapse/expand controls and a compact session outline.
10. `/b2/<slug>` · repeated activity · fold consecutive imported commands under a counted disclosure without changing their identities.
11. `/b2/<slug>` · flow pills · show named references with direction and source, not colour alone.
12. `/b2/<slug>` · right-hand panel · make file and workflow entries references to the canonical pieces.
13. `/b2/<slug>` · “Before you send it” · name the exact referenced output version and distinguish paste, attach and connect.
14. Details window · section order · retain Inputs → content → Outputs → Facts → More details, adding only relevant content-specific sections.
15. Details window · Command output · distinguish “16 lines folded”, “Source output truncated” and “Secrets removed”.
16. Details window · Plan copy · label the reusable option “Copy as a fresh checklist” and reset recorded completion states only in that copy.
17. Details window · Workflow footer · show “Open in n8n” only when there is a supported destination, otherwise offer the native download and instructions.
18. `/compose` · Add step · keep Prompt and Manual step prominent, with code prompt, Check and Approval as explicit alternatives.
19. `/compose` · Add content · move File, Dataset, Repository and Workflow into the selected step’s add-content route, retaining searchable shortcuts.
20. `/compose` · Command shortcut · ask whether the builder ran it or the harness ran it, then create the appropriate placement.
21. `/compose` · Plan · keep it import-derived and editable after review, without adding a blank Plan form.
22. `/compose` · right-hand column · reuse the existing sections for both nested and top-level selections.
23. Map · output representation · show outputs within their producing step and draw use-links to later steps.
24. All reading and composing pages · mobile · stack headers, remove hover dependence and use a full-width detail surface.
25. Search and deep links · folded pieces · search all shareable recorded text and reveal the target’s ancestors.
26. Persistence · canonical output ownership · backfill the producing-step relationship and duplicate aliases. Migration required if duplicates are separate records.
27. Persistence · references · store input links and “Before you send it” references by piece ID and version. Migration required if currently stored as numbers or free text.
28. Persistence · comment targets · preserve piece identity, revision and quoted context. Migration required if those fields are absent.
29. Persistence · provenance · store source location, extraction method and builder edits separately. Migration required if current metadata cannot represent them.
30. Persistence · content completeness · store source truncation, redaction and unknown completeness independently; keep ordinary folding in view state. Migration required if absent.
31. Persistence · Check/Command relationship · store one relationship and derive its inverse. Migration required if no existing relation supports it.
32. Persistence and import review · sanitisation · scan before any database, object-storage, search-index, analytics or diagnostic-log write, including temporary proposal storage.

Do not begin with a wholesale table rewrite. A shared rendering adapter can introduce the new presentation over existing records, followed by small migrations for relationships the current schema cannot represent.

## 5. What should not change

### The build hierarchy

Keep build → part → session → step. Parts and sessions already provide the grouping that notebook research finds useful, without requiring builders to organise another layer. [the supplied brief]

### The shared card, details window and composer selection

Keep one selectable piece, one familiar window and the matching composer detail column. Zapier’s editor similarly uses an overview with selected-step details, and notebook products repeatedly separate compact content from deeper inspection. [marimo](https://docs.marimo.io/guides/editor_features/overview/)

### Inputs and Outputs

Keep explicit input references and reuse links. Typed connections and named downstream references are central to ComfyUI, Langflow and Hex, and are more useful than merely placing related cards next to each other. [langflow](https://docs.langflow.org/concepts-components)

### Optional detail and short authoring paths

Keep the reader’s view limited to filled sections, with optional authoring detail behind a deliberate action. Do not turn model-card or project-documentation templates into compulsory forms: Hugging Face demonstrates that readable Markdown can coexist with structured metadata, while notebook research cautions that preparing explanations already adds work. [adamrule](https://adamrule.com/files/papers/chi_2018_computational_notebooks_camera_ready.pdf)

### Neutral recorded facts

Keep exit codes, task states, dates, source notes and unknown values factual. Do not inherit trace dashboards’ scoring, traffic-light status language or evaluation framing merely because their nesting model is useful.

### The same seven-item menu and attribution

Keep Copy, Copy link, Comment on this, Suggest an edit, Add to a draft, Save and Rebuild from here on every piece. Nested placement must not reduce a piece’s usefulness, addressability or credit. [the supplied brief]

### One Result

Keep the single build-level Result, but let it reference the appropriate output rather than duplicate it. Hugging Face’s model and Space documentation is a useful reminder that a reusable deliverable can have its own descriptive view without becoming another action in a chronological account. [huggingface](https://huggingface.co/docs/hub/model-cards)

## 6. Risks and safeguards

| Risk | How it could confuse or fail | Safeguard |
|---|---|---|
| Nested means unimportant | Readers overlook a workflow or plan because it is not a full peer card | Keep its name visible, give it the normal menu, and list reusable files/workflows in the panel |
| Command chronology looks invented | Moving a command after code implies an order the transcript does not establish | Keep source order within the requesting step; disclose missing order |
| “Step” becomes two different things | Some numbered steps are instructions while others are generated objects | Apply the step rule consistently, including existing generated Code and File cards |
| One filename is treated as one version | Later code silently replaces the version a comment or downstream step used | Reference particular versions; show revision relations |
| One object has several comment counts | Panel, nested tile and later input appear independent | Resolve all references to the same canonical piece |
| Plan states look like achievement | “Completed” reads as OpenBuilds confirming the work | Label states as recorded, identify their source and time, and avoid completion totals or ticks |
| Copy changes history | A reusable checklist overwrites the original task states | Keep the record unchanged; transformation happens only in the copied material |
| Workflow arrows imply a linear process | Branches, loops or data dependencies disappear | Use a node list by default; draw edges only from interpreted structure |
| A workflow looks ready to run | “Importable” is mistaken for fully configured or safe | State what must be connected and replaced; attribute format recognition without claiming execution |
| Folding looks like loss | Readers think hidden lines are absent | Show an exact folded count only where known, with a working reveal control |
| Missing content looks recoverable | “Show all” promises source text that was never captured | Separate display folding from source truncation and redaction |
| Phone layout hides relationships | Chips and deep indentation consume the screen | Limit visual nesting, use vertical references, and retain textual direction |
| Imported facts look endorsed | “From the session log” becomes a verification badge | Use quiet provenance text and distinguish extraction from builder-written explanation |
| Setup becomes more steps | Future setup reports add another chronology of configuration objects | Keep setup as applicability relationships unless the builder actually changed it during the build |
| Dead end becomes another structural family | A discarded approach creates special cards, statuses and copying rules | Treat it provisionally as an annotation on existing pieces, pending the separate research |
| Deduplication removes real history | Similar-looking outputs are merged despite different versions or origins | Merge only established duplicate representations; otherwise retain both and link revisions |

Credential handling deserves particular care. n8n warns that exported workflow JSON can contain credential names and authentication headers, while Make’s connection-free blueprints still contain settings and mapped values. “The platform normally excludes credentials” is therefore not a sufficient sanitisation rule. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import)

Likewise, source provenance and content completeness are independent. A faithfully imported excerpt can still be incomplete, and a complete shareable record can still have secrets removed.

## 7. Evidence limits and implementation checks

The documentation establishes data models and available interactions more strongly than it establishes their usability.

Three limits matter:

- The notebook studies concern analysts and collaborators, not specifically non-programmer AI builders. Their findings justify testing grouping and folding, not assuming identical behaviour on OpenBuilds. [hal](https://hal.science/hal-01863692v1/file/aiding-reuse-computational-author-version.pdf)
- Several products expose rich execution and evaluation interfaces. OpenBuilds should borrow their identity, containment and navigation patterns, not their purpose.
- Product behaviour changes. Observable’s documentation and migration discussion show that code/output hiding can become confusing during a redesign; restoration also means different things across Replit, Bolt and Lovable. OpenBuilds should describe its own copy and rebuild behaviour precisely rather than use those products’ terms as guarantees. [lovable](https://docs.lovable.dev/features/projects/history)

Before treating the redesign as settled, test the supplied CLI and newsletter examples at desktop and 375-pixel widths. Ask readers to:

1. Find the workflow and explain which prompt produced it.
2. Find the exact code version used by a later command.
3. Explain whether exit code 1 says the build is wrong.
4. Copy a plan for new work without carrying over completion states.
5. Open an output comment after a preceding step has been inserted.
6. Find a command inside a collapsed group through search.
7. Distinguish an output reference from another generated output.

These tasks test the unresolved structural questions directly, without introducing scores or verification into the product.

## Conclusion

The central problem is not an insufficient number of tile kinds. It is that placement currently mixes instructions, recorded activity and produced things.

Keep the existing hierarchy and interface components. Give every piece a stable identity, keep each output in one canonical place, and let references carry it into the panel, later steps, comments, copies and rebuilds.

Under that rule, Plan is a text-output variant, Workflow is a reusable output, and a harness-run Command is an addressable record inside the step that requested it. That is the smallest coherent change that resolves duplication, numbering and kind growth without turning OpenBuilds into a trace dashboard or making builders fill in more forms.