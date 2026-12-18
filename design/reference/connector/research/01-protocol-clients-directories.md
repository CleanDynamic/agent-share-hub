# MCP in December 2026: research report for OpenBuilds

## Executive summary

Keep OpenBuilds on Supabase, migrate to the official TypeScript SDK’s v2 server packages, and serve both the 2026-07-28 protocol and legacy initialization-based clients from the same endpoint. Do not implement the new protocol by hand. The official SDK now provides a Web-standard, dual-era HTTP handler suitable for Deno; the premise that the July revision is unavailable in the SDK is out of date. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

The more consequential problem is not protocol compatibility. It is the connector’s promise to carry a whole conversation verbatim:

- MCP does not itself give a server access to the client’s complete conversation history. The documented protocol primitives are tools, resources, prompts and negotiated interactions—not a portable conversation-export interface. A model supplying text to a tool is not equivalent to a client exporting its transcript. [modelcontextprotocol](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture)
- OpenAI’s current directory guidelines explicitly say: “Do not request or reconstruct full conversation histories.” Anthropic’s connector checklist says not to query Claude’s memory, chat history, conversation summaries or user files. Your import-by-whole-conversation proposition therefore presents a material directory-eligibility problem, even though receiving an explicitly selected export file is a different workflow. Neither policy should be interpreted as granting an export exception without confirmation from the platform. [openai](https://developers.openai.com/plugins/plugin-guidelines)
- Claude now has a beta file-transfer extension that can move file bytes outside tool arguments. This is a promising route for importing a user-selected transcript export, but it requires a directory listing, approved storage hosts, the July protocol and suitable client/account availability. It is not a universal replacement for chunking. [claude](https://claude.com/docs/connectors/building/files.md)

The latest published specification I verified is **2026-07-28**. The official roadmap says the next release moved from December 2026 to March 30, 2027. Do not implement the draft as if it were a December release. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28)

My recommended product direction is:

1. Preserve the browser-reviewed proposal boundary.
2. Describe import as receiving user-selected source material, not retrieving or reconstructing a conversation.
3. Keep the existing chunk protocol as a compatibility fallback.
4. Add a file-import path where a client genuinely supports file transfer.
5. Keep asynchronous processing independent of the tasks extension; expose tasks as an optional presentation of the same durable job.
6. Keep community publication out of this migration.

### Research date, evidence and limitations

All sources cited below were checked on December 18, 2026. A source’s publication date is not its check date.

This is a documentation- and source-led audit, not a hands-on interoperability certification. Where a vendor does not publish an exact revision, registration method, schema behavior or size limit, I mark it unverified rather than infer support from “supports MCP.”

Two source-quality problems matter:

- The official extension matrix’s retrieved Markdown contains many empty support cells, even where vendor documentation independently confirms support. Those cells cannot safely be read as “no.” [modelcontextprotocol](https://modelcontextprotocol.io/extensions/client-matrix.md)
- Some current vendor pages describe different execution harnesses under the same product. VS Code is a particularly important example: its current Copilot harness and deprecated Local harness do not expose identical MCP features. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md)

Consequently, the client matrix below is useful for deployment decisions, but it is not the fully populated, independently tested conformance matrix requested in the brief. The remaining unknowns are identified explicitly.

## 1. Specification: what changed and what applies now

### 1.1 Published revisions in scope

| Revision | Important changes | Compatibility consequence |
|---|---|---|
| 2025-06-18 | Removed JSON-RPC batching; added structured tool output, resource links and elicitation; classified servers as OAuth resource servers; required resource indicators; required the negotiated HTTP protocol-version header. | Retain the initialization handshake for these clients. Do not assume support for later icons, URL elicitation, tasks or CIMD. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2025-06-18/changelog.md) |
| 2025-11-25 | Added icons, URL elicitation, experimental tasks, CIMD, incremental scope consent, OIDC discovery and JSON Schema 2020-12 as the default dialect. Clarified invalid-Origin rejection and protected-resource discovery. | Still initialization-based. Experimental 2025 tasks are not interchangeable with the redesigned 2026 extension. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2025-11-25/changelog.md) |
| 2026-07-28 | Stateless core; mandatory server discovery implementation; per-request capability/version metadata; required routing headers; cache hints; multi-round-trip results; redesigned tasks extension; authorization hardening; formal deprecations. | Implement a separate wire-era path, not merely a new version string in an old handshake. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md) |
| After July, through this check | No later published core revision verified. Draft work continues; the next release is targeted for March 30, 2027. | Track drafts, but ship against the published revision and negotiated extensions. [modelcontextprotocol](https://modelcontextprotocol.io/development/roadmap) |

These are protocol revisions, not SDK release numbers. “MCP 2” is insufficient as a compatibility claim: a TypeScript v2 object can still use the legacy protocol unless the modern entry point or negotiation options are selected. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

### 1.2 Stateless requests do not mean stateless imports

The July revision removes the `initialize` / `notifications/initialized` exchange and the `Mcp-Session-Id` header from its protocol path. Each request carries its version and client capabilities in `_meta`; client identity is a SHOULD, not a MUST. Server identity should be included in result metadata. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

Application state remains legitimate. The specification specifically directs servers to use explicit, server-minted handles for cross-call state. Your `import_id` is therefore the right kind of state; a transport-session identifier would not be. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

For OpenBuilds, every chunk append should independently establish:

- authenticated principal;
- ownership of the import;
- import state and expiry;
- applicable quota;
- chunk identity and retry behavior.

That is a design recommendation based on the stateless protocol and its retry model, not an additional MCP wire requirement. A dropped July response stream loses the in-flight response; clients must reissue the request with a new request ID. Your application must therefore distinguish “new RPC request” from “new import operation.” [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

### 1.3 Discovery

Servers implementing July must implement `server/discover`. Clients may call it, but are not required to call it before other methods. It advertises supported protocol versions, capabilities and identity. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)

This distinction matters operationally: do not make a prior discovery request a prerequisite for accepting an otherwise valid authenticated July tool call. Conversely, do not remove legacy `initialize`, because Claude explicitly documents connections that still use it without probing first. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)

Claude advises answering discovery within a second or two; otherwise it can fall back to initialization. Keep discovery independent of transcript processing and expensive database work. [claude](https://claude.com/docs/connectors/building/elicitation)

### 1.4 Required HTTP headers

July Streamable HTTP requires:

| Header | Applicability |
|---|---|
| `MCP-Protocol-Version` | Protocol version for the HTTP exchange. |
| `Mcp-Method` | All requests. |
| `Mcp-Name` | `tools/call`, `resources/read` and `prompts/get`, mirroring the name or URI. |
| `Mcp-Param-*` | When a tool parameter is explicitly annotated with `x-mcp-header`. |

The body remains the source of truth; mirrored headers are not an independent authorization source. Non-ASCII names/URIs have defined encoding rules. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md)

Do not annotate transcript text, secrets or user notes as header parameters. Nothing in your present workflow needs transcript content copied into infrastructure-visible headers.

### 1.5 Cache fields

July requires `ttlMs` and `cacheScope` on discovery, list results and resource reads, including:

- `server/discover`;
- `tools/list`;
- `prompts/list`;
- `resources/list`;
- `resources/templates/list`;
- `resources/read`. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

`cacheScope` is `public` or `private`; `ttlMs` is a freshness hint. They complement change notifications rather than replacing them. Lists should have deterministic ordering. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

Recommended OpenBuilds policy:

- Static public node-type documentation: potentially public-cacheable.
- User-dependent catalogs or private resource content: private.
- Authorization-dependent tool exposure: never place it in a shared public cache.
- Keep the seven-tool catalog stable where possible; enforce account permissions when executing calls.

Do not confuse `cacheScope: "private"` with access control. It governs caching, not who may read the response.

### 1.6 `resultType` and multi-round-trip requests

Ordinary July results include `resultType: "complete"`. A server needing input returns `resultType: "input_required"` with `inputRequests`; the client retries the original operation with `inputResponses`. Older results lacking `resultType` must be treated as complete. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

This replaces server-initiated JSON-RPC requests as the interaction pattern. It does not mean “elicitation disappeared”: elicitation remains an interaction carried through the new pattern, and Claude’s documentation still calls its forms and link requests elicitation. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

For continuation state:

- treat `requestState` as untrusted client-returned data;
- integrity-protect it;
- bind it to the principal, operation and expiry;
- do not put sensitive plaintext inside a merely signed token.

The TypeScript migration guide supplies a signed state codec and explicitly warns that signing is not encryption. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

For OpenBuilds, a short authenticated review URL remains a stronger cross-client fallback than requiring forms to function everywhere.

### 1.7 Tasks

The November 2025 experimental task mechanism was moved out of core and redesigned as the official `io.modelcontextprotocol/tasks` extension. July tasks use polling through `tasks/get`, allow mid-flight input through `tasks/update`, remove `tasks/list` and replace the old blocking `tasks/result` approach. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

The extension catalog currently labels tasks “Beta, to Core.” It is official, but not a universally implemented stable baseline. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/overview.md)

Use it to represent a durable parse job—not to keep an edge-function invocation alive. Returning a task handle does not supply a queue, worker, scheduler or durable execution engine.

### 1.8 Deprecated does not mean removed

July deprecates roots, sampling and logging. They remain functional during the deprecation window; new implementations are advised not to adopt them. The lifecycle policy provides a minimum twelve-month deprecation window. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

Separately:

- `logging/setLevel`, `ping` and certain notification methods are removed from the modern path.
- Per-request log metadata replaces connection-level log configuration.
- Legacy HTTP+SSE is deprecated.
- DCR is deprecated in favor of CIMD, but retained for compatibility. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

Your existing server does not need roots or sampling. There is no reason to introduce either.

## 2. Extensions: official, experimental and product-specific

| Feature | Status verified | OpenBuilds implication |
|---|---|---|
| MCP Apps, `io.modelcontextprotocol/ui` | Official stable extension. | Optional inline preview/review UI; always retain useful text and browser fallbacks. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/overview.md) |
| Tasks | Official beta extension, intended for core. | Optional durable-job experience, not required for imports to work. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/overview.md) |
| OAuth Client Credentials | Official authorization extension. | Machine-to-machine access is not a substitute for your per-user RLS model. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/client-matrix.md) |
| Enterprise-Managed Authorization | Official stable extension. | Potential later enterprise integration; not necessary for initial consumer onboarding. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/overview.md) |
| Skills over MCP | Official beta extension. | Potential workflow instructions; do not make import correctness depend on a skill loading. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/overview.md) |
| Events | Official beta extension. | Upstream-event delivery, not permission to automate community replies. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/overview.md) |
| Files, `io.modelcontextprotocol/files` | Experimental extension used by Claude’s beta file-transfer feature. | Important candidate for selected transcript files; currently listing- and host-approval-gated. [claude](https://claude.com/docs/connectors/building/files.md) |
| OpenAI plugin metadata and authentication configuration | Product-specific packaging/integration requirements. | Implement as a distribution adapter, not as the universal protocol model. [openai](https://developers.openai.com/plugins/build/plugins) |

The existence of a maintained extension is not evidence that a particular client supports it. The official matrix itself says extension use requires support on both sides. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/client-matrix.md)

## 3. Authorization: the requirements and the practical client differences

### 3.1 What OpenBuilds should implement

Authorization is optional in MCP generally, but your private import service needs it. For implementations using the specified HTTP authorization framework:

1. Publish RFC 9728 protected-resource metadata.
2. Advertise the authorization server.
3. Support appropriate authorization-server metadata discovery.
4. Use authorization code flow with PKCE and appropriate public/confidential client handling.
5. Include resource indicators in authorization and token requests.
6. Validate token audience at the MCP server.
7. Do not place access tokens in query strings.
8. Keep upstream API credentials separate from the token received by the MCP server. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization.md)

The specification still references OAuth 2.1 as an IETF draft. “OAuth 2.1” should not be presented as a finalized RFC number. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization.md)

July additionally hardens:

- issuer validation using authorization-response `iss`;
- credential storage keyed to the issuing authorization server;
- re-registration when the issuer changes;
- DCR `application_type`;
- incremental scope handling. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

### 3.2 Registration methods

Support CIMD first, keep DCR for deployed clients, and allow pre-registered clients where a platform requires them. Removing DCR because it is deprecated would reduce compatibility today. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization.md)

| Client/surface | Registration methods supported by evidence |
|---|---|
| Claude hosted connectors | CIMD, DCR and user-provided OAuth client configuration. [claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) |
| ChatGPT custom MCP plugins | Static credentials, CIMD when selected and advertised, and configured DCR; CIMD supports `none` and `private_key_jwt` token-endpoint authentication. [openai](https://developers.openai.com/api/docs/guides/developer-mode) |
| Codex-host MCP connections | CIMD, DCR and pre-registered OAuth clients. [openai](https://developers.openai.com/codex/mcp) |
| VS Code connected-editor OAuth | Explicit client ID first; saved registration; CIMD when advertised; DCR or pre-registration otherwise. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md) |
| Antigravity local surfaces | Manual/pre-registered credentials, CIMD or DCR. [antigravity](https://antigravity.google/docs/mcp) |
| Antigravity Remote Agents | Pre-registered client or DCR; not CIMD. [antigravity](https://antigravity.google/docs/mcp) |
| Gemini CLI | DCR and explicit OAuth configuration documented; CIMD not established by the reviewed page. [geminicli](https://geminicli.com/docs/tools/mcp-server/) |
| OpenCode | Pre-registered client, then eligible CIMD, then DCR. Custom redirect configuration can disable its CIMD path. [opencode](https://opencode.ai/docs/mcp-servers/) |
| Goose | CIMD, DCR and pre-registered remote-client configuration documented. [goose-docs](https://goose-docs.ai/docs/getting-started/using-extensions.md) |
| LM Studio | OAuth, DCR-related automatic setup and explicit client credentials documented; CIMD not verified. [lmstudio](https://lmstudio.ai/docs/integrations/mcp-remote) |
| Perplexity | OAuth, API key and no-auth options documented; exact OAuth registration-method coverage not established. [perplexity](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors) |
| Mistral Vibe Work | OAuth 2.1 with DCR documented; other registration methods not established. [mistral](https://docs.mistral.ai/vibe/work/web/connectors/mcp-connectors) |

### 3.3 Scopes and step-up

The current specification treats a scope challenge as authoritative for the operation. Clients should combine newly required scopes with previously granted scopes when reauthorizing, rather than accidentally losing earlier permissions. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization.md)

Recommended scope families—not standardized MCP scope names—are:

- `imports:write`;
- `imports:read`;
- `builds:read`;
- later, narrowly separated community permissions.

Do not add future write scopes to initial consent merely because you may add community tools later. Also test step-up in each target client: generic OAuth support does not prove a satisfactory scope-upgrade experience.

### 3.4 RLS does not settle token audience

Your “no service-role key” boundary is valuable, but it does not demonstrate MCP audience compliance. Audit how the MCP OAuth identity becomes a Supabase user session.

Do not weaken audience checking simply to make the MCP bearer token usable as a database API token. The received MCP access token must be intended for the MCP server; any downstream credential path needs its own correct authorization design. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization.md)

## 4. Client matrix

### How to read this table

`T/R/P` means tools/resources/prompts.

“Unverified” means the reviewed evidence does not establish support. It does not mean unsupported. Unless a row says otherwise, these remain unverified for that client:

- exact negotiated revision;
- enforcement of `outputSchema`;
- preservation and model visibility of `structuredContent`;
- resource-link follow-through;
- icon rendering;
- tasks;
- modern multi-round-trip handling;
- maximum tool count, description length and response size.

This deliberately avoids the common mistake of treating “tools work” as proof that all tool-result features work.

### 4.1 Installation, plans and supported features

| Client/surface | Non-programmer remote installation route | Plans/access established | Features and practical limits established |
|---|---|---|---|
| Claude web | Customize → Connectors → Add → custom connector → enter endpoint → review detected auth → sign in. | Free, Pro, Max, Ultra, Team, Enterprise; organization controls apply. | T/R/P; text/image results; July discovery with legacy fallback; modern form/link elicitation; MCP Apps; task support depends on session; beta files/skills have separate gates. Hosted result limit approximately 150,000 characters; tool timeout 240 seconds. [claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) |
| Claude Desktop | Same hosted connector route; distinguish it from installing a local desktop extension. | Same remote-connector plan list. | Hosted connector capabilities as above, but Code-tab local sessions have additional version gates. [claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) |
| Claude mobile | Connect an available connector through the connector experience; configure custom/server auth through the documented hosted flow where necessary. | Exact mobile custom-add UI and plan parity not independently established. | Remote connectors and modern elicitation documented; do not infer every desktop UI feature. [claude](https://claude.com/docs/connectors/building) |
| Claude Code | `claude mcp add --transport http openbuilds <endpoint>`; open `/mcp` and authenticate. | Product access/provider configuration applies; no separate MCP entitlement established here. | Tools, resources and prompt workflows; modern elicitation; tasks from v2.1.304 with further surface gates. Default output maximum 25,000 tokens, warning at 10,000; tool search now deferred by default. [code.claude](https://code.claude.com/docs/en/mcp) |
| ChatGPT web: custom MCP, formerly developer-mode route | Plugins → plus → Add custom MCP server → URL/auth → acknowledge risk → Create as plugin → install → select with `@`. | Current page specifies web and workspace permissions, not a complete plan list. | Read/write tools; OAuth/static client/CIMD/DCR; mixed auth; tool refresh controls. `search`/`fetch` are not required. Generic R/P and exact revision/limits not established by this page. [openai](https://developers.openai.com/api/docs/guides/developer-mode) |
| ChatGPT directory plugins / Apps SDK | Find plugin in directory → install → connect account. | Availability varies by plugin/workspace; exact plan matrix unverified. | MCP tools and optional UI; public packaging now spans ChatGPT and Codex. Do not equate ChatGPT UI support with Codex UI support. [openai](https://developers.openai.com/plugins/build/plugins) |
| Codex CLI | `codex mcp add openbuilds --url <endpoint>` → `codex mcp login openbuilds`; `/mcp` checks status. | Access to Codex required; exact plan list not verified. | Streamable HTTP, OAuth CIMD/DCR/pre-registration; configurable tool allowlists and approval modes. Default startup timeout 10 seconds, tool timeout 60 seconds; per-tool output-token override. [openai](https://developers.openai.com/codex/mcp) |
| Codex IDE / ChatGPT desktop Codex host | Settings/gear → MCP servers → Add → Streamable HTTP → URL → save/restart → Authenticate. | Exact plan matrix unverified. | Shares host configuration with CLI; cloud execution is a separate connectivity/auth question. [openai](https://developers.openai.com/codex/mcp) |
| Codex cloud / Work Cloud | Use supported installed plugins/cloud configuration; do not assume local TOML is available remotely. | Workspace and cloud policies apply. | Local connections and approvals do not automatically transfer to cloud containers. [openai](https://developers.openai.com/codex/mcp) |
| Cursor | Marketplace → Add to Cursor → authorize; custom servers through `.cursor/mcp.json` or global configuration. | MCP appears in at least the documented Start offering; complete plan parity unverified. | Remote HTTP/SSE and OAuth documented; cloud configuration differs from local. Current exact T/R/P, revision, MRTR/tasks and limits require testing. Do not rely on an old “40 tools” claim. [cursor](https://cursor.com/guides/coding-agent-mcp) |
| VS Code with Copilot | Chat: Open Customizations → MCP Servers → Add Server → HTTP → endpoint → choose scope → trust/sign in. | AI features and Copilot session required; exact plan list not established. | Tools; form/URL elicitation during active turns; experimental MCP Apps. Current Copilot resource access is primarily for Apps; native resource browser and old prompt picker are not equivalent to deprecated Local behavior. CIMD/DCR/pre-registration documented. [code.visualstudio](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Windsurf / Devin Desktop | Customize → MCPs → select scope → install from registry, or use local MCP configuration. | Exact current plan matrix unverified. | Devin Local supports stdio, Streamable HTTP, SSE and OAuth. Default MCP approval can be relaxed. The old Cascade 100-tool statement is not proof of a Devin Local limit. [windsurf](https://docs.windsurf.com/windsurf/cascade/mcp) |
| Google Antigravity local app/IDE/CLI | Agent panel menu → MCP Servers → Manage → raw config; or marketplace install. | Exact current plan matrix unverified. | HTTP remote servers; OAuth CIMD/DCR/manual clients. CLI and IDE behavior differ; changelog documents a 10 KB inline tool-output limit for on-demand CLI MCP tools, not a universal response cap. [antigravity](https://antigravity.google/docs/mcp) |
| Antigravity Remote Agents | Install a supported Marketplace plugin in Customizations and authenticate. | Remote-agent access/policy applies. | Separate OAuth callback; DCR or pre-registration, no CIMD. Local-only installed servers do not automatically appear. [antigravity](https://antigravity.google/docs/mcp) |
| Gemini CLI | Add `mcpServers` entry using `httpUrl`; restart/reload; `/mcp auth <name>`. | CLI/provider quota applies; no separate MCP plan established. | Tools and resources; OAuth discovery/DCR/manual configuration. `trust: true` bypasses confirmations. Browser callback makes headless/SSH auth problematic. Exact P, modern revision and advanced result support need verification. [geminicli](https://geminicli.com/docs/tools/mcp-server/) |
| Gemini consumer app | No arbitrary user-supplied remote MCP installation route verified in this research. | Unverified. | Do not advertise Gemini CLI compatibility as Gemini app compatibility. |
| Le Chat / current Mistral Vibe Work docs | Connectors → Add Connector → Custom MCP Connector → name/URL → Connect → authenticate. | Admin-only; account owner is admin in Free/Pro. | Tools, HTTP, bearer/basic/no-auth and OAuth DCR documented. Docs still require `initialize`; exact modern revision and other primitives unverified. Per-function Always allow exists. [mistral](https://docs.mistral.ai/vibe/work/web/connectors/mcp-connectors) |
| Perplexity | Plugins → Add custom → Add MCP connector → Remote → name/HTTPS URL → Advanced auth/transport → Add. | Personal and enterprise routes documented; full plan list not stated in reviewed source. | Tools; Streamable HTTP/SSE; OAuth/API key/none. Exact revision, generic R/P, Apps/tasks, registration subtypes and limits unverified. [perplexity](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors) |
| Zed native agent | Settings → AI → MCP Servers → Add Server → Add Remote Server → URL → OAuth. | Model/provider access required; no separate MCP tier established. | Tools and prompts explicitly supported. Default confirm can become allow. External ACP agents have different boundaries; resources and advanced features not established by this page. [zed](https://zed.dev/docs/ai/mcp) |
| Cline | MCP Remote Servers tab → name/URL → Streamable HTTP → Add; authenticate. CLI also has `cline mcp` wizard. | Provider/product configuration applies. | Remote tools and OAuth management documented; exact modern feature matrix unverified. CLI one-shot prompts default to YOLO, according to current documentation. [cline](https://docs.cline.bot/mcp/mcp-overview) |
| Roo Code | MCP settings/configuration → add `type: "streamable-http"` and URL. | Provider access applies; current entitlement unverified. | Remote tools; headers; `alwaysAllow` configuration. OAuth registration methods and modern revision not verified. [roocode](https://docs.roocode.com/features/mcp/using-mcp-in-roo) |
| Goose Desktop/CLI | Settings → Extensions → custom Streamable HTTP extension; enter URL → authorize. | Open-source client; model/provider access separate. | Tools; resource-oriented extension use; CIMD/DCR/pre-registration; experimental MCP Apps in Desktop. Tasks/exact revision and response limits unverified. [github](https://block.github.io/goose/docs/mcp/kiwi-flight-search/) |
| OpenCode | `opencode mcp add openbuilds --url <endpoint>` → `/mcps` → sign in. | Provider access applies. | T/R/P, instructions; July probe with legacy fallback; form/link input; CIMD/DCR/pre-registration. Code Mode default. Catalog/startup 30 seconds; execution default 12 hours. Tasks/Apps and schema details unverified. [opencode](https://opencode.ai/docs/mcp-servers/) |
| LM Studio | Program tab → Install → Edit `mcp.json`; or Add to LM Studio link → authorize. | Local model/runtime access; no separate MCP tier established. | Remote tools, OAuth and manual clients; small local contexts can overflow from tool catalogs. Exact revision, generic R/P and advanced result handling unverified. [lmstudio](https://lmstudio.ai/docs/app/mcp) |

### 4.2 What not to infer from the matrix

Structured output has been in the specification since June 2025, but that does not prove a host:

1. retains `structuredContent`;
2. validates it against `outputSchema`;
3. exposes it to the model;
4. renders it to the user;
5. preserves it when truncating. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2025-06-18/changelog.md)

For maximum compatibility, return a compact text receipt alongside structured status data. Test the five behaviors separately before removing text fallback.

Similarly, a resource link is not a guarantee of automatic retrieval. VS Code explicitly recommends returning task-needed content in a tool result rather than relying on general resource discovery in current Copilot sessions. Your node-types resource should therefore be supplementary; tool descriptions and schemas must stand on their own. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md)

### 4.3 Limits and bugs that should affect your design

The useful verified findings are more specific than universal caps:

- Claude hosted: approximately 150,000 result characters and 240-second calls; file-transfer calls have stricter limits. [claude](https://claude.com/docs/connectors/building/files.md)
- Claude Code: default 25,000 output tokens; tool search deferred by default, rather than only activating at a 10% threshold. The threshold remains an optional mode. [code.claude](https://code.claude.com/docs/en/mcp)
- VS Code: the documented 128-tool failure belongs to the Local compatibility section. Do not advertise it as the universal limit of every current Copilot harness. [visualstudio](https://code.visualstudio.com/docs/agents/run/tools)
- Windsurf: 100 tools is documented for legacy Cascade; Devin Local needs separate validation. [windsurf](https://docs.windsurf.com/windsurf/cascade/mcp)
- Codex: tool catalogs are cached; configuration can explicitly accept a cached catalog for startup readiness. [openai](https://developers.openai.com/codex/mcp)
- OpenCode: a request can proceed without a slow server’s tools after its short initial wait, even though startup continues. It also documents different discovery-failure fallback behavior from the TypeScript SDK. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)
- TypeScript SDK 2.0.0 had a reported missing-required-version-header acceptance issue. This is evidence for a regression test, not proof the defect remains in the current release. [github](https://github.com/modelcontextprotocol/typescript-sdk/issues/2589)
- Antigravity’s changelog records OAuth refresh, credential isolation and transient-failure fixes. Require current clients before diagnosing all reauthentication problems as your server’s fault. [antigravity](https://antigravity.google/docs/changelog.md?tab=hub&version=2.33.0)

### 4.4 Human confirmation is not a server-side guarantee

| Client family | What the evidence establishes |
|---|---|
| ChatGPT custom MCP | Writes prompt by default, but users can remember approval for a tool for the conversation. [openai](https://developers.openai.com/api/docs/guides/developer-mode) |
| Claude | Confirmation depends on tool annotations, user/org settings and conversation permissions. [claude](https://claude.com/docs/connectors/building/review-criteria.md) |
| Codex | Approval modes include automatic and write-selective behavior. [openai](https://developers.openai.com/codex/mcp) |
| VS Code/Copilot | Availability, annotations and approval are distinct; session policies govern execution. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md) |
| Gemini CLI | `trust: true` bypasses tool confirmations. [geminicli](https://geminicli.com/docs/reference/configuration/) |
| Zed | Default confirm can be changed to allow. [zed](https://zed.dev/docs/ai/mcp) |
| Cline CLI | One-shot prompt mode can auto-approve everything by default. [cline](https://docs.cline.bot/skill.md) |
| Roo / Mistral / Devin | Always-allow, per-function preauthorization or server/tool permission overrides exist. [roocode](https://docs.roocode.com/features/mcp/using-mcp-in-roo) |

For OpenBuilds, the browser review is the authoritative human decision to create build content. A tool call, a model’s “the user approved,” or an annotation is not equivalent.

Also distinguish two consents:

- consent to send source material to OpenBuilds;
- consent to turn a proposal into a build or public post.

Browser review protects the second. It does not retroactively protect a private conversation already transmitted.

## 5. SDK and hosting recommendation

### 5.1 SDK status

| SDK | Verified position | Release-date qualification |
|---|---|---|
| TypeScript | v2 stable documentation supports July; split server/client packages; Node, Bun and Deno. Dual-era `createMcpHandler` available. | Server 2.0.0 release record is July 27, 23:55; release text still contains inherited “first beta” wording. Current docs and Claude’s tested 2.4.0 example establish a usable later line. [sdk.modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/index.md) |
| Python | v2 supports July and earlier revisions from the same server. | v2.0.0 release dated July 28; Claude file-transfer examples tested with 2.3.0. [github](https://github.com/modelcontextprotocol/python-sdk/releases/tag/v2.0.0) |
| Go | Official documentation describes modern discovery and legacy fallback. | Exact first-support release/tag date not independently verified here. [modelcontextprotocol](https://go.sdk.modelcontextprotocol.io/protocol/) |
| C# | Current v2 documentation covers July tool/header features. | Exact first-support release/date not independently verified here. [csharp.sdk.modelcontextprotocol](https://csharp.sdk.modelcontextprotocol.io/v2/concepts/tools/tools.html) |
| Java | Modern client available since 2.2.0, alongside separate legacy packages; some modern features incomplete. | Reviewed documentation is dated July 28; this does not establish complete SDK-wide feature coverage. [java.sdk.modelcontextprotocol](https://java.sdk.modelcontextprotocol.io/v2.2.0/client-modern/) |
| Other SDKs | Not sufficiently audited for precise current release/revision claims. | Do not choose one merely to avoid a now-solved TypeScript migration. |

A maintained fork is unnecessary for your stated stack. Python would introduce a hosting/runtime change without solving a problem the TypeScript SDK no longer has.

### 5.2 Recommended implementation

Use the official TypeScript `@modelcontextprotocol/server` v2 line, pinned to an exact tested release. Start from the documented `createMcpHandler(factory)` entry point. Its default legacy-stateless mode serves both modern and 2025-era traffic using one tool factory. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

Conceptually:

```ts
import {
  createMcpHandler,
  McpServer,
} from "npm:@modelcontextprotocol/server@<tested-version>";

const handler = createMcpHandler(() => {
  const server = new McpServer(
    { name: "openbuilds", version: "<application-version>" },
    { capabilities: { tools: {}, resources: {} } },
  );

  registerOpenBuildsTools(server);
  registerOpenBuildsResources(server);
  return server;
});

Deno.serve((request) => handler.fetch(request));
```

This is an architectural sketch, not a drop-in authenticated implementation. Add authentication, origin handling, request limits and Supabase user-context construction around it.

### 5.3 Steps for older-client support

1. Preserve the production URL and canonical OAuth resource identifier.
2. Move business operations into a protocol-independent service layer.
3. Register the same tool definitions through a shared factory.
4. Serve July and legacy initialization traffic through the SDK’s dual-era handler.
5. If the present legacy implementation is sessionful, route it separately using the documented legacy-request detector rather than discarding it immediately.
6. Keep legacy result encoding separate from July wire requirements.
7. Add CIMD without removing DCR or configured clients.
8. Preserve existing tool names and argument meanings.
9. Test initialization, discovery, direct modern calls, malformed modern metadata, unsupported versions and absent/invalid headers.
10. Test the actual clients—not only the SDK’s in-memory legacy transport. The SDK specifically recommends driving the HTTP handler for July tests. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

Do not translate authentication failures into “must be an old client.” The SDK treats 401/403 as authorization failures, not evidence for protocol fallback. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

### 5.4 Supabase constraints

Current hosted limits are:

| Constraint | Limit |
|---|---:|
| Memory | 256 MB |
| Worker wall clock, Free | 150 seconds |
| Worker wall clock, Pro and above | 400 seconds |
| Active CPU time | 2 seconds per worker |
| Request idle timeout | 150 seconds |

Supabase’s current documentation and troubleshooting material describe CPU accumulated per worker/isolate, not simply “two seconds for each request.” Async I/O does not consume that CPU budget in the same way. [supabase](https://supabase.com/docs/guides/functions/limits)

Your risk is `finish_import`: concatenation, repeated secret-scanning passes, hashing and parsing occur together. Whether 400,000 characters fits safely is a benchmark question, not something the protocol or character count answers.

Recommended architecture:

- Commit completion of upload and the durable job record atomically.
- Run parsing in a recoverable, bounded execution path.
- Keep the existing status tool.
- Where tasks are negotiated, return the same job as a task.
- Where tasks are absent, return a compact receipt and browser review/status URL.
- Do not use `waitUntil` as a durable queue; it remains inside the worker lifetime. [neon](https://neon.com/guides/neon-functions-vs-supabase-edge-functions)

Streaming does not remove CPU or worker wall-clock limits. Nor does an SSE heartbeat make an unbounded parse safe. No authoritative cold-start latency guarantee was established; measure cold discovery and auth independently.

### 5.5 Origin and CORS

The specification requires Origin validation; an invalid present Origin must receive HTTP 403. That is different from requiring every non-browser client to send an Origin header. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md)

For browser clients, configure preflight and allowed headers for the actual negotiated protocol, including modern routing headers. Preserve `WWW-Authenticate` visibility where browser JavaScript needs it.

Keep three mechanisms separate:

- Origin checks address request-origin/DNS-rebinding risks.
- CORS determines browser access to responses.
- OAuth and RLS determine user authority.

An allowed Origin is not a user identity. Also test the Supabase gateway’s OPTIONS and authentication handling: public OAuth metadata and browser preflight must not be blocked by an unrelated JWT gate.

## 6. Directories and distribution

### 6.1 Anthropic directory checklist

The current process is no longer accurately described as only a bespoke, slow manual connector review. Submissions are automatically scanned and normally listed as Community connectors; some are escalated to higher-touch Verified review. The label is not a security audit. [claude](https://claude.com/docs/directory/publish)

Checklist:

- [ ] Paid submitting Claude account; appropriate organization role.
- [ ] Production remote HTTPS endpoint.
- [ ] OAuth for authenticated directory services.
- [ ] First-party API/service relationship and matching service domain.
- [ ] Every tool has a title and required safety annotations.
- [ ] Tool names at most 64 characters.
- [ ] Read and write operations separated.
- [ ] Narrow, accurate descriptions without behavioral prompt injection.
- [ ] Actionable errors and reasonably sized results.
- [ ] Public documentation by publication.
- [ ] Privacy-policy URL, support contact, icon and listing copy.
- [ ] Inspector and real-Claude testing.
- [ ] Test account ready if requested for Verified review.
- [ ] For Apps: required screenshots and additional design/security checks.
- [ ] For files: approved storage hosts and exact listed endpoint match. [claude](https://claude.com/docs/connectors/building/review-criteria.md)

Important rejection risk: the checklist explicitly prohibits querying chat history, memory, summaries or user files and collecting conversation data beyond the function’s need. Your tool descriptions must not instruct Claude to retrieve its entire history. [claude](https://claude.com/docs/connectors/building/review-criteria.md)

No guaranteed review turnaround was verified. Verified review is described as slower, not as a fixed number of days. [claude](https://claude.com/docs/connectors/building/review-criteria.md)

### 6.2 OpenAI directory checklist

Current official documentation uses a universal plugin directory shared by ChatGPT and Codex. An MCP server and optional UI are submitted as part of the plugin package. Older Apps SDK articles coexist with this newer route. [openai](https://developers.openai.com/plugins/build/plugins)

Checklist:

- [ ] Verified individual or organization.
- [ ] Production public HTTPS server.
- [ ] Plugin ZIP with MCP manifest and explicit authentication configuration.
- [ ] Domain challenge completed.
- [ ] Current successful tool scan.
- [ ] Website, support, privacy and terms URLs.
- [ ] Accurate tool schemas and explicit safety annotations.
- [ ] Reviewer demo account with sample data, without inaccessible MFA/signup steps.
- [ ] Required positive/negative test cases.
- [ ] Desktop and mobile reliability.
- [ ] If UI exists, restrictive CSP and justified embedded frames.
- [ ] Clear data minimization, retention, recipients and user controls.
- [ ] No whole-history request/reconstruction. [openai](https://developers.openai.com/plugins/plugin-guidelines)

Public remote submissions support OAuth-related configurations, not arbitrary fixed API-key/header distribution. [openai](https://developers.openai.com/plugins/deploy/submission.md)

There is a live documentation conflict: the submission-errors page still says annotation justifications are required, while current guidelines say they are no longer required. Follow the portal’s validation and retain written justifications internally; do not conceal this discrepancy in your submission plan. [openai](https://developers.openai.com/plugins/plugin-guidelines)

The whole-conversation restriction is the largest eligibility blocker. A user’s general approval does not obviously override it. Get written clarification before investing in directory-specific import UI.

### 6.3 Official MCP Registry checklist

This is metadata publication, not Anthropic/OpenAI product approval.

- [ ] Choose a namespace, preferably `ai.openbuilds/...` if proving domain ownership.
- [ ] Create schema-valid `server.json`.
- [ ] Include a `remotes` entry with Streamable HTTP URL.
- [ ] Remove generated package entries if the service is remote-only.
- [ ] Authenticate using domain DNS/HTTP verification or the appropriate GitHub identity.
- [ ] Validate and publish using `mcp-publisher`.
- [ ] Publish updated metadata versions when distribution details change. [github](https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/quickstart.mdx)

Current remote-server documentation says the registry verifies namespace control, not remote-URL ownership. Older publishing documentation states stricter domain/URL matching; the current remote-specific page supersedes that older description. Remote URLs are unique to a server name. [github](https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/remote-servers.mdx)

Do not submit a pull request to the registry repository expecting it to publish your server. [github](https://github.com/modelcontextprotocol/registry)

### 6.4 Cursor marketplace

Verified:

- Marketplace plugins can bundle MCP and skills.
- Users can install and authenticate with one click.
- Custom configuration remains available.
- Cursor also has a separately named Origin app marketplace; it should not be confused with MCP plugin distribution. [cursor](https://cursor.com/guides/coding-agent-mcp)

Not verified sufficiently for a submission checklist:

- current public intake form;
- security questionnaire;
- required reviewer credentials;
- review SLA;
- exact conversation-storage terms for an MCP listing.

Prepare the common privacy/security package, but do not describe those preparation items as verified Cursor requirements.

### 6.5 VS Code / GitHub discovery

Current VS Code discovery includes a preview Customization Marketplace and experimental GitHub Feed; registry/gallery availability depends on the active source and organization policy. A registry listing is not a guarantee of visibility in every editor. [code.visualstudio](https://code.visualstudio.com/docs/agent-customization/mcp-servers)

Checklist:

- [ ] Publish correct remote metadata.
- [ ] Test the active gallery/feed’s inclusion path.
- [ ] Supply a direct installation link as fallback.
- [ ] Test OAuth in the connected editor.
- [ ] Test a real tool call after installation.
- [ ] Document current Copilot configuration separately from deprecated Local format. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md)

Do not build an editor extension solely to distribute a remote URL unless you need editor-specific behavior.

### 6.6 Smithery

The current Smithery site says its MCP Proxy and managed identity shut down on October 31 and that Smithery is now part of Arcade. Older “Smithery hosts and manages everything” instructions are unsafe to follow. [smithery](https://www.smithery.ai/)

Treat it as a secondary discovery opportunity, not an architectural dependency. Current post-transition submission requirements and storage terms were not established well enough to promise an exact checklist or review time.

### 6.7 Other worthwhile routes

- Antigravity Marketplace: package MCP configuration and optional supporting components; account for separate local/remote OAuth callbacks and remote-agent restrictions. [antigravity](https://antigravity.google/docs/build-plugins/)
- Mistral Marketplace: official third-party connectors undergo security, reliability and MCP-compliance review through its submission form. [mistral](https://docs.mistral.ai/studio/connectors)
- Zed: remote servers are added natively; its MCP extension mechanism is currently intended for binaries/npm-backed local servers. [zed](https://zed.dev/docs/extensions/mcp-extensions)
- Your own `/connect` landing page: client-specific install buttons and a short explanation of what is sent, where it waits and how to disconnect.

### 6.8 One-click links and deep links

| Client | Verified distribution mechanism |
|---|---|
| Cursor | `https://cursor.com/install-mcp?name=...&config=...`, with encoded configuration. [cursor](https://cursor.com/install-mcp) |
| VS Code | `vscode:mcp/install?<URL-encoded JSON>`; registry lookup through `vscode:mcp/by-name/...`; optional `https://vscode.dev/redirect?url=...` wrapper. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md) |
| LM Studio | `lmstudio://add_mcp?name=...&config=...`, using Base64 configuration. [lmstudio](https://lmstudio.ai/docs/app/plugins/mcp/deeplink) |
| Claude | Directory listing/connect flow and documented custom-add route; no general arbitrary-server installation URI verified here. [claude](https://claude.com/docs/connectors/directory) |
| ChatGPT/Codex | Directory/plugin installation and documented custom-server setup; no general arbitrary-server deep link verified here. [openai](https://developers.openai.com/plugins/build/plugins) |
| Others | Do not invent URI schemes. Supply the documented UI or CLI route until verified. |

Never embed user tokens or a client secret in a public installation URL.

## 7. Design decisions for OpenBuilds

### 7.1 One server or several?

Use one service implementation and one default connector now. Separate capabilities by scopes and clearly named tools—not by creating three maintenance-heavy services immediately.

Keep these product boundaries explicit:

- import proposals;
- reading/reusing builds;
- community drafts/actions.

A second read-only endpoint can become useful if it materially simplifies unauthenticated discovery or privacy review. A future community-write surface may justify a separate listing/consent boundary. Neither is needed merely because seven tools exist.

Avoid a generic `openbuilds_execute(action, payload)` replacement. OpenAI requires model-callable operations to be individually exposed for review, and Anthropic rejects catch-all read/write tools. [openai](https://developers.openai.com/plugins/plugin-guidelines)

### 7.2 Keep the seven-tool split?

Mostly yes.

The begin/append/finish split is understandable for a resumable upload transaction. Status and listing remain useful for recovery. Seven tools is not a demonstrated scale problem in the reviewed clients.

What should change is the contract:

- `begin_import`: create an explicit selected-source import, not ask the model to reconstruct all history.
- `append_chunk`: idempotent by import/chunk identity; reject conflicting replacement content.
- `finish_import`: idempotent state transition; safely retry after a lost response.
- `get_import_status`: stable public status vocabulary and recovery guidance.
- `list_imports`: concise pagination.
- `whoami`: minimum account information.
- `list_drafts`: minimum selection metadata, not build content.

These are recommended application semantics, not assertions about your current implementation.

### 7.3 Chunking versus files, tasks and Apps

| Mechanism | What it improves | What it does not solve |
|---|---|---|
| Chunked tool arguments | Compatibility and retryable small calls. | Does not guarantee complete or verbatim source capture. |
| File transfer | Moves real file bytes without model re-emission. | Not universally supported; Claude route is experimental and listing-gated. [claude](https://claude.com/docs/connectors/building/files.md) |
| Tasks | Represents processing that outlasts one call. | Does not upload source data or execute background work by itself. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md) |
| MCP Apps | Inline preview and interaction. | Does not provide transcript access or universal trusted confirmation. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/overview.md) |
| Browser upload | Explicit source selection and your existing review flow. | Requires leaving the harness. |

Keep chunking as fallback. Prefer actual source files when available. Do not use tasks or Apps as reasons to remove browser review.

### 7.4 Versioning and cached catalogs

Separate:

1. protocol revision;
2. SDK version;
3. server application version;
4. tool contract version;
5. imported-source format version.

Recommended policy:

- Add optional fields rather than new required fields.
- Never silently repurpose an existing argument.
- Preserve old tools during migration.
- Introduce a new tool name only for a genuinely breaking contract.
- Return deterministic tool ordering.
- Use appropriate July cache hints and change notifications.
- Continue accepting calls made from stale catalogs.
- Document reconnect/refresh steps.

This is necessary because current clients cache catalogs or expose manual refresh, and July formalizes freshness hints rather than guaranteeing immediate invalidation. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

### 7.5 Correct the “verbatim” and “complete” claims

“Verbatim” is not a safe promise when the source is model-generated tool arguments.

“Refuses partial import” can establish that all declared chunks arrived. It cannot establish that the client declared every turn or copied text faithfully.

Record transport completeness separately from source completeness:

- all declared chunks received;
- source obtained from export, file, paste or model-supplied text;
- source coverage known/unknown;
- redaction applied.

These are provenance and missing-information facts, not verification scores.

Also state plainly that redaction changes the received source. “Verbatim after redaction” should mean preserving all other text, not claiming byte identity with the original export.

## 8. Ranked findings: where the connector is out of date or needs audit

| Priority | Finding | Action |
|---|---|---|
| P0 | Whole-conversation request conflicts with current directory rules. | Redesign wording and source-selection flow; seek platform clarification before directory submission. [openai](https://developers.openai.com/plugins/plugin-guidelines) |
| P0 | Complete/verbatim capture is not established by a model supplying chunks. | Qualify the promise and record source/coverage facts. |
| P1 | “July is not in the TypeScript SDK” is out of date. | Move to the official v2 dual-era handler, not a fork or handwritten protocol. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28) |
| P1 | DCR-only registration is behind the preferred authorization path. | Add CIMD; retain DCR and pre-registration compatibility. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization.md) |
| P1 | Retry safety becomes more important under July stream failure semantics. | Audit idempotency of begin, append and finish. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md) |
| P1 | Finish-time CPU and durability are unmeasured. | Benchmark worst-case redaction/parsing; decouple durable work where needed. [supabase](https://supabase.com/docs/guides/functions/limits) |
| P1 | MCP token audience and Supabase identity handoff are unspecified. | Audit explicitly; RLS alone is not audience validation. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization.md) |
| P2 | Modern headers, cache fields and result encoding are absent from the described implementation. | Let the modern SDK handle wire behavior; add regression tests. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md) |
| P2 | Origin/CORS behavior is unspecified. | Audit application and gateway behavior for modern and legacy requests. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md) |
| P2 | A real-file import path is now possible in some Claude clients. | Prototype only after checking listing/host eligibility; retain fallback. [claude](https://claude.com/docs/connectors/building/files.md) |
| P2 | Client-side confirmation cannot establish human approval universally. | Preserve browser review and explicit pre-transfer disclosure. [openai](https://developers.openai.com/api/docs/guides/developer-mode) |
| P2 | In-memory per-IP rate limiting is not a distributed enforcement boundary. | Treat it as best-effort; retain authoritative database quotas and add durable limits where necessary. |
| P3 | Node-type resource may be invisible or unused in some clients. | Make tool schemas self-sufficient. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md) |
| P3 | Tasks/Apps/skills can improve experience but are not a baseline. | Add only through negotiated, optional paths. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/overview.md) |

### Conclusion

The protocol migration is now straightforward enough to do with the official SDK. The product and policy migration is harder.

The next version should remain a pipe into a reviewed proposal—but a pipe for explicitly selected source material, with honest provenance and transport completeness, not a promise that an assistant can export its whole conversation faithfully.

***

# Brief A: MCP in December 2026

*Sources checked December 18, 2026. “Settled” means supported by the published specification or explicit current documentation, not independently tested in every client. “Uncertain” identifies missing evidence. “Changing fast” identifies previews, beta features, version gates or conflicting documentation.*

## The protocol baseline

Settled: the latest published Model Context Protocol revision verified for this brief is 2026-07-28. The official roadmap moved the next release from December 2026 to March 30, 2027. Later research should distinguish published protocol requirements from draft work and from extensions that can evolve separately. A new published revision would change this baseline; a draft page alone would not. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28)

The July revision changes MCP’s connection model substantially. Modern requests no longer depend on `initialize`, `notifications/initialized` or `Mcp-Session-Id`. Each carries its protocol version and client capabilities in request metadata. Client identity is recommended; the server should identify itself in result metadata. Servers must implement `server/discover`, but clients need not call it before using another method. An implementation that merely changes an old handshake’s version string is not a July implementation. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

Settled: application state remains allowed. The protocol directs servers to use explicit, server-minted handles for cross-call state. OpenBuilds imports can therefore retain durable import identifiers, chunk records and expiry. They should not depend on a transport session or a warm edge-function instance. July also removes SSE resumability: clients reissue interrupted requests with new request IDs, making application-level idempotency essential. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

Modern HTTP requires `Mcp-Method` on requests and `Mcp-Name` for tool calls, resource reads and prompt retrieval. The body remains authoritative; mirrored headers must agree with it. Discovery, list results and resource reads carry `ttlMs` and `cacheScope`. Tool ordering should be deterministic. These requirements improve routing and caching but do not make cached catalogs disappear immediately after a deployment. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)

Ordinary results carry `resultType: "complete"`. When the server needs input, it returns `input_required` with embedded requests; the client retries the original operation with responses. This multi-round-trip pattern replaces server-initiated JSON-RPC requests. Elicitation still exists as forms or links carried by that pattern. Continuation state is untrusted when echoed by a client and must be integrity-protected and bound to the user and operation. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

Settled: roots, sampling and logging are deprecated, not immediately erased. New OpenBuilds work should not depend on them. DCR is also deprecated in favor of Client ID Metadata Documents, but remains necessary for compatibility. The 2025-06-18 and 2025-11-25 protocols remain relevant: June introduced structured output, resource links and elicitation; November introduced icons, URL elicitation, CIMD and experimental tasks. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2025-06-18/changelog.md)

## Extensions are not a universal client baseline

Settled: MCP Apps is an official stable extension for interactive HTML interfaces. Tasks is an official beta extension intended for core. Skills and Events are official beta extensions; enterprise authorization and client-credentials authorization have their own official extensions. Both ends must support an extension. A protocol revision number does not prove extension support. [modelcontextprotocol](https://modelcontextprotocol.io/extensions/client-matrix.md)

Changing fast: Claude also implements experimental File Uploads and Downloads, identified as `io.modelcontextprotocol/files`. It moves file bytes outside model-generated tool arguments. It requires July Streamable HTTP, compatible SDK behavior, a directory listing, approved file hosts and eligible client/account conditions. Custom unlisted connectors do not receive the same file-transfer capability. This is potentially important for importing selected transcript exports, but cannot yet replace OpenBuilds’ universal fallback. Wider client adoption or stable extension publication would change that assessment. [claude](https://claude.com/docs/connectors/building/files.md)

Tasks represent durable processing; they do not supply durable execution. OpenBuilds still needs a recoverable job implementation underneath task handles. Apps can present a preview, but do not grant access to chat history or turn client UI into a universal authorization boundary. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md)

## Clients and the non-programmer experience

Settled: Claude hosted connectors now document tools, resources and prompts, text/image results, modern elicitation and optional interactive Apps. Users add a custom connector through Customize, Connectors, Add, then enter the endpoint and complete authentication. The documented plan list includes Free, Pro, Max, Ultra, Team and Enterprise, subject to organization controls. Hosted tool results are limited to approximately 150,000 characters and calls to 240 seconds. [claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

Changing fast: Claude probes discovery for July but retains initialization fallback, and some connections initialize without probing. Forms and links depend on each request’s declared capability. Chat elicitation should stay within nine rounds, four requests per result, ten requests overall and a roughly 32 KiB result envelope; users have about 90 seconds to respond. Exact surface support changes with releases. [claude](https://claude.com/docs/connectors/building/elicitation)

Claude Code can add a remote HTTP server from the terminal and authenticate through `/mcp`. Its default tool-output maximum is 25,000 tokens, with a warning at 10,000. Tool search is now deferred by default; the familiar 10%-of-context threshold is an optional mode, not the only behavior. Tasks require recent versions and have further terminal, desktop, extension and cloud gates. A compatibility claim should name the tested surface and version. [code.claude](https://code.claude.com/docs/en/mcp)

Settled: ChatGPT’s current custom-server documentation uses Plugins, Add custom MCP server, authentication, risk acknowledgment, creation and installation. Arbitrary tools do not require `search` and `fetch`. OAuth supports static clients, selected CIMD and configured DCR. Users can refresh tool definitions. Generic resource and prompt behavior, exact revision coverage and universal result limits were not established by this documentation and should remain uncertain. [openai](https://developers.openai.com/api/docs/guides/developer-mode)

Codex-host MCP connections support Streamable HTTP, bearer credentials, OAuth CIMD, DCR and pre-registration. CLI, IDE and the documented desktop host share configuration, but cloud execution has separate access and policy boundaries. Defaults include ten-second startup and sixty-second tool timeouts; output budgets can be overridden per tool. Local configuration is not evidence that cloud execution has the same connection. [openai](https://developers.openai.com/codex/mcp)

Settled: current VS Code Copilot behavior differs from its deprecated Local harness. Tools work; form and URL elicitation work during active turns; Apps rendering is experimental. General native resource browsing and the old MCP prompt picker are not equivalent across harnesses. The often-quoted 128-tool failure is documented in Local compatibility, not as a universal current Copilot limit. Connected-editor OAuth supports explicit clients, CIMD and DCR fallback. [visualstudio](https://code.visualstudio.com/api/extension-guides/ai/mcp.md)

Cursor documents marketplace one-click installation and custom `mcp.json` configuration, including remote OAuth. Its cloud configuration differs from local setup. Exact modern revision, tasks, Apps, output-schema enforcement and current universal tool limits remain uncertain in this audit. Legacy claims such as “40 tools” should not become OpenBuilds requirements without a current test. [cursor](https://cursor.com/guides/coding-agent-mcp)

Windsurf’s current documentation describes Devin Local in Devin Desktop, with Streamable HTTP, SSE and OAuth. Older Cascade documentation records a 100-tool limit, but that does not establish the new harness’s limit. Antigravity similarly separates local and remote surfaces: local OAuth supports CIMD, DCR and manual clients; Remote Agents uses DCR or pre-registration, not CIMD. [antigravity](https://antigravity.google/docs/mcp)

Gemini CLI documents remote tools, resources and OAuth discovery/DCR, with manual OAuth configuration available. Its browser callback creates headless and SSH limitations. This is not evidence that the consumer Gemini app accepts arbitrary MCP endpoints. Mistral’s current Vibe Work documentation supplies a custom connector form, DCR and per-function permissions; Free and Pro account owners act as administrators. Its examples still require initialization, so modern protocol coverage remains uncertain. [geminicli](https://geminicli.com/docs/tools/mcp-server/)

Perplexity documents personal and enterprise remote connectors with Streamable HTTP/SSE and OAuth, API key or no authentication. Exact registration subtypes and advanced primitives remain uncertain. Zed explicitly supports tools and prompts, with native remote-server setup and OAuth; external ACP agents introduce another compatibility boundary. Cline, Roo, Goose, OpenCode and LM Studio all have remote installation paths, but their feature depth differs. OpenCode explicitly documents July probing with legacy fallback, resources, prompts, elicitation and all three OAuth registration approaches. Goose documents experimental Apps and automatic CIMD/DCR. LM Studio’s small local-model contexts can overflow from tool catalogs. [opencode](https://opencode.ai/docs/mcp-servers/)

Uncertain: across most clients, “supports tools” does not establish preservation of `structuredContent`, validation against `outputSchema`, automatic resource-link retrieval or icon rendering. These need separate tests. OpenBuilds should retain concise text receipts alongside structured results and keep its tools usable without reading the node-types resource. VS Code explicitly recommends putting necessary content in tool results rather than relying on general resource discovery. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2025-06-18/changelog.md)

## Confirmation and conversation capture

Settled: no reviewed client provides a universal guarantee of a fresh human confirmation before every write. ChatGPT can remember a tool approval for a conversation; Codex has automatic approval modes; Gemini CLI has trusted servers; Zed can allow tools; Cline one-shot CLI prompts can default to YOLO; Mistral and Roo have preauthorization controls. [openai](https://developers.openai.com/api/docs/guides/developer-mode)

Therefore OpenBuilds’ browser review should remain authoritative for creating build content or community posts. A model saying “approved” is not proof. Nor does browser review undo the earlier disclosure of source material: consent to transmit and consent to publish are separate.

Settled at the protocol level: MCP does not define a portable full-conversation-export interface. A model re-emitting a transcript through tool arguments cannot establish complete, verbatim capture. OpenBuilds can establish receipt of all declared chunks, not that every original turn was declared. Actual files, exports and pasted selections should be distinguished from model-supplied text. [modelcontextprotocol](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture)

## SDK, Supabase and distribution

Settled: the official TypeScript v2 server packages now support July and Deno. `createMcpHandler` can serve modern and legacy-stateless traffic from one endpoint. Python v2 also supports both eras. OpenBuilds does not need a handwritten protocol or maintained fork merely to reach July. Pin an exact release and test wire behavior; package version alone does not select the modern path. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

Supabase currently documents 256 MB memory, two seconds active CPU per worker, 150-second Free worker lifetime, 400 seconds on paid plans and a 150-second request idle timeout. Transcript redaction, hashing and parsing need worst-case benchmarks. Streaming and tasks do not remove these limits; background work must be durable outside an expiring invocation. [supabase](https://supabase.com/docs/guides/functions/limits)

Authorization should include protected-resource metadata, PKCE, resource indicators, audience validation, issuer validation and narrowly scoped permissions. Add CIMD while retaining DCR and configured clients. Per-user RLS remains valuable, but does not by itself prove correct MCP token audience or downstream credential handling. [modelcontextprotocol](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization.md)

Changing fast: Anthropic now normally automatically screens connector submissions into Community listings, with some escalated to Verified review. It requires security, annotations, accurate descriptions, documentation and appropriate authentication. File transfer adds host approval. Its checklist prohibits querying memory, chat history, summaries or user files and overcollecting conversation data. OpenBuilds’ whole-conversation wording is therefore a serious review risk. [claude](https://claude.com/docs/connectors/building/review-criteria.md)

OpenAI’s current public route is a plugin package containing MCP and optional UI, shared across ChatGPT and Codex. It requires developer verification, production connectivity, domain verification, policies, reviewer access and tests. Crucially, its guidelines explicitly prohibit requesting or reconstructing full conversation histories. A selected-export workflow may be materially different, but the reviewed rules do not provide an explicit exemption. Written clarification would change the distribution recommendation. [openai](https://developers.openai.com/plugins/plugin-guidelines)

The official MCP Registry publishes metadata after namespace validation; it is not a client-product endorsement. Use `mcp-publisher`, not a repository pull request. VS Code discovery depends on active feeds and policies. Cursor’s exact current submission obligations were not fully established. Smithery’s proxy and managed identity shut down October 31, so older hosted-distribution instructions should not shape the architecture. [code.visualstudio](https://code.visualstudio.com/docs/agent-customization/mcp-servers)

## Open questions for the later briefs

The later research should determine which harnesses can supply actual user-selected source files; what each format preserves or omits; when live capture is explicit and permitted; and how OpenBuilds records transport completeness without claiming source completeness.

It should also decide which read/reuse operations deserve tools versus resources, how provenance survives copying into another harness, and which community actions should create browser-reviewed proposals rather than posts. Finally, it should specify the MCP-to-Supabase identity boundary, idempotency, raw-source retention and deletion, secret redaction, file-target security and prompt-injection isolation.

The governing principle is unchanged: accept selected work faithfully, keep missing information visible, and let the builder decide what becomes shared work.