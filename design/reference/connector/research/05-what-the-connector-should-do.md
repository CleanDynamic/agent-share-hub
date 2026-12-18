# What the OpenBuilds MCP server could become

## Executive summary

The strongest opportunity is not another agent that knows how to code. It is a service that can answer:

> Show me the relevant part of someone’s actual work, what it depended on, what happened around it, and how to carry it into mine without losing the context or credit.

Documentation servers explain an API. GitHub exposes code and issues. Memory tools preserve notes. Observability tools explain runtime failures. OpenBuilds can connect the missing middle: the prompts, inputs, outputs, setup, failed approaches and human choices that turned an intention into a result. The surveyed tools establish those adjacent capabilities; they do not establish that nobody else is attempting this combination. [1486][1669][1691][1717][1733]

My five first product experiences would be:

1. Turn this session into something I can share.
2. Find the missing middle of a build like mine.
3. Take just this piece, with what it needs and its credit.
4. Ask a person for help without explaining everything again.
5. Leave a useful handover for my next session or harness.

These should be five experiences built on a small set of tools—not five sprawling autonomous systems.

The unusual ideas worth keeping for later are:

- an input-to-output path explorer;
- a “what came immediately before this?” search;
- a comparison of recorded approaches without ranking them;
- a tour of one technique across several builds;
- a private record of rejected approaches, with their original reasons;
- a setup difference sheet;
- a portable, attributed reuse capsule;
- a browser-reviewed “three questions would make this understandable” interview.

Avoid promising “find the fix”, “restore lost work”, “same setup installed”, or “this still works”. The evidence supports helping people inspect, carry, explain and discuss work—not guaranteeing outcomes.

### Evidence date and an important qualification

All sources cited below were checked on December 18, 2026.

I cannot responsibly call these the statistically ten most common struggles. The public material is a purposive sample, not a representative survey. Search results overrepresent complaints, launches and self-promotional tools. Several posts explicitly advertise a product; I have not treated their claims of prevalence or effectiveness as independent evidence.

The defensible result is ten recurring problem patterns, with their observed breadth and limitations. Reddit, Cursor’s forum, n8n’s forum and Replit’s forum supplied the strongest concrete examples. Hacker News and X provided corroborating discussion, but weaker evidence of frequency. YouTube search mostly surfaced tutorials and marketing rather than inspectable comment discussions; Discord was not sampled. I have not presented those gaps as completed community research.

## 1. The ten strongest recurring struggles

The phrases below are synthesized descriptions, not quotations attributed to individuals.

| ID | Struggle, in the builder’s terms | Evidence of the need | How common can we say it is? | What OpenBuilds could usefully do |
|---|---|---|---|---|
| S1 | I keep explaining the same project again. | Repeated 2026 discussions describe cold starts, forgotten constraints and handover documents. A Cursor Projects account describes notes being written but rarely consulted. [1518][1540][1547] | Broadly recurring across the retrieved coding communities; no population rate established. Some threads are promotional, so independent replies and product behavior matter more than the opening pitch. | Return a small, selected handover tied to actual pieces—not an enormous permanent memory dump. |
| S2 | The next session tries things we already ruled out. | November Claude discussions specifically distinguish the current plan from rejected options and the reasons they failed. [1531][1533] | Repeated within the retrieved Claude discussions; narrower evidence than S1. | Preserve “tried, rejected, why” as sourced notes and let the next builder choose to carry them. |
| S3 | The AI keeps fixing around the problem. | A vibe-coding discussion describes workflows that run but produce the wrong result. n8n support replies ask for exact node/input/error context. Bolt’s own guidance warns against repeatedly pressing automatic fix. [1469][1522][1293] | Cross-community recurring pattern, corroborated by vendor guidance; not evidence that every loop has the same cause. | Find comparable steps and assemble a precise help packet; do not pretend to diagnose production from a vague error string. |
| S4 | My code survived, but the useful history did not. | Cursor reports distinguish files on disk from missing or inaccessible conversation context. Its export can intentionally omit tool/terminal material. Replit documents that Agent history does not travel with a project copy. [replit](https://docs.replit.com/teams/identity-and-access-management/manually-copy-projects) | Multiple reports plus documented export boundaries. This supports a real portability problem, not a claim that all history is permanently deleted. | Preserve selected source bundles and make their omissions visible. Do not market OpenBuilds as a complete backup service. |
| S5 | Switching harnesses means starting over. | 2026 handover tools are being built around this friction; builder accounts also describe multi-tool processes with manual transfer between chat and coding tools. [1475][1477][1635] | Repeated and plausible, but several sources are product announcements. Need is stronger than evidence for any proposed solution. | Carry intent, selected work, unresolved questions and credit—not simulate a native resume format. |
| S6 | The workflow imports, but the setup does not. | n8n discussions repeatedly concern credentials, environment changes and empty credential mappings after import. ComfyUI discussions identify missing custom nodes and overlapping node packs. [1524][1645][1648][1555][1556] | Strong within automation/media reuse; not a universal coding-harness complaint. | Produce a setup checklist with accounts, permissions, versions and missing items. Never copy secret values. |
| S7 | I can find examples, but not one close enough to my situation. | Local-model discussions ask for complete practical setups, not just model names; n8n users ask where to find usable workflows; media discussions seek specific node/model combinations. [1557][1560][1527][1510] | Repeated in different domains, but “search failed” is not consistently measured. | Search by job, inputs, outputs, constraints and recorded setup—not only title and tags. |
| S8 | I need one part, not the entire project. | n8n troubleshooting advice explicitly recommends the failing node, exact input and error rather than an entire workflow. Figma’s MCP design similarly supports selection-level context and a lightweight outline for oversized selections. [1522][1663][1672] | Direct evidence in workflow support; strong adjacent product validation. | Make a reusable slice: the selected piece, its explicit dependencies and what remains missing. |
| S9 | I want help, but I cannot safely paste everything. | n8n’s official export documentation warns about credential names and pasted authentication headers. Community discussions describe the risk of quick-test tokens entering exported JSON. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) | Clear safety need; public sources do not tell us how often people abandon sharing because of it. | Local preflight, limited excerpts and a final public preview. Never call a scanner guarantee “safe to share”. |
| S10 | I can show what I made, but explaining how is another job. | A detailed build account describes a long multi-tool process and plans to explain it later. Requests for complete transcript export and documented losses in project copying show the mechanical work involved. [replit](https://docs.replit.com/teams/identity-and-access-management/manually-copy-projects) | Evidence of effort and missing tooling; weaker evidence of prevalence. Treat “will post if we remove the effort” as an OpenBuilds hypothesis to test. | Create a source-linked draft with a manageable review, not a fabricated success story. |

### What these patterns do not establish

They do not establish:

- that users need another global memory product;
- that more context is always better;
- that a particular model is worse;
- that a missing UI transcript means the underlying work is gone;
- that importing history will automatically produce a good build;
- that an agent should answer people on the community’s behalf.

A useful correction emerged in the Cursor evidence: some apparent losses are presentation/indexing or model-context changes; others are acknowledged failures. OpenBuilds should distinguish “not visible”, “not in current context”, “not exported” and “not recoverable”. [1542][1546][1549]

## 2. What existing servers teach us

I verified the capabilities and distribution routes below. I did not establish comparable installation or retention figures, so the “repeat value” column is my product interpretation—not a measured explanation of why users keep each server installed.

| Pattern/server | Documented job inside the harness | Likely repeat value | The OpenBuilds interpretation |
|---|---|---|---|
| GitHub | Find code/issues, inspect repositories, manage PRs and related work; toolsets constrain capability. [1485][1486] | Access to the actual work object rather than pasted summaries. | Give every piece a stable address and return exact selected material. Do not rebuild GitHub. |
| Figma | Retrieve context for a chosen layer/selection, inspect metadata and reuse real design-system components. Figma explicitly distinguishes server context from the agent’s implementation work. [1663][1669] | Selection-level context that generic screenshots lose. | “Use this step” should mean a precisely selected unit, not an entire build dump. |
| Notion | Search/read workspace material, create documents, query databases, use skills and manage related work. [1653][1654] | Persistent, addressable context. | Preserve work and explanations, but avoid becoming a second general notes workspace. |
| Linear | Read and change issues/projects/comments; documented workflows include bug investigation and work-history timelines. [1673] | Connect an in-progress task to its history and relationships. | Help a builder ask a focused question or explain a change, without turning OpenBuilds into an issue tracker. |
| Sentry | Bring errors and telemetry into agent debugging; Seer combines issue and code context. [1691][1683] | Concrete failure context. | Link a voluntarily selected error to comparable shared work. Do not ingest production telemetry by default or compete with incident diagnosis. |
| Vercel | Inspect deployments and logs; deployment cards have text fallbacks. [1703][1704] | Answer “what happened at deployment?” without leaving the task. | Capture a selected deployment event and its relevant excerpt, not a claim that the whole build is verified. |
| Supabase | Query/manage authorized projects, with project scope, read-only mode and feature groups. [1693][1698] | Access to real schema and project state. | Prefer narrow, purpose-built access. OpenBuilds must never expose its developer-management access to users. |
| Hugging Face | Search models, datasets, Spaces and papers; selected Spaces expose executable community tools. [1723][1724] | Discover an artifact and its surrounding metadata. | Show where a model/dataset was used in a real build; do not become another model leaderboard. |
| Context7 | Resolve a library and retrieve relevant, version-aware documentation. [1717] | Reduce stale API guessing. | Find recorded examples and identify their versions. Leave authoritative API explanations to documentation sources. |
| Documentation servers | Search followed by targeted reading of a bounded documentation corpus. [1661] | Small, relevant extracts. | Build outline → piece → exact content is better than “download everything”. |
| Knowledge-graph memory | Persist entities, relationships and atomic observations across chats. [1733] | Avoid repeated explanation. | Preserve source-linked work and explicitly chosen handovers, not inferred personal profiles. |
| Prompt/context hubs | Retrieve versioned prompts or agent/skill snapshots; tags may move while commits pin content. [1267][1275] | Reuse without repeatedly copying text. | Ship a pinned copy with attribution, dependencies and adaptation notes. |
| Skill/plugin libraries | Package repeatable procedures and optional executable components. [1390][1205] | A reusable method rather than a single answer. | Offer inspected source and bounded export first; no automatic installation from a shared build. |

### The most important competitive conclusion

Do not make “memory”, “search”, “skills” or “debugging” the whole proposition. All are crowded categories.

The distinctive asset in your design is the common shape:

```text
instruction → inputs → outputs → later reuse
                + session setup
                + builder explanation
                + conversation about the piece
```

That shape enables questions ordinary document search answers poorly:

- What did they send with this prompt?
- Which earlier output did this step use?
- What happened between the first draft and this result?
- Which setup details would I need to replace?
- How did their rebuild differ from its source?
- What did the builder say when someone asked about this exact piece?

This is a defensible direction, not a proven moat. It depends on enough builders publishing those relationships accurately.

## 3. How to judge the ideas

The scores below are internal planning judgments. They are not scores for builds, builders, models or contribution quality.

- N, need: 1 = tentative; 2 = bounded/repeated need; 3 = strongly recurring or central to posting/reuse.
- E, effort: 1 = small feature on shared primitives; 2 = substantial feature; 3 = substantial ongoing integration/operations.
- R, risk: 1 = modest; 2 = material; 3 = high.
- F, fit: 0 = violates the brief; 1 = weak; 2 = conditional; 3 = strong.

There is no combined numerical ranking: multiplying these estimates would imply more precision than the evidence supports.

### Client routes

Each idea names a client route:

- T: ordinary MCP tools and a browser fallback. Suitable in principle for the remote-tool clients already discussed—Claude, Claude Code, ChatGPT, Codex, Cursor, Copilot, Gemini CLI, Antigravity, Devin Local, Cline and OpenCode—subject to their plan/admin configuration. Not a new certification of every client.
- L: local helper, plugin or hook. Start with Claude Code/Codex; additional adapters need testing.
- A: MCP Apps enhancement. Current official documentation names Claude/Claude Desktop, VS Code Copilot, Microsoft 365 Copilot and Goose among supporting hosts; support varies. [1743]
- P: optional MCP prompt. Do not make it the only route; current Copilot does not expose the old MCP prompt workflow identically. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md)
- Rsrc: resource representation, with a tool equivalent because hosts decide how resources enter context. [1374]
- Ev: negotiated Events extension or a local inbox poller; not a universal feature. Events is beta and requires explicit support. [1121]

Risk shorthand: privacy, injection, generation error, spam and execution.

## 4. Full idea portfolio

These are product hypotheses grounded in the problem patterns above. “Rule-safe” means safe under the described boundary, not safe regardless of implementation.

### 4.1 While building

| # | Idea, job and user | Need evidence | Client; required capability | Principal risk | N/E/R/F | Rule verdict |
|---:|---|---|---|---|---|---|
| 1 | Find the missing middle. A builder sees a result and asks for the actual steps connecting the relevant input to it. | S7–S8; selection-level context pattern from Figma. [1663] | T; search, outline, bounded path read | Injection; missing edges mistaken for a complete story | 3/2/2/3 | Rule-safe: show recorded paths and gaps, not a recipe invented to fill them. |
| 2 | Has someone hit this kind of error? Search shared breakage events using a redacted excerpt plus harness/stack. | S3. [1469][1522] | T; error-aware search | Private strings in queries; false equivalence | 3/2/2/3 | Rule-safe: comparable records, not “the verified fix”. |
| 3 | Same job, same kinds of input/output. Find “spreadsheet → cleaned CSV” or “reference image → edited scene”, even when titles differ. | S7; artifact discovery pattern. [1724] | T; typed input/output search | Sparse or wrong classification | 2/2/1/3 | Rule-safe; use recorded fields and label inferred matches. |
| 4 | Where did this output come from? Trace a selected file/image/code tile backward through explicit links. | S8; dependency structure already central to the supplied model | T/Rsrc; input/output graph | Leaking hidden dependencies | 2/1/2/3 | Rule-safe only when each dependency passes eligibility checks. |
| 5 | What happened immediately before this? Retrieve neighboring steps around an unfamiliar operation. | S8; narrow context beats full dumps. [1522] | T; neighborhood read | Oversized context; unrelated disclosure | 2/1/1/3 | Rule-safe; default to one neighbor each side. |
| 6 | Before you start, here is what you must replace. A setup checklist for accounts, versions, files and permission names. | S6. [1524][1555] | T; setup inventory | Secret handling; stale setup | 3/2/2/3 | Rule-safe; no secret values or automatic connection. |
| 7 | Compare approaches, not winners. Put two selected builds side by side: inputs, setup, manual work and outputs. | S7; people ask for practical setups. [1557][1560] | T/A; structured comparison | Turning differences into unsupported judgments | 2/2/2/3 | Rule-safe if no ranking or “best” claim. |
| 8 | We already tried that. Return the builder’s own selected rejected approaches and their recorded reasons. | S2. [1531][1533] | T; owner-approved handover notes | Stale or model-invented rejection reasons | 3/2/2/3 | Rule-safe; historical notes, not an enforcement policy. |
| 9 | Mark this moment. Add milestone, breakage, design-note or keep-candidate annotations without editing the source. | S2/S10; decision provenance problems. [1547] | T/L; append-only marker | Agent marker presented as human choice | 2/1/1/3 | Rule-safe; browser confirms final selection. |
| 10 | Quiet local recorder. Capture selected sessions locally and let the builder send them later. | S4/S9. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) | L; spool, source adapters, uploader | Privacy; adapter maintenance | 3/3/3/3 | Rule-safe with explicit scope and local-first default. |
| 11 | What changed since this point? Show recorded piece/file changes between two chosen revisions. | S4; work and context diverge. [1545] | T; revision comparison | Confusing a diff with an explanation | 2/2/1/3 | Rule-safe; exact changes first, optional narrative labeled. |
| 12 | Find my earlier answer to this question. Search only selected, owner-approved notes from the current build. | S1; source-linked memory need. [1540][1547] | T; narrowly scoped private read | Private-context leakage; stale answers | 3/2/2/2 | Conditional: not an automatic account-wide memory service. |

### 4.2 After building

| # | Idea, job and user | Need evidence | Client; required capability | Principal risk | N/E/R/F | Rule verdict |
|---:|---|---|---|---|---|---|
| 13 | Make this shareable without making up a story. Source-linked draft, timeline and review queue from an import. | S10/S4. [1635][1642] | T/browser; readers, proposal renderer | Generation error; accidental disclosure | 3/2/2/3 | Rule-safe; human reviews and publishes. |
| 14 | Split the long session into sensible parts. Propose boundaries based on explicit task/session changes. | S1/S10; long-session drift. [1531] | T/A; grouping proposals | Invented chronology or false groupings | 2/2/2/3 | Rule-safe; never reorder source silently. |
| 15 | Explain what changed in my rebuild. Compare immediate source and current draft, then propose a change note. | S10; revision-linked reuse pattern. [1267] | T; revision diff plus draft note | Unsupported causal explanation | 2/2/2/3 | Rule-safe; description of changes, not proof of improvement. |
| 16 | Turn this one prompt into a reusable template. Suggest variables, leaving original text intact. | Reusable-procedure need; prompt hubs. [1267][1278] | T; template proposal | Over-generalization; secret variable values | 2/1/2/3 | Rule-safe; builder approves variables. |
| 17 | Ask me only the three things readers cannot infer. A gap interview prioritized for usefulness. | S6/S10; missing setup dominates some handovers. [1524] | T/browser; gap analysis | Burdensome forms; invented answers | 3/2/2/3 | Rule-safe; Unknown/Not shared remain valid. |
| 18 | Show me the public version before I share. Compare selected source with the redacted public projection. | S9. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) | Browser/A; privacy projection | False reassurance from scanner | 3/2/3/3 | Rule-safe; never call it guaranteed safe. |
| 19 | Keep the credits straight. Build a ledger of reused pieces, licences and immediate parentage. | Reuse loses history; templates differ from forks. [1391] | T; source manifest | False attribution; missing rights | 2/2/2/3 | Rule-safe; attribution is not licence clearance. |
| 20 | Choose the branch you actually want to tell. Present alternatives/rewinds rather than a flattened chat. | S4; export/history complexity. [openai](https://help.openai.com/en/articles/9106926-how-to-export-your-chatgpt-data) | Browser/A; source graph | Wrong active branch; sensitive alternatives | 2/2/2/3 | Rule-safe; human chooses. |

### 4.3 Between people

| # | Idea, job and user | Need evidence | Client; required capability | Principal risk | N/E/R/F | Rule verdict |
|---:|---|---|---|---|---|---|
| 21 | Ask for help with this exact piece. Prepare a question, relevant inputs, selected failure and attempts. | S3/S8/S9. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) | T/browser; help proposal | Privacy; spam | 3/2/2/3 | Rule-safe; no post until browser action. |
| 22 | Suggest an edited piece, not an essay about it. Stage a replacement against a pinned revision. | Piece-level collaboration in the supplied model; precedent in Notion’s suggestion workflow. [1660] | T/browser; suggestion proposal | Injection; stale base revision | 2/2/2/3 | Rule-safe; owner accepts separately. |
| 23 | Reply with selected work from this session. Attach a prompt/file/output to a person-requested reply draft. | S8/S10; workflow JSON makes support concrete. [1522] | T/browser; reply proposal | Automated answering; disclosure omission | 2/2/3/2 | Conditional: explicit thread and user request; browser posts. |
| 24 | Share the output, not the private session. Stage one image/file with a short note and source link. | S9/S10; users need partial sharing. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) | T/browser/L; bounded upload | Metadata leakage; malicious file | 2/2/3/3 | Rule-safe with private staging and preview. |
| 25 | Tell me when someone replies. A quiet inbox or local notice. | Existing work tools centralize relevant notifications. [1679] | T/Ev/L; inbox and cursors | Prompt injection; model wake-up loops | 2/2/2/3 | Rule-safe; no automatic reply or unsolicited answer draft. |
| 26 | Follow this builder’s published work. Private subscription to new builds, not a popularity contest. | Adjacent notification/bookmark pattern; direct OpenBuilds demand untested | T/Ev; private follows | Scraping; attention noise | 1/2/2/2 | Conditional; no public counts, auto-engagement or bulk targeting. |

### 4.4 Between harnesses

| # | Idea, job and user | Need evidence | Client; required capability | Principal risk | N/E/R/F | Rule verdict |
|---:|---|---|---|---|---|---|
| 27 | Leave a handover I can inspect. Intent, selected work, unresolved questions and rejected approaches with sources. | S1/S2/S5. [1531][1475] | T; owner-approved handover capsule | Stale summary; private leakage | 3/2/2/3 | Rule-safe; not native session resume or autonomous continuation. |
| 28 | Translate the setup, not its privileges. Explain how each recorded component maps—or does not—to another harness. | S5/S6; actual skill/API differences. [1201][1242] | T; versioned compatibility registry | Execution; false portability | 3/3/3/3 | Rule-safe only as a plan; no install. |
| 29 | Take just this much. Export a piece with explicit dependencies, substitutions and attribution. | S8/S6. [1522][1524] | T; reuse capsule | Missing dependencies; licence/injection | 3/2/2/3 | Rule-safe; human chooses scope. |
| 30 | Join the next session to the same build. Propose where a later import belongs without duplicating earlier material. | S4/S5; code/history separation. [replit](https://docs.replit.com/teams/identity-and-access-management/manually-copy-projects) | T/browser; import revisions and source IDs | Wrong merge; privacy | 2/2/2/3 | Rule-safe; browser reviews association. |
| 31 | Show what the borrowed setup would enable. List hooks, scripts, destinations and permissions before adoption. | Setup can invoke powerful capabilities. [1205][1693] | T/browser; inventory comparison | Becoming a misleading security certification | 2/2/2/3 | Rule-safe as factual inspection, not a safety score. |

### 4.5 Learning and unusual uses of the shared shape

| # | Idea, job and user | Need evidence | Client; required capability | Principal risk | N/E/R/F | Rule verdict |
|---:|---|---|---|---|---|---|
| 32 | Show this technique in three different builds. A source-cited tour of actual uses and differences. | S7; practical workflows sought in local-model communities. [1560] | T; bounded multi-build selection | False generalization; poor examples | 2/2/2/3 | Rule-safe; examples, not “recommended best practice”. |
| 33 | How is this model/harness used in this collection? Describe recorded roles and tasks in a stated time window. | Setup-choice questions. [1557][1566] | T; filtered descriptive query | Sampling bias; accidental rankings | 2/2/2/2 | Conditional: collection description, not market share or model quality. |
| 34 | Show an adjacent route. Find a build with similar inputs/result but a different recorded method. | S7; builders compare practical setups. [1558][1560] | T; typed contrast search | Claiming equivalence | 2/2/2/3 | Rule-safe; expose differences explicitly. |
| 35 | What changed along this rebuild family? Walk recorded parent/child edits. | Credit/revision need; template/fork distinction. [1391] | T/A; lineage graph | Implying later means better | 2/2/1/3 | Rule-safe; no performance or success hierarchy. |
| 36 | What could I ask the builder that the record cannot answer? Draft two specific questions tied to missing facts. | S6/S10. [1524][1635] | T/browser; question proposal | Spam; invasive questions | 2/1/2/3 | Rule-safe if user-initiated and reviewed; respect Not shared. |
| 37 | Interactive input-to-output explorer. Click an output and highlight the recorded upstream pieces. | S8; structured selection pattern. [1663] | A with T fallback; graph viewer | Hidden dependency leakage; active content | 2/3/2/3 | Rule-safe; OpenBuilds-owned UI, no uploaded HTML execution. |
| 38 | Interactive draft cutting table. Review timeline candidates and mark keep/fold/hide in a private view. | S10/S4. [1642] | A/browser; proposal UI | Wrong scope; confusing preview with publication | 2/3/2/3 | Rule-safe; final public preview remains explicit. |
| 39 | An OpenBuilds-authored “borrow carefully” MCP prompt. Guide inspection, dependencies and credit before use. | Setup/security burden; vendor separation of tools and skills. [1665] | P with T fallback | Promoting community text into instructions | 1/1/2/3 | Rule-safe only if the workflow is platform-authored, not user-defined tool guidance. |
| 40 | A pinned build capsule as a resource. Attach a chosen selection by URI, with exact tool-read equivalent. | Portable prompt/context pattern. [1267][1374] | Rsrc/T; revisioned representation | Host auto-inclusion; stale access | 2/1/2/3 | Rule-safe with eligibility recheck; resource does not grant authority. |

### 4.6 Deliberately rejected ideas

These remain in the portfolio so the rule boundaries are visible.

| # | Idea | Apparent need | Client/capability | Main problem | N/E/R/F | Rule verdict |
|---:|---|---|---|---|---|---|
| 41 | Answer every unanswered OpenBuilds post automatically | S3, superficially | Background agent + write tools | Turns community into agent output and consumes human attention | 1/3/3/0 | Reject: automated answering. |
| 42 | Rank builders/builds/models by success or popularity | S7, superficially | Analytics + public ranking | False comparability; incentives conflict with shared work | 1/2/3/0 | Reject: games/scores/proof direction. |
| 43 | Retest every build and display “still works” | S6, superficially | Execution infrastructure | Recasts builds as claims to certify; unsafe execution burden | 1/3/3/0 | Reject: explicit proof rule. |
| 44 | Install the entire borrowed setup in one call | S6 | Shell/config writes | Executes other people’s hooks/servers and imports permissions | 2/3/3/0 | Reject in this form: no meaningful inspection; replace with #6/#28/#31. |
| 45 | Publish every milestone or generate a daily public devlog automatically | S10 | Capture + public writes | Publishes without a human; content farm | 1/2/3/0 | Reject: automatic publication. |
| 46 | Mirror whole communities and expose the corpus for unlimited agent retrieval | S7 | Scraping/bulk export | Rights, privacy, scraping and moderation become the product | 1/3/3/0 | Reject: outside OpenBuilds’ purpose and a scraper-target design. |

## 5. The five ideas to build first

### 5.1 First: “Make this session shareable”

#### One builder’s story

A builder finishes an image-and-text workflow. They have a Claude export, a few output files and no desire to write a tutorial.

They ask:

> Put this on OpenBuilds as a draft. Keep the two useful iterations and let me decide what to leave out.

OpenBuilds does not ask the model to recreate the conversation. The builder supplies the export/files. The server parses them into a private proposal. The harness receives a receipt and review link.

The review opens with:

- the proposed result;
- the sessions and useful step candidates;
- warnings about missing attachments;
- privacy findings;
- at most three high-value questions.

The builder chooses the useful branch/range, folds repetitive material, confirms the result and posts.

#### Why first

This produces supply for every later discovery idea. It is also directly aligned with your statement that people will not fill in forms. Export limitations are independently documented, but willingness to post after this intervention still needs testing. [replit](https://docs.replit.com/teams/identity-and-access-management/manually-copy-projects)

#### Tools and service work

Keep the existing import transaction, with source bundles/revisions from Brief B. Add:

```ts
openbuilds_get_import_review({
  import_id,
  view: "overview" | "questions" | "timeline",
  cursor?
})
```

This is owner-only proposal retrieval, not public build search. Return selected proposal content only when the owner explicitly requests that view. No raw-text echoes in errors or logs.

This requires refining your existing blanket “no reply echoes conversation text” rule:

> Errors, receipts and logs never echo source text. Explicit authorized content reads may return the selected proposal/public content.

Do not silently expand that permission to every raw import.

#### Must never do

- publish;
- fill missing facts as if recorded;
- select the “successful” branch without confirmation;
- transform a partial transcript into a complete-session claim.

### 5.2 Second: “Find the missing middle”

#### One builder’s story

A person is building an invoice-to-spreadsheet workflow. They have seen polished demos, but cannot tell where the extracted text becomes rows or how exceptions are handled.

They ask:

> Show me a build that goes from a PDF to spreadsheet rows, especially the bit in between.

Search returns five relevant pieces with recorded input/output kinds and brief context. The builder selects one. OpenBuilds returns the intermediate steps, their actual prompts and attachments, and any missing links.

The answer may be:

> This build records extraction and row formatting, but not the manual cleanup between them.

That honest gap is more useful than inventing a smooth sequence.

#### Why second

It turns the shared shape into a differentiated reading experience. Figma’s selection-level retrieval is an instructive precedent: structured context helps the agent, but the server does not magically complete the implementation. [1663][1669]

#### Tools

Use the Brief D primitives:

```text
openbuilds_search
openbuilds_get_build
openbuilds_get_piece
```

Add path/neighborhood views to the piece service before adding a new public tool.

#### Must never do

- present comparable work as a fix;
- expand hidden dependencies;
- fetch the builder’s private imports;
- silently substitute current API documentation for what the build recorded.

### 5.3 Third: “Take just this much”

#### One builder’s story

A builder likes one prompt and the example CSV it used. They do not want the original project, all its rules or its MCP connections.

They ask:

> Give me this step for my own draft, including what I need to replace.

OpenBuilds returns:

- exact prompt;
- explicit variables;
- selected input metadata/sample, where licensed;
- references to required but not included files;
- source and licence notices;
- an optional private add-to-draft proposal.

It says that the source used a particular setup but does not install it.

#### Why third

Partial reuse avoids both context flooding and unnecessary setup exposure. Credentials are a particularly well-documented barrier to workflow handover. [1522][1524]

#### Tools

```text
openbuilds_get_piece
openbuilds_get_setup
openbuilds_export_reuse
openbuilds_prepare_reuse
```

These are distinct read, export and private-write capabilities.

#### Must never do

- install;
- execute;
- copy secrets;
- relabel third-party material;
- drop attribution when the prompt is rendered with variables.

### 5.4 Fourth: “Ask for help without starting the explanation over”

#### One builder’s story

A builder has tried three changes and is still getting the wrong output. They ask:

> Help me ask OpenBuilds about this step.

The agent prepares a private question containing:

- what they expected;
- what happened;
- the selected input/output;
- the relevant step;
- the attempted approaches they chose to include.

The browser shows the exact public packet. The builder removes a customer example, keeps a synthetic one, confirms the model-written disclosure and posts.

No helper bot answers the thread.

#### Why fourth

Support communities repeatedly ask for concrete workflow/node/input/error context. Your shared-piece model can make that less work while exposing less material. [1522][1529]

#### Tools

```text
openbuilds_prepare_help_post
openbuilds_prepare_attachment_upload
openbuilds_get_proposal_status
```

Reading a thread or finding related work is separate from preparing a public contribution.

#### Must never do

- post;
- initiate questions after every failure;
- notify the target community before publication;
- keep retrying to publish;
- label model-drafted text as human-authored.

### 5.5 Fifth: “Leave a handover I can inspect”

#### One builder’s story

A builder has to stop or switch harnesses. They ask:

> Leave me enough to continue tomorrow. Include what we ruled out, not just the plan.

OpenBuilds uses selected, owner-approved material to prepare a capsule:

- current intent;
- selected outputs/files;
- unresolved questions;
- approaches tried and why they were rejected;
- setup references;
- exact source links.

Each statement is either source-linked or marked as a proposed summary. The builder reviews the capsule before saving it.

Tomorrow, they choose to load it into the new session. It does not activate automatically or claim to resume the old harness’s internal state.

#### Why fifth

It addresses repeated cold-start and rejected-option problems without building a general personal-memory system. The need is repeated; whether OpenBuilds is the preferred place for private handovers remains uncertain. [1531][1540]

#### Tools

```ts
openbuilds_prepare_handover({
  source_selection,
  target_harness?,
  focus: ["intent", "selected_work", "open_questions", "rejected_approaches"],
  idempotency_key
})
```

```ts
openbuilds_get_handover({
  handover_id,
  revision_id?
})
```

The second tool reads only a handover the owner approved—not arbitrary account history.

#### Must never do

- infer approval from silence;
- present agent assumptions as user decisions;
- fetch every past chat;
- preserve private material indefinitely;
- become a release gate or project-management authority.

## 6. The actual tool set should remain small

Do not implement the portfolio as 40 tools. Most ideas are views over the same services.

### Foundation: public retrieval

- `openbuilds_search`
- `openbuilds_get_build`
- `openbuilds_get_piece`
- `openbuilds_get_setup`
- `openbuilds_export_reuse`

### Foundation: existing ingestion

Keep the transaction/recovery purpose of your current import tools. Improve source bundles, idempotency and reader coverage rather than replacing them with a generic `record_everything` action.

### Private preparation, added in order

- `openbuilds_get_import_review`
- `openbuilds_prepare_reuse`
- `openbuilds_prepare_help_post`
- `openbuilds_prepare_attachment_upload`
- `openbuilds_get_proposal_status`
- later, `openbuilds_prepare_handover` / `openbuilds_get_handover`

### Later convenience

- `openbuilds_save_to_library`
- `openbuilds_list_notifications`
- `openbuilds_get_notification_context`
- edit/reply preparation;
- local capture adapters;
- Apps views.

Expose only the relevant capability group where clients support it. GitHub’s toolsets are a useful precedent; Anthropic recommends a few thoughtful high-impact tools rather than a large catalog of low-level actions. [1485][1172]

### What belongs in the model, not the server?

The model can propose:

- a plain-language comparison;
- a concise handover;
- candidate part names;
- two questions for the builder.

The server should supply:

- eligible exact source;
- stable IDs/revisions;
- recorded relationships;
- licence/credit;
- deterministic diffs;
- quotas/authorization;
- durable private proposals.

Do not make the server an additional autonomous narrator for every request. It increases cost, latency and the number of places that can invent facts.

## 7. Anti-ideas and their better substitutes

| Anti-idea | Why it worsens OpenBuilds | Better substitute |
|---|---|---|
| “Best build for your problem” score | Converts incomplete, incomparable records into authority | Several relevant examples with explicit differences |
| Automatic community answers | Replaces human help with model volume | Person-requested private reply preparation |
| Public auto-devlogs | Creates content without a deliberate author decision | Private timeline candidates |
| Universal personal memory | Expands collection far beyond sharing work | Selected, purpose-specific handovers |
| One-click borrowed setup installation | A content read becomes code execution and credential exposure | Setup inventory and adaptation plan |
| “Still works” checks | Recasts the site as a certification system | Builder comments and newly published rebuilds |
| Import every conversation forever | Privacy/storage liability and noisy drafts | Selected sessions, expiry and clear retention |
| Search every external forum | Rights and moderation burden; competes with web search | Search work people deliberately shared on OpenBuilds |
| Follow-driven engagement automation | Encourages agents to like, reply and promote | Quiet personal notices without public counts |
| Model/harness market-share dashboard | The OpenBuilds corpus is not representative | “In these selected builds” descriptive examples |
| Generated explanations filling missing steps | Produces a tidy but fictional build | Visible gaps and a short owner interview |
| Bulk corpus export endpoint | Makes scraping and replication the easiest use | Bounded task-oriented reads with rate limits |
| AI-authorship detector or percentage | False confidence and moderation disputes | Specific contribution disclosure and accountable posting |
| Run arbitrary submitted code to understand it | Turns intake/retrieval into an execution service | Static source inspection and explicit references |
| Auto-updating reuse capsules | Changes instructions after the user chose them | Pinned copy plus optional update comparison |

## 8. What would change the priorities?

Three things should decide—not more brainstorming:

### Does the collection support the retrieval idea?

If you have few builds with explicit input/output links, “missing middle” search will underperform. Start with a small consented set of complete examples and return gaps honestly. Do not solve cold start by scraping.

### Does the importer produce something people publish?

Observe:

- whether users reach a useful private proposal;
- where they abandon review;
- which corrections repeat;
- whether they publish or export privately.

Do not infer success from the number of imported characters.

### Does the feature reduce work rather than add another ritual?

Test the five stories with actual non-programmers. Compare the work required with their existing copy/paste process. A handover that needs ten confirmations or a share draft needing twenty forms misses the point.

Anthropic’s tool-evaluation guidance recommends realistic tasks, token/call/error measurements and analysis of redundant calls. Use those as internal engineering measures, not public ratings of builders. [1172]

## Conclusion

The strongest OpenBuilds server is a work-context service:

- find a relevant piece;
- expose its real dependencies;
- let someone carry a small, credited copy;
- preserve their own selected work;
- prepare a useful question for a person;
- turn the record into something shareable without inventing a cleaner history.

The creative direction is not “more agent autonomy”. It is less explanation, less repeated setup and less lost context—while keeping the human decision about what becomes shared work.

***

# Brief E: the OpenBuilds MCP tool set

*Sources checked December 18, 2026. Settled means supported by current documentation or source; uncertain identifies a product hypothesis or missing assurance; changing fast identifies client, integration or schema behavior that needs version-specific testing.*

## The product job

The OpenBuilds MCP server should help a builder bring the relevant part of real work into their current task, and carry their own work out into a reviewable record. It should not become another autonomous coding agent, a universal personal-memory service or a public-content generator.

The research found repeated needs around re-explaining projects, losing rejected approaches, switching harnesses, debugging without precise context and importing workflows whose credentials or dependencies do not travel. The evidence is qualitative and search-selected, not a representative frequency survey. Several community posts promote products; their effectiveness claims should not be adopted. Independent discussion and official documentation provide stronger support for the underlying problems. [replit](https://docs.replit.com/teams/identity-and-access-management/manually-copy-projects)

The distinctive opportunity is the common build shape: instruction, inputs, outputs, later reuse, setup and discussion about a precise piece. Documentation servers answer API questions, GitHub exposes repositories and issues, memory servers preserve observations, and telemetry services expose failures. OpenBuilds can connect the work between those objects. This is a differentiated direction, not proof that no competitor is working on it. [1486][1691][1717][1733]

## First: make supplied sessions shareable

The first product priority is improving the existing import-to-proposal path. It creates the material needed by later search and reuse. A builder should supply selected exports and files, receive a private proposal and review a small number of consequential choices: useful branch/range, sensitive material, result and ambiguous grouping.

Keep the begin/append/finish/status transaction where appropriate. Improve source bundles, parser coverage, import revisions and retry safety rather than inventing a generic upload-everything tool. Add an owner-only `openbuilds_get_import_review` view for overview, questions and timeline. It reads a selected private proposal, acts for the authenticated owner and returns bounded content plus a browser review link.

This requires refining the old no-text-echo rule. Errors, logs and receipts must never echo source text. Explicit authorized content reads may return the selected private proposal or published content. That is not permission for arbitrary account-history retrieval.

Settled: exports are not universally complete. Cursor documents intentional omission of collapsed tool/terminal material, and Replit says Agent history does not travel with a project copy. A proposal must therefore record omissions instead of claiming complete recovery. [replit](https://docs.replit.com/teams/identity-and-access-management/manually-copy-projects)

Uncertain: removing review effort will increase publishing, but the size of that effect is not established. Test it with OpenBuilds builders. The server must never resolve the uncertainty by generating a fictional smooth narrative or publishing automatically.

## Second: retrieve the missing middle

The public read foundation should contain `openbuilds_search`, `openbuilds_get_build` and `openbuilds_get_piece`. Search reads only eligible published projections and returns a small set of matches with stable references, excerpts, recorded attributes and licence status. Build reads return overview and navigable outline. Piece reads return exact selected content, missing-information states and explicit input/output links.

These tools enable the first distinctive discovery experience: show the actual intermediate work connecting an input to an output. A builder asking for PDF-to-spreadsheet examples should be able to inspect extraction, cleanup and formatting steps rather than receive another generic description. If the record omits cleanup, the result must say so.

Figma is a useful precedent: its server retrieves structured context for a selected object and a lightweight outline when needed; Figma explicitly says this is not a one-click transformation into finished implementation. OpenBuilds should make the same distinction between supplying work context and guaranteeing the outcome. [1663][1669]

The tools act for the caller’s authorized view of the public collection. They must never expose drafts, imports, report-quarantined material or hidden dependencies. A public parent does not grant access to a private child. Titles and snippets are also untrusted content, not safe metadata.

Use small defaults and explicit continuation. Anthropic recommends bounded results, pagination, ranges and realistic tool evaluations. Context ceilings are not useful target sizes. Search should help a model choose before exact content is loaded. [1172]

## Third: carry a small attributed copy

`openbuilds_get_setup` and `openbuilds_export_reuse` should support “take this much, not the whole project”. Setup reads return recorded skills, rules, hooks, servers, repositories and permission requirements, distinguishing configured, loaded, called and unknown. Optional destination comparison produces an adaptation plan, not an installation.

Reuse export reads a pinned selection and returns exact content, original/rendered prompts, substitutions, required-but-not-included dependencies, source references and licence notices. Rendering must be deterministic and non-executable. Do not request secrets as variable values or include an entire dependency graph automatically.

Settled: workflow handover commonly requires account and credential configuration beyond moving JSON. Community discussions explicitly ask for setup sequences and note that imports can leave unmapped credentials. Replit’s migration documentation separately lists secrets, connectors, storage, deployment and history work. [replit](https://docs.replit.com/teams/identity-and-access-management/manually-copy-projects)

A private `openbuilds_prepare_reuse` write can stage adding the selection to a draft or starting a rebuild. The browser performs the actual draft/build operation. No tool should install the borrowed setup or execute its prompts. Plugins can run arbitrary code with user privileges; a shared build is not permission to activate them. [1205]

Credit must travel as visible attribution and a machine-readable manifest containing stable source/revision identifiers, creator identity, canonical link, licence/notices and adaptation information. Hashes can help identify exact bytes but do not prove authorship or licence. A returned import should preserve immediate and inherited sources rather than crediting only the newest copy.

## Fourth: prepare useful human help

`openbuilds_prepare_help_post` should create a private proposal for a named space and selected piece. It accepts the problem, optional expected/observed outcome, chosen attempts, work references and attachment IDs. It acts for the authenticated builder and returns a proposal ID/revision, warnings, expiry and private review URL.

Support discussions repeatedly request exact node/input/error context rather than a whole workflow or a vague failure. OpenBuilds can reduce that preparation burden while sharing less. [1522][1529]

The tool must not post, notify the destination community before publication or run automatically after every failed check. The person chooses to ask, reviews the public packet, confirms disclosure and posts. A mostly model-written question or reply should say so; the account remains responsible for the contribution.

`openbuilds_prepare_attachment_upload` should stage a bounded file against the private proposal, returning a short-lived target for explicitly selected bytes. Verify actual size/type/ownership before use. Do not let a remote call read arbitrary local paths or automatically fetch arbitrary URLs. A public download must not exist before publication.

A shared `openbuilds_get_proposal_status` can support recovery and review links without returning private content unnecessarily. Preparing a proposal is a write even when it is not public; annotations and scopes must reflect that.

## Fifth: an inspectable handover

A later `openbuilds_prepare_handover` should use a selected owner-approved set of work to propose intent, selected outputs, unresolved questions and rejected approaches with reasons. `openbuilds_get_handover` retrieves only an approved handover revision, not the person’s entire history.

The critical improvement over an ordinary recap is traceability. Statements should point to source pieces or be explicitly proposed summaries. An agent’s default choice must not become “the user decided”, and an option rejected once must not become permanently forbidden. A Cursor Projects account illustrates both disappearing decisions and defaults treated as acceptance; Claude discussions specifically ask to preserve discarded options. [1547][1531]

Uncertain: OpenBuilds may not be the preferred home for private handovers. This needs testing against simple local Markdown and existing memory tools. Do not expand collection merely because broad memory systems exist. The narrower purpose is carrying work that can also become a shared build.

The handover must never claim native session resume, become a release gate, auto-continue the agent or retain raw private material indefinitely. It should require deliberate loading in the destination harness.

## Later capabilities and unusual views

Most portfolio ideas should be views over these services, not new tools. Neighborhood reads answer what came immediately before a step. Backward traversal shows where an output came from. Revision comparison supports change notes. Multi-build selection can show one technique in several contexts or contrast approaches without ranking them.

A “three useful questions” interview can identify missing setup or explanation while allowing Unknown and Not shared. A proposed prompt template can suggest variables without overwriting the original. A source-credit ledger can help builders retain notices through copies and rebuilds.

MCP Apps could provide an input-to-output explorer and a private timeline cutting table. Settled: the extension supports interactive UI in several hosts, but client support varies. Every Apps experience needs ordinary tool/browser fallback, and uploaded HTML must not become executable OpenBuilds UI. [1743]

A small OpenBuilds-authored MCP prompt can guide careful borrowing. Do not expose every community prompt as active server instructions. A pinned resource can offer another representation of a reuse capsule, but resources are host-driven and should not be the sole route. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md)

Notifications should begin with a read-only inbox and compact context fetch. An event can say a reply arrived without injecting its full body or waking an answer-writing loop. MCP Events is beta, requires July-or-later negotiation and supports explicitly negotiated delivery. Receiving an event never authorizes a follow-up public action. [1121]

Private Library saving is a reasonable idempotent write when explicitly requested. Following a builder should, if added, be a quiet personal subscription—not public counts, engagement automation or a route to bulk targeting.

## Safety and the site’s rules

The server should retain a strict separation between public reads, owner-only proposal reads and private writes. Connector credentials must not publish through MCP, REST, direct database access, storage changes or a forgotten legacy route. RLS that checks only user ownership may not distinguish an agent from the same user’s browser.

Shared prompts, code, filenames and comments can redirect an agent with other tools. Fixed OpenBuilds metadata, bounded reads, revision pinning, careful wrapping and least privilege help, but wrapping text does not make it inert. No retrieved content may expand capture scope, install hooks, enable connectors or authorize publication.

The server must never provide autonomous answering, bulk replies, automatic public devlogs, builder/model leaderboards, “still works” checks or arbitrary execution. These are not merely later priorities; they change the nature of the site. Likewise, collection-level learning should say “in these selected builds”, not infer market share or model quality from a biased corpus.

Existing service patterns offer useful restraint. GitHub toolsets reduce available capabilities; Supabase recommends project scope, read-only access and narrow feature groups; Vercel supplies text fallbacks for cards; Context7 uses targeted document retrieval. OpenBuilds should copy those boundaries, not every powerful write each platform exposes. [1485][1693][1703][1717]

## Questions for the security, testing and operations brief

The final research should settle publication authority across OAuth, browser sessions and database paths; the exact public-eligibility and moderation gate; proposal revisions and replay protection; raw staging and deletion; file-target ownership and revocation; and safe error/log/telemetry behavior.

It should also specify how source and attribution survive edits, how private retrieval is consented, how client truncation and cached catalogs are tested, how local capture resists configuration changes by agents, and what the service does when source material, dependencies or licences are missing. Finally, it should define realistic end-to-end tests for the five builder stories—without turning engineering tests into public scores or claims about a build’s truth.