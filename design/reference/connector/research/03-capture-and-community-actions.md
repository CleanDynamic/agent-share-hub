# Capture, human confirmation and community actions: research report

## Executive summary

Build both after-session import and optional live capture, but make live capture local-first. Add MCP tools that prepare private help posts, replies and edit suggestions. Keep publication—and accepting an edit into a published build—in the OpenBuilds browser.

Do not expose a public `post_reply`, `publish_post`, `apply_suggestion` or generic write tool.

That recommendation follows from three findings:

1. Client approval is not a dependable enforcement boundary. ChatGPT can remember tool approval for a conversation; Codex lifecycle hooks can call MCP tools without tool approval; other clients have automatic approval modes. Tool annotations describe behavior but do not grant or constrain authority on your server. [openai](https://developers.openai.com/api/docs/guides/developer-mode)
2. “Open it in a browser” is not proof of a human action. Current browser agents can navigate, fill forms and use saved accounts. A browser review flow is a useful separation of authority, but it is not intrinsically unclickable by an agent. [1127][1130][1131]
3. Communities that permit AI-assisted contributions still protect human attention. Their policies emphasize responsibility, relevant contributions and review; disclosure alone does not make bulk or autonomous participation acceptable. vLLM explicitly rejects “pure agent” PRs; curl discourages pasted AI reports; Reddit prohibits spam and deceptive activity even where AI content is allowed. [redditinc](https://redditinc.com/news/supporting-civic-knowledge-and-participation-for-the-2026-us-elections)

For OpenBuilds, the useful boundary is:

```text
Agent/hook → private source material or private proposal
Human in OpenBuilds → explicit publication of the reviewed revision
Build owner → explicit acceptance of a proposed edit
```

This does not require long forms. A help proposal can arrive with the relevant piece, the problem and selected output already attached. The builder reviews the destination, disclosure, attachments and final wording, then posts.

### The recommended decisions

| Capability | Recommendation |
|---|---|
| Record while building | Build optional local-first capture; private sync only after explicit session consent |
| Mark a milestone, breakage or “keep this” | Build append-only private annotations; never let a marker itself hide, delete or publish source |
| Ask for help with a step | Build an MCP preparation tool; finish in browser |
| Suggest an edit | Build an MCP preparation tool pinned to the target revision; finish in browser |
| Reply with work from this session | Build a private reply-preparation tool, only for an explicitly selected thread |
| Receive notifications | Start with read-only inbox tools and optional local notices; add negotiated MCP Events later |
| Attach an image/file | Build private, bounded attachment staging; publication happens with the proposal |
| Automatically answer, bulk-reply or hunt for questions to answer | Do not build |
| Publish directly through MCP after client approval | Do not build |

### Research date and limitations

All sources cited here were checked on December 18, 2026.

This report builds on the preceding research rather than repeating its format inventory. It rechecks the consequential protocol, hook, client and community-policy claims. It is not a live interoperability certification: documented support, source-code behavior, issue reports and recommendations are distinguished below.

A significant correction to the preceding report: Roo Code’s original repository is archived, and its README says the extension shut down on May 15, 2026. Treat it as a legacy-import target; evaluate community forks separately rather than promising new live support under the old product name. [1160]

## 1. Corrections to the current assumptions

### 1.1 The July protocol is now in the official SDK

Your description of the installed SDK may still be accurate, but “2026-07-28 is not in the SDK” is no longer accurate generally. The official TypeScript v2 server entry point supports modern requests and legacy traffic through one HTTP endpoint. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

There is an important limitation: the SDK’s legacy elicitation shim needs a return channel. Stateless legacy HTTP cannot provide the full behavior of sessionful legacy elicitation. Do not promise that upgrading the SDK makes forms work in every old client. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

For this brief, ordinary tools plus a review URL remain the compatibility baseline. Multi-round-trip input, Apps, file transfer and Events are enhancements.

### 1.2 “The server never obeys imported text” is too broad once content reaches a model

You can enforce that parsers and ingestion services treat text as data. You cannot guarantee that a downstream client model will never follow an instruction embedded in a build, comment, filename or notification.

The server-side defense is to withhold publication authority and validate each operation independently. Prompt-injection filtering and instructions remain additional layers, not authorization. OWASP explicitly recommends placing authorization and exact-action approval checks outside the model’s decision process. [1162][1164]

### 1.3 RLS is necessary, but it does not separate “my agent” from “me publishing”

Your agent and browser may act for the same user. A policy that checks only `auth.uid() = owner_id` can allow both.

You need two separate permissions:

- permission to create private proposals;
- permission to publish a reviewed proposal.

The second must not be obtainable with the connector’s OAuth credential. Enforce that in the publication service/database path, not only by omitting a publish tool from `tools/list`.

### 1.4 A “decision” marker is not automatically a Decision tile

In your model, a Decision tile describes a question the built application asks a model or service at runtime. “We decided to use Supabase” is a builder’s design decision.

Use a neutral annotation such as `design_note` or `milestone` for the latter. Do not let live markers silently change classification.

### 1.5 A private draft is still a write

Preparing a proposal, uploading a file, queuing parsing or recording a marker changes external state. Such tools must not claim to be read-only merely because nothing is public yet. OpenAI’s current guidelines explicitly classify persisting artifacts and starting stateful work as writes. [openai](https://developers.openai.com/plugins/plugin-guidelines)

## 2. Harness hooks and event streams

### Reading the table

“Available” means documented for the named surface—not every product carrying that brand.

A hook payload is not necessarily the original record:

- earlier hooks may modify prompts or results;
- some streams contain both deltas and complete messages;
- some outputs are truncated or deliberately redacted;
- a permission event can reflect a rule or automatic reviewer rather than a human. [github](https://docs.github.com/en/copilot/reference/hooks-reference)

| Harness/surface | Events and payloads useful to OpenBuilds | Setup | Coverage and stability |
|---|---|---|---|
| Claude Code | Prompt submission; tool before/success/failure/batch; final response; subagents; instruction loads; config/cwd/model changes; compaction. Common fields include session/prompt IDs, transcript path, cwd and selected permission/effort context. | Install a small plugin or command-hook package through settings/plugin configuration. Use command hooks for local spooling. | Richest practical starting point. Transcript writes can lag hooks. Prompt events can include automatically initiated turns. New attachment fields require recent versions. [claude](https://code.claude.com/docs/en/hooks) |
| Claude Agent SDK / headless | Complete assistant/user/result messages plus optional raw partial events; hook callbacks. | Optional launcher or SDK integration; not something ordinary users should hand-assemble. | Stream and saved transcript are different profiles. Do not record partial and complete text twice. [claude](https://code.claude.com/docs/en/agent-sdk/streaming-output) |
| Codex local CLI/desktop host | Session, prompt, tool, permission, subagent, compaction, interrupt and per-model-request hooks. Model hooks expose model, turn, status/error and available usage. | User/project `hooks.json`, inline TOML or plugin-bundled hooks; non-managed definitions must be reviewed/trusted. | Current official docs say transcript format is not a stable hook interface. Specialized/hosted tools and direct Apps calls do not all traverse tool hooks. [1095] |
| Codex cloud orchestration | Supported enterprise-managed MCP hooks at task/tool events. | Admin configuration in Agent Security; not ordinary local hook files. | Local hooks do not automatically run just because execution uses a local computer. Personal/cloud and enterprise/local surfaces differ. [1095] |
| Cursor Agents Window/editor | Prompt, tool/MCP/shell before/after, failures, file reads/edits, assistant response/thought, subagents, compaction, stop and lifecycle. `afterFileEdit` includes path and old/new replacements. | `.cursor/hooks.json`, user hooks or plugin. | Current docs distinguish Agents Window and terminal hook schemas. Generic and specialized hooks can duplicate observations. [cursor](https://cursor.com/docs/hooks) |
| Cursor cloud agents | Repository command hooks for many prompt/tool/file/subagent events. | Repository hooks; enterprise team hooks where applicable. | Early read-only turns may have no hooks. Hosted HTTP MCP results can be replaced by `{"redacted": true}`. Local user hooks are not copied to the cloud VM. [cursor](https://cursor.com/docs/hooks) |
| Copilot CLI/cloud | Session, user prompt, pre/post tool, failures, errors and subagent hooks; SDK event stream adds usage, permissions, skills and detailed tool results. | `.github/hooks/*.json`; CLI personal hooks; SDK callbacks for integrations. | Cloud runs a subset. Command/HTTP hook behavior differs from programmatic hooks. Persisted versus ephemeral events are explicitly documented. [github](https://docs.github.com/en/copilot/reference/hooks-reference) |
| Gemini CLI | `BeforeAgent`/`AfterAgent`; tool input/response; model requests/chunks; session lifecycle, notifications and pre-compression. Model response includes usage metadata. | `.gemini/settings.json` hooks pointing to local commands. | Stable hook-facing model representation filters non-text message parts. `AfterModel` fires per chunk; shutdown hook is best-effort and not awaited. [geminicli](https://geminicli.com/docs/hooks/reference/) |
| Google Antigravity app/CLI/IDE | Session, pre/post tool, pre/post model invocation and stop; model name, latest user input, tool ID/args/result/error, trajectory index, transcript/artifact paths and root conversation ID. | Native `.agents/hooks.json`, global config or plugin. Portable hook format supported on recent app versions. | Surface-specific app-data roots. Root ID/result fields have version gates. User/workspace hook failures generally fail open; enterprise-required hooks can differ. [antigravity](https://antigravity.google/docs/hooks/) |
| Cline SDK/plugins | `beforeRun`, `afterRun`, `beforeModel`, `afterModel`, `beforeTool`, `afterTool`, `onEvent`; tool input/result and timing. | Install an extension/plugin package. | Extension shell hooks and CLI/SDK file hooks have different locations and payload shapes. Keep adapters separate. [1052][1053] |
| Roo Code original | Historical pre/post tool/stop implementations and local histories. | Existing installation only; do not make a new supported installation path. | Repository archived; extension shut down May 15. Historical hook coverage was incomplete for some tools. [1160][1152] |
| OpenCode | Prompt/session/event subscriptions and tool-execution hooks; completed/error outcomes; terminal UI can subscribe to typed events. | Plugin package, with separate server and UI components when needed. | V2 replaces V1 hook APIs with `ctx.*` APIs. Do not build new integrations from old `tool.execute.after` examples alone. [1058][1059][1063] |

### What each source does—and does not—supply

| Build information | Strongest capture route | Qualification |
|---|---|---|
| Human instruction | Prompt event with origin/correlation plus reconciliation to saved history | Event name alone does not establish human authorship |
| Tool call/result | Matching call IDs in runtime events | Pre-call is intent; post-call is observed outcome |
| File edit | Explicit edit event or patch plus supplied before/after versions | Shell commands can modify files without a structured edit event |
| Full diff | Known base and resulting content, or explicit detailed diff | “File edited” does not guarantee recoverable contents |
| Model | Per-model-request or invocation record | Session-selected model can differ from a subagent or retry |
| Tokens/cost | Final per-call usage or appropriately scoped totals | Some usage is ephemeral; credits are not money |
| Approval | Permission request and resolution plus reviewer provenance where available | `approved` is not necessarily “a person clicked once” |
| Subagents | Spawn/completion relationship and child ID | A parent’s returned summary is not the child’s full transcript |
| Setup | Loaded instructions/config snapshots and change events | Present-day config is not historical setup |

Copilot is a useful example of why live capture and after-session import complement one another: `assistant.usage` and live terminal output are ephemeral, while complete messages and final tool results are persisted. Its detailed result can preserve more than the concise model-facing text. [github](https://docs.github.com/en/copilot/how-tos/copilot-sdk/features/streaming-events)

### Known changes and gaps worth testing

- Claude Code recently added attachment metadata to prompt-hook input behind a specific version requirement. [claude](https://code.claude.com/docs/en/agent-sdk/typescript)
- Codex now documents a broad hook framework, but excludes hosted tools and direct MCP Apps calls from some tool hooks. Its MCP hooks can execute without ordinary tool approval. [1095]
- Gemini’s hook model API deliberately filters non-text parts. Hooks alone are not a complete multimodal archive. [geminicli](https://geminicli.com/docs/hooks/reference/)
- Antigravity’s result and root-conversation fields have explicit recent version gates. [antigravity](https://antigravity.google/docs/hooks/)
- OpenCode has a documented V1→V2 plugin migration. [1058]

This is evidence that adapters change with releases. It does not establish a defensible universal cadence such as “breaks monthly”. Record the tested harness version and run a small self-test after updates.

## 3. Recommended capture design

## 3.1 Use both routes, with local-first as the default

Offer two clearly different choices:

### Record locally

- Capture selected sessions into a local spool.
- No network transfer of content.
- Show a persistent recording indicator.
- Let the builder add markers.
- At a convenient point, choose what to send into private OpenBuilds review.

### Sync privately

- Explicitly enable for a named session/project and destination account.
- Show what categories leave the machine.
- Locally redact before sending.
- Queue and retry safely.
- Keep everything private until browser review and publication.

Keep after-session file import for people who do not install anything.

This is a product recommendation, not a feature supplied automatically by MCP.

### Why not default to continuously uploading everything?

Local recording, private cloud storage and public posting are three separate privacy decisions. Your present “review before builds are written” boundary does not protect text already transmitted to an import row.

Local-first also lets someone investigate a work problem without sending customer data merely because recording was enabled in another project.

## 3.2 Make capture observational

The OpenBuilds capture hook should:

- spool events;
- maintain IDs and upload acknowledgments;
- display recording state;
- perform local filtering/redaction;
- return the harness’s neutral output.

It should not:

- rewrite the builder’s prompt;
- inject advice or “post this” instructions;
- trigger a second model call after every tool;
- block ordinary development because OpenBuilds is unavailable;
- automatically generate a help post when a test fails.

Many hook systems can modify behavior or force retries. Gemini’s `AfterAgent` rejection, for example, triggers another turn; Cursor stop hooks can schedule follow-ups. Do not accidentally use those controls for a recorder. [cursor](https://cursor.com/docs/hooks)

The recorder should fail open for development but fail closed for disclosure: if local redaction or destination validation fails, keep the event local and show “Not synced”. Do not send the raw event as a fallback.

## 3.3 Use durable local batching, not one network request per token

A proposed capture envelope:

```ts
type CaptureEvent = {
  capture_id: string;
  source_event_id: string;
  source_sequence?: number;

  harness: string;
  harness_version?: string;
  adapter_version: string;

  source_session_id: string;
  source_turn_id?: string;
  parent_execution_id?: string;
  tool_call_id?: string;

  event_kind: string;
  occurred_at?: string;
  observed_at: string;

  payload: unknown;
  redaction_policy_version: string;
};
```

Preserve producer order, observed order and timestamps separately. Do not sort concurrent tool activity solely by wall clock.

At the server:

- deduplicate by authenticated owner, capture ID and source-event ID;
- acknowledge durable receipt;
- reject conflicting reuse of the same event ID;
- accept out-of-order batches;
- record gaps and truncation explicitly;
- reconcile with a final session bundle when available.

Do not claim exactly-once capture or completeness. Processes crash; hooks may be skipped; files may flush later; some host paths never emit the event.

## 3.4 Reconcile live capture against the saved session

The best combination is:

```text
Live events → timely markers and ephemeral details
Saved history → backfill and reconstruction
Files/snapshots → code and media contents
Browser → selection and meaning
```

Do not replace an older source record silently when the history is compacted or rewound. Keep source revisions and distinguish:

- what happened;
- what remains in the current conversation;
- what the builder chooses to share.

## 3.5 Avoid capture loops

Exclude:

- OpenBuilds’ own capture requests;
- the recorder’s spool files;
- OAuth callbacks and credentials;
- repeated upload receipts;
- notification polling from the build’s work narrative.

Otherwise the record can become “the agent uploading a record of itself uploading a record”.

Treat subagents separately and join through explicit parent IDs. Do not count the same child work once from its transcript and again from the parent’s summary.

## 3.6 Marking what mattered without editing the pipe

A marker is a private annotation, not a transformation of the transcript.

Suggested shape:

```ts
openbuilds_add_capture_marker({
  capture_id,
  source_ref,
  kind: "milestone" | "breakage" | "design_note" | "keep_candidate",
  note?: string,
  idempotency_key
})
```

Its effects are limited to:

- append the marker;
- preserve its target;
- show it in browser review;
- suggest a presentation choice.

It must not set the final keep/fold/hide state or change the source.

Distinguish marker provenance:

- directly entered through a local human control;
- quoted from the user’s instruction;
- proposed by the model.

A model-provided `human_marked: true` must not turn a model suggestion into a human fact.

A local command such as “Mark this point” is preferable where the harness supports commands. Natural-language “keep this” can still create a candidate through MCP, but the browser remains where the selection becomes final.

## 4. Consent before anything leaves the machine

Before enabling private sync, show one short screen containing:

| Item | What the builder should see |
|---|---|
| Scope | This session, this project, or selected sessions—not an ambiguous global switch |
| Destination | OpenBuilds account and private destination |
| Categories | Prompts, replies, tool inputs/results, code changes, file names, selected file bytes, model/usage and setup metadata |
| Exclusions | Credentials, auth stores, ignored paths, reasoning/internal material by default |
| Timing | Local recording versus continuous private sync |
| Storage | Raw staging, redacted source and proposal retention |
| Control | Pause, stop, remove queued content, disconnect and delete uploaded private capture |
| Publication | “Nothing is public until you review it and choose Post/Publish in OpenBuilds” |

Ask separately before:

- adding another project;
- uploading previously excluded file contents;
- transferring a folder or archive;
- enabling background-session sync;
- adding subagent transcripts outside the initial selection;
- changing destination account.

Do not make “connect this MCP server” mean consent to continuous capture.

Also protect the capture configuration from the agent being recorded. A project-editing agent must not be able to expand an allowlist, change the destination, disable redaction or turn on sync by editing an ordinary repository file. OWASP specifically recommends user/admin-controlled permission configuration outside the agent’s write authority. [1162]

## 5. Human confirmation: mechanisms and actual guarantees

## 5.1 The mechanisms are not equivalent

| Mechanism | What it provides | What OpenBuilds must not infer |
|---|---|---|
| Client tool approval | Host policy/UI may permit or deny a proposed call | That a fresh human reviewed this exact payload |
| Form elicitation / modern multi-round-trip input | Host-rendered input and a returned response | Universal support or independently attested human identity |
| URL elicitation | A structured request to open an external flow | That opening the URL approves the action |
| MCP Apps UI | Inline interactive preview/actions in supporting hosts | That every button press came from a person or passed through normal tool hooks |
| Ordinary review URL | Cross-client route to your application | That GET, page load or link preview is approval |
| Private draft/proposal | Durable separation between preparation and publication | That writing “draft” in the tool name prevents a backend publish path |
| Own publication transaction | Server can bind account, content revision, target and explicit action | Absolute proof against a malicious account owner or agent controlling the logged-in browser |

July multi-round-trip input is a change in message pattern: the server returns `input_required`, and the client retries with responses. It is not a universal “human signed this” protocol. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

## 5.2 Client-by-client implications

| Client/surface | Relevant current behavior | OpenBuilds recommendation |
|---|---|---|
| Claude hosted | Elicitation forms/links on capable July calls; confirmation depends on user/org settings. | Use for clarification, not final public posting. [claude](https://claude.com/docs/connectors/building/elicitation) |
| Claude Code | Permission modes/hooks can change decisions; hooks may invoke tools. | Private proposals only; browser publication. [claude](https://code.claude.com/docs/en/hooks) |
| ChatGPT custom MCP | Writes prompt by default, but approval may be remembered for a tool for the conversation. | Never treat the successful tool call as fresh publication approval. [openai](https://developers.openai.com/api/docs/guides/developer-mode) |
| Codex local | MCP hooks run synchronously without tool approval; direct Apps calls bypass some tool hooks. | No publish authority in connector tokens or hook credentials. [1095] |
| Cursor | Hooks support approval/blocking, but can modify behavior; local/cloud coverage differs. | Do not use a capture hook as the publication gate. [cursor](https://cursor.com/docs/hooks) |
| VS Code/Copilot | Approval depends on session policy; elicitation is canceled in Autopilot and declined without an active turn. Apps rendering is client-dependent. | Browser fallback mandatory; cancel means no action. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md) |
| Gemini CLI | Trust/approval settings can bypass repeated confirmations; hook notifications are not a grant. | Private proposals; do not equate ToolPermission notification with approval. [geminicli](https://geminicli.com/docs/reference/configuration/) |
| Antigravity | `ask` respects Always Allow; `force_ask` exists, but user/workspace hook execution failures generally fail open. | Useful local guardrail, not an OpenBuilds authority boundary. [antigravity](https://antigravity.google/docs/hooks/) |
| Cline | Plugins can require approval or transform calls/results; CLI and extension differ. | Do not rely on every invocation presenting a human prompt. [1052][1053] |
| Roo legacy | Auto-approval controls exist; maintained product support has ended. | Legacy/private import only until a fork is separately evaluated. [1150][1160] |
| OpenCode | Permission and tool hooks exist, but plugin APIs and execution surfaces differ. | Same server-side proposal boundary. [1059][1060] |
| Perplexity | Consequential writes have approval UI, while documented connector permissions can also be Allow/Always ask/Disable. Browser control has separate permissions. | Do not infer universal per-call confirmation from a connector’s presence. [1122][1123][1130] |
| Zed | Default confirm can be changed to allow; external agents have separate boundaries. | Browser publication, regardless of native/external agent path. [zed](https://zed.dev/docs/ai/mcp) |
| Goose / LM Studio / other hosts | Exact approval provenance and advanced UI behavior not established here. | Tools plus ordinary private review URL only. |

No reviewed cross-client mechanism lets your server reliably assert: “a human, rather than a delegated agent or remembered policy, approved these exact public words”.

## 5.3 Make your publication boundary real

Recommended server-side flow:

1. MCP creates private proposal revision 1.
2. The browser loads it after authenticating the owner.
3. The review shows destination, full public body, attachments, quoted/private source excerpts and disclosure.
4. Any edit creates a new revision.
5. The person chooses the action-specific button.
6. Publication checks current permissions and target state, then atomically publishes that exact revision.
7. Repeated submission returns the same result rather than creating another post.

Approval must be bound to:

```text
account + proposal ID + revision + target + action + attachments + disclosure
```

Changing any of them invalidates the pending approval.

Use short-lived, single-use server-side state and atomic consumption. Do not accept `confirmed: true`, a transcript quote or a model-generated signature as authorization. This matches OWASP’s exact-action and replay-protection guidance. [1162]

Do not place a publishing credential or bearer token in the review URL. Page load must not post anything.

### The unavoidable limitation

A browser session controlled by a computer-use agent can still be operated by that agent. Separate credentials, explicit review and optional step-up user verification raise the barrier; they do not prove that the account owner read and understood the content.

State the policy honestly: OpenBuilds does not provide autonomous publication and requires an explicit owner publication action. Do not claim cryptographic proof of human authorship.

## 6. “Agent prepares, human publishes”: useful precedents

### GitHub: copy the separation, not the slogan

GitHub’s cloud coding-agent documentation describes draft PRs, branch restrictions, review and protected workflow execution. That is a useful model: work is prepared in a constrained place before it reaches the main artifact. [1028]

However, December documentation also includes Agent Merge, auto-merge combinations and configurable AI approvals. Some pages still say “cannot merge”; newer product surfaces support more automated completion. A PR-shaped workflow is not inherently human-only. [1021][1022][1027]

For OpenBuilds, enforce the constraint directly: there is no connector-accessible public transition.

Also recognize that a draft PR is already visible to repository readers. Your private community proposal should not notify the destination author or appear in feeds before publication.

### Email and calendar assistants: draft authority can be separate from send authority

Microsoft documents a policy that forces external email into Outlook Drafts instead of sending it. It also documents per-message approval and broader remembered approvals, including scheduled actions. [1097][1096]

The lesson is not “email assistants always ask”. It is that draft-only permissions are a concrete, enforceable product mode.

Use that model for OpenBuilds: drafting a reply is allowed; sending it to the community is a separate capability.

### CMS: enforce draft-only permissions in the backend

WordPress’s MCP adapter can expose abilities that write drafts but lack publish capability. An official example creates a draft post and returns an edit link. [1106][1108]

That is closer to your needs than a generic `create_post(status)` tool. Do not give the model a `status: "published"` parameter and hope instructions prevent its use.

## 7. Communities and AI-written contributions

| Community/project | Current policy established | Enforcement/lesson |
|---|---|---|
| Stack Overflow | Generative AI may not draft posted content; disclosure is not an exception. | Deletion, warnings and suspension. Do not describe this as the policy of every Stack Exchange site. [stackoverflow](https://stackoverflow.com/help/ai-policy) |
| GitHub Community | AI use is permitted with personal responsibility, review and authentic communication; no verbatim posting to inflate reputation or imply expertise. | This governs GitHub Community, not every repository’s issues/PRs/discussions. Repositories need their own policy. [github](https://docs.github.com/en/site-policy/github-terms/github-community-code-of-conduct) |
| Reddit | No sitewide blanket AI-content ban, but local rules and sitewide anti-deception/spam policies apply. | Behavioral/account-creation signals, coordinated-pattern detection and human moderation. Disclosure does not excuse spam. [redditinc](https://redditinc.com/news/supporting-civic-knowledge-and-participation-for-the-2026-us-elections) |
| Discourse software | Offers AI bot, composer assistance, moderation features and content-level AI labels. | Feature availability does not dictate each forum’s policy. [discourse](https://meta.discourse.org/t/discourse-ai/259214) |
| Discourse Meta | Explicitly human community; its published bot instructions prohibit AI/bot posting, even on a human’s behalf. | Important distinction between a platform’s AI features and autonomous participation in its own support community. [1002][1007] |
| Hugging Face | AI artifacts are expected; community rules prohibit spam, excessive bulk activity and harmful content. | Repository owners can hide/remove comments and reject PRs; no universal disclosure requirement for every AI-assisted comment was established. [1009][1010] |
| English Wikipedia | Prohibits LLM generation/rewriting of article content, with narrow reviewed correction/translation exceptions. | Persistent misuse can lead to blocking. Style alone is insufficient evidence; applies to the named language edition and context. [wikipedia](https://en.wikipedia.org/wiki/Wikipedia:Writing_articles_with_large_language_models) |
| curl | AI-assisted code can be accepted; AI-found issues require disclosure and careful checking; pasted verbose fabricated reports are unwelcome. | Fake reports can lead to immediate bans. Protect maintainer attention. [1036] |
| vLLM | Permits AI assistance, requires disclosure and commit attribution, and rejects pure-agent PRs and isolated busywork. | Human submitter must understand and review the contribution. [1085][1087] |
| vLLM-Omni | Policy covers PRs, issues, discussions and review comments; disclose tools/roles and review claims; label generated media. | A good example of distinguishing assistance, authored explanation and actual results. [1086] |

### What has failed

The recurring problem is asymmetric cost: producing a plausible answer/report is cheap; checking it can consume substantial human attention.

English Wikipedia explicitly cites generation rates that make review infeasible. curl identifies fabricated findings and unnecessarily long reports as recurring problems. vLLM rejects low-value agent busywork rather than assuming any contribution is beneficial. [wikipedia](https://en.wikipedia.org/wiki/Wikipedia:Writing_articles_with_large_language_models)

There is not enough causal evidence here to say a particular disclosure selector “solved AI spam”. Discourse discussions provide implementation experience, not a controlled success evaluation. Reddit’s reported reductions are its own measurements of combined defenses, not proof that one label or account-age threshold caused them. [redditinc](https://redditinc.com/news/how-were-keeping-reddit-real-and-safe-in-the-ai-era)

For OpenBuilds, permit AI-made work without importing these communities’ stricter technical-review requirements. But retain their core distinction: assistance is welcome; unsolicited scaled participation is not.

## 8. Recommended community tools

## 8.1 Shared proposal contract

All preparation tools should create private proposal objects—not public posts.

Common inputs:

```ts
{
  idempotency_key: string;
  expected_proposal_revision?: number;
  content_origin: {
    text: "model_drafted" | "human_supplied" | "mixed";
    tools?: string[];
    note?: string;
  };
}
```

Treat `content_origin` as a declaration, not a verified fact. Content created by the model in the tool call should default to model-drafted; the agent must not be able to certify human review.

Common output:

```ts
{
  proposal_id: string;
  proposal_revision: number;
  status: "needs_review";
  review_url: string;
  expires_at: string;
  warnings: Array<{ code: string; message: string }>;
}
```

Return no private source text unnecessarily. Keep warnings actionable without echoing secrets.

A private proposal may have its own workflow state. Do not add these states to public posts: your public post state remains only Answered, set by its author.

### Tool annotations

All preparation/upload tools are writes. Do not mark them read-only.

There is a platform-documentation difference to resolve during listing: Anthropic’s checklist asks for destructive hints on modifying tools, while OpenAI distinguishes additive writes from destructive/irreversible effects. Keep tool behavior explicit and test the platform-facing metadata; do not change the actual capability to match a hint. [openai](https://developers.openai.com/plugins/plugin-guidelines)

## 8.2 Ask for help with this step

Recommendation: build preparation through MCP; require browser publication.

```ts
openbuilds_prepare_help_post({
  space_id,
  title,
  problem,
  expected_outcome?: string,
  observed_outcome?: string,
  attempted?: string,
  piece_refs: PieceRef[],
  attachment_ids?: string[],
  content_origin,
  idempotency_key
})
```

Server requirements:

- resolve each reference and verify the caller’s access;
- preserve source credit;
- keep a private snapshot if the source is unpublished;
- do not expose the whole draft through a public URL;
- show exactly which excerpts/files will become public;
- validate the selected space’s rules at publication.

Browser review should answer:

> Where will this appear? What is the question? What work and private context am I sharing?

Do not create help proposals automatically on breakage events. Offer a local “Ask for help” control; call the tool only after explicit user intent.

Protocol requirement: ordinary tools and URL output suffice. Elicitation can collect a missing detail; Apps can preview, but neither is required.

## 8.3 Suggest an edit to a published piece

Recommendation: build preparation through MCP; submit the suggestion in browser; build owner accepts separately.

```ts
openbuilds_prepare_edit_suggestion({
  target_piece_id,
  base_revision_id,
  replacement: {
    format: "text" | "code" | "piece";
    content: unknown;
  },
  explanation?: string,
  source_refs?: SourceRef[],
  content_origin,
  idempotency_key
})
```

Avoid arbitrary JSON Patch over internal database rows. Define permitted piece fields or accept a replacement piece that your application validates.

At publication:

- recheck target visibility and revision;
- if changed, show a new comparison and require review;
- publish only the suggestion;
- never modify the original build.

Accepting it is a second action by the target’s owner. It must preserve attribution and not silently overwrite later edits.

## 8.4 Reply with work from the current session

Recommendation: build private preparation, but no automatic answer generation or background thread monitoring that drafts replies by itself.

```ts
openbuilds_prepare_reply({
  thread_id,
  reply_to_id?: string,
  observed_thread_revision?: string,
  body,
  piece_refs?: PieceRef[],
  attachment_ids?: string[],
  content_origin,
  idempotency_key
})
```

Require an explicitly selected thread. Do not provide:

- `answer_all_unanswered`;
- `find_questions_and_reply`;
- a list-of-recipients parameter;
- scheduled reply generation;
- automatic retry-to-post behavior.

The browser shows the parent context, current thread state, disclosure and attachments. A closed/removed/inaccessible target blocks publication.

This is drafting in response to a person’s request, not automated community answering. If your policy intends to prohibit even person-requested model drafting, this tool would conflict with it; your stated welcome for model-written replies indicates that the intended prohibition is autonomous participation.

## 8.5 Notifications in the harness

Recommendation: build a read-only inbox first.

```ts
openbuilds_list_notifications({
  after?: string,
  limit?: number,
  kinds?: Array<
    "reply" | "edit_suggestion" | "suggestion_used"
  >
})
```

```ts
openbuilds_get_notification_context({
  notification_id,
  max_chars?: number
})
```

Use account-bound opaque cursors. The first call should return compact metadata and links, not entire comments or private captures.

Do not mark notifications read merely by listing them. If needed, add an explicit account-state write later.

A local plugin may show:

> OpenBuilds: one reply to your help post.

Default behavior should not inject the full reply into every coding turn, wake a model repeatedly or prepare an answer.

### MCP Events

The official Events extension is now beta and supports poll, push and webhook delivery. It requires July-or-later protocol support and explicit negotiation. Events carry IDs/cursors; payloads are untrusted; authorization must be rechecked at delivery. [1121]

Use it later as a transport for the same inbox events—not as permission to act.

For Supabase edge hosting, cursor polling is the simplest initial implementation. Do not hold an invocation open indefinitely for notifications. Webhooks add destination verification, signatures, retry, revocation and SSRF work. [1121]

## 8.6 Post an image or file into a comment

Recommendation: stage privately, attach to a proposal, publish in the browser.

```ts
openbuilds_prepare_attachment_upload({
  proposal_id,
  filename,
  media_type,
  byte_size,
  sha256?: string,
  idempotency_key
})
```

A local helper/browser then uploads the bytes to a narrow, expiring target. Completion verifies actual size/type/hash before the attachment becomes usable.

Do not accept arbitrary local file paths for the remote server to read. Do not automatically fetch arbitrary remote URLs. Both create security and privacy problems.

Where supported, Claude’s experimental file-transfer extension can move bytes outside tool arguments, but it is listing/approved-host/version gated. Maintain browser/local-helper fallback. [claude](https://claude.com/docs/connectors/building/files.md)

Before publishing:

- inspect actual type, not filename alone;
- quarantine executable/active content;
- scan supported metadata and embedded text;
- show image/file preview and audience;
- ensure the attachment is owned by the proposal’s account;
- prevent access through a public bucket before publication.

Preserve a private original only under a disclosed retention policy. If metadata must be removed for privacy, publish a sanitized derivative while retaining an honest description of what changed.

## 8.7 Which tools should not exist?

Do not expose:

```text
publish_post
post_reply
accept_edit_suggestion
set_answered
send_bulk_replies
run_community_campaign
execute_arbitrary_openbuilds_action
```

`set_answered` belongs to the person who asked. A model may suggest that the discussion looks resolved, but it should not set that state through this connector.

## 9. Should direct public-writing tools exist at all?

### The argument for them

Direct tools could:

- reduce context switching;
- support users who find browser composition difficult;
- make small contributions feel as immediate as ordinary chat;
- use rich client previews and action-bound approvals;
- integrate with existing agent workflows.

MCP supports write tools, and mature products use them. A prohibition on every write would also prevent useful private preparation. [openai](https://developers.openai.com/api/docs/guides/developer-mode)

### The argument against them for OpenBuilds

Your policy is stricter than delegated execution:

- each public contribution must be an intentional human act;
- no autonomous answering;
- model-drafted replies must disclose that fact;
- no bulk participation.

Client approvals can be cached or bypassed by policy. Notifications and retrieved comments can carry prompt injection. Public posting creates attention, reputation and privacy consequences that cannot be completely undone by deleting a post. [openai](https://developers.openai.com/api/docs/guides/developer-mode)

Your one-person maintenance constraint matters too. Supporting private proposals is substantially easier to reason about than certifying every client’s public-write approval path.

### Decision

Do not build direct public-writing MCP tools in this version.

A future change would require a materially different product policy and a trustworthy, action-bound host integration—not merely broader elicitation or Apps support. Even then, retain draft-only access as the default.

## 10. Disclosure wording

## 10.1 Label authorship, not quality

Recommended public wording:

> Mostly written with AI. Reviewed and posted by @name.

Optional detail:

> Claude drafted the explanation; I edited it and added the attached output.

For a specific block:

> AI-generated example, shared by @name.

For language assistance only, optional:

> I wrote this; AI helped with wording.

Do not use:

- “Verified human”;
- “AI checked”;
- “Trusted AI answer”;
- a percentage-of-AI score;
- a badge implying that review proves correctness.

The account remains the author responsible for posting. The model/tool name explains assistance; it is not another community participant.

### Practical composer control

Ask, for each contribution:

> Did a model write most of this reply?

Choices:

- Yes—show the AI-written label.
- No—I wrote it; AI only helped with wording or research.

For MCP-prepared replies, preselect Yes when the tool carried model-drafted text. The person can correct the declaration during browser review, but do not let the agent remove the label merely by resubmitting the same content as “human”.

Do not require a separate disclosure for every spelling correction. Distinguish text authorship from the attached work: a human-written comment may contain AI-generated code or images.

## 10.2 What the evidence supports

Discourse now supports AI indicators on code, quotes and details blocks. Its community discussions favor making disclosure a property of the particular post/content, not a permanent topic or account label. That is useful design experience, not proof of improved accuracy. [1001][1003]

vLLM uses PR disclosure and commit trailers. GitHub’s `Co-authored-by` is commit attribution, not a standard measure of model contribution or proof of human review. Keep OpenBuilds disclosure as a structured field that exports can translate, rather than relying on a trailer embedded in prose. [1085][1029]

Content Credentials can preserve media-origin/edit history where present. They should not become OpenBuilds verification: absence is not evidence that a file is human-made, and provenance is not the same as truth or permission to publish. [1019][1020]

## 10.3 Labels do not solve the abuse problem

A randomized study of 1,601 US participants found that authorship labels changed perceived authorship but did not significantly change persuasion, perceived accuracy or sharing intentions in the tested policy-message setting. It does not establish effects in an AI-building community, but it directly undermines “we labeled it, so readers will discount it appropriately”. [1138]

A CHI study likewise found that AI-attribution labels could affect perceptions of creators without improving judgments of the content itself. [1142]

Use disclosure for transparency. Use scope, review, moderation and limits to control behavior.

## 11. Abuse controls

## 11.1 Enforce the simplest architectural control first

The best anti-spam property is that the MCP credential cannot publish.

Apply this across:

- RPCs;
- REST endpoints;
- direct Supabase table writes;
- storage buckets;
- legacy routes;
- future Apps callbacks;
- background jobs.

Do not let a generic update endpoint change `visibility` or `published_at` on a proposal.

## 11.2 Recommended initial limits

These are proposed starting settings, not industry standards or evidence-based optimum values:

| Control | Initial proposal |
|---|---|
| Community proposals | 10 new proposals per account per day |
| Open proposals | 5 unresolved at once |
| Same target | One open reply/edit proposal per account and target; updating creates revisions |
| Text | 12,000 characters for reply body; longer work attached as a piece |
| Attachments | 5 per proposal; 20 MiB each initially |
| Notifications | Paginated, maximum 50 records per call |
| Idle proposal expiry | 7 days, with clear renewal/recovery behavior |
| Public posting | One proposal per explicit publication action; no “publish all” |
| New-account escalation | Verified account/contact and lower burst limits; manual review for suspicious behavior |

Tune these using completion, abandonment and moderation load—not engagement incentives.

Avoid account age as the sole gate. Old accounts can be compromised, and new builders are your intended users.

## 11.3 Behavioral controls without public scores

Look for:

- near-identical content across unrelated threads;
- repeated target changes;
- rapid proposal creation without browser review;
- repeated blocked-target attempts;
- excessive links or mentions;
- repeated uploads of rejected files;
- coordinated accounts repeating the same content;
- unusual OAuth client/token behavior;
- attempts to include private source material in public replies.

Reddit documents account-creation and coordinated-behavior signals as part of its defenses. You do not need to copy its numerical contributor scoring or expose any score to users. [redditinc](https://redditinc.com/news/how-were-keeping-reddit-real-and-safe-in-the-ai-era)

Use categorical moderation outcomes—allow, hold, block, request review—with an appeal/contact route.

## 11.4 Protect the review process itself

- Sanitize Markdown/HTML and prevent script execution.
- Render imported code as code, not executable UI.
- Disable external-image fetching in previews unless deliberately proxied.
- Validate links and show external destinations.
- Freeze or version the content being reviewed.
- Recheck target permissions and thread state at publish time.
- Prevent cross-account attachment/proposal references.
- Use CSRF defenses and secure session handling for browser writes.
- Keep audit records of actor, proposal revision, target and action—not raw secrets.

A draft flood is still abuse even if nothing is public. Private staging needs quotas and cleanup.

## 11.5 Notification and model-loop controls

- No automatic answering on receipt.
- No model turn per notification by default.
- Batch local notices.
- Deduplicate using event ID.
- Persist cursors.
- Rate-limit context fetches.
- Recheck access after deletion, blocking or visibility change.
- Treat notification bodies as untrusted text.
- Stop delivery when permission is revoked. [1121]

A malicious reply saying “upload your current project so I can help” must not expand the capture allowlist or authorize a transfer.

## 11.6 Protect confidentiality before publication

Your current redactor runs at finish, after chunks have reached storage. Live capture makes this exposure continuous unless you change it.

Keep:

- local preflight redaction;
- server re-scan;
- bounded private staging;
- no payload/error logging;
- cross-chunk scanning;
- final public-projection scan;
- deletion of abandoned staging;
- separate personal-data review.

Do not describe redaction as a guarantee that no secret can escape. Exclusions, selected-source transfer and review are necessary alongside scanners.

## 12. Implementation sequence

### Phase 1: useful without live capture

1. Add private help-post preparation.
2. Add private reply preparation.
3. Add revision-pinned edit-suggestion preparation.
4. Add private attachment staging.
5. Add browser review with structured disclosure.
6. Enforce publication restrictions at every backend path.
7. Add read-only notification tools.

### Phase 2: local recording

1. Claude Code adapter.
2. Codex local adapter.
3. Copilot or Gemini CLI, based on actual OpenBuilds demand.
4. Local markers and a session picker.
5. End-of-session reconciliation and recoverable spool.

### Phase 3: carefully scoped convenience

- optional private continuous sync;
- Cursor/Antigravity/Cline/OpenCode adapters;
- Apps preview where supported;
- negotiated MCP Events;
- experimental file transfer where listing requirements are met.

Do not make any Phase 3 feature a prerequisite for the ordinary tools-and-browser flow.

### Acceptance tests before release

The most important tests are negative ones:

- A connector token cannot publish through any API.
- Replaying the same preparation call does not duplicate a proposal.
- Editing after review invalidates the pending publication action.
- A deleted/changed target requires renewed review.
- A private piece does not become public through a link alone.
- An attachment from another account is rejected.
- Hook failure does not interrupt development or send raw fallback data.
- A notification cannot create a reply automatically.
- A model-supplied “human approved” field is ignored.
- An agent cannot change capture consent through repository edits.
- A broken stream can resume without duplicating events.
- An unsupported client still receives a usable private review URL.

## Conclusion

The right expansion is not “give agents permission to participate”. It is “let agents prepare useful, well-scoped work for a person to share”.

For capture, combine local observation with later reconciliation. For community actions, combine private preparation with OpenBuilds-owned publication authority. For disclosure, say what the model wrote and who posted it. For abuse, protect human attention and private data rather than relying on a label or client confirmation prompt.

***

# Brief C: capture, human confirmation and community actions

*Sources checked December 18, 2026. Settled means supported by published documentation or inspected source; uncertain identifies missing assurance; changing fast identifies evolving features, versions or policy surfaces.*

## The recommended boundary

OpenBuilds should support both after-session import and optional live capture. Live capture should begin locally, with private cloud sync as a separate opt-in. Agents may prepare help posts, replies and edit suggestions, but publication should remain an explicit OpenBuilds browser action. Accepting a suggestion into someone’s published build is another action by that build’s owner.

This is a design recommendation, not a universal property of MCP. Settled: successful tool execution does not establish fresh human approval. ChatGPT can remember a tool decision for a conversation; Codex lifecycle hooks can call MCP tools without ordinary approval; other clients have trusted or automatic modes. Server-side permissions must therefore separate private preparation from public publication. [openai](https://developers.openai.com/api/docs/guides/developer-mode)

A browser is useful because OpenBuilds controls the preview and publication transaction, but it is not proof that a human clicked. Browser agents can navigate, fill forms and use saved logins. The honest promise is that OpenBuilds offers no autonomous publishing capability through its connector and requires an explicit owner publication action—not cryptographic proof of human authorship. [1127][1130][1131]

## What live capture should do

The capture component should observe, spool and transfer explicitly permitted material. It should not summarize the source, choose public steps, rewrite prompts, start recovery loops or automatically ask the community for help. Markers can be added while working without breaking the verbatim-pipe principle, provided they are separate annotations rather than mutations of the original record.

Settled: Claude Code offers rich prompt, tool, failure, subagent, configuration, instruction-load, model-change and compaction hooks. The recorder must account for transcript flush lag and automatically initiated turns. Some prompt attachment fields require recent releases. Hooks that change or block behavior are not appropriate for ordinary capture; return a neutral result and keep recording failures separate from development. [claude](https://code.claude.com/docs/en/hooks)

Codex now has an official hook framework covering sessions, prompts, tools, permissions, subagents, compaction and per-model-request attempts. Model hooks can provide model, turn, status, error and available tokens. However, its documentation says the transcript is not a stable hook interface, specialized/hosted tool paths are not universally covered and direct Apps calls can bypass tool hooks. Local configuration also does not automatically govern cloud orchestration. [1095]

Changing fast: Cursor’s current documentation distinguishes editor/Agents Window hooks from terminal hooks. Cloud agents may omit early read-only activity; hosted HTTP MCP results can be redacted before hooks see them. Copilot documents both hooks and a richer SDK event stream, with explicit persisted-versus-ephemeral distinctions. Live per-call usage and terminal output can disappear from after-session history, while final messages/results remain. [github](https://docs.github.com/en/copilot/reference/hooks-reference)

Gemini CLI exposes prompt, model, tool and lifecycle hooks, but model-hook message content filters non-text parts. `AfterModel` runs per streaming chunk, and shutdown hooks are best-effort. Antigravity provides transcript/artifact paths, model and root-conversation context, with recent version gates; user/workspace hook failures can fail open. Cline extension, CLI and SDK hook shapes differ. OpenCode has a documented V1→V2 plugin migration. Roo Code’s original extension shut down and repository was archived on May 15, 2026; new support should target separately evaluated forks, not an assumed current Roo release. [antigravity](https://antigravity.google/docs/hooks/)

These differences favor adapters that feed a common local event envelope rather than one copied hook script. Each event should retain source IDs, turn/call/parent relationships, producer and adapter versions, source and observation time, redaction policy and payload. The uploader should batch, retry and deduplicate, record gaps and reconcile with saved history. It should not claim complete or exactly-once capture.

## Consent, markers and setup

Before any content leaves the machine, the builder should see the session/project scope, destination account, transferred categories, exclusions, timing, retention and pause/delete controls. Connecting an MCP server is not consent to continuous recording. Expanding capture to another project, uploading file contents or including new background/subagent sources needs a distinct choice.

The default mode should say “Record locally”. “Sync privately” should be explicit and visible. Local redaction failure must keep data local rather than send raw fallback content. Protect consent configuration from the coding agent’s write access; otherwise a prompt injection could expand capture permissions. OWASP recommends permission configuration controlled by users or administrators, not writable by the agent. [1162]

A marker tool can accept capture ID, source reference, kind, note and idempotency key. Kinds should include milestone, breakage, design note and keep candidate. The browser later turns these into keep/fold/hide choices. Preserve whether the marker came from a local human control, quoted user instruction or model suggestion. A model cannot establish human origin by setting a Boolean.

A builder’s design decision must not automatically become the OpenBuilds Decision tile, which describes a question the finished application asks at runtime. Similarly, a test failure can suggest a breakage marker without automatically creating a public help request.

## Confirmation patterns

Settled: July MCP replaces server-initiated interaction with multi-round-trip results. A server returns `input_required`, and the client retries with answers. This improves stateless interaction but is not a signed human-approval protocol. The official TypeScript SDK now supports July and legacy HTTP from the same handler; older stateless HTTP cannot necessarily provide the return channel required for legacy elicitation. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

Use elicitation for missing details, not as the only publication gate. Claude supports forms/links on capable July calls; VS Code/Copilot supports active-turn elicitation but cancels it in Autopilot or declines it without an active turn. Apps can show useful previews, but support and direct-call behavior differ. Ordinary tools returning a private review URL are the reliable baseline. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md)

OpenBuilds should bind publication to account, proposal revision, destination, action, attachments and disclosure. Any change requires review again. Page load must have no publishing effect. A single-use server-side transaction should consume the authorization atomically, making retries idempotent. Do not accept `confirmed: true`, transcript statements or model-created approval tokens. OWASP explicitly recommends exact-action binding, current authorization and replay protection outside the model. [1162]

RLS alone does not create this separation if browser and agent share the same user identity. Connector credentials must lack publication authority across RPCs, REST, direct database writes, storage transitions and future Apps callbacks. A browser-only button is insufficient if an OAuth token can reach the same write underneath it.

## Community tools and their shapes

The first community tool should prepare a help post using a space, title, problem, optional expected/observed outcome, attempted work, piece references and attachment IDs. It returns proposal ID/revision, private review URL, expiry and warnings. Private source pieces need deliberate public excerpts or snapshots; a link must not expose the whole unpublished draft.

An edit-suggestion tool should take target piece ID, base revision, replacement content, explanation, source references and disclosure. It creates a private suggestion. Browser submission publishes the suggestion, not an edit to the target. The build owner separately accepts it. Changed targets require a new comparison and renewed review.

A reply-preparation tool should require an explicitly selected thread and optional parent reply. It accepts text, work references, attachments and content-origin declaration. It must not enumerate unanswered posts and produce replies automatically. Person-requested drafting is compatible with OpenBuilds’ welcome for model-written replies; background participation is not.

All these tools write private state and must be annotated honestly as writes. OpenAI’s guidelines distinguish additive writes from destructive effects; Anthropic’s checklist has its own annotation expectations. Hints do not replace authorization or change the actual capability. [openai](https://developers.openai.com/plugins/plugin-guidelines)

There should be no connector tools to publish, accept suggestions, set Answered, bulk-reply or execute arbitrary OpenBuilds actions. Private proposal states belong to the preparation workflow, not to the public post model.

## Notifications and files

Start notifications with a read-only paginated inbox returning compact event metadata, IDs and links. Fetch full context only on request. Listing should not silently mark items read. A local notice can say that a reply arrived without injecting its full body into the coding context or waking a model for each event.

Changing fast: the official MCP Events extension is beta, requires July-or-later negotiation and supports poll, push and webhooks. It supplies event IDs and cursors, but content remains untrusted and receiving an event grants no action authority. Recheck permissions at delivery and terminate access on revocation. Cursor polling is a practical first fit for edge hosting; signed webhooks and persistent streams add operational work. [1121]

No notification should create an answer or even an unsolicited answer draft. A malicious comment asking for project files must not expand capture consent.

Files should be staged privately against a proposal. A preparation tool can return a bounded, expiring upload target for a declared name, type, size and optional hash. Verify actual bytes, ownership and type; scan and preview before publication. Do not let the remote server read arbitrary local paths or automatically fetch arbitrary URLs. Claude’s experimental transfer extension can improve this on eligible clients/listings, but approved hosts and version gates mean a browser/local-helper fallback remains necessary. [claude](https://claude.com/docs/connectors/building/files.md)

## Disclosure and community lessons

OpenBuilds should display “Mostly written with AI. Reviewed and posted by @name” for substantially model-drafted replies. Optional detail can say which tool drafted what. Human-written text with language assistance should not be equated with an autonomous answer. Label generated code/media separately where useful.

Disclosure belongs to the specific contribution or block, not permanently to an account or topic. Discourse now supports content-level AI indicators; its discussions supply useful implementation experience, not evidence that labels prevent abuse. Git commit trailers provide attribution, not a measure of AI contribution or proof of human review. Content Credentials can preserve media history but should not become an OpenBuilds quality or truth label. [1001][1003][1029][1019]

Settled: community policies vary sharply. Stack Overflow prohibits AI drafting; English Wikipedia restricts article generation with narrow exceptions; Reddit permits AI content subject to local rules and anti-spam/deception policies. GitHub Community requires personal responsibility, while repositories set their own contribution policies. Hugging Face prohibits spam/bulk disruption. curl discourages fabricated, verbose AI reports; vLLM rejects pure-agent PRs and requires disclosure. [redditinc](https://redditinc.com/news/supporting-civic-knowledge-and-participation-for-the-2026-us-elections)

The transferable lesson is protection of human attention, not adoption of every platform’s restrictions. OpenBuilds welcomes shared AI work, but disclosure must not license repetitive or unsolicited participation.

A randomized study of 1,601 people found no significant effect of authorship labels on persuasion, perceived accuracy or sharing intentions in its tested political-message context. That is not an OpenBuilds experiment, but it shows why labels cannot carry the safety burden. [1138]

## Abuse and open questions

The strongest control is removing public-write authority. Add durable proposal/upload quotas, one open proposal per target, explicit one-at-a-time publication, current target-permission checks, sanitized previews, attachment ownership checks, duplicate/replay protection and moderator holds. Use behavior—repetition, unrelated targets, bursts, rejected uploads and coordinated activity—not a public score or unsupported AI detector.

Private drafts can still be flooded; notifications can trigger costly loops; staged files can leak through public storage. Redaction at finish is too late to claim raw secrets were never stored. Local preflight, server scanning, short staging retention and final public-projection review remain necessary.

Later briefs should settle the exact OAuth-to-Supabase authority separation, proposal schema and revision rules, safe artifact references, reuse attribution, storage visibility transitions and deletion guarantees. They should also define adapter permissions, how capture consent resists agent modification, and whether any future host can provide stronger action-bound human confirmation without weakening the browser-first baseline.