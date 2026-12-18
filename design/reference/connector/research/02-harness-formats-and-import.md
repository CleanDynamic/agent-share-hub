# What harnesses record, and how OpenBuilds should import it

## Executive summary

OpenBuilds can automatically recover much more than prompts and replies—but only if it imports the original records and their related files, rather than asking a model to retell a session.

The strongest sources are:

1. coding-agent event logs, which can preserve tool calls, results, model changes and execution context;
2. structured chat exports, which preserve messages but often omit original attachments and setup;
3. workflow files, which preserve an application’s structure but not the conversation that built it;
4. notebooks, which preserve code and saved outputs but not a reliable chronological development history;
5. traces, which preserve instrumented execution—not necessarily the builder’s authoring session. [code.claude](https://code.claude.com/docs/en/claude-directory)

Your next five new readers should be Claude Code, Codex, ChatGPT, Gemini CLI and v0. That is a product-priority recommendation based on relevance and recoverable detail, not a measured December 2026 market-share ranking. I did not establish comparable, independently audited active-user figures for all these harnesses.

The most important corrections to your current design are:

- Replace “string in” with a source bundle at the intake boundary. Keep individual parsers pure, but give them access to already-supplied companion files. Claude Code explicitly stores large tool outputs, subagent transcripts, images and file snapshots separately. A single JSONL file is not necessarily the complete source. [code.claude](https://code.claude.com/docs/en/claude-directory)
- Keep session defaults, but allow per-turn overrides and setup changes. Codex stores turn context; Claude Code now exposes instruction-loading, configuration-change, working-directory and model-switch events. “Setup for the whole session” is not generally true. [github](https://github.com/openai/codex/blob/7c6eb0eef113ddc16ae5b207ac9add364b489798/codex-rs/thread-store/src/local/mod.rs)
- Separate message history, execution history, source files and application configuration. A GitHub sync is not a conversation export. Replit explicitly says Agent conversations stay with the original project even when checkpoint commits travel through Git. [replit](https://docs.replit.com/teams/identity-and-access-management/manually-copy-projects)
- Do not turn workflow graphs into fictional conversations. n8n, Make and ComfyUI exports can fill useful tiles and dependency links, but they ordinarily describe configured work, not the prompts used to create it. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import)
- Do not treat every `user` record as a human prompt. Coding-agent histories can encode tool results, injected context, synthetic turns and resumed material in message-shaped records. Claude’s SDK now exposes origin and triggering-message fields precisely because these distinctions matter. [github](https://github.com/anthropics/claude-agent-sdk-typescript/blob/v0.3.332/CHANGELOG.md)
- A redacted-text hash is unsuitable as the sole conversation identity. It can collapse distinct inputs after redaction and cannot express later versions of an existing session. Use source identity, session identity and import revision separately.
- “Keep, fold, hide” is a good presentation model, but it needs branch selection, attachment visibility and dependency handling. A hidden output may still be the input to a visible later step.
- Secret removal is not personal-data removal. UK GDPR obligations apply when OpenBuilds receives the material, not only when the builder publishes it. [org](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/data-minimisation)

### Evidence date and limits

All sources cited in this report and Brief B were checked on December 18, 2026.

This is a documentation- and source-code audit. I did not obtain fresh private exports from every product or test every parser against live accounts. Where the source format is undocumented, a product’s export route is verified without claiming that every field is verified.

The tables distinguish:

| Mark | Meaning |
|---|---|
| E | Read exactly when that field is present in the identified source variant. This does not certify that the recorded claim is true. |
| I | Inferred using an explicit rule. |
| C | Builder confirmation required before assigning the intended meaning. |
| N | Not supplied by that source type. |
| U | Unverified: evidence is insufficient. This must not be stored as “not available”. |

“Documented export” also does not mean “permission to republish everything inside it”. The user may lack rights to customer data, repository content, photographs, lyrics or another participant’s messages.

## 1. Change the intake model before adding readers

### 1.1 Preserve pure readers, but introduce a bundle layer

Your no-I/O reader rule is worth keeping. The problem is the string-only input.

Recommended architecture:

```text
Acquisition
  → bounded archive/container unpacking
  → file inventory and source selection
  → safe structural decoding
  → secret/personal-data inspection
  → pure format reader
  → normalized source records
  → proposed sessions, steps, tiles and links
  → browser review
  → build
```

A reader should receive something conceptually like:

```ts
type SourceBundle = {
  sourceId: string;
  entries: ReadonlyMap<string, {
    bytes: Uint8Array;
    mediaType?: string;
    contentHash: string;
  }>;
  selectedEntries: string[];
  acquisition: {
    method: "upload" | "local-exporter" | "api" | "hook" | "paste";
    exportedAt?: string;
    producerVersion?: string;
  };
};
```

The map contains only files the acquisition layer has already supplied. The reader still performs no filesystem or network I/O.

This supports:

- a Claude Code transcript plus referenced tool-result files;
- a ChatGPT ZIP containing numbered conversation files and assets;
- a notebook with inline attachments;
- a PNG containing ComfyUI JSON;
- trace exports with separate attachment objects;
- a configuration snapshot alongside a session. [code.claude](https://code.claude.com/docs/en/claude-directory)

Do not automatically follow arbitrary filesystem paths or download attachment URLs merely because an imported record names them.

### 1.2 Separate immutable source records from the editable build

Use three layers:

1. Source record: what was supplied, with stable source locations.
2. Interpretation: roles, calls, grouping, references, missing content and inferred meaning.
3. Presentation: the builder’s parts, steps, titles and keep/fold/hide decisions.

This lets a new reader version improve an interpretation without overwriting the builder’s edits.

For provenance, extend your existing `source_ref`:

```ts
{
  source_id,
  entry_id,
  source_session_id,
  record_id,
  record_index,
  json_pointer,
  byte_range,
  parser_id,
  parser_version,
  interpretation_rule
}
```

Not every source has every locator. Keep the original local identifier even when content hashes are also available.

### 1.3 Add session revisions and execution segments—not necessarily another visible hierarchy

A conversation can resume, fork, compact, switch models, change directories or gain configuration. Codex and Gemini CLI both preserve structures beyond a simple alternating transcript; Claude Code documents explicit mid-session changes. [github](https://github.com/openai/codex/blob/rust-v0.163.0/codex-rs/history/src/rollout_payload.rs)

You do not need to expose another complicated level to readers. Internally, however, record:

- conversation identity;
- parent/fork relationship;
- execution segment;
- human instruction identity;
- model invocation identity;
- tool invocation identity;
- configuration snapshot and effective interval.

Show a shared session value only when it is constant, or label it “varied”.

### 1.4 Keep ordering evidence separate from time

Do not discard a bare clock time completely. Preserve it as raw source data and mark the absolute timestamp unresolved.

Recommended timestamp representation:

```ts
{
  raw: "14:32",
  instant: null,
  timezone: null,
  precision: "minute",
  basis: "source_clock_only"
}
```

Use source order for display when absolute time is unavailable. An export time is not automatically a valid anchor for an older session’s relative timestamps.

## 2. Inventory: coding harnesses

### Terms and stability notation

- Supported route: the vendor documents export, API access or local storage.
- Local adapter: read a user-selected local copy; a redistribution/legal review is still needed.
- Undocumented: no supported schema guarantee established.
- Stability is assessed from schemas, source history and documented changes—not an invented monthly failure rate.

| Harness/source | Best route for a non-programmer | Format/location and documentation | What it can fill; important limits | Stability and terms position |
|---|---|---|---|---|
| Claude Code saved sessions | A local “Choose sessions” exporter; upload the selected bundle. Manual fallback: reveal/select session files. | JSONL under `~/.claude/projects/<encoded-project>/<session>.jsonl`, or alternate config root. Companion subagents, tool results and snapshots are documented. | E messages, tool blocks/results and recorded context; E model/usage when recorded; I steps and checks; C result/parts. A transcript alone can omit spilled content. | Storage documented; exact record variants evolve. Local adapter; not permission to publish embedded files or platform instructions. [code.claude](https://code.claude.com/docs/en/sessions) |
| Claude Code headless/Agent SDK | Offer an optional launcher for future sessions; do not make users configure pipelines manually. | `--output-format json` or `stream-json`; partial events with explicit flags. | E streamed messages, calls and result metadata; partial and complete messages coexist. Stream is not identical to saved-transcript format. | Public interface with documented changes; version-pin. `--bare` skips normal setup discovery, so it changes the session being captured. [code.claude](https://code.claude.com/docs/en/headless) |
| Codex CLI/local IDE host | Local session picker reading rollouts and permitted companions. | Rollout JSONL; source defines typed `session_meta`, `response_item`, `turn_context`, compaction and other records. SQLite is not the only replay source. | E recorded prompts/calls/results/context; E model/effort per turn when present; E usage records; I step grouping; C final result. | Source-defined, not a frozen interchange schema. Current wire variants exceed older five-type descriptions. [github](https://github.com/openai/codex/blob/rust-v0.163.0/codex-rs/history/src/rollout_payload.rs) |
| Codex cloud tasks | Authorized export/account data where available; selected task/PR import otherwise. | Current account export viewer includes Codex; exact parity with local rollouts unverified. | E exported records actually present; PRs give files/commits, not necessarily every prompt, approval or attachment. | Route documented; cloud export schema U. Do not pretend local filesystem access covers cloud tasks. [openai](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data) |
| Cursor editor chats/agents | Native transcript export where available; otherwise a vetted local exporter with a preview. | Markdown exports; local transcript files and internal databases also observed. | E exported text; tool calls/file edits can be omitted. Database adapters can expose more but require variant-specific tests. | Material export omissions reported January–March 2026; editor and cloud/bot surfaces differ. Internal DB route is undocumented. [cursor](https://forum.cursor.com/t/transcripts-no-longer-exported-in-full/150214) |
| Cursor cloud/background/bot work | Supported task/API route if available; otherwise selected artifacts/PRs. | Not equivalent to editor Markdown export. A vendor-forum response says cloud chats cannot use that route. | U full portable transcript; E selected code/artifacts; I milestones. | Product/surface-specific. Do not generalize one October forum answer to all Cursor surfaces. [cursor](https://forum.cursor.com/t/dump-to-md-file-menu-entry-gone/156366) |
| Windsurf/Cascade | Selected native export if supplied; otherwise local adapter after fixtures are obtained. | Exact current session schema U. | U field-level export coverage. MCP/config compatibility is not transcript compatibility. | Needs fresh fixtures. Historical Cascade and current Devin Local must be separate producer profiles. [windsurf](https://docs.windsurf.com/windsurf/cascade/mcp) |
| Devin Local/Desktop | Local exporter built against the installed harness’s supported storage/API. | Current docs describe a distinct local agent; full export schema U. | U exact transcript fields. | Do not reuse the Devin cloud API parser or old Cascade parser without detection. [windsurf](https://docs.windsurf.com/windsurf/cascade/mcp) |
| Devin cloud | Account-authorized API acquisition presented through OpenBuilds UI. | v3 paginated messages endpoint: message, source, event ID, creation time and optional author/origin. | E messages/time/IDs; UI Progress includes edits, shell and browser activity, but the message endpoint is not proof it exports all of that. | API documented. Token/role permissions apply. E UI visibility ≠ E API export coverage. [devin](https://docs.devin.ai/api-reference/v3/sessions/get-organizations-session-messages) |
| GitHub Copilot CLI/app | `/share file` or `/share html`; richer local bundle when wanted. | Markdown/HTML; local `~/.copilot/session-state/<id>/events.jsonl` and artifacts. | E exported conversation; richer persisted events/plans/checkpoints through local data; model/tool/subagent fields through SDK event profiles. | Official export and local layout documented. Sync defaults and sharing are separate. [github](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/chronicle) |
| Copilot in VS Code/agent mode | Export through the active client, or compatible Copilot session storage where established. | Current Copilot harness and older editor storage differ. | U universal export shape; E supported session-event fields only for the matching harness. | Do not treat all VS Code chat JSON as Copilot CLI events. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md) |
| Copilot cloud coding agent | Selected agent session plus PR/commit import. | Repository-visible cloud sessions and Git artifacts. | E PR diffs/commits; E accessible session content; U complete portable event export. | Cloud sessions are shared to repository readers by default; local ones are not. [github](https://docs.github.com/copilot/how-tos/copilot-on-github/use-copilot-agents/manage-and-track-agents) |
| Google Antigravity | Local session-bundle picker; artifact upload as simpler fallback. | Hooks document `transcript.jsonl` and artifact-directory paths under surface-specific app-data roots. | E supplied transcript/artifacts; E SDK trajectory steps; I human-step grouping; C artifact-to-result selection. | Changing fast: app/CLI/IDE differ; November added conversation-management functionality. [antigravity](https://antigravity.google/docs/hooks/) |
| Gemini CLI | Prefer supported session export; local bundle fallback. | Session history under project chat storage; current JSONL reducer supports metadata, messages, patches and rewind. | E roles/content/calls/results/model/tokens when recorded; I step grouping; setup needs separate evidence. | Documented 2026 changes: export/import in May, append-only recording changes in October. [geminicli](https://geminicli.com/docs/changelogs/) |
| Aider | Upload `.aider.chat.history.md`, optionally Git history and explicit raw LLM log. | Markdown history; optional `--llm-history-file`; `.aider.conf.yml`. | E saved prose/code; E Git diffs with repository; I prompts/steps from markup. Raw model log differs from display history. | Officially documented sharing route. Model can change during work; history need not encode all setup. [aider](https://aider.chat/docs/config/options.html) |
| Cline | Native HTML export for simplicity; selected local session bundle for fidelity. | Current sessions have manifest/messages files and SQLite index; older task format uses `api_conversation_history.json`. | E matching message/tool format; metadata can contain model/time/usage; do not assume one layout covers all products. | Current docs show both formats. Export HTML and NDJSON run output are documented separately. [cline](https://docs.cline.bot/sdk/architecture/hub-spoke) |
| Roo Code | Selected task export/local bundle once the actual variant is recognized. | Exact December export schema not established in this audit. | U field-level coverage. Do not label an arbitrary Anthropic-shaped array “Roo”. | Require real fixtures and producer identifiers before enabling auto-detection. |
| OpenCode | Official JSON session export; browser upload. | CLI JSON export and experimental projected-session API; local DB also used by exporters. | E projected transcript fields; optional sanitization can remove content needed for a build. | Public API marked experimental; v1/v2 plugin/config changes matter. Prefer export over direct DB parsing. [opencode](http://dev.opencode.ai/docs/cli/commands/) |

### A critical Claude Code change

Your later capture work should not assume `UserPromptSubmit` means “the human typed this”. Current documentation says it also fires on turns Claude starts itself. The hook includes correlation fields, but prompt origin still needs to be interpreted. [code.claude](https://code.claude.com/docs/en/hooks)

Also, a foreground subagent’s `totalTokens` in one hook response is documented as the final API request’s tokens—not the total for its whole run. Summing such fields as “subagent cost” would be wrong. [code.claude](https://code.claude.com/docs/en/hooks)

## 3. Inventory: chat assistants

| Product | Best acquisition route | Format/documentation | Mapping and omissions | Stability/terms |
|---|---|---|---|---|
| ChatGPT | Upload the account ZIP, select conversations locally before transfer where possible. | Official account export; JSON files may be numbered; current viewer is `index.html`, older exports used `chat.html`. | E messages/graph fields present; I branch traversal; E attachments only if actual bytes exist; N reliable cost/setup by default. | Export route supported; JSON schema not guaranteed. Workspace eligibility differs. [openai](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data) |
| ChatGPT shared links | User-supplied link or saved snapshot as a limited source. | Shared conversation/response view, not full account archive. | E visible selected content; N project-wide setup, other chats and general execution history. | Official sharing supported; access and snapshot behavior differ for managed workspaces. [openai](https://help.openai.com/en/articles/7943616-data-export-are-my-shared-links-included-when-i-export-my-data-from-chatgpt%252525252525252525252525252523.ejs) |
| ChatGPT Projects | Export plus explicit project files/instructions where included. | Product groups chats, files and instructions. | C mapping project→part; N assumption that every chat used every project file; U exact export coverage for all project features. | A shared chat does not expose the rest of the project. [openai](https://help.openai.com/en/articles/10169521-projects-in-chatgpt) |
| Claude.ai | Existing account-export reader, extended to bundles and variants. | Official export; exact `chat_messages`/content-block shape is fixture-based, not a published schema. | E recognized content blocks; E attachment metadata; N original uploaded file contents in user exports; artifacts may be links. | Official route; Team/Enterprise owner controls; new project beta coverage incomplete. [claude](https://support.claude.com/en/articles/9450526-export-your-claude-data) |
| Gemini app | Selected Takeout activity export; response export for a single item. | Official response export exists; Takeout activity layout requires fixture validation. | E activity records supplied; I grouping into conversations if no thread IDs; C branch/session boundaries. | Do not call time-clustered activity a faithful thread reconstruction. Published third-party instructions conflict over the correct Takeout selection. [google](https://support.google.com/gemini/answer/14184041?hl=en-GB&co=GENIE.Platform=Desktop) |
| Perplexity | Account “Export my data”; selected thread export for simpler sharing. | Official account export route; detailed archive schema U. | E fields found in recognized fixtures; N assumption that exported PDF contains attachment bytes or full tool execution. | Supported data-access route; thread PDF can intentionally omit attachments. [perplexity](https://www.perplexity.ai/help-center/en/articles/11564568-gdpr-compliance-at-perplexity) |
| DeepSeek | User’s settings/data-access route or explicit copy; distinguish official consumer export from API-demo export. | Privacy policy supports copying history; consumer ZIP schema U. | E supplied messages; U full tool/model/attachment schema. | Terms explicitly support dialogue share URLs. The hosted chat demo has its own ZIP export and must not be mistaken for the consumer app. [deepseek](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html) |
| Grok consumer | Account data export if available to the user; fixture needed. | Current public schema and precise self-service export contract not adequately established here. | U exact archive fields. | Do not use a user-created bot page as authoritative schema documentation. |
| Ollama | Export from the actual frontend or capture application request/response data. | API takes ordered `messages`; Modelfile can contain setup/example messages. | E API fields actually captured; N universal Ollama conversation-history archive. | Ollama server/API, CLI and frontend histories are different sources. API is not strictly versioned. [ollama](https://docs.ollama.com/api/chat) |
| LM Studio | Right-click chat → Reveal in Finder/Show in File Explorer → upload selected JSON. | Documented local JSON under `~/.lmstudio/conversations/`; API stateful chats are a separate surface. | E recognized local messages/config; U complete local schema; E API model/input if captured. | Storage route documented, schema not frozen. Do not parse API response IDs as local conversation IDs. [lmstudio](https://lmstudio.ai/docs/app/basics/chat) |

### Your Claude.ai reader: what to keep and what to change

Keep preferring typed content blocks over flattened display text when your fixtures establish the latter is lossy.

Change these assumptions:

- A content hash identifies supplied bytes, not the attachment’s role or source identity.
- An attachment identifier remains useful even when its bytes are unavailable.
- Artifact links are not artifact contents.
- Account export success does not imply project or file completeness.
- Multiple conversations should be selectable, not merely all proposed with a warning. [claude](https://support.claude.com/en/articles/9450526-export-your-claude-data)

The “28 of 113” finding is a useful fixture-specific regression test. It is not evidence that the same unsupported-block rate applies to other exports.

## 4. Inventory: app builders

| Product | Best route | What is actually exported | Build mapping | Critical qualification |
|---|---|---|---|---|
| Lovable | Existing session export if user supplies it; Git sync/code ZIP as complementary source. | Official docs establish code, chat/version UI and history-preserving remix options—not a stable public session-export schema. | E code/repository; E your recognized export records; I deploy/breakage only from explicit record semantics; C final result. | Git sync exports code, not automatically chat. Your existing reader needs producer/version fixtures. [lovable](https://docs.lovable.dev/integrations/github) |
| Bolt | Download project ZIP; Git sync for change history; selected transcript separately. | Project files, Git commits and internal version history. | E files/diffs; N inferred prompts from commits. | Duplicating creates empty chat history; generated summaries are not transcript exports. [bolt](https://support.bolt.new/managing-projects/projects-files) |
| v0 v1 | Authorized API acquisition with all message/version pages and selected file snapshots. | Messages and version files. | E prompts/replies/files/time; I diffs between supplied snapshots. | Keep v1 identifiers and parser separate from v2. [v0](https://v0.app/docs/api/v1/reference/chats/get-version) |
| v0 v2 | Authorized message API plus current files; package as uploadable bundle. | Ordered message parts, usage, attachments, tool records; current files. | E rich execution details; E tokens and credit cost; I step grouping; N exact historical file contents from file-edit metadata alone. | v2 removes versions; v1→v2 migration carries app state, not the old chat record. [v0](https://v0.app/docs/api/v2/reference/messages/list-messages) |
| Replit Agent | GitHub or project ZIP plus separately selected Agent history. | Code/checkpoint commits; internal checkpoints preserve more state. | E code/diffs; E chat only if separately obtained; C milestone wording. | Official migration docs say Agent history stays behind. “Checkpoint includes context” does not mean Git exports it. [replit](https://docs.replit.com/features/version-control/checkpoints-and-rollbacks) |
| Base44 | Beta read-only conversation API plus code/checkpoints, with explicit account authorization. | Messages, attachment URLs, tool summaries, checkpoint IDs and usage. | E documented fields; truncated call arguments limit exactness; I step grouping. | API warns against production dependency; hidden/internal messages and PR activity need separate treatment. [base44](https://docs.base44.com/api-reference/read-conversation-messages) |
| Google AI Studio | Code ZIP/GitHub for Build mode; selected saved prompt/chat file for chat mode. | Official Build-mode docs cover code sync/export. Drive `.prompt` JSON is observed by community tools. | E code; E recognized prompt-file fields; U universal chat schema. | Build mode and prompt playground are distinct. Do not infer prompt history from generated commit messages. [google](https://ai.google.dev/gemini-api/docs/aistudio-build-mode) |
| Firebase Studio | Export `.idx/ai` separately from project source. | Official migration instructions identify `/home/user/.idx/ai` as chat history for agent modes. | E supplied prompts/responses; E project files; I cross-linking only with identifiers. | Urgent: sunset March 22, 2027; ordinary project ZIP excludes chat history. [firebase.google](https://firebase.google.com/docs/studio/migrating-project) |

Base44 is a meaningful addition to your backlog. Its documented API is richer than “code export only”, but its beta warning and truncation rules make it unsuitable for an unqualified complete-session promise. [base44](https://docs.base44.com/api-reference/read-conversation-messages)

## 5. Inventory: automation, media, notebooks and ML

| Tool/source | Best route and format | Exact recoverable material | What must not be invented |
|---|---|---|---|
| n8n workflow | Editor → workflow menu → Export JSON. | E nodes, parameters, connections, credential references and version metadata where present. | N authoring prompts; N execution history in ordinary workflow backup. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) |
| n8n executions | Separately authorized execution API/export. | E retained execution inputs/results/errors. | Missing/pruned data is not “never ran”; runtime customer data is not safe sample data. [n8n](https://docs.n8n.io/deploy/host-n8n/configure-n8n/scaling/manage-execution-data) |
| Make | Scenario → menu → Export blueprint JSON. | E modules/settings; E configured mappings where present. | N execution history; N reusable account connections. [make](https://help.make.com/blueprints) |
| Zapier | Settings → Security and data → workflow/account export. | E Classic Zap workflow JSON; broader account ZIP includes run-data URLs, agent instructions and knowledge metadata. | Do not apply Classic Zap export assumptions to every newer Zapier product. [zapier](https://help.zapier.com/hc/en-us/articles/8496308481933-Import-and-export-Classic-Zaps-in-your-Team-or-Enterprise-account) |
| ComfyUI workflow | Upload workflow JSON or original output PNG. | E graph, node parameters and explicit links; PNG may contain `workflow` and execution `prompt`. | N authoring chronology; N model-file identity from a filename alone. [comfy](https://docs.comfy.org/specs/workflow_json) |
| ComfyUI API/job | Export API-format graph and selected job/output metadata. | E execution-oriented node inputs and references. | UI-format and API-format JSON are different; do not silently convert custom widgets by guessed positions. [comfy](https://docs.comfy.org/development/api-development/workflow-api-format) |
| Midjourney | Download original media; copy prompt, parameters, references and job ID from creation page. | E supplied prompt/parameters/job ID/output. | N complete edit lineage or cost from an image file alone; U supported bulk session schema. [midjourney](https://docs.midjourney.com/hc/en-us/articles/33390732264589-Creating-on-Web) |
| Suno | Library/workspace download plus copied lyrics/style/settings and selected edit history. | E output file and supplied lyrics/style; reuse prompt can expose prior details. | N full generation/edit history from audio alone; rights depend on source material and generation conditions. [suno](https://help.suno.com/en/articles/2409921) |
| ElevenLabs generation history | Authorized History API; output download. | E text, model ID, voice, settings, timestamps and request identifiers when present. | Current history endpoint excludes music and SFX; character-account changes are not automatically monetary cost. [elevenlabs](https://elevenlabs.io/docs/api-reference/history/get) |
| ElevenLabs Agents | Conversation-details API. | E transcript/tool/usage fields actually returned; optional OTLP-compatible representation. | A deployed voice-agent conversation is not automatically the session that built the agent. [elevenlabs](https://elevenlabs.io/docs/eleven-agents/api-reference/conversations/get.md) |
| Jupyter | Upload `.ipynb`. | E cells, code, saved outputs, errors, MIME bundles and attachments. | N reliable development chronology; execution counts do not record every execution or edit. [nbformat](https://nbformat.readthedocs.io/en/latest/format_description.html) |
| Colab | File menu/Drive download `.ipynb`. | E notebook fields and optional producer metadata. | N complete runtime filesystem; output may deliberately be omitted. [google](https://research.google.com/colaboratory/faq.html) |
| Kaggle | Official CLI download of notebook code/output and metadata. | E downloaded notebook, declared dependencies and version metadata actually supplied. | N authoring conversation or all interactive edits; exact version must be preserved. [github](https://github.com/Kaggle/kaggle-cli) |
| Hugging Face model card | Repository README and metadata at a pinned revision. | E declared base model, datasets, licence, task and prose. | A card is a declaration, not a session or proof of training. [huggingface](https://huggingface.co/docs/hub/model-cards) |
| Hugging Face dataset card | README/YAML at pinned revision. | E declared source/licence/language/description; C role in this build. | N preparation history or actual access rights merely from a link. [huggingface](https://huggingface.co/docs/hub/webhooks-guide-metadata-review) |
| W&B run/artifacts | Authorized API/export; select artifacts explicitly. | E config, logged history, summary and declared artifact lineage. | Sampled CSV/history can omit rows; run steps are not human prompts. [wandb](https://docs.wandb.ai/models/app/features/panels/query-panels.md) |
| MLflow | Tracking API/UI plus selected artifact download. | E recorded params, metrics, tags, times, code-version metadata and artifacts. | N authoring history unless separately logged; nested runs are not automatically a multi-agent team. [mlflow](https://mlflow.org/docs/latest/ml/tracking/tracking-api/) |

A workflow or notebook can still make an excellent OpenBuilds contribution. It should enter as source material and propose relevant pieces—not be rejected merely because it contains no chat session.

## 6. Inventory: traces and agent/configuration sources

| Source | Route/format | Mapping | Documentation and change risk |
|---|---|---|---|
| LangSmith | CLI/SDK/API; JSONL or bulk Parquet. | E instrumented inputs/outputs, type, time, error, hierarchy and usage fields supplied. I human-turn grouping. | Current SmithDB migration removes singular `parent_run_id` in v2; use ancestor list. [langchain](https://docs.langchain.com/langsmith/data-export) |
| Langfuse | UI Download JSON for trace/session; table exports/API/blob storage. | E observations, model/usage/cost where selected; hierarchy and session association. | Current enriched export differs from legacy trace+observation joins; field groups affect completeness. [langfuse](https://langfuse.com/faq/all/export-single-trace-or-session) |
| OpenAI Agents SDK traces | Application-owned tracing exporter. | E spans with trace/parent/time/type; E model/tool inputs if enabled. | Default sensitive-data tracing is on; redaction can remove payloads. Hosted dashboard is not proof of a universal export endpoint. [openai](https://openai.github.io/openai-agents-python/tracing/) |
| Arize Phoenix | UI trace/span download or API. | E OTLP JSON/Phoenix JSONL and span attributes; E supplied OpenInference fields. | UI downloads added in July 2026; choose trace scope to include all spans. [arize](https://www.arize.com/docs/phoenix/release-notes/07-2026/07-28-2026-experiment-charts-span-downloads-and-root-span-filters) |
| OpenTelemetry GenAI | OTLP export plus schema URL/convention version. | E recorded attributes and messages; I semantic interpretation from matching convention. | GenAI conventions moved to a separate repository; old documentation pages are no longer maintained. [opentelemetry](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-spans/) |
| `.claude/agents/*.md` | Selected repository/config snapshot. | E agent definition, declared tools/model/instructions if present. N observed run. | Documented configuration, not complete execution evidence. [code.claude](https://code.claude.com/docs/en/claude-directory) |
| `CLAUDE.md`, rules and skills | Selected files plus load events if available. | E text/declared scope; E observed load only with matching event. | Lazy loading and mid-session changes invalidate “all setup applied from the start”. [code.claude](https://code.claude.com/docs/en/hooks) |
| `AGENTS.md` | Repository snapshot, including nested files. | E text/path; I applicability from scope rules; C actual use without load evidence. | Nested instructions can override broader ones. [agents](https://agents.md/) |
| CrewAI | JSONC/code; classic agents/tasks YAML. | E declarations; C dynamic resolved values; N actual runs without tracing. | New docs recommend JSONC for new crews; YAML is now a classic profile. [crewai](https://docs.crewai.com/v1.15.38/en/concepts/agents) |
| LangGraph | Graph code plus explicit checkpoint/trace export. | E declared graph from safely understood structures; E checkpoint state supplied. | Static code and state history are different sources; do not execute imports to discover graph structure. [langchain](https://docs.langchain.com/oss/python/langgraph/persistence) |
| OpenAI Agents SDK code | Selected source/config snapshot. | E literal definitions; C runtime-resolved tools/instructions/model. | Runtime spans can supply additional executed structure; code alone cannot. [openai](https://openai.github.io/openai-agents-python/ref/tracing/span_data/) |
| MCP configuration | Selected configuration with credentials removed. | E configured server/transport/headers’ names; C connection success and effective permissions. | Do not infer MCP from tool-name spelling alone. Configured, available and called are distinct states. [code.claude](https://code.claude.com/docs/en/claude-directory) |

Do not import scores from observability systems as OpenBuilds verification or reputation. A supplied evaluation can become the builder’s Check tile, with its source and context; it need not become a platform judgment.

## 7. Mapping rules across the entire build model

These rules apply to every inventory row. They prevent a field’s presence from being mistaken for the meaning you want.

| OpenBuilds field | E: exact mapping condition | I: permitted inference | C / N boundary |
|---|---|---|---|
| Part | Explicit source grouping with a preserved name. | Suggest groups from projects, repositories or topic boundaries. | Builder confirms grouping; a vendor project is not necessarily a part. |
| Session/harness | Producer ID or format-specific evidence. | Infer from distinctive validated structure. | Generic Markdown or Messages API arrays do not uniquely identify a harness. |
| Model | Recorded per invocation/message/context. | Registry resolves display name without changing raw ID. | Never substitute the harness’s default model for a missing one. |
| Effort | Explicit reasoning/effort setting and scope. | None from response length or “thought” text. | N if absent; configured and resolved effort may differ. |
| Date | Explicit timestamp with known basis. | Relative reconstruction only from a documented anchor. | Preserve unresolved raw times. |
| Cost | Recorded amount, unit, scope and basis. | Optional estimate from historical pricing, explicitly estimated. | Credits, tokens and subscription fees are not interchangeable. |
| Tokens | Explicit usage record with scope. | Derived totals only from compatible non-overlapping counters. | Do not sum cumulative snapshots. |
| Where it worked | Explicit cwd/workspace/host/repository record. | Normalize/redact display path. | A local path does not prove isolation. |
| Isolation/approvals | Recorded policy or decision event. | Describe recorded mode at its effective interval. | Policy is not evidence that a human approved each action. |
| Setup | Snapshot plus timestamp/load evidence. | Suggest configuration applicable to path. | Present-day config is not historical setup. |
| Step | Explicit human instruction/turn relationship. | Group associated model/tool activity under that instruction. | Synthetic prompts/tool results are not human instructions. |
| Prompt/code prompt | Recorded instruction content and source role. | Detect code language; suggest code-prompt kind. | Code-looking text may be context, not the instruction. |
| Sent-with tiles | Attachments or explicit context references on that instruction. | Classify file type; suggest dataset/repository. | A later tool-read file was not necessarily sent with the prompt. |
| Output/code changes | Explicit generated result; diff with known base. | Compute diff from two supplied snapshots. | Patch proposal ≠ applied change; final repository ≠ every intermediate output. |
| File reuse | Stable artifact identity/version or explicit reference. | Same-byte match as a suggested link. | Equal bytes do not prove causal reuse. |
| Tool connection | Explicit transport/integration metadata or matching config. | Resolve canonical service using registry. | Tool name alone does not establish one of your nine connection methods. |
| Agent | Definition/run record, kept distinct. | Suggest agent tile from typed execution evidence. | A tool call or “agent” label is insufficient by itself. |
| Team | Explicit membership/orchestration/handoffs. | Suggest pattern from observed graph, marked inferred. | Parallel timestamps do not prove collaboration. |
| Decision/retrieval | Explicit application behavior or typed retrieval operation. | Suggest from source code/trace. | Builder’s web search is not automatically RAG in the finished application. |
| Check | Explicit test/evaluation command and supplied result. | Suggest check from recognized command. | Exit code/result missing → outcome unknown. |
| Manual step | Explicit human action record. | Suggest from narrative. | Agent shell actions are not manual actions. |
| System prompt | Explicit labeled/configured instructions. | Separate user instruction files from platform prompt. | Do not publish protected/internal instructions by default. |
| Events | Explicit deploy/error/etc. record. | Suggest milestone from boundaries or repeated activity. | “Deployed” in generated prose is not proof of deployment. |
| Result | Builder selects one supplied/linkable outcome. | Suggest likely result. | Never auto-publish the last file as the build’s result. |
| Classification | Rule applied to a clearly scoped recorded fact. | Mark derivation and source. | Approval policy alone does not determine overall autonomy; harness alone does not determine every build method. |

## 8. Reader order

### Recommended sequence

| Order | Reader/work item | Why now |
|---:|---|---|
| 0 | Bundle intake, provenance, redaction-safe structure and import revisions | Otherwise every new reader inherits the same attachment, identity and setup mistakes. |
| 1 | Claude Code saved JSONL + companions | High relevance to your own builder workflow; rich source and documented storage. [code.claude](https://code.claude.com/docs/en/claude-directory) |
| 2 | Codex rollouts | Rich turn context and tool history; source-defined structures. [github](https://github.com/openai/codex/blob/rust-v0.163.0/codex-rs/history/src/rollout_payload.rs) |
| 3 | ChatGPT account ZIP | Important general-user route; branch and multimodal handling substantially improve your coverage. [openai](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data) |
| 4 | Gemini CLI JSON/JSONL | Rich local history and explicit 2026 format changes worth handling correctly. [geminicli](https://geminicli.com/docs/changelogs/) |
| 5 | v0 v2 messages + v1 compatibility | Unusually rich documented app-builder API, including calls and usage. [v0](https://v0.app/docs/api/v2/reference/messages/list-messages) |
| 6 | Jupyter/Colab | Stable, high-value source-only import; low dependence on reverse engineering. [nbformat](https://nbformat.readthedocs.io/en/latest/format_description.html) |
| 7 | n8n + ComfyUI | Strong structured graphs and explicit reuse links, even without authoring chats. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import) |
| 8 | Copilot CLI/app | Official share routes and documented event storage. [github](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/chronicle) |
| 9 | Cline + OpenCode | Rich sources, but multiple current/legacy representations. [cline](https://docs.cline.bot/sdk/architecture/hub-spoke) |
| 10 | Base44 + Firebase Studio rescue | Base44 API beta; Firebase migration has a concrete deadline. [base44](https://docs.base44.com/api-reference/read-conversation-messages) |
| 11 | Aider + SpecStory Markdown | Useful broad compatibility, with less detail than originals. [aider](https://aider.chat/docs/faq.html) |
| 12 | Langfuse, LangSmith, Phoenix, OpenAI traces | Valuable for agent builders; must not be confused with authoring sessions. [langfuse](https://langfuse.com/faq/all/export-single-trace-or-session) |
| 13 | Undocumented editor/cloud formats and browser adapters | Higher maintenance and policy uncertainty. |

Before spending months on lower-ranked formats, instrument OpenBuilds’ own import chooser: which source users select, whether parsing succeeds, and whether a proposal becomes a build. Do not collect transcript contents for this analytics purpose.

## 9. Top five: implementation mapping specifications

These are proposed parser contracts grounded in the cited structures. For undocumented formats, “precise enough to code” means a bounded, versioned implementation—not a claim that one parser covers every historical variant.

### 9.1 Claude Code

#### Recognize and normalize

Detect a sequence of valid JSON objects with a coherent session identity and recognized transcript/SDK shapes. Do not classify all JSONL containing `role: "assistant"` as Claude Code.

Keep saved transcripts and SDK streams as separate reader profiles. The SDK stream can include partial API events in addition to complete messages and final results. [code.claude](https://code.claude.com/docs/en/agent-sdk/streaming-output)

| Source field/record | Target | Rule |
|---|---|---|
| `sessionId` / stream `session_id` | Source conversation ID | E; preserve namespace/profile. |
| Record UUID and parent pointer, where present | Record graph/provenance | E; detect cycles/orphans; do not silently flatten branches. |
| `timestamp` | Event time | E when valid; missing remains missing. |
| Assistant message content | Text/code outputs and tool calls | Preserve block order. |
| `tool_use.id`, name, input | Tool invocation | Pair by ID, not adjacency. |
| `tool_result.tool_use_id` | Tool response | Not a human step even when inside a user-shaped message. |
| Recorded model/usage | Invocation metadata | E only at recorded scope. |
| Origin/trigger UUID fields | Step association | Prefer explicit association; retain unassociated activity. |
| cwd/branch/config/load events | Session overrides/setup timeline | Do not promote later state to session start. |
| Subagent transcript references | Child execution | Join only supplied companions; retain missing reference. |
| Spilled result reference | Output attachment | Resolve only within selected bundle. |
| File-history snapshot + applied edit | Code before/after | Compute diff only with a known base. |

The storage and companion-file semantics are documented; some envelope fields remain version-dependent. [code.claude](https://code.claude.com/docs/en/claude-directory)

#### Edge cases

- Interrupted assistant messages can be partial.
- Replayed/synthetic messages must not become duplicate human prompts.
- A hook may fire before the transcript has flushed.
- Tool result text may contain the entire contents of private files.
- `total_cost_usd`/model-usage behavior changed around resumed sessions in SDK history; do not add every result total together.
- A reported subagent usage object may cover only the final request. [code.claude](https://code.claude.com/docs/en/hooks)

Default browser presentation: human instruction, final prose, changed-file summary and important outputs visible; routine tool activity folded; reasoning/internal material excluded from publication by default.

### 9.2 Codex rollouts

Use the tagged rollout wire union, not the old assumption that only five record types exist. Current source includes inter-agent communication, retained context, token-usage records, world state and real-time items as well as messages and compaction. [github](https://github.com/openai/codex/blob/rust-v0.163.0/codex-rs/history/src/rollout_payload.rs)

| Source | Target | Rule |
|---|---|---|
| `session_meta.payload` | Session/source metadata | Preserve ID, producer version, source, cwd, provider and Git fields when present. |
| `turn_context.payload.turn_id` | Instruction/execution association | E when present; context record alone does not create a human step. |
| Turn model/effort/approval/sandbox | Per-turn metadata | Maintain effective interval. |
| `response_item.payload.type == "message"` | Message record | Preserve role, content blocks and phase. |
| Function/custom-tool call ID | Tool invocation | Parse arguments as source data; invalid JSON remains an opaque argument string. |
| Matching call output | Output | Join by call ID; preserve out-of-order/missing result. |
| `event_msg` | Lifecycle/presentation facts | Avoid duplicate messages already represented by response items. |
| `token_usage_record` or legacy usage event | Usage | Profile-specific scope; do not mix cumulative and per-call counters. |
| `compacted` | Compaction marker/replacement context | Preserve original records; replacement history is not another human conversation. |
| Inter-agent records | Child/peer execution links | Do not infer team membership without explicit relationship. |
| Incomplete retained-message marker | Missing-content record | Do not infer what the user asked or authorized. |

Codex’s own reconstruction code distinguishes actual user-message events from turn-context snapshots. Follow that distinction. [github](https://github.com/openai/codex/blob/main/codex-rs/core/src/session/rollout_reconstruction.rs)

Current wire source also explicitly represents unavailable confirmed message content and warns not to infer the missing authorization. Preserve that as missing data, not a summary opportunity. [github](https://github.com/openai/codex/blob/rust-v0.163.0/codex-rs/history/src/rollout_payload.rs)

For code:

- explicit patch text → proposed change;
- successful matching tool outcome → recorded application outcome;
- before/after repository snapshots → exact derived diff;
- a generic shell command such as `python edit.py` → no reconstructable diff unless its inputs or snapshots are supplied.

### 9.3 ChatGPT account export

The export route is official; the graph schema is observed rather than a guaranteed public contract. Support a versioned family and preserve unknown blocks. Current official documentation confirms both single and numbered conversation JSON files. [openai](https://help.openai.com/en/articles/9106926-how-to-export-your-chatgpt-data)

| JSON location, in recognized graph variants | Target |
|---|---|
| Conversation `id` | Source session ID |
| `title` | Suggested session title, C for final wording |
| `create_time`, `update_time` | Recorded conversation times |
| `mapping[nodeId]` | Source record table |
| Node `parent` | Conversation graph |
| `current_node` | Preferred visible branch endpoint |
| `message.author.role` | Source role |
| Author name / recipient / channel, when present | Tool/routing metadata—not automatically another human |
| `message.content` typed parts | Prompt/output blocks |
| Message creation time | Event time |
| Model metadata, when present | Recorded model identity, not assumed default |
| Attachment references | File references; resolve only supplied bytes |

Observed exports represent edits and regenerations as branches. Walk parent pointers backward from `current_node`, then reverse. Do not depend on `children`: current reports describe variants where those arrays are absent. [openai](https://community.openai.com/t/decoding-exported-data-by-parsing-conversations-json-and-or-chat-html/403144?page=2)

#### Required edge cases

- Validate pointer existence, cycles and depth.
- If `current_node` is absent, offer branch choices. A “latest timestamp leaf” is an inference, not exact recovery.
- Preserve alternative branches for review, not as sequential prompts.
- Treat null messages as structural nodes.
- Do not stringify object-valued multimodal parts into `[object Object]`.
- Distinguish tool activity from assistant prose.
- Do not assume a referenced image/file is present.
- Do not infer hidden project instructions from the conversation.
- Never count a project’s other chats as context merely because they share a project ID. [openai](https://help.openai.com/en/articles/10169521-projects-in-chatgpt)

Cost, effort and token counts should remain N unless explicitly supplied by a recognized variant.

### 9.4 Gemini CLI

Implement a reducer, not `JSON.parse(file).messages` alone.

The pinned source defines full conversation records and JSONL operations including `$set`, `$patch`, `$rewindTo`, removal IDs and explicit order IDs. [github](https://github.com/google-gemini/gemini-cli/blob/v0.64.0/packages/core/src/services/chatRecordingTypes.ts)

| Source | Target |
|---|---|
| `sessionId` | Source session ID |
| `projectHash` | Opaque project association; not repository URL |
| `startTime`, `lastUpdated` | Recorded times |
| `kind: main/subagent` | Execution kind |
| `directories` | Recorded added workspaces |
| Message `id`, `timestamp`, `type` | Record identity/time/role |
| `content` | Model-facing content |
| `displayContent` | Display representation, retained separately |
| Gemini `model` | Message model |
| `tokens.input/output/cached/thoughts/tool/total` | Recorded usage categories |
| `toolCalls[].id/name/args/result/status/timestamp` | Tool execution |
| `toolCalls[].agentId` | Agent association, not necessarily team definition |
| `summary`, `memoryScratchpad` | Derived memory/context—not verbatim original prompts |

Reducer rules:

1. Apply metadata and message operations in source order.
2. Update messages by ID.
3. Honor removals and order changes.
4. Represent rewind as a branch/edit operation, not a new prompt.
5. Keep original event history separate from the reconstructed current conversation.
6. Preserve unknown operations and stop short of claiming a complete reconstruction.

The source contains history/output bounding constants. Do not assume a convenience loader returns the complete history or that every tool output is untruncated. [github](https://github.com/google-gemini/gemini-cli/blob/v0.64.0/packages/core/src/services/chatRecordingTypes.ts)

Configuration and loaded `GEMINI.md` need a separate snapshot/load path. Current configuration found on disk is not proof of what applied months earlier. [geminicli](https://geminicli.com/docs/cli/gemini-md/)

### 9.5 v0

Maintain separate v1 and v2 adapters. v2 removed first-class versions; it does not operate directly on old v1 chats. [v0](https://v0.app/docs/api/v2/guides/migrating-from-v1-to-v2)

For v2, acquire every message page. The endpoint returns newest first, with a cursor and page size up to 100. Deduplicate by message ID and preserve updates; fetch-time order is not chronological order. [v0](https://v0.app/docs/api/v2/reference/messages/list-messages)

| Source | Target |
|---|---|
| Message `id`, `chatId` | Record/session identity |
| `role`, `createdAt`, `updatedAt` | Role and times |
| `parts[]` | Ordered full narrative |
| `content` | Trailing prose; not the whole assistant turn |
| `parts.text` | Text output |
| `parts.file-read.paths` | Observed file access |
| `parts.file-edit.operation/path/toPath` | Change metadata |
| `parts.search.scope/query` | Search operation |
| `parts.bash.command/output` | Command and captured output |
| `parts.tool-call.name/input/output/status` | Tool operation |
| `toolDisplayName` | Display label, not canonical operation identity |
| `agent-action` | Typed action with forward-compatible name/summary |
| `attachments` | Sent-with files, if attached to user message |
| `usage.model` | Message model |
| `usage.tokens` | Message usage |
| `usage.creditsCost` | Credits, not USD |
| `finishReason` | Completion state |
| `restorable` | Restorable-state metadata, not build result |

Important constraints:

- A `file-edit` part does not itself contain a full diff in the documented shape.
- `bash.exitCode` is documented but currently omitted: do not infer a passed check from its absence.
- `isDangerous` indicates a flagged command requiring approval, not a portable record of exactly who approved.
- A null `finishReason` means generation is not final.
- New `agent-action` names may appear without an API version change. [v0](https://v0.app/docs/api/v2/reference/messages/list-messages)

For v1, preserve version file snapshots and compute differences between known snapshots. Do not fabricate v1 history after migrating app state into a new v2 chat. [v0](https://v0.app/docs/api/v1/reference/chats/get-version)

## 10. What to keep, fold and hide

### What existing sharing tools teach

There is no established universal algorithm for turning an agent session into a good public build.

Useful precedents are narrower:

- ChatGPT lets users share a conversation or an individual response; that is selection, not a complete provenance model. [openai](https://help.openai.com/en/articles/7943616-data-export-are-my-shared-links-included-when-i-export-my-data-from-chatgpt%252525252525252525252525252523.ejs)
- Aider publishes selected Markdown history in a readable form. [aider](https://aider.chat/docs/faq.html)
- Copilot offers Markdown, HTML, link and gist sharing. [github](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/chronicle)
- SpecStory saves prompts, responses and code blocks without rewriting the editor’s original database; cloud upload is a separate choice. [specstory](https://docs.specstory.com/specstory/features)
- GitHub release notes group merged PRs by labels, which is useful for categorization but cannot reconstruct the prompts or reasoning behind a change. [github](https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes)

Research on code-change summaries supports caution: one study found substantial hallucination in generated commit messages and reviews in its evaluated models/tasks. Those rates should not be generalized to all summarizers, but they rule out treating generated narrative as source truth. [arxiv](https://arxiv.org/html/2508.08661v1)

### Recommended automatic defaults

| Material | Default |
|---|---|
| Human instruction | Keep |
| Final user-facing response/output | Keep |
| Routine reads/searches | Fold |
| Repeated failed retries | Fold as a sequence, preserving details |
| Explicit failure relevant to later fix | Keep a short breakage event |
| Compaction/system bookkeeping | Hide from public presentation |
| Reasoning/thinking blocks | Exclude from publication by default |
| Credentials/auth material | Remove/block |
| Unknown record types | Preserve privately with warning |
| Alternative branches | Separate branch choice, not silently hidden |
| Important input/output dependency | Preserve link even when source step is folded |

Automatic folding must not delete source records. “Hide” should mean “not included in this shared build”, with a clear retention policy—not “we keep the private source forever”.

### Minimal mandatory review

Ask the builder to do five things:

1. Select the conversation/branch and useful range.
2. Review privacy findings and files that would be shared.
3. Confirm proposed step boundaries only where ambiguous.
4. Choose the build’s result.
5. Review the final public view and publish.

Offer optional improvements:

- split into parts;
- rename milestones;
- explain one difficult decision;
- mark a failed approach worth keeping;
- fill genuinely missing setup details.

Do not force them to confirm every tool call, token count or exact field. Make exact extraction inspectable and editable; focus attention on ambiguity, privacy and meaning.

## 11. Acquisition routes, hooks, plugins and event streams

| Route | Setup effort | Visibility | Reliability/privacy | Recommendation |
|---|---|---|---|---|
| MCP tool called by model | Low after connection | Only arguments the client/model actually supplies | Cannot generally promise complete history; can re-emit or summarize inaccurately | Keep as explicit selected-source transfer, not universal export |
| Harness hook/plugin | One-time installation | Prompt/tool/lifecycle events exposed by harness; sometimes transcript path | Rich future capture; permissions and event coverage vary | Best for opt-in live capture |
| Local session exporter | One install, then session picker | Existing logs plus selected companions/config | High fidelity without model retelling; must restrict files and preview locally | Best general coding-agent route |
| Browser extension | One install plus site permission | Rendered DOM and possibly product internals | Virtualization, hidden blocks and UI changes cause loss; broad browsing permission risk | Last resort, site-specific and transparent |
| File upload | Lowest conceptual effort | Exactly supplied files | Strong boundary; archives can be large/sensitive | Default universal route |
| GitHub app | OAuth/install once | Authorized repositories, PRs, commits and files | Reliable code lineage; weak prompt/history coverage | Complement, not replacement for sessions |

### Harness-specific capture facts

- Claude Code hooks expose prompt IDs, session IDs, cwd, tool input/result, permission mode, subagent paths and setup/model changes. The transcript may lag the event. [code.claude](https://code.claude.com/docs/en/hooks)
- Claude stream-json exposes partial events as well as complete messages; consumers must avoid duplicating them. [code.claude](https://code.claude.com/docs/en/agent-sdk/streaming-output)
- Copilot SDK events distinguish ephemeral deltas from persisted messages/results and include agent IDs for subagent activity. [github](https://docs.github.com/en/copilot/how-tos/copilot-sdk/features/streaming-events)
- Antigravity hooks expose transcript and artifact paths; SDK history exposes structured steps and compaction indices. [antigravity](https://antigravity.google/docs/hooks/)
- Gemini CLI has extensions, local recording and OpenTelemetry; telemetry can include prompts, model I/O, tool definitions and user email. [geminicli](https://geminicli.com/docs/cli/telemetry/)
- Cline has a programmable runtime, event stream, approval callbacks and multiple persistence backends. [cline](https://docs.cline.bot/sdk/architecture/hub-spoke)
- OpenCode has plugins, but v1 and v2 plugin APIs are distinct. [opencode](http://dev.opencode.ai/docs/build/plugins/server)
- Aider has documented history files and scripting controls; do not invent a Claude-style lifecycle-hook contract for it. [aider](https://aider.chat/docs/config/options.html)

Terms assessment must distinguish user-authorized export from reusing a product’s authentication for unrelated access. Gemini CLI explicitly prohibits harvesting/piggybacking its OAuth authentication to access backend services through third-party software. Reading an explicitly selected local export is a different activity; do not make OpenBuilds an alternate inference client using those credentials.[144]

For proprietary browser products where no supported export/API was established, the terms position remains unverified. Do not market scraping as approved.

## 12. Privacy and redaction

### 12.1 Your present redaction happens too late for one threat

You store raw chunks and redact at finish. Therefore unredacted secrets already reach storage before the redactor runs.

That may be an intentional restricted staging design, but it is not “secrets never stored”. RLS protects access; it does not remove the data.

Recommended changes:

- local preflight scanning where possible;
- tightly restricted staging with short retention;
- immediate cleanup of abandoned imports;
- no payload logging at gateways, error trackers or tracing layers;
- scanning across chunk boundaries;
- re-scan the final public projection;
- disclose what raw material is temporarily retained.

### 12.2 Do not regex-rewrite serialized JSON before parsing

A blind replacement can break JSON, corrupt call IDs or destroy attachment relationships.

Use a safe structural decoder first. This is not an LLM interpreting the content. Then scan string values and supported binary metadata while preserving structure. If a redaction changes a key or identifier, maintain a private mapping necessary for internal references.

For opaque text, scan the joined text, including boundaries. For archives, inspect bounded entries before semantic readers receive them.

### 12.3 Expand beyond the current providers

Use maintained detector sets rather than personally maintaining a short provider list. Gitleaks supports regex, entropy, allowlists, stdin and archive scanning; detect-secrets combines provider patterns, entropy and keyword detectors.[145][146]

Priority additions:

- Azure/Entra credentials and storage keys;
- Cloudflare, Vercel, Netlify, Render, Fly.io and deployment tokens;
- Hugging Face, Replicate, Together, Groq, Mistral, DeepSeek, xAI and other model-service credentials;
- npm, PyPI, Docker/registry and package-publishing tokens;
- GitLab/Bitbucket and CI credentials;
- Twilio, SendGrid, Mailgun, Resend, Discord and Telegram;
- Clerk, Auth0, Firebase service-account JSON and OAuth client secrets;
- session cookies, refresh tokens, signed URLs and webhook secrets;
- Sentry DSNs/tokens, observability exporter headers and tracing keys;
- SSH keys, certificates with private keys, kubeconfigs, `.netrc`, `.npmrc`, `.pypirc` and database connection material.

These are a proposed coverage list; use each detector project’s current rules for exact formats rather than guessing prefixes. GitHub’s current catalog illustrates the breadth and periodic token-version changes.[147]

### 12.4 Scanner comparison

| Scanner | Useful for OpenBuilds | Main limitation |
|---|---|---|
| Gitleaks | Offline pattern/entropy scanning, custom rules, text input | Generic passwords, unusual encodings and allowlists can cause misses; reports can themselves leak findings if not redacted. [145][148][149] |
| TruffleHog | Broad provider detectors and optional credential validation | Verification makes remote requests; disable it for ordinary user transcript ingestion unless explicitly justified and authorized. [150][151] |
| GitHub push protection | Defense for code entering GitHub | Not a transcript-ingestion sanitizer; coverage depends on patterns, token versions and scan limits. [152][153] |
| detect-secrets | Extensible offline detector/filter system | Entropy and line-oriented assumptions can miss split secrets or produce false positives. [146][154] |

Do not validate discovered credentials by trying them. A secret may belong to a customer or third party; testing it is unnecessary to redact it.

### 12.5 Personal data and non-token secrets

Flag separately:

- names, email addresses, phone numbers and postal addresses;
- usernames embedded in file paths;
- internal hostnames, ticket URLs and repository names;
- customer records, support messages and database rows;
- financial/account identifiers;
- health, biometric, political, religious and other sensitive information;
- screenshots, audio and image metadata;
- private prompts, contracts and commercially confidential material.

A normal photograph is not automatically special-category biometric data; purpose matters. Health data and other listed categories have separate protection, and criminal-offence data has its own rules.[155]

Use stable placeholders inside an import—`[CUSTOMER_1]`, `[PRIVATE_HOST_1]`—so relationships remain understandable without publishing identities.

### 12.6 UK GDPR

OpenBuilds should obtain legal advice for its exact controller/processor roles, but several requirements are clear:

- Have an Article 6 lawful basis for processing personal information.
- Processing special-category data additionally requires an Article 9 condition.
- Minimize collection at acquisition, not merely at publication.
- Tell users what is collected, why, where it goes and how long it remains.
- Separate importing privately from public disclosure.
- Provide deletion and rights-handling routes.
- Assess whether the intended processing requires a DPIA.
- Do not assume the uploader can consent for every person mentioned. [org](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/data-minimisation)

Current ICO guidance flags some material as under review following the Data (Use and Access) Act. Avoid hard-coding an outdated “there are six lawful bases” explainer into your product; use the current guidance relevant to your processing. [org](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/data-minimisation)

## 13. Keeping readers working

### Concrete changes found in 2026

| Format | Evidence of change | Engineering response |
|---|---|---|
| Claude Code/SDK | Added timestamps, origin/trigger links, partial-message flags, cost basis and new setup events; changed attachment locations. | Versioned capability profiles; optional fields; companion-file tests. [github](https://github.com/anthropics/claude-agent-sdk-typescript/blob/v0.3.332/CHANGELOG.md) |
| Codex | Current rollout union includes substantially more than legacy metadata/message/context/event/compaction records. | Unknown-type preservation; source-tag fixtures. [github](https://github.com/openai/codex/blob/rust-v0.163.0/codex-rs/history/src/rollout_payload.rs) |
| Gemini CLI | JSONL migration work in April; export/import in May; delta/windowing optimization in October. | Reducer tests across old JSON and new JSONL. [geminicli](https://geminicli.com/docs/changelogs/) |
| ChatGPT | Numbered conversation files and current `index.html` viewer documented. | Archive-level detection, not one expected filename. [openai](https://help.openai.com/en/articles/9106926-how-to-export-your-chatgpt-data) |
| Cursor | Transcript export omissions reported in January and March. | Treat exported Markdown as a presentation subset. [cursor](https://forum.cursor.com/t/transcripts-no-longer-exported-in-full/150214) |
| v0 | v2 removes versions and exposes ordered agent parts. | Separate v1/v2 readers and migration semantics. [v0](https://v0.app/docs/api/v2/guides/migrating-from-v1-to-v2) |
| Cline | Current hub sessions coexist in docs with older task-format storage. | Detect structure/product version, not directory name alone. [cline](https://docs.cline.bot/sdk/architecture/hub-spoke) |
| LangSmith | SmithDB v2 removes singular parent field. | Normalize ancestor chains. [langchain](https://docs.langchain.com/langsmith/smithdb-sdk-migration-query-runs) |
| Langfuse | Enriched observation exports differ from legacy joined exports. | Export-profile detection and selected-field completeness. [langfuse](https://langfuse.com/docs/api-and-data-platform/features/export-to-blob-storage) |
| Phoenix | Added UI OTLP JSON/JSONL downloads in July. | Prefer documented download format over dataframe scraping. [arize](https://www.arize.com/docs/phoenix/release-notes/07-2026/07-28-2026-experiment-charts-span-downloads-and-root-span-filters) |
| CrewAI | JSONC recommended; YAML retained as classic. | Parse both as definitions, not runs. [crewai](https://docs.crewai.com/v1.15.38/en/concepts/agents) |

This establishes actual change, not a reliable “changes every two weeks” cadence. Where no schema changelog exists, the frequency is unknown.

### Maintenance process

For each reader:

1. Keep consented, sanitized real fixtures and synthetic adversarial fixtures.
2. Record producer version, export date, parser version and expected losses.
3. Test old fixtures on every release.
4. Track upstream source/schema changes.
5. Add unknown-record telemetry containing type/count/version only—not contents.
6. Preserve partial recoveries with explicit warnings.
7. Make community readers declarative or sandboxed; never execute arbitrary contributed parsers in the browser/server trust boundary.
8. Require fixtures, licence and tests for contributions.
9. Re-import as a new interpretation revision, preserving builder edits.

Replace a single confidence score with distinct outcomes:

- format recognition;
- structural validity;
- supported variant;
- recovered fields;
- unresolved references;
- grouping uncertainty;
- known omissions.

A detector’s `0.98` is not a probability that the resulting build is complete.

## Conclusion

The highest-value upgrade is not an AI summarizer. It is a loss-aware importer that preserves original structures, resolves only supplied dependencies, records changing setup and lets the builder approve a readable public selection.

Keep the connector as a transport. Make the browser the place where source material becomes shared work. But stop promising that model-supplied text is necessarily a complete, verbatim conversation, and stop treating code exports, workflow definitions and execution traces as interchangeable session histories.

***

# Brief B: what harnesses record and how to get it out

*Sources checked December 18, 2026. Settled means supported by current documentation or inspected source; uncertain means evidence or fixtures remain insufficient; changing fast marks evolving schemas, beta APIs and product-specific behavior.*

## The central distinction

Settled: there is no single “AI session export” format. Coding-agent logs, chat archives, workflow definitions, notebooks, Git history and traces describe different things. OpenBuilds should accept all of them, but should not force all of them into a reconstructed conversation. A workflow can describe what the finished application does; a trace can describe one execution; neither necessarily records how its builder created it. [n8n](https://docs.n8n.io/build/manage-workflows/export-and-import)

The import model should therefore distinguish original source records, their interpretation and the builder’s presentation. Exact extraction means “this value was recorded here”, not “OpenBuilds verified the claim”. A model card’s declared dataset, a tool’s reported success and a user’s account of a deployment have different meanings even when copied exactly.

Settled: a string-only intake loses important information. Claude Code documents companion subagent transcripts, spilled tool outputs, images, plans and pre-edit snapshots. ChatGPT exports can contain multiple numbered conversation files. Notebooks and media files can embed attachments or workflow metadata. Keep pure, no-I/O readers, but feed them a bounded source bundle whose files were explicitly supplied by the user. Never follow arbitrary imported filesystem paths or remote URLs automatically. [code.claude](https://code.claude.com/docs/en/claude-directory)

## Coding agents: rich records, changing shapes

Claude Code is a strong first reader. Its local JSONL transcripts are documented under the user’s Claude project storage and can contain messages, tool calls/results, system prompts, tool definitions, request parameters and loaded instruction files. These are sensitive records, not just chat text. A local session picker should gather the selected transcript and explicitly approved companions, rather than uploading the whole configuration directory. [code.claude](https://code.claude.com/docs/en/claude-directory)

Changing fast: Claude’s saved transcripts and public SDK streams are separate profiles. Stream-json can contain partial API events alongside complete messages and final results. Origin and triggering-user-message fields, timestamps, interruption markers and cost-basis fields have evolved during 2026. A reader must avoid counting partial and complete messages twice, treating synthetic messages as human prompts or summing cumulative result totals. Subagent hook token fields can cover only the final model request. New fixtures and pinned producer versions would change which fields can be treated as exact. [code.claude](https://code.claude.com/docs/en/hooks)

Claude hooks are useful for future opt-in capture. They expose session and prompt IDs, cwd, tool names and inputs, results, permission state and subagent references. Current events include instruction loading, configuration changes, directory changes, model switches and compaction. However, the transcript can lag a hook, and `UserPromptSubmit` can fire on automatically started turns. Neither the event name nor a `user` role proves a human typed the content. [code.claude](https://code.claude.com/docs/en/hooks)

Codex is another strong source. Its rollout JSONL is a durable replay representation readable independently of SQLite. The current tagged wire format includes session metadata, turn context, response items, event messages, compaction, usage, retained context, world state and inter-agent records. Older five-record tutorials are incomplete. Pair tool calls/results by call ID and use explicit turn identity; a turn-context snapshot alone must not create another human instruction. [github](https://github.com/openai/codex/blob/rust-v0.163.0/codex-rs/history/src/rollout_payload.rs)

Uncertain: Codex cloud-task exports should not be assumed identical to local rollouts. Current account export documentation includes Codex in its viewer, but complete local/cloud schema parity was not established. PRs and commits are reliable code sources, not substitutes for every prompt, attachment or approval. [openai](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data)

Gemini CLI is rich but requires a reducer. Its source defines messages, tool calls, model/token fields and JSONL metadata, patch, removal, ordering and rewind operations. Export/import appeared in May 2026; recording optimizations followed in October. Reading every JSONL line as a standalone message would duplicate or resurrect content. Preserve raw event history separately from the reconstructed active conversation. [github](https://github.com/google-gemini/gemini-cli/blob/v0.64.0/packages/core/src/services/chatRecordingTypes.ts)

Other coding harnesses require surface-specific handling. Copilot documents local event logs, plans and checkpoints and provides Markdown/HTML sharing. Its SDK distinguishes ephemeral streaming events from persisted records and labels subagent events. Cline currently has both older task-message files and newer manifest/message storage. OpenCode offers JSON export and an experimental projected-session API, preferable to directly depending on its database. Aider’s documented Markdown history is useful, while optional raw LLM logs and Git history add detail. [github](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/chronicle)

Cursor export is not safely described as complete. Vendor-forum reports document omission of tool calls, edits and collapsed content; editor, cloud and bot surfaces differ. Windsurf/Cascade, Devin Local and Devin cloud must likewise remain distinct profiles. Devin’s message API returns chronological messages, but that does not prove it exports every shell/edit/browser event visible in Progress. [cursor](https://forum.cursor.com/t/transcripts-no-longer-exported-in-full/150214)

Antigravity now documents hook transcript and artifact paths, SDK trajectory history and multiple app/CLI/IDE storage roots. It is a promising local-export target, but changing rapidly. Its walkthrough is an agent-written summary, not the original event record. [antigravity](https://antigravity.google/docs/hooks/)

## Chat assistants and app builders

Settled: official account export is the best starting route for ChatGPT and Claude. ChatGPT archives can use numbered JSON files and a newer viewer. Recognized graph variants should be reconstructed through parent pointers from the selected endpoint; alternatives belong in branch selection, not a flattened sequence. Missing attachments and project instructions must remain missing. The detailed JSON shape remains an observed format rather than a frozen public interchange contract. [openai](https://help.openai.com/en/articles/9106926-how-to-export-your-chatgpt-data)

Claude user exports do not generally contain original uploaded-file bytes. Artifact links are not copies, and new project features have export gaps. The existing OpenBuilds preference for typed content blocks over lossy flattened text is sensible where fixtures demonstrate the problem, but a fixture-specific failure rate must not become a universal claim. [claude](https://support.claude.com/en/articles/9450526-export-your-claude-data)

Gemini activity exports need special care: activity records are not necessarily threaded conversations. Time-based grouping is inferred. Perplexity has a documented account-export route, but its detailed archive schema needs fixtures. DeepSeek documents copying history and sharing dialogues, while the separate API-demo ZIP must not be confused with the consumer app. Grok’s full consumer archive schema was not adequately verified. LM Studio documents local conversation JSON; Ollama’s API is a model-serving interface whose caller supplies history, not a universal archive of every frontend conversation. [chatexports](https://www.chatexports.com/how-to/gemini-takeout-gemini-checkbox-no-chats)

App-builder code export is not conversation export. Lovable and Bolt document Git/code routes and internal history. Replit explicitly says Agent conversations stay with the old project when code and checkpoint commits move. OpenBuilds should combine repository history with selected session material, never reconstruct prompts from commit messages. [replit](https://docs.replit.com/teams/identity-and-access-management/manually-copy-projects)

Changing fast: v0 v2 is unusually useful. Its API exposes ordered text, thinking, file-read/edit, search, bash, tool-call and agent-action parts, attachments, model, tokens and credit usage. The top-level `content` is only trailing prose. File-edit metadata does not supply a complete diff, and bash exit codes are currently omitted. v2 removed versions; v1 needs its own snapshot reader. [v0](https://v0.app/docs/api/v2/reference/messages/list-messages)

Base44 now has a beta conversation API with tool summaries, attachment URLs, checkpoint IDs and usage. Some arguments are truncated, hidden messages differ from displayed history and PR activity is not a prompt. Firebase Studio has a concrete rescue route: export `.idx/ai` separately from source before its March 22, 2027 sunset. Google AI Studio Build-mode Git/ZIP export remains distinct from saved chat/prompt files. [base44](https://docs.base44.com/api-reference/read-conversation-messages)

## What fills a build—and what does not

Settled: explicit identifiers and links can recover causal structure better than timestamps. Tool call/result IDs join execution; workflow edges join configured dataflow; W&B artifact lineage can join declared producers and consumers. Equal file hashes establish equal bytes, not proof that one step reused another’s output. [github](https://github.com/openai/codex/blob/rust-v0.163.0/codex-rs/history/src/rollout_payload.rs)

Jupyter and Colab reliably supply cells, saved outputs, errors, MIME bundles and attachments. They do not preserve every prior edit or execution. Cell order and execution counts are not a complete development timeline. ComfyUI JSON or original PNG metadata can recover a generation graph, prompts and settings, but not the sequence of edits that created the graph. n8n and Make similarly provide configured workflows; execution records are separate and may contain customer data. [nbformat](https://nbformat.readthedocs.io/en/latest/format_description.html)

Model, effort, cost, setup and autonomy must be scoped. Preserve raw model IDs; do not substitute defaults. Credits are not dollars. Do not sum cumulative usage. A permission policy is not proof of per-action human approval. Current files cannot establish historical configuration. A session can change models, directories and instructions, so shared values should be defaults with effective overrides. [github](https://github.com/openai/codex/blob/7c6eb0eef113ddc16ae5b207ac9add364b489798/codex-rs/thread-store/src/local/mod.rs)

Agent definitions also differ from agent runs. `.claude/agents`, nested `AGENTS.md`, skills, CrewAI configuration and Agents SDK code declare behavior. Traces can show what ran. CrewAI now recommends JSONC for new projects while retaining classic YAML; LangGraph checkpoint state is separate from graph code. Do not execute user code merely to discover definitions. [code.claude](https://code.claude.com/docs/en/claude-directory)

## Capture, curation and privacy

Recommended route: file upload for universal access; an optional local session picker for coding agents; hooks/plugins for future capture; authorized APIs for v0, Base44, traces and media histories; GitHub as a complementary code-history source. Browser extensions should be a last resort because rendered pages can omit virtualized or hidden records. MCP can transport selected material but is not a universal transcript-export API.

Settled: capture permissions and publishing permissions are separate. A local exporter should preview selected sessions, redact before transfer where possible and never borrow a harness’s OAuth token to call unrelated backend services. Gemini CLI explicitly prohibits such authentication piggybacking.[144]

The builder should select branch/range, review privacy findings, resolve ambiguous grouping, choose the final result and inspect the public view. Routine reads/retries can be folded automatically, but underlying records and dependencies should remain available. Summaries and milestones are proposals, not replacements for the source. SpecStory demonstrates preserving readable history without rewriting the original database; generated commit-message research reinforces the need for review of narrative claims. [specstory](https://docs.specstory.com/specstory/features)

Sessions can contain credentials, `.env` files, cookies, signed URLs, personal paths, customer records, screenshots, audio, internal links and protected instructions. OpenAI Agents tracing includes sensitive inputs/outputs by default unless disabled. A secret scanner does not remove personal data. [code.claude](https://code.claude.com/docs/en/claude-directory)

Use maintained offline detectors and separate privacy review. Gitleaks and detect-secrets combine patterns and heuristics; TruffleHog verification can make remote requests and should not run automatically on users’ discovered credentials. GitHub push protection is a repository defense with coverage limits, not an ingestion sanitizer. Scan across chunk boundaries and avoid leaking findings into scanner reports.[145][146][149][150][152]

For UK GDPR, minimize collection before upload, identify lawful basis, handle special-category data under an additional condition, disclose retention and processors, and support deletion. The uploader’s consent is not automatically everyone else’s consent. Raw staging is already processing; redaction at finish does not mean secrets were never stored. [org](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/data-minimisation)

## Questions for the later briefs

Later research should specify which capture events are authoritative, how local exporters package companions safely, and how historical setup is distinguished from present configuration. It should define a portable provenance and artifact-identity contract, incremental import revisions and dependency behavior when builders hide steps.

It should also decide what MCP transfers versus what hooks capture, how reuse preserves credits and references, which actions require browser-reviewed proposals, and exactly how raw staging, redaction, deletion, archive handling and malicious imported content are isolated.