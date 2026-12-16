Your lists need more than additions. The most consequential corrections are to separate model identity from its serving endpoint, distinguish an MCP client from an MCP server, and stop treating a session as necessarily having one execution context or one model.

As of **December 16, 2026**, several concrete changes are already warranted:

- Gemini 4 Argon is deprecated and its API name now routes to Gemini 4 Carbon; the change took effect December 15. Recording only the requested model name would misidentify what actually ran.[1]
- Nano Banana 2’s stable endpoint is not listed as shut down. Its preview endpoint is retired. Nano Banana 2.1 and Nano Banana 3 are missing from your list.[1][2]
- The three Veo 3.1 preview endpoints you flagged were retired from the Gemini Developer API on October 22. That is not evidence that every Veo offering on every host was retired.[1][3]
- Codex, GitHub Copilot and Antigravity all have documented BYOK capabilities, but their scope differs substantially by client, account and execution location.[4][5][6]
- Pika, ElevenLabs, Mistral Cloud and Reka are also intermediaries—not merely vendors of their own models.[3][7][8][9]
- Some “conversation exports” are rendered text, some are structured transcripts, and some exports contain only usage statistics. Those must be separate import capabilities.[10][11][12]

## Scope and evidence standard

This is a source-backed audit of the changes I could verify, not a claim to have established every product with meaningful adoption or every model ever released. In particular, I did not fully verify every field for all the products in your original inventory, or complete lifecycle histories for every lab you named. Those omissions are identified below rather than filled with guesses.

All capability observations below were checked on December 16, 2026. A release date appears only where the source establishes it; otherwise it is `unverified`. A documentation page’s publication timestamp is not treated as a model release date.

For the tables:

- `NEW` means absent from your supplied list.
- `CHANGE` means an existing entry needs a correction, expansion or split.
- `OK` validates only the claims shown—not every possible capability.
- `U` means unverified, not “no.”
- `n/a` means the question does not apply to that product surface.
- “Offers models” means a documented catalog or configuration mechanism, not guaranteed compatibility with every model.
- “Hosts results” means a deployed app, agent or inference endpoint, not merely storing downloadable generated files.

The CSV blocks are the importable tables. The shorter rendered tables highlight the findings without duplicating every long field.

## Executive summary: changes to make first

| Priority | Change | Why it matters |
|---|---|---|
| 1 | Add requested model, resolved model, serving provider and endpoint as separate fields | Google documents automatic model rerouting, while OpenRouter independently selects serving providers. [1][13] |
| 2 | Split product families into surfaces | Antigravity desktop BYOK, cloud execution and SDK local-model support differ; Copilot also varies by client. [6][14][5] |
| 3 | Split MCP client support from official MCP server availability | Claude Code can consume MCP servers and expose itself as a local MCP server; those are different jobs. [15] |
| 4 | Add child runs and artifact dependencies, not just model-role tags | Claude subagents have independent contexts and transcripts; ComfyUI/LTX workflows combine checkpoints, encoders, adapters and upscalers. [16][17] |
| 5 | Keep historical models and endpoints selectable for imported builds | A retired endpoint can remain the correct historical provenance of a build. Google and Mistral document endpoint retirement separately from successor recommendations. [1][18] |
| 6 | Add import fidelity and redaction metadata | Rendered exports are not interchangeable with structured execution logs, and sanitized exports may remove precisely the information needed for reconstruction. [10][19] |

## Table A — verified product additions and changes

### Findings that resolve your explicit uncertainties

| Product | Finding |
|---|---|
| Codex | Local clients support custom providers, API keys, gateways, Ollama and LM Studio. Do not extend that statement to every hosted Codex surface. [4] |
| GitHub Copilot | BYOK is documented for supported clients and organization-managed configurations; compatible cloud and local endpoints are supported. [5][20] |
| Antigravity | Personal desktop BYOK supports Gemini models in local conversations. It does not enable arbitrary third-party BYOK in the desktop app. The SDK separately supports local OpenAI-compatible servers. [6][14] |
| Muse Code | Official documentation establishes Meta models and Meta Model API access. Arbitrary external-provider support remains unverified. A Meta API key is not evidence of arbitrary-provider BYOK. [21] |
| Gemini Notebook | Your name is correct for December: the official site says NotebookLM became Gemini Notebook in July 2026. Do not “correct” it back to NotebookLM. [22] |
| Windsurf | Official documentation still describes Cascade and limited BYOK, but documentation surfaces also refer to Devin Desktop. Preserve aliases and surface identity rather than automatically merging or duplicating them. [23][24] |

### MCP needs two columns

Your requested single `MCP` column would mix two different questions:

1. Can this product connect to MCP servers?
2. Does this product provide an official MCP server through which another harness can operate it?

The CSV therefore adds `mcp_client` and uses `official_mcp_server` for your requested server capability. A documentation-search MCP server is explicitly distinguished from a server that operates the product.

### Importable product table

The `jobs` column uses your six numbers. Only verified jobs are assigned; an omitted number is not a negative finding.

```csv
mark,name,company,category,holds_sessions,models_offered,byok,mcp_client,official_mcp_server,api,cli,plugin_or_extension,routes_to,hosts_results,jobs,status,source_links,checked_date
CHANGE,Codex local clients,OpenAI,coding harness,y,"OpenAI catalog; configurable compatible providers; Ollama; LM Studio",y,both,"U; historical MCP-server lifecycle conflicts in official pages","App Server JSON-RPC",y,"IDE extension; plugins","Configured provider or gateway",U,"1;2;3;4","Current; do not generalize local-client capabilities to cloud","https://developers.openai.com/codex/config-file/config-advanced | https://developers.openai.com/codex/app-server | https://developers.openai.com/codex/config-file/config-reference",2026-12-16
CHANGE,GitHub Copilot,GitHub,coding assistant,y,"GitHub catalog plus compatible custom models",y,both,U,"Copilot SDK; organization configuration API",y,"IDE clients; Copilot app","Anthropic; OpenAI; Google AI Studio; Bedrock; Foundry; xAI; compatible endpoints",U,"1;2;3;4","Current; client and organization policy dependent","https://docs.github.com/en/copilot/concepts/models/bring-your-own-key | https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-organization/enable-custom-models | https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/byok",2026-12-16
CHANGE,Antigravity App,Google,coding and work harness,y,"Gemini 4 Carbon/Neon/Hydrogen; partner models including Claude; plan dependent","y: Gemini only for eligible personal local conversations",both,U,U,n/a,n/a,"Google; Anthropic; partner catalog",U,"1;2;3;4","Current; desktop BYOK requires v2.38.0+ and personal account","https://antigravity.google/docs/models/ | https://antigravity.google/docs/plans/ | https://antigravity.google/llms.txt",2026-12-16
NEW,Antigravity CLI,Google,terminal harness,y,"Gemini API catalog; custom Gemini-compatible endpoints","y: Gemini",U,U,U,y,n/a,Google,U,"1;2;3","Current; separate authentication and endpoint rules from App","https://antigravity.google/docs/install/ | https://antigravity.google/docs/plans/",2026-12-16
NEW,Antigravity SDK,Google,agent SDK,"n/a: application-managed","Gemini; local LiteRT; local OpenAI-compatible models",y,U,U,"Python SDK",n/a,n/a,"Google; configured local runtime",U,"2;3;6","Current; local support includes Ollama/LM Studio/vLLM","https://antigravity.google/docs/getting-started",2026-12-16
CHANGE,Muse Code,Meta,terminal and CI coding harness,y,"Muse Spark; Muse Wonder subject to account","y: Meta key; other providers U",U,U,"Related Meta Model API",y,U,"Meta; other providers U",U,"1;2;3","Current; arbitrary external-provider support unverified","https://dev.meta.ai/docs/overview.md",2026-12-16
CHANGE,Claude Code,Anthropic,coding harness,y,"Claude; independent subagent model selection",U,both,local,"Claude Agent SDK",y,"VS Code extension; plugins","Serving hosts not fully audited",U,"1;2;3","Current; local server via claude mcp serve","https://code.claude.com/docs/en/mcp.md | https://code.claude.com/docs/en/sub-agents | https://code.claude.com/docs/en/agent-sdk/mcp",2026-12-16
NEW,Gemini CLI,Google,terminal harness,y,Gemini,"y: Gemini API key",U,U,U,y,"Extensions",Google,U,"1;2;3","Current; Markdown and JSON session export","https://geminicli.com/docs/ | https://geminicli.com/docs/get-started/authentication/ | https://geminicli.com/docs/reference/commands/",2026-12-16
NEW,OpenCode,OpenCode project,coding harness,y,"Provider catalog; custom compatible providers",y,U,U,"HTTP API",y,U,"Configured providers; workspace gateway",U,"1;2;3;4","Current; provider catalog is dynamic","https://opencode.ai/docs/providers/ | https://opencode.ai/docs/api | https://opencode.ai/docs/console/providers",2026-12-16
NEW,Amp,Amp,coding harness,y,"Selectable provider/model IDs; workspace routing",y,both,U,"HTTP Threads API; TypeScript/Python SDK",y,Plugins,"Configured providers and routers",U,"1;2;3;4","Current; older no-model-selector descriptions are stale","https://ampcode.com/docs/model-selector | https://ampcode.com/docs/collaborate/workspaces | https://ampcode.com/docs/customize/mcp | https://ampcode.com/docs/sdk",2026-12-16
NEW,Cline,Cline,coding harness,y,"Multiple providers; Cline API catalog; Ollama/LM Studio",y,both,"remote: documentation only","Inference API; TypeScript SDK",y,"IDE extensions; plugins","Multiple providers via Cline API",U,"1;2;3;4;6","Current; local models and HTML export documented","https://docs.cline.bot/cli/cli-reference | https://docs.cline.bot/sdk/overview | https://docs.cline.bot/api/models | https://docs.cline.bot/mcp",2026-12-16
NEW,Kiro,AWS,coding harness,y,"OpenAI; Anthropic; other catalog providers",U,U,U,U,y,"VS Code surface", "OpenAI; Anthropic; other catalog providers",U,"1;2;3;4","Current; IDE/CLI/Crew are distinct surfaces","https://docs.kiro.dev/ | https://kiro.dev/docs/models/ | https://kiro.dev/docs/mcp/",2026-12-16
NEW,Kiro Crew,AWS,general agent harness,y,"Configurable models; Auto (Jev) routing",U,U,U,U,U,U,U,U,"1;2;3","Current; configuration archive can include chat history","https://kiro.dev/docs/crew/configuration/ | https://kiro.dev/docs/crew/capabilities/mcp-tools/",2026-12-16
NEW,Windsurf Cascade,Cognition,coding harness,y,"SWE-1.6; SWE-1.5; Claude; GPT; catalog dependent","y: limited models and individual accounts",y,U,"Administrative REST API",U,"JetBrains and other plugin surfaces","Anthropic; OpenAI; catalog providers",U,"1;2;3;4","Current docs; preserve Windsurf/Devin Desktop aliases pending surface audit","https://docs.windsurf.com/llms.txt | https://docs.windsurf.com/llms-full.txt",2026-12-16
NEW,Goose,Block,general agent harness,y,U,U,both,U,U,y,"Desktop app; MCP extensions",U,U,"1;3","Current; session export format not verified here","https://block.github.io/goose/blog/2025/05/06/recipe-for-success/ | https://block.github.io/goose/docs/tutorials/browserbase-mcp/",2026-12-16
NEW,Aider,Aider project,terminal coding harness,y,U,U,U,U,U,y,U,U,U,"1;3","Current documentation; Markdown conversation logs","https://aider.chat/docs/config/options.html | https://aider.chat/docs/faq.html",2026-12-16
NEW,Claude in Chrome,Anthropic,browser agent,y,Claude,U,"Local integration with Claude Code","local integration; standalone server scope U",U,n/a,"Chrome extension",Anthropic,U,"1;3","Current; browser login state shared with visible Chrome","https://code.claude.com/docs/en/chrome",2026-12-16
CHANGE,Higgsfield,Higgsfield,creative harness and intermediary,y,"Image/video/audio catalog; Soul; third-party models",U,U,remote,y,y,"Claude connector; ChatGPT plugin","ByteDance; Google; OpenAI; Kling; Black Forest Labs; others",U,"1;2;3;4;6","Current; generation MCP and documentation MCP are different servers","https://higgsfield.ai/mcp | https://higgsfield.ai/enterprise-help-center/platform/integrations | https://docs.higgsfield.ai/docs/openapi.json | https://higgsfield.ai/blog/unlimited-mcp",2026-12-16
NEW,Krea,Krea,creative harness and intermediary,y,"Krea models; Google Imagen; xAI Grok; other catalog models",U,U,U,y,U,U,"Google; xAI; other catalog providers",U,"1;2;3;4;6","Current docs; complete catalog not audited","https://docs.krea.ai/api-reference/video/grok-imagine | https://docs.krea.ai/user-guide/features/imagen4.md",2026-12-16
NEW,Replicate,Replicate,inference intermediary,"n: prediction playground not assumed to be a conversation","Dynamic model catalog; custom model deployments",U,U,both,y,U,"Agent skills","OpenAI; ByteDance; Kling; xAI; Black Forest Labs; others","y: model endpoints","2;3;4;5;6","Current; official local and remote MCP","https://replicate.com/docs/reference/mcp | https://replicate.com/blog/remote-mcp-server | https://replicate.com/ | https://replicate.com/docs/reference/skills",2026-12-16
NEW,Together AI,Together AI,inference and training platform,"U: console not equated with session storage","Kimi; DeepSeek; Qwen; GLM; MiniMax; Meta; others","n/a: Together credential",U,U,y,y,"Agent skill","Hosted open-weight model labs; Google media models","y: inference endpoints","2;3;4;5;6","Current; serverless and dedicated catalogs differ","https://docs.together.ai/docs/inference/overview | https://docs.together.ai/docs/serverless/models | https://docs.together.ai/docs/dedicated-endpoints/overview",2026-12-16
NEW,Pika,Pika Labs,creative harness and intermediary,y,"Pika H3 Flex; Pika 2.5; Pika Audio; third-party media and LLM catalog",U,U,U,y,U,U,"ByteDance; Google; OpenAI; Kling; Alibaba; MiniMax; ElevenLabs; others",U,"1;2;3;4;6","Current; not only a proprietary video-model app","https://pika.art/faq | https://pika.art/apps | https://dev.pika.art/ | https://dev.pika.art/models",2026-12-16
NEW,Pika Agent,Pika Labs,creative general agent,y,"Selectable or automatically chosen LLM and media models",U,U,U,U,U,U,"OpenAI; Google; ByteDance; Kling; MiniMax; ElevenLabs; others",U,"1;2;4","Current; official page says powered by OpenClaw","https://pika.art/ai-self",2026-12-16
CHANGE,ElevenCreative,ElevenLabs,creative harness and intermediary,y,"ElevenLabs audio; third-party image/video catalog",U,U,U,y,U,U,"Google; ByteDance; Kling; Runway; Lightricks; Alibaba; Black Forest Labs; MiniMax",U,"1;2;3;4;6","Current; split from ElevenAgents and API surface","https://elevenlabs.io/creative | https://elevenlabs.io/docs/overview/capabilities/image-video",2026-12-16
NEW,Meshy,Meshy,3D creation harness,y,"Meshy model catalog",U,U,both,y,y,"ChatGPT plugin; DCC/game-engine integrations","Own generation API",U,"1;2;3;6","Current; local MCP sunset announced for 2027-03-15","https://www.meshy.ai/api | https://docs.meshy.ai/en/api/remote-mcp | https://docs.meshy.ai/en/api/local-mcp | https://www.meshy.ai/integrations",2026-12-16
NEW,Tripo Studio,Tripo,3D creation harness,y,"Tripo model catalog",U,U,remote,"Separate developer API","Separate Tripo CLI",Plugins,Tripo,U,"1;2;3;6","Current; Studio OAuth credits and developer API credits are separate routes","https://www.tripo3d.ai/product-doc/studio/mcp/mcp-guide | https://www.tripo3d.ai/blog/tripo-studio-mcp | https://developers.tripo3d.ai/en/mcp",2026-12-16
NEW,LTX Desktop,Lightricks,local video creation harness,y,LTX models,"n/a: local; API mode also exists",U,U,"Related LTX API",U,"ComfyUI integration separate",Lightricks,U,"1;2;3","Current; local Windows/Linux NVIDIA execution and API fallback mode","https://docs.ltx.video/open-source-model/getting-started/quick-start",2026-12-16
NEW,Recraft Studio,Recraft,image and vector design harness,y,"Recraft V4.1 variants; V4 Styles; V4; older editing models",U,U,U,y,U,U,Recraft,U,"1;2;3;6","Current; docs newer than marketing page that still calls V4 latest","https://www.recraft.ai/docs/api-reference/models/overview | https://www.recraft.ai/docs/recraft-models/recraft-v4-1.md",2026-12-16
OK,Gemini Notebook,Google,research and notes,y,"Latest Gemini models; exact selector U",U,U,U,U,U,U,Google,U,"1;2","Current; renamed from NotebookLM in July 2026","https://notebooklm.google/",2026-12-16
CHANGE,OpenRouter,OpenRouter,model and provider router,U,"Dynamic multi-lab catalog",y,U,U,y,U,U,"Anthropic; OpenAI; Google; Bedrock; Vertex; other providers",U,"2;3;4;6","Current; model fallback and provider fallback are separate","https://openrouter.ai/docs/guides/routing/provider-selection | https://openrouter.ai/docs/guides/overview/auth/byok",2026-12-16
CHANGE,n8n,n8n,automation and agent workflow platform,y,"Provider subnodes; dynamic OpenAI catalog; compatible custom endpoints",y,U,U,U,U,U,"OpenAI; configured gateways/local runtimes; other model nodes",U,"1;2;3;4;6","Current; session must distinguish chat from workflow execution","https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent | https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.modelselector | https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.lmchatcustomendpoint",2026-12-16
CHANGE,Deep Agents,LangChain,agent harness SDK,"n/a: runtime-managed","Provider-configurable through LangChain integrations",y,y,U,"Python/JavaScript SDK",U,"Agent skills","Configured model integrations","n: SDK itself","2;3;6","Current; distinguish SDK from managed service","https://docs.langchain.com/oss/python/deepagents/overview",2026-12-16
NEW,LangSmith Managed Agents,LangChain,managed agent harness and deployment,y,"Deep Agents models and gateway integrations",U,y,"Deployment MCP endpoint",y,y,U,"Configured model integrations",y,"1;2;3;5;6","Current; managed harness plus Agent Server/sandboxes/schedules","https://docs.langchain.com/langsmith/python/managed-agents-deploy | https://docs.langchain.com/oss/python/deepagents/overview",2026-12-16
CHANGE,LangSmith,LangChain,observability and deployment,U,"Gateway and deployed-agent integrations",U,U,"Deployment endpoints; product-wide server U",y,y,U,"Configured gateway models",y,"3;4;5;6","Current; not observability only","https://docs.langchain.com/langsmith/deploy-overview | https://docs.langchain.com/oss/python/deepagents/overview",2026-12-16
CHANGE,Lovable,Lovable,app builder,y,"Builder internals not fully enumerated; Lovable AI runtime catalog",U,y,"y: transport U",y,U,U,"Lovable AI catalog; exact labs U",y,"1;2;3;4;5;6","Current; own hosting and external deployment are distinct","https://docs.lovable.dev/features/publish | https://docs.lovable.dev/glossary | https://docs.lovable.dev/api-reference/deploy-domains/publish-project.md | https://docs.lovable.dev/tips-tricks/external-deployment-hosting",2026-12-16
NEW,OpenAI API,OpenAI,direct model API,"n/a: distinguish stateful API objects from UI sessions","OpenAI model catalog","n/a: OpenAI credential",both,"remote: documentation server",y,U,"OpenAI Developers plugin","OpenAI models",U,"2;3;6","Current; private MCP access can use Secure MCP Tunnel","https://developers.openai.com/api/docs | https://developers.openai.com/api/docs/guides/tools-connectors-mcp | https://developers.openai.com/learn/developers-codex-plugin",2026-12-16
NEW,Claude Platform API,Anthropic,direct model API,"n/a: API surface",Claude catalog,"n/a: Anthropic credential",U,U,y,U,U,Anthropic,U,"2;3;6","Current; Console should be a separate UI surface","https://docs.anthropic.com/en/docs/welcome | https://docs.anthropic.com/en/release-notes/api",2026-12-16
NEW,Gemini API,Google,direct model API,"n/a: API surface","Gemini; Nano Banana; Gemini Omni; Lyria","n/a: Google credential",U,"remote: documentation server",y,U,U,Google,U,"2;3;6","Current; lifecycle is endpoint-specific","https://ai.google.dev/gemini-api/docs | https://ai.google.dev/gemini-api/docs/deprecations",2026-12-16
NEW,Meta Model API,Meta,direct model API,"n/a: API surface","Muse Spark; Muse Wonder preview; Muse Image; SAM 3.1","n/a: Meta credential",U,U,y,U,"Compatible external harness clients",Meta,U,"2;3;6","Current; Muse Spark Open is not served through this API","https://dev.meta.ai/docs/overview.md",2026-12-16
NEW,Mistral Cloud,Mistral AI,direct API and intermediary,U,"Mistral models; DeepSeek; GLM; catalog dependent","n/a: Mistral credential",U,U,y,U,U,"Mistral; DeepSeek; Z.ai",U,"2;3;4;6","Current; third-party model hosting documented","https://docs.mistral.ai/models | https://mistral.ai/news/glm-5-4/",2026-12-16
NEW,Reka Gateway,Reka,direct API and intermediary,U,"Reka; DeepSeek; GLM; Qwen; Gemma; Kimi; others","n/a: Reka credential",U,U,y,U,U,"Reka; DeepSeek; Z.ai; Alibaba; Google; Moonshot; others","y: inference deployments","2;3;4;5;6","Current; GET /v1/models is account-authoritative","https://docs.reka.ai/overview | https://developer.reka.ai/models | https://developer.reka.ai/",2026-12-16
NEW,Together dedicated model inference,Together AI,inference hosting,n,"Supported stock and uploaded fine-tuned models","n/a: Together credential",U,U,y,y,U,"Supported model labs",y,"2;3;4;5;6","Current; deployment is not the same job as generating an app","https://docs.together.ai/docs/dedicated-endpoints/overview",2026-12-16
NEW,Qwen Code,Alibaba,terminal coding harness,y,"Multiple models; exact provider matrix U",U,U,U,U,y,U,U,U,"1;2;3","Current; separate stable and preview releases","https://qwen.ai/qwencode",2026-12-16
NEW,Qwen Studio,Alibaba,chat and creation harness,y,Qwen models,U,U,U,"Related Alibaba/Qwen API",U,U,Alibaba,U,"1;2","Current; exact session-export format U","https://chat.qwen.ai/ | https://qwen.ai/blog?id=qwen3.6-27b",2026-12-16
NEW,Grok Build,SpaceXSI,coding harness,y,"Grok 4.7; Grok 4.7 Fast",U,U,U,U,y,"Editor/desktop surface",SpaceXSI,U,"1;2;3","Current; Fast is serving infrastructure variant rather than separate weights","https://docs.x.ai/developers/grok-4-7 | https://docs.cursor.com/bugbot/setup",2026-12-16
```

### Important omissions still requiring verification

The table above is not a verified replacement for every row in your inventory. These remain research work, not safe `OK` rows:

- Your known gaps not fully audited here: Roo Code, ChatGPT agent, Comet, fal, Leonardo, Freepik, Runway, Anthropic Console, AWS Bedrock’s full product capabilities, Google’s console/API branding and Microsoft Foundry.
- Existing products not fully audited: ChatGPT’s complete current model picker, Gemini app, DeepSeek app, Grok app, Claude app, Perplexity, Ollama, LM Studio, Character.AI, Cursor/Devin branding and migration, Replit, v0, Bolt, Base44, OpenClaw, Hermes Agent, Manus, Muse, Zapier, Make, Midjourney, Kling, Sora, Suno, Notion, Gamma, Figma, Canva, Claude Design, TypeSafe Jev, ScaleDown, LangGraph, CrewAI, Langfuse, Letta, Mem0, Hume, llama.cpp, vLLM and MLX.
- Your non-AI apps/services all still need claim-level verification. In particular, an available community MCP wrapper is not sufficient evidence for an official MCP server.

Two additional integration families surfaced in official documentation and merit separate catalog rows: Conductor as a wrapper around other coding harnesses, and Browserbase as browser infrastructure. Conductor explicitly documents running Muse Code in local and cloud workspaces; Goose documents a Browserbase extension. Their complete capability matrices and adoption were not established here.[25][26]

## Table B — model corrections and verified missing models

### Corrections to the issues you flagged

| Entry | December finding |
|---|---|
| Nano Banana 2 | Keep stable `gemini-3.1-flash-image`; do not confuse it with retired `gemini-3.1-flash-image-preview`. Add Nano Banana 2.1 and 3. [1] |
| Veo 3.1 | Mark the specific Gemini Developer API preview IDs retired October 22, not the family globally retired. [1] |
| Suno v5.5 | Official release confirmed March 26. The evidence reviewed does not establish a retirement date. The v6 entries remain unverified in this audit. [27][28] |
| Kling O3 | Normalize to the documented Kling 3.0 Omni identity where that is what the user meant. Keep separate image and video models. Do not silently rewrite an ambiguous historical user entry. [29][30] |
| Seedream 5 | Split into Seedream 5.0 Lite and Seedream 5.0 Pro; add Seedream 5.5. [31] |
| Flux 2 | It is a family, not a single exact model. Official material identifies `[max]`, `[pro]`, `[flex]` and `[klein]`. Complete checkpoint/size enumeration is still needed. [32] |
| Happy Horse | Pika’s official intermediary catalog identifies Happyhorse 1.0 and 1.1, plus HappyWan and HappyWan Prime. Lab-origin release dates were not verified. [33] |
| Qwen2.5 | Retain for historical builds, but it is not an adequate representation of Alibaba’s December lineup. Qwen4-Max was released November 16. [34] |
| Scribe v3 | Confirmed; distinguish batch Scribe v3 from Scribe v3 Live and the ElevenAgents-only Live Medical product. [35] |
| Hailuo 2.3 Fast | Not verified here. Do not add a release date or current status without a direct source. |
| Lyria 3.5 | Confirmed September 3. The current model catalog also lists Lyria 4, whose release date was not established here. [1][36] |

### Model table conventions

`current` below means listed as available by the reviewed official source on the checked date. It does not imply availability in every region, plan or host.

`legacy` is used as an editorial “previous generation” label only where specified. `deprecated` and `retired` describe the named API/host unless explicitly broader.

For models whose release date was not established, a model ID containing a month or day is not used as a substitute.

```csv
mark,exact_name,lab,type,official_id_or_variant,release_date,status_with_date,verified_availability,source_link,checked_date
NEW,Claude Fable 5.2,Anthropic,text,claude-fable-5-2,2026-11-09,current as checked,Claude Platform API,https://www.anthropic.com/claude-fable-and-mythos-5-2,2026-12-16
NEW,Claude Mythos 5.2,Anthropic,text,unverified,2026-11-09,"Released; access restrictions not fully audited",Anthropic announced availability scope not fully audited,https://www.anthropic.com/claude-fable-and-mythos-5-2,2026-12-16
NEW,Claude Mythos 5.1,Anthropic,text,unverified,2026-09,"Historical release; current access U",Anthropic,https://www.anthropic.com/claude-fable-and-mythos-5-1,2026-12-16
OK,Claude Opus 5.5,Anthropic,text,claude-opus-5-5,2026-09-22,current as checked,Claude API; Bedrock; Google Cloud; Microsoft Foundry,https://docs.anthropic.com/en/release-notes/api,2026-12-16
OK,Claude Sonnet 5.5,Anthropic,text,claude-sonnet-5-5,2026-09-28,current as checked,Claude API; Bedrock; Google Cloud; Microsoft Foundry,https://docs.anthropic.com/en/release-notes/api,2026-12-16
OK,Claude Haiku 5.5,Anthropic,text,claude-haiku-5-5,2026-10-07,current as checked,Claude Platform API,https://www.anthropic.com/news,2026-12-16
NEW,GPT-6.3 Astra,OpenAI,text,gpt-6.3-astra,unverified,current flagship as checked,OpenAI API; Codex/ChatGPT availability plan dependent,https://developers.openai.com/api/docs/models,2026-12-16
NEW,GPT-6.2 Sol,OpenAI,text,gpt-6.2-sol,unverified,current as checked,OpenAI API,https://developers.openai.com/api/docs/models,2026-12-16
NEW,GPT-6.1 Terra,OpenAI,text,gpt-6.1-terra,unverified,current as checked,OpenAI API,https://platform.openai.com/docs/models,2026-12-16
NEW,GPT-6 Cyber,OpenAI,text,unverified,unverified,"Current restricted-access listing; exact release U",OpenAI; Bedrock Daybreak eligibility required,https://platform.openai.com/docs/models,2026-12-16
NEW,GPT-Rosalind,OpenAI,text,unverified,unverified,"Restricted approved organizations",OpenAI,https://platform.openai.com/docs/models,2026-12-16
NEW,GPT-Image-2.6 Sunburst,OpenAI,image,unverified,unverified,current as checked,OpenAI API; Replicate,https://developers.openai.com/api/docs/models/all,2026-12-16
NEW,GPT-Image-2.6 Flare,OpenAI,image,unverified,unverified,current as checked,OpenAI API,https://developers.openai.com/api/docs/models/all,2026-12-16
NEW,GPT-Live-1.1,OpenAI,voice,unverified,unverified,current as checked,OpenAI API,https://platform.openai.com/docs/models,2026-12-16
NEW,GPT-Realtime-2.1,OpenAI,voice,unverified,unverified,current as checked,OpenAI API,https://platform.openai.com/docs/models,2026-12-16
NEW,GPT-Realtime-2.1 mini,OpenAI,voice,unverified,unverified,current as checked,OpenAI API,https://platform.openai.com/docs/models,2026-12-16
NEW,GPT-Realtime-Translate,OpenAI,voice,unverified,unverified,current as checked,OpenAI API,https://platform.openai.com/docs/models,2026-12-16
NEW,GPT-Transcribe,OpenAI,audio,unverified,unverified,current as checked,OpenAI API,https://platform.openai.com/docs/models,2026-12-16
NEW,GPT-Live-Transcribe,OpenAI,audio,unverified,unverified,current as checked,OpenAI API,https://platform.openai.com/docs/models,2026-12-16
NEW,GPT-Realtime-Whisper,OpenAI,audio,unverified,unverified,current as checked,OpenAI API,https://platform.openai.com/docs/models,2026-12-16
CHANGE,GPT-Image-2,OpenAI,image,gpt-image-2,unverified,"Deprecated as checked; retirement date U",OpenAI API; Replicate independently lists hosted offering,https://developers.openai.com/api/docs/models/all,2026-12-16
CHANGE,GPT-5.3-Codex,OpenAI,text,gpt-5.3-codex,"2026-02-24: Responses API availability","Deprecated as checked; retirement date U",OpenAI API,https://developers.openai.com/api/docs/changelog,2026-12-16
CHANGE,GPT-5.4 nano,OpenAI,text,gpt-5.4-nano,unverified,"Deprecated as checked; retirement date U",OpenAI API,https://developers.openai.com/api/docs/models/all,2026-12-16
NEW,Gemini 4 Carbon,Google,text,gemini-4-carbon,2026-11-10,current as checked,Gemini API; AI Studio; Antigravity,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini 4 Hydrogen,Google,text,gemini-4-hydrogen,2026-11-12,current as checked,Gemini API; Antigravity,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini 4 Neon,Google,text,gemini-4-neon,2026-11-18,current as checked,Gemini API; Antigravity,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
CHANGE,Gemini 4 Argon,Google,text,gemini-4-argon,2026-10-13,"Deprecated; removed from AI Studio 2026-12-15; API redirects to Carbon",Gemini API alias routes to Carbon,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini 4 Live,Google,voice,gemini-4-live,2026-12-02,current as checked,Gemini Live API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini 4 Live Translate,Google,voice,gemini-4-live-translate,2026-12-02,current as checked,Gemini Live API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini Transcribe 1,Google,audio,gemini-transcribe-1,"2026-12-10 lifecycle table; 2026-12-11 changelog entry",current as checked,Gemini API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini Transcribe Live 1,Google,audio,gemini-transcribe-live-1,2026-12-10,current as checked,Gemini Live API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini 3.8 Flash TTS,Google,voice,gemini-3.8-flash-tts,2026-09-22,current as checked,Gemini API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini 3.8 Flash-Lite TTS,Google,voice,gemini-3.8-flash-lite-tts,2026-09-22,current as checked,Gemini API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini 3.8 Live,Google,voice,gemini-3.8-live,2026-09-15,"Available; successor Gemini 4 Live recommended",Gemini Live API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini 3.8 Live Extended Thinking,Google,voice,gemini-3.8-live-extended-thinking,2026-09-15,"Available; successor Gemini 4 Live recommended",Gemini Live API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
CHANGE,Gemini 3.7 Flash,Google,text,gemini-3.7-flash,2026-08-13,"Removed from AI Studio; API redirects to 3.8 Flash; not shutdown",Gemini API alias,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
CHANGE,Gemini 3.5 Flash,Google,text,gemini-3.5-flash,2026-05-19,"Removed from AI Studio; API redirects to 3.6 Flash; not shutdown",Gemini API alias,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini Nano Banana 3,Google,image,gemini-nano-banana-3,2026-12-08,current as checked,Gemini API; Pika; Higgsfield,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini Nano Banana 2.1,Google,image,gemini-nano-banana-2.1,2026-10-06,current as checked,Gemini API; Pika,https://ai.google.dev/gemini-api/docs/models/gemini-nano-banana-2.1,2026-12-16
CHANGE,Nano Banana 2,Google,image,gemini-3.1-flash-image,"2026-05-28: stable endpoint","No shutdown announced; newer successor available",Gemini API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Nano Banana 2 preview,Google,image,gemini-3.1-flash-image-preview,2026-02-26,"Retired 2026-06-25 on Gemini API",Historical Gemini API endpoint,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
CHANGE,Nano Banana Pro,Google,image,gemini-3-pro-image,"2026-05-28: stable endpoint","No shutdown announced",Gemini API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Nano Banana Pro preview,Google,image,gemini-3-pro-image-preview,2025-11-20,"Retired 2026-06-25 on Gemini API",Historical Gemini API endpoint,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
CHANGE,Nano Banana 2 Lite,Google,image,gemini-3.1-flash-lite-image,2026-06-30,"No shutdown announced",Gemini API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
CHANGE,Veo 3.1 preview,Google,video,veo-3.1-generate-preview,2025-10-15,"Retired 2026-10-22 on Gemini API",Other hosts require separate lifecycle records,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
CHANGE,Veo 3.1 Fast preview,Google,video,veo-3.1-fast-generate-preview,unverified,"Retired 2026-10-22 on Gemini API",Other hosts require separate lifecycle records,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
CHANGE,Veo 3.1 Lite preview,Google,video,veo-3.1-lite-generate-preview,2026-03-31,"Retired 2026-10-22 on Gemini API",Other hosts require separate lifecycle records,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini Omni 1.2 Flash,Google,video,gemini-omni-1.2-flash,unverified,current as checked,Gemini API; Pika; ElevenCreative,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Gemini Omni 1.1 Flash,Google,video,gemini-omni-1.1-flash,unverified,"Deprecated; API redirects to 1.2 from 2026-12-10",Gemini API alias,https://ai.google.dev/gemini-api/docs/changelog,2026-12-16
NEW,Lyria 3.5,Google,music,lyria-3.5,2026-09-03,"Available; model catalog labels previous generation",Gemini API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Lyria 4,Google,music,lyria-4,unverified,"Listed in current catalog; exact lifecycle U",Gemini API catalog,https://ai.google.dev/gemini-api/docs/models,2026-12-16
NEW,Lyria Realtime Experimental,Google,music,lyria-realtime-exp,2025-05-20,"Retired 2026-12-15; no automatic rerouting",Historical Live Music API,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Imagen 4,Google,image,imagen-4.0-generate-001,2025-06-24,"Retired 2026-08-17 on Gemini API",Krea offering independently documented; current host lifecycle U,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Imagen 4 Ultra,Google,image,imagen-4.0-ultra-generate-001,2025-06-24,"Retired 2026-08-17 on Gemini API",Historical Gemini API endpoint,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
NEW,Imagen 4 Fast,Google,image,imagen-4.0-fast-generate-001,2025-06-24,"Retired 2026-08-17 on Gemini API",Historical Gemini API endpoint,https://ai.google.dev/gemini-api/docs/deprecations,2026-12-16
OK,Grok 4.7,SpaceXSI,text,grok-4.7,"2026-09-21: API release notes",current as checked,Grok API; Grok Build; Pika API,https://docs.x.ai/developers/release-notes,2026-12-16
NEW,Grok 4.7 Fast,SpaceXSI,text,"Serving variant of Grok 4.7",unverified,"Current; not separate model weights",Grok Build only; not public API,https://docs.x.ai/developers/grok-4-7,2026-12-16
NEW,Muse Spark 1.1,Meta,text,muse-spark-1.1,2026-07-09,"Available as checked; older generation",Meta Model API,https://ai.meta.com/blog/introducing-muse-spark-meta-model-api/,2026-12-16
CHANGE,Muse Image 1.0,Meta,image,muse-image-1.0,unverified,current as checked,Meta Model API,https://dev.meta.ai/docs/overview.md,2026-12-16
NEW,Segment Anything Model 3.1,Meta,"segmentation: outside supplied types",sam-3.1,unverified,current as checked,Meta Model API; open weights,https://dev.meta.ai/docs/overview.md,2026-12-16
NEW,Muse Spark 1.3 Contributor,Meta,text,muse-spark-1.3-contributor,unverified,"Available until 2026-12-16; exact cutoff time U",Meta Model API,https://dev.meta.ai/docs/overview.md,2026-12-16
NEW,Muse Spark 1.2 Contributor,Meta,text,muse-spark-1.2-contributor,unverified,"Available until 2026-12-16; exact cutoff time U",Meta Model API,https://dev.meta.ai/docs/overview.md,2026-12-16
CHANGE,Muse Spark Open,Meta,text,"BF16 or NVFP4 checkpoint",unverified,"Current open weights; not Meta Model API",Self-hosted SGLang/vLLM; Together AI,https://dev.meta.ai/docs/overview.md,2026-12-16
NEW,DeepSeek V4.1 Flash 1017,DeepSeek,text,DeepSeek-V4.1-Flash-1017,unverified,current hosted catalog entry,Together AI; Mistral Cloud,https://docs.together.ai/docs/serverless/models,2026-12-16
NEW,DeepSeek V4.1 Flash 1214,DeepSeek,text,DeepSeek-V4.1-Flash-1214,unverified,current hosted catalog entry,Together AI,https://docs.together.ai/docs/serverless/models,2026-12-16
NEW,Kimi K3.1 Pro,Moonshot AI,text,Kimi-K3.1-Pro,unverified,current hosted catalog entry,Together AI; Reka Gateway,https://docs.together.ai/docs/serverless/models,2026-12-16
NEW,GLM-5.4,Z.ai,text,GLM-5.4,2026-12-02,current hosted catalog entry,Mistral Cloud,https://mistral.ai/news/glm-5-4/,2026-12-16
NEW,NVIDIA Nemotron 3.5 Super VL,NVIDIA,text,NVIDIA-Nemotron-3.5-Super-VL,unverified,current hosted catalog entry,Together AI,https://docs.together.ai/docs/serverless/models,2026-12-16
NEW,MiniMax M3.1 Flash,MiniMax,text,MiniMax-M3.1-Flash,unverified,current hosted catalog entry,Together AI,https://docs.together.ai/docs/serverless/models,2026-12-16
CHANGE,Suno v5.5,Suno,music,v5.5,2026-03-26,"Release verified; retirement U",Suno,https://suno.com/blog/v5-5,2026-12-16
NEW,Scribe v3,ElevenLabs,audio,scribe_v3,unverified,current as checked,ElevenLabs website and API,https://elevenlabs.io/docs/overview/models,2026-12-16
NEW,Scribe v3 Live,ElevenLabs,audio,scribe_v3_live,unverified,current as checked,ElevenLabs realtime transcription API,https://elevenlabs.io/docs/overview/models,2026-12-16
NEW,Scribe v3 Live Medical,ElevenLabs,audio,unverified,unverified,current as checked,ElevenAgents only,https://elevenlabs.io/docs/overview/models,2026-12-16
CHANGE,Scribe v2,ElevenLabs,audio,scribe_v2,unverified,"Previous generation; retirement U",ElevenLabs API,https://elevenlabs.io/docs/overview/models,2026-12-16
CHANGE,Kling VIDEO 3.0 Omni,Kuaishou,video,kling-v3-omni,"2026-02-25: API launch","Available as checked; not Kling O3 as canonical label",Kling API,https://app.klingai.com/dev/document-api/apiReference%2FupdateNotice,2026-12-16
NEW,Kling IMAGE 3.0 Omni,Kuaishou,image,kling-3.0-omni,"2026-02-25: API launch",Available as checked,Kling API,https://app.klingai.com/dev/document-api/apiReference%2Fmodel%2FOmniImage,2026-12-16
NEW,Kling 4.0,Kuaishou,video,unverified,unverified,current official product documentation,Kling; Pika; ElevenCreative,https://klingai.com/blog/kling-4-vs-3?tab=all,2026-12-16
NEW,Kling 4.5 Preview,Kuaishou,video,unverified,unverified,"Preview listed by official intermediary; lab release date U",Pika; Higgsfield,https://pika.art/apps,2026-12-16
CHANGE,Seedream 5.0 Lite,ByteDance,image,unverified,2026-02-13,"Released; retirement U",Higgsfield; Replicate; Pika catalog,https://seed.bytedance.com/en/blog_list/visual,2026-12-16
NEW,Seedream 5.0 Pro,ByteDance,image,unverified,2026-07-08,"Released; retirement U",ByteDance; Higgsfield; Pika,https://seed.bytedance.com/en/blog_list/visual,2026-12-16
NEW,Seedream 5.5,ByteDance,image,unverified,2026-11-09,current as checked,ByteDance; Pika,https://seed.bytedance.com/en/seedream5_5,2026-12-16
OK,Seedance 2.5,ByteDance,video,unverified,2026-07-31,current as checked,ByteDance; Pika; ElevenCreative,https://seed.bytedance.com/en/blog_list/visual,2026-12-16
NEW,Seed3D 2.0,ByteDance,3D,unverified,2026-04-23,"Released; successor listed",ByteDance,https://seed.bytedance.com/en/blog_list/visual,2026-12-16
NEW,Seed3D 3.0,ByteDance,3D,unverified,unverified,current model-site listing,ByteDance,https://seed.bytedance.com/en/models,2026-12-16
CHANGE,FLUX.2 [max],Black Forest Labs,image,unverified,unverified,official family variant listed,Black Forest Labs,https://blackforestlabs.ai/?ref=aibde,2026-12-16
NEW,FLUX.2 [pro],Black Forest Labs,image,unverified,unverified,official family variant listed,Black Forest Labs; Higgsfield,https://blackforestlabs.ai/?ref=aibde,2026-12-16
NEW,FLUX.2 [flex],Black Forest Labs,image,unverified,unverified,official family variant listed,Black Forest Labs,https://blackforestlabs.ai/?ref=aibde,2026-12-16
NEW,FLUX.2 [klein],Black Forest Labs,image,"Family; exact sizes require separate rows",2026-01-15,official family release verified,Black Forest Labs,https://blackforestlabs.ai/?ref=aibde,2026-12-16
NEW,Qwen4-Max,Alibaba,text,unverified,2026-11-16,current as checked,QwenCloud,https://qwen.ai/blog?id=qwen4-max,2026-12-16
NEW,Qwen3.8-Max,Alibaba,text,unverified,2026-08-03,"Previous flagship; retirement U",QwenCloud; open-weight release announced,https://qwen.ai/blog?id=qwen3.8,2026-12-16
NEW,Qwen3.7-Plus,Alibaba,text,unverified,2026-06-01,"Released; retirement U",Alibaba Cloud Model Studio; Qwen chat,https://qwen.ai/blog?id=qwen3.7-plus,2026-12-16
NEW,Qwen3.6-27B,Alibaba,text,unverified,2026-04-22,"Open weights; hosted availability documented",Qwen Studio; API; self-hosting,https://qwen.ai/blog?id=qwen3.6-27b,2026-12-16
NEW,Qwen3.6-35B-A3B,Alibaba,text,unverified,2026-04-15,"Open weights; hosted availability documented",Qwen Studio; API; self-hosting,https://qwen.ai/blog?id=qwen3.6-35b-a3b,2026-12-16
NEW,Qwen3.5-Omni,Alibaba,voice,"Family; Flash and Plus variants",2026-03-29,"Released; retirement U",Offline API; Realtime API,https://qwen.ai/blog?id=qwen3.5-omni,2026-12-16
NEW,Happyhorse 1.0,Alibaba,video,alibaba/happyhorse-1.0,unverified,"Available in intermediary catalog; lab lifecycle U",Pika API,https://dev.pika.art/models/alibaba,2026-12-16
NEW,Happyhorse 1.1,Alibaba,video,alibaba/happyhorse-1.1,unverified,"Available in intermediary catalog; lab lifecycle U",Pika API,https://dev.pika.art/models/alibaba,2026-12-16
NEW,HappyWan,Alibaba,video,unverified,unverified,"Available in intermediary catalog; lab lifecycle U",Pika; Higgsfield,https://dev.pika.art/models/alibaba,2026-12-16
NEW,HappyWan Prime,Alibaba,video,unverified,unverified,"Available in intermediary catalog; lab lifecycle U",Pika API,https://dev.pika.art/models/alibaba,2026-12-16
NEW,Wan 3.0,Alibaba,video,unverified,unverified,current intermediary catalog entry,Pika; ElevenCreative,https://dev.pika.art/models/alibaba,2026-12-16
NEW,Mistral Large 4,Mistral AI,text,v26.10,unverified,current as checked,Mistral Cloud; open weights,https://docs.mistral.ai/models,2026-12-16
NEW,Mistral Small 4,Mistral AI,text,v26.03,unverified,current catalog entry,Mistral Cloud,https://docs.mistral.ai/models,2026-12-16
NEW,Mistral Multimodal Embed,Mistral AI,embedding,Clipstral,2026-11-30,current open-weight release,Self-hosting,https://mistral.ai/news/mistral-multimodal-embed/,2026-12-16
NEW,Mistral Medium 3.5,Mistral AI,text,mistral-medium-3-5-26-04,unverified,"Deprecated 2026-10-31; retirement scheduled 2027-04-30",Mistral Cloud; weights separately licensed,https://docs.mistral.ai/models,2026-12-16
NEW,Codestral 25.08,Mistral AI,text,codestral-2508,unverified,"Deprecated 2026-11-30; retirement scheduled 2026-12-31",Mistral Cloud,https://docs.mistral.ai/models,2026-12-16
NEW,Command A+,Cohere,text,command-a-plus-05-2026,unverified,current as checked,Cohere API; OpenRouter,https://docs.cohere.com/docs/cohere-on-openrouter,2026-12-16
NEW,Embed 5 Pro,Cohere,embedding,embed-v5.0-pro,unverified,current as checked,Cohere; OpenRouter; Microsoft Foundry,https://docs.cohere.com/docs/cohere-on-openrouter,2026-12-16
NEW,Embed 5 Fast,Cohere,embedding,embed-v5.0-fast,unverified,current as checked,Cohere; OpenRouter; Microsoft Foundry,https://docs.cohere.com/docs/cohere-on-openrouter,2026-12-16
NEW,Rerank 5 Pro,Cohere,"reranking: outside supplied types",rerank-v5.0-pro,unverified,current as checked,Cohere; OpenRouter; Microsoft Foundry,https://docs.cohere.com/docs/cohere-on-openrouter,2026-12-16
NEW,Rerank 5 Fast,Cohere,"reranking: outside supplied types",rerank-v5.0-fast,unverified,current as checked,Cohere; OpenRouter; Microsoft Foundry,https://docs.cohere.com/docs/cohere-on-openrouter,2026-12-16
NEW,Nova 2 Lite,Amazon,text,amazon.nova-2-lite-v1:0,2025-12-02,"Active as checked; EOL-no-sooner-than date is not a retirement",Amazon Bedrock,https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.md,2026-12-16
NEW,Nova 2 Sonic,Amazon,voice,unverified,2025-12-02,"Listed; exact current lifecycle state requires model card",Amazon Bedrock,https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-sonic.html,2026-12-16
NEW,Nova 2.5 Sonic,Amazon,voice,unverified,unverified,current model catalog listing,Amazon Bedrock,https://docs.aws.amazon.com/bedrock/latest/userguide/model-cards-amazon.html,2026-12-16
NEW,Amazon Ergo-1.0,Amazon,text,unverified,"2026-12-01: Bedrock availability",current as checked,Amazon Bedrock; Reka Gateway,https://docs.aws.amazon.com/bedrock/latest/userguide/bedrock-ug-doc-history.md,2026-12-16
NEW,Reka Edge 2603,Reka,text,reka-edge-2603,unverified,current as checked,Reka API; open weights,https://docs.reka.ai/chat/models,2026-12-16
NEW,Reka Flash 3,Reka,text,reka-flash-3,unverified,current as checked,Reka API,https://docs.reka.ai/chat/models,2026-12-16
NEW,Pika H3 Flex,Pika Labs,video,unverified,unverified,current as checked,Pika; Pika API; open weights claimed by official index,https://pika.art/llms.txt,2026-12-16
NEW,Pika 2.5,Pika Labs,video,unverified,unverified,current as checked,Pika; Pika API,https://dev.pika.art/models/pika,2026-12-16
NEW,Pika Music,Pika Labs,music,unverified,unverified,current as checked,Pika; Pika API,https://dev.pika.art/models/pika,2026-12-16
NEW,Pika Speech,Pika Labs,voice,unverified,unverified,current as checked,Pika; Pika API,https://dev.pika.art/models/pika,2026-12-16
NEW,Pika SFX,Pika Labs,audio,unverified,unverified,current as checked,Pika API,https://dev.pika.art/models/pika,2026-12-16
NEW,Pika Soundtrack,Pika Labs,"music; audio",unverified,unverified,current as checked,Pika; Pika API,https://dev.pika.art/models/pika,2026-12-16
NEW,LTX-2.3 Fast,Lightricks,video,ltx-2-3-fast,unverified,current API catalog,LTX API,https://docs.ltx.video/models,2026-12-16
NEW,LTX-2.3 Pro,Lightricks,video,ltx-2-3-pro,unverified,current API catalog,LTX API,https://docs.ltx.video/models,2026-12-16
NEW,LTX-2.3 22B Dev,Lightricks,"video; audio",ltx-2.3-22b-dev.safetensors,unverified,current documented checkpoint,ComfyUI; native PyTorch pipelines; LTX Desktop,https://docs.ltx.video/open-source-model/integration-tools/comfy-ui,2026-12-16
NEW,LTX-2.3 22B Distilled 1.1,Lightricks,"video; audio",ltx-2.3-22b-distilled-1.1.safetensors,unverified,current documented checkpoint,ComfyUI; native pipelines,https://docs.ltx.video/open-source-model/integration-tools/comfy-ui,2026-12-16
NEW,Recraft V4.1,Recraft,image,recraftv4_1,2026-05-14,current default API model,Recraft Studio; Recraft API,https://www.recraft.ai/docs/recraft-models/recraft-v4-1.md,2026-12-16
NEW,Recraft V4.1 Flash V2,Recraft,image,unverified,unverified,current as checked,Recraft Studio; Recraft API,https://www.recraft.ai/docs/api-reference/models/overview,2026-12-16
NEW,Recraft V4 Styles,Recraft,image,recraftv4_styles,2026-08,current as checked,Recraft Studio; Recraft API,https://www.recraft.ai/docs/recraft-models/recraft-v4-styles,2026-12-16
NEW,Recraft V4 Styles Pro,Recraft,image,recraftv4_styles_pro,2026-08,current as checked,Recraft Studio; Recraft API,https://www.recraft.ai/docs/recraft-models/recraft-v4-styles,2026-12-16
NEW,Recraft V4 Styles Vector,Recraft,image,recraftv4_styles_vector,2026-08,current as checked,Recraft Studio; Recraft API,https://www.recraft.ai/docs/recraft-models/recraft-v4-styles,2026-12-16
NEW,Recraft V4 Styles Pro Vector,Recraft,image,recraftv4_styles_pro_vector,2026-08,current as checked,Recraft Studio; Recraft API,https://www.recraft.ai/docs/recraft-models/recraft-v4-styles,2026-12-16
```

### Model evidence that needs careful handling

There are several reasons not to turn this CSV into a flat “latest models” dropdown without another normalization layer:

- Grok 4.7 Fast is explicitly the same model on faster infrastructure, available in Grok Build rather than the public API. This is an endpoint/service-tier variant.[37]
- Together lists DeepSeek 1017 “Fast” and “Spot” endpoints with different pricing and quantization. Those names do not by themselves establish separate lab checkpoints.[38]
- Recraft’s model documentation identifies V4.1 as current while a marketing page still calls V4 latest. Prefer the API model catalog for endpoint identity.[39][40]
- Google’s lifecycle table gives December 10 for Gemini Transcribe 1, while its changelog entry is December 11. Preserve the discrepancy rather than silently selecting one.[1][2]
- Meta’s Contributor variants are documented “until December 16.” At your query time, the exact shutdown time is unverified. Do not assert that they had already stopped working.[21]

### Models and labs not fully resolved

Do not interpret absence from Table B as invalidity. This audit did not establish exact release dates and complete lifecycle states for:

- All your older Anthropic, OpenAI and Gemini entries.
- GPT-6.1 Sol, GPT-6 Pro and the full GPT-5.6 variants.
- Meta’s full Wonder/Spark lineup.
- DeepSeek V4 Pro, Kimi K3, GLM 5.3 and Nemotron 3 Ultra lifecycle histories.
- Perplexity Sonar 2, Cursor Composer 2.5, all SWE versions, MAI-Code-1.1-Flash, Base44 Base 1 and TypeSafe Jev.
- Midjourney’s complete image/video/Niji model history.
- Suno v6/v6-wild/v6-mini.
- Eleven v4/v4 Turbo/Music model release histories.
- Hailuo 2.3 Fast, FLUX 3 lab-origin identity, Ideogram 4.5 release history.
- AI21, Baidu and Stability’s complete current catalogs.
- Tencent’s full Hy/Hunyuan model and checkpoint taxonomy.
- Luma’s current Agents API catalog. The older Ray 2 documentation explicitly points readers to newer Luma Agents API documentation; it is insufficient to identify December’s complete current lineup.[41]

One lifecycle issue is verified for Stability on a particular host: AWS says its 16 Stability AI models entered Bedrock’s Legacy state November 9, 2026, with end of life May 9, 2027. That is a Bedrock lifecycle statement, not a global retirement of Stability’s downloadable weights or APIs.[42]

## Table C — real combinations your editor must represent

The distinction between “documented working integration,” “vendor tutorial” and “independent observed usage” matters. A setup guide proves a supported route; it does not prove broad adoption or reveal every underlying model.

| Pattern | Concrete evidence | Required representation |
|---|---|---|
| Different models inside one conversation | Antigravity pairs a planner/reviewer with an executor and documents separate model selections. [6] | Model roles plus control handoffs |
| Independent subagents | Claude Code supports model-specific subagents with separate contexts/transcripts. [16] | Child run, parent run and separate transcript |
| Mid-session model switching | Amp records model changes in the thread transcript. [43] | Model assignment effective from an event |
| Media generation over MCP | Higgsfield’s official tutorial has Claude plan and invoke Seedance generation. [44] | Nested route and async job |
| Same model through different hosts | OpenRouter documents Anthropic, Bedrock and Vertex routing and BYOK precedence. [45] | Model identity independent of host |
| Local model behind a vendor harness | Codex supports local Ollama/LM Studio; Copilot SDK supports local compatible endpoints. [4][46] | Execution location independent of harness vendor |
| Automatic model selection | n8n Model Selector chooses a connected model using execution-time rules. [47] | Candidate models, selected model and reason |
| Cross-product media pipeline | A secondary creator report describes *Sweet Dreams* using Midjourney, GPT Image, Kling 4.0, Suno and CapCut. [48] | File provenance between sessions |

```csv
description,products_and_models,jobs_used,what_the_editor_must_capture,evidence_kind,source,checked_date
"Planner and executor share one conversation","Antigravity; Gemini 4 Neon planner; Gemini 4 Hydrogen executor; configurable Claude alternatives","1;2;4","Role assignments; handoff events; planner review loops; account restrictions","Official product documentation",https://antigravity.google/docs/models/,2026-12-16
"Subagent runs a different model","Claude Code; parent Claude; custom Sonnet reviewer or Haiku explorer","1;2;3","Parent run ID; child agent ID; independent context; model assignment; child transcript","Official documented runnable configuration",https://code.claude.com/docs/en/sub-agents,2026-12-16
"Switch model mid-thread","Amp; selectable provider/model IDs including GPT-6.1 Sol example","1;2;4","Model-change event; effective message range; reasoning-effort change","Official product documentation with transcript behavior",https://ampcode.com/docs/model-selector,2026-12-16
"Claude invokes video generation over MCP","Claude; Higgsfield remote MCP; Seedance 2.0 in published workflow","1;2;3;4","Main language model separate from video model; MCP transport; task IDs; parallel generations","Official vendor workflow; not independent adoption evidence",https://higgsfield.ai/blog/MCP-For-Motion-Designers,2026-12-16
"Agent generates and imports a 3D asset","Codex; Tripo Studio remote MCP; Blender; underlying Tripo model unspecified","1;2;3","OAuth connection; generation job; download artifact; import into destination scene","Official concrete tutorial",https://www.tripo3d.ai/tutorials/codex-tripo-studio-mcp,2026-12-16
"Nested tool route through a local application","MCP-compatible client; MCP for Blender; Tripo API; crate-generation example","1;3;6","Harness to Blender MCP to Tripo API to model; multiple connection edges","Official concrete tutorial",https://developers.tripo3d.ai/en/blog/generate-3d-model-with-tripo-in-blender,2026-12-16
"Same lab model through different serving hosts","OpenRouter; Anthropic direct; Amazon Bedrock; Google Vertex AI","2;3;4;6","Router; provider; region; BYOK credential reference; actual provider response","Official routing documentation",https://openrouter.ai/docs/guides/overview/auth/byok,2026-12-16
"Cloud-vendor harness uses local inference","Codex local client; Ollama or LM Studio; selected local checkpoint","1;2;3","Local execution location; checkpoint; runtime; API compatibility; no implied cloud inference","Official runnable configuration",https://developers.openai.com/codex/config-file/config-advanced,2026-12-16
"Copilot runtime uses a non-GitHub model endpoint","Copilot SDK; Anthropic/OpenAI/Foundry/Ollama/vLLM endpoint","1;2;3;4;6","Client surface; direct billing route; provider configuration; actual endpoint","Official SDK examples",https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/byok,2026-12-16
"Workflow dynamically selects or falls back between models","n8n AI Agent; Model Selector; connected model subnodes","1;2;3;4;6","Workflow run; rule evaluation; attempted model; fallback model; failure reason","Official implemented node behavior; models user-configured",https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.modelselector,2026-12-16
"Automation reaches a model through another gateway","n8n; Custom Endpoint Chat Model; LiteLLM/Portkey/vLLM/NVIDIA NIM examples","2;3;4;6","Gateway as an intermediate route node; wire API; model ID mapping","Official supported endpoint examples",https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.lmchatcustomendpoint,2026-12-16
"Media handoffs across products","Midjourney; GPT Image; Kling 4.0; Suno; CapCut; Sweet Dreams by @minuitIA","1;2;3","Artifact lineage; import/export boundaries; manual edits; unspecified model versions remain unknown","Secondary creator report attributing workflow to X; not direct creator-log verification",https://starbelo.com/use-case/sweet-dreams-midjourney-kling-suno-capcut/,2026-12-16
"Generate in Kling then finish in CapCut","Kling host; CapCut timeline","1;2;3","File transfer not API route; timeline edits; captions; final export","Official CapCut workflow guide",https://www.capcut.com/resource/kling-ai-video-generator,2026-12-16
"Builder publishes to its own host","Lovable project chat; Lovable hosting","1;3;5","Deployment snapshot; deployment ID/URL; preview versus production; republish event","Official documented product workflow",https://docs.lovable.dev/features/publish,2026-12-16
"Builder code deploys somewhere else","Lovable; GitHub sync; Netlify or Cloudflare Pages","1;3;5;6","Separate code host and runtime host; commit; build; production deployment","Official external-deployment walkthrough",https://docs.lovable.dev/tips-tricks/external-deployment-hosting,2026-12-16
"Local graph invokes multiple model components","ComfyUI; LTX-2.3 checkpoint; Gemma 3 encoder; distilled LoRA; spatial upscaler","2;3","Graph nodes; checkpoint hashes; adapters; quantization; component roles; generation parameters","Official concrete workflow",https://docs.ltx.video/open-source-model/usage-guides/text-to-video,2026-12-16
"One harness runs inside another product","Conductor; Muse Code; Meta account models","1;2;3","Outer workspace host separate from inner agent harness and model provider","Official Conductor integration documentation",https://www.conductor.build/docs/reference/harnesses/muse-code,2026-12-16
"Browser automation runs through infrastructure","Goose; local Browserbase MCP package; Browserbase browser session","1;3;6","Local adapter versus remote browser execution; browser session identity; screenshots","Official tutorial including example output",https://block.github.io/goose/docs/tutorials/browserbase-mcp/,2026-12-16
"Agent deployment exposes API and MCP while emitting traces","Deep Agents; LangSmith Managed Agents; Agent Server","1;3;5;6","Build-time harness; deployed runtime; MCP endpoint; traces linked to executions","Official deployment documentation",https://docs.langchain.com/langsmith/python/managed-agents-deploy,2026-12-16
```

### Agent-to-agent calling: an important unresolved compatibility issue

Do not publish `Claude Code > Codex over official MCP` as a universally current December route.

OpenAI’s documentation conflicts:

- Its 2025 retrospective, updated September 5, 2026, says the Codex MCP server was removed.[49]
- An archived cookbook says it is deprecated and retained for existing integrations, while recommending the SDK or App Server for new integrations.[50]

What is established is that Codex App Server exposes a bidirectional JSON-RPC interface for rich integrations. Your schema should support that route rather than requiring agent-to-agent calls to be MCP. A current, independently observed Claude Code-to-Codex example was not verified in this audit.[51]

## Table D — conversation export and import suitability

| Harness | Verified export | Import implication |
|---|---|---|
| ChatGPT | ZIP containing conversation JSON and an HTML viewer; older exports may contain `chat.html`. [52] | Parse structured JSON, retain attachments and branch structure where present |
| Claude Code | `/export` plain text; local JSONL transcripts; structured noninteractive outputs. [10] | Distinguish rendered transcript from raw execution data |
| Gemini CLI | `/chat share file.md` or `file.json`; `/resume share` equivalent. [53] | Good initial structured importer target |
| OpenCode | `opencode session export` JSON; HTTP session export. [54][19] | Preserve original schema/version and sanitize flag |
| Amp | Markdown and creator-only full JSON; CLI equivalents. [11] | JSON preferred; Markdown fallback |
| Cline CLI | Standalone HTML session export. [55] | Human-readable importer, not assumed complete machine trace |
| Aider | `.aider.chat.history.md`. [56] | Markdown importer plus repository diff lineage |
| Kiro Crew | Archive optionally including chat history. [57] | Inspect archive schema; report omitted chats |
| Kiro enterprise metrics | CSV/OTel usage exports exclude prompts and responses. [12] | Not a conversation importer |

```csv
harness,how_to_export,format,import_suitability_and_limitations,source,checked_date
ChatGPT,"Settings > Data controls > Export; or Privacy Portal","ZIP; conversations JSON; index.html viewer; other assets","Eligible account/workspace only; larger exports may split conversation JSON; older exports may use chat.html",https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data,2026-12-16
ChatGPT Edu,"Admin enables export; member requests own export","ZIP; conversations.json or numbered JSON files; assets","Requires eligible workspace and export permissions; not a full account rehydration format",https://help.openai.com/en/articles/20001279-exporting-data-from-a-chatgpt-edu-workspace,2026-12-16
Claude Code,"/export [filename]","Plain text","Rendered human transcript; do not assume all raw execution details",https://code.claude.com/docs/en/sessions,2026-12-16
Claude Code,"Read local session transcript or capture transcript_path via hook","JSONL","Messages/tool use/results/request records/metadata; internal schema should be versioned and treated cautiously",https://code.claude.com/docs/en/sessions,2026-12-16
Claude Code subagents,"Read agent-{agentId}.jsonl","JSONL","Separate child transcript; link to parent; unaffected by main-context compaction",https://code.claude.com/docs/en/sub-agents,2026-12-16
Claude Code noninteractive,"claude -p --output-format json or stream-json","JSON or streamed JSON","Captures a run/result; not automatically a dump of all historical sessions",https://code.claude.com/docs/en/sessions,2026-12-16
Codex local clients,"Local persistence under CODEX_HOME; use App Server for supported history integration","JSONL locally; JSON-RPC via App Server","Do not equate history.jsonl with a guaranteed complete portable execution transcript; verify installed-version schema",https://developers.openai.com/codex/config-file/config-advanced,2026-12-16
Gemini CLI,"/chat share file.md or /chat share file.json; /resume share equivalent","Markdown; JSON","Markdown share supports function calls/responses; preserve checkpoint and session distinctions",https://geminicli.com/docs/reference/commands/,2026-12-16
Gemini CLI checkpoints,"Read checkpoint data created before approved file modifications","JSON plus shadow Git snapshot","Checkpoint is not identical to complete final session; contains conversation and pending tool call",https://geminicli.com/docs/cli/checkpointing/,2026-12-16
OpenCode,"opencode session export SESSION_ID","JSON","Use session export rather than auth export; auth export contains secrets",https://opencode.ai/docs/cli/commands/,2026-12-16
OpenCode,"GET experimental session export endpoint","Structured projected transcript","Experimental API; sanitize can redact text/file data/paths/metadata",https://opencode.ai/docs/api,2026-12-16
Amp,"More Actions > Export; amp threads export THREAD_ID","Full JSON for thread creator","Prefer JSON; permissions differ from public read access",https://ampcode.com/docs/threads,2026-12-16
Amp,"Add .md to thread URL; amp threads markdown THREAD_ID","Markdown","Readable fallback; retain explicit model-switch events",https://ampcode.com/docs/threads,2026-12-16
Cline CLI,"cline history export SESSION_ID -o session.html","Standalone HTML","Rendered session; raw structured export completeness not verified",https://docs.cline.bot/cli/cli-reference,2026-12-16
Aider,"Copy configured --chat-history-file; default .aider.chat.history.md","Markdown","Conversation log; /save exports file-context commands rather than full conversation",https://aider.chat/docs/config/options.html,2026-12-16
Aider,"Publish Markdown log as gist or raw file and use Aider share viewer","Markdown plus share URL","User-controlled publication; verify secrets and licensing before import",https://aider.chat/docs/faq.html,2026-12-16
Kiro Crew,"Settings > Import / Export; enable Include chat history","Archive; internal chat schema U","Archive may omit older chats; export reports omissions",https://kiro.dev/docs/crew/configuration/,2026-12-16
Kiro enterprise reporting,"Enable daily CSV or OpenTelemetry export","CSV; OTLP metrics","NOT conversation export; explicitly excludes prompts/responses/code/file content",https://kiro.dev/docs/enterprise/monitor-and-track/user-activity/,2026-12-16
Goose,"Diagnostic/session logs documented; portable export command U","U","Do not promise an importer until session schema is verified",https://block.github.io/goose/docs/troubleshooting/diagnostics-and-reporting/,2026-12-16
Cursor,"Current export mechanism not verified in this audit","U","Older docs establish local conversation history only; not proof of current export format",https://docs.cursor.com/chat/overview?curius=1184,2026-12-16
```

For the remaining harnesses, export support and exact format remain unverified here. In particular, a public share URL is not automatically an export API, and a deployment/code export is not a conversation export.

## What does not fit your six jobs or current route

These are schema recommendations derived from the verified workflows, not additional claims about undiscovered products.

### 1. A route is a graph, not a three-slot path

Your example works for a simple call, but this documented route has more layers:

```text
Coding harness
  → local MCP for Blender adapter
    → Blender
      → Tripo API
        → selected generation model
```

Tripo’s crate walkthrough specifically configures the API key inside Blender and has the AI client invoke Blender’s generation capability. Store arbitrary route nodes and typed edges rather than `harness_id`, `tool_id`, `model_id` alone.[58]

Suggested edge fields:

```text
caller_run_id
callee_product_surface_id
connection_type
transport
adapter_name
adapter_publisher
adapter_version
endpoint
execution_location
credential_reference
request_id
```

Never store the credential itself in a public build.

### 2. Hosting an execution environment is different from hosting the finished result

A sandbox, browser session, GPU inference endpoint and published web application are all “hosted,” but they are not the same job. LangSmith documents harness/runtime/sandbox hosting, while Together documents dedicated inference deployment.[59][60]

Add a job or subtype for:

```text
executes_work:
  sandbox | browser | container | local_process | gpu_inference
```

Keep your job 5 for deployment, with a deployment kind such as `web_app`, `agent_api`, `model_endpoint` or `static_asset`.

### 3. A session needs child runs and multiple contexts

A model-role list cannot capture a subagent’s separate prompt history, permissions, tool calls and returned summary. Claude Code documents independent subagent context and transcript files.[16]

Retain your user-facing hierarchy, but add:

```text
session
  └─ run
      ├─ child_run
      ├─ child_run
      └─ events
```

A run should have its own agent identity, model assignment, context and parent linkage.

### 4. Model components need roles beyond plans/works/reviews

LTX’s documented ComfyUI workflow includes a main checkpoint, Gemma text encoder, distilled LoRA and spatial upscaler. Calling all four “subagents” would be wrong.[17]

Add component roles:

```text
generator
encoder
decoder
adapter
control_model
upscaler
embedding
reranker
transcriber
speech_synthesizer
```

Also allow multiple input/output modalities. LTX-2.3 can produce synchronized audio-video and supports an audio-only workflow; a single model-type enum loses that distinction.[61][62]

### 5. Requested identity and executed identity can differ

Store these separately:

```text
requested_model_id
resolved_model_id
model_snapshot
serving_provider
provider_model_id
service_tier
quantization
region
resolution_source
resolution_confidence
```

The need is concrete: Gemini Argon redirects to Carbon, and OpenRouter can select among provider endpoints and fallback models. If an importer cannot establish the resolved identity, preserve `unknown` rather than inferring it from today’s catalog.[1][13]

### 6. Artifact lineage crosses session boundaries

Midjourney-to-Kling-to-CapCut is not one tool-call chain. It is an artifact dependency chain involving downloads, uploads and manual timeline editing. The documented CapCut workflow explicitly imports the Kling output as a media file.[63]

Add relations such as:

```text
derived_from
imported_from
edited_from
generated_by
exported_as
deployed_as
```

Record file hashes where available, plus selected frame, crop, time range and destination project.

### 7. Background work needs events other than prompts and results

Your current step types can display most activity, but should have explicit subtypes for:

- spawn, delegate, handoff and join;
- queue, start, progress, poll, cancel, timeout and retry;
- model switch and routing decision;
- permission request and approval;
- context compaction, checkpoint, rewind and fork;
- webhook or external-message arrival;
- deployment and rollback.

These are not hypothetical UI distinctions: Claude Code supports incoming channel events, Gemini CLI documents rewind/checkpoint operations, and Higgsfield exposes asynchronous requests and cancellation.[64][65][66][67]

### 8. Provenance quality is part of the build record

Add:

```text
capture_method:
  native_export | raw_log | live_instrumentation | share_page |
  manual_entry | reconstructed

fidelity:
  complete | rendered | partial | redacted | unknown

source_schema_version
source_app_version
capture_time
omitted_content
```

This prevents a manually reconstructed workflow from looking equivalent to a raw execution trace. It also lets OpenBuilds honestly say “rebuildable recipe” when exact execution replay is impossible.

## Conclusion

The highest-value product change is to make the visible editor simple while making its underlying provenance model more expressive:

- Products have multiple independently sourced capabilities.
- Product families have distinct surfaces.
- Sessions contain runs; runs contain events and child runs.
- Routes are typed graphs.
- Models are separate from checkpoints, endpoints, serving tiers and aliases.
- Artifacts connect work across sessions and products.
- Imports explicitly declare what was preserved and what was lost.

The verified corrections above are ready to seed that structure. The unverified fields and incomplete lab/product audits should remain a visible verification backlog—not become guessed `yes`, `no`, release dates or retirement claims.

Sources
[1] Gemini deprecations - Gemini API https://ai.google.dev/gemini-api/docs/deprecations
[2] Release notes - Gemini API https://ai.google.dev/gemini-api/docs/changelog
[3] Image & Video | ElevenLabs Documentation https://elevenlabs.io/docs/overview/capabilities/image-video
[4] Advanced Configuration https://developers.openai.com/codex/config-file/config-advanced
[5] Bring your own key for GitHub Copilot https://docs.github.com/en/copilot/concepts/models/bring-your-own-key
[6] Choose a model | Google Antigravity Docs https://antigravity.google/docs/models/
[7] Pika API: One API for the Best Video, Image, Audio and Music Models https://dev.pika.art/
[8] GLM-5.4 is now available on Mistral Cloud, on day zero. https://mistral.ai/news/glm-5-4/
[9] Reka API Documentation https://docs.reka.ai/overview
[10] Manage sessions - Claude Code Docs https://code.claude.com/docs/en/sessions
[11] Threads | Amp Docs https://ampcode.com/docs/threads
[12] Monitor per-user activity - Monitor and track - Enterprise - Docs - Kiro https://kiro.dev/docs/enterprise/monitor-and-track/user-activity/
[13] Provider Routing - Smart Multi-Provider Request Management https://openrouter.ai/docs/guides/routing/provider-selection
[14] Get started | Google Antigravity Docs https://antigravity.google/docs/getting-started
[15] Connect Claude Code to tools via MCP https://code.claude.com/docs/en/mcp.md
[16] Create custom subagents - Claude Code Docs https://code.claude.com/docs/en/sub-agents
[17] Text-to-Video Workflow for Beginners | LTX Documentation https://docs.ltx.video/open-source-model/usage-guides/text-to-video
[18] Models | Mistral documentation https://docs.mistral.ai/models?form=MG0AV3
[19] API | OpenCode https://opencode.ai/docs/api
[20] Enabling custom models for GitHub Copilot in your organization https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-organization/enable-custom-models
[21] Get started with Meta Model API and Muse Code - Muse Wonder ... https://dev.meta.ai/docs/overview.md
[22] Gemini Notebook | AI Research Tool & Thinking Partner https://notebooklm.google/
[23] Autocomplete Overview https://docs.windsurf.com/llms-full.txt
[24] llms.txt - Welcome to Devin Desktop https://docs.windsurf.com/llms.txt
[25] Muse Code | Conductor Docs https://www.conductor.build/docs/reference/harnesses/muse-code
[26] Browserbase Extension | codename goose https://block.github.io/goose/docs/tutorials/browserbase-mcp/
[27] Suno v5.5: More Expressive. More You. https://suno.com/blog/v5-5
[28] Release Notes | Suno https://suno.com/release-notes
[29] Omni Image Generation | Kling AI API Documentation https://app.klingai.com/dev/document-api/apiReference%2Fmodel%2FOmniImage
[30] API Updates | Kling AI API Documentation https://app.klingai.com/dev/document-api/apiReference%2FupdateNotice
[31] Blog/Visual https://seed.bytedance.com/en/blog_list/visual
[32] Black Forest Labs - Creators of FLUX Image Generation https://blackforestlabs.ai/?ref=aibde
[33] Alibaba models | Pika API https://dev.pika.art/models/alibaba
[34] Qwen4-Max: Your New Teammate Has Arrived https://qwen.ai/blog?id=qwen4-max
[35] Models | ElevenLabs Documentation https://elevenlabs.io/docs/overview/models
[36] Models - Gemini API https://ai.google.dev/gemini-api/docs/models
[37] Grok 4.7 Developer Guide | SpaceXSI Docs https://docs.x.ai/developers/grok-4-7
[38] Available models - Together AI docs https://docs.together.ai/docs/serverless/models
[39] Recraft API Models: Compare Prices and Use Cases - Recraft https://www.recraft.ai/docs/api-reference/models/overview
[40] Recraft – Proprietary AI image models in Recraft Studio https://www.recraft.ai/ai-models/recraft
[41] Video Generation https://docs.lumalabs.ai/docs/video-generation
[42] AWS Documentation https://docs.aws.amazon.com/bedrock/latest/userguide/bedrock-ug-doc-history.md
[43] Model Selector | Amp Docs https://ampcode.com/docs/model-selector
[44] Claude Fable 5 + Higgsfield MCP = $38,400/Month https://higgsfield.ai/blog/MCP-For-Motion-Designers
[45] BYOK - Bring Your Own Keys to OpenRouter https://openrouter.ai/docs/guides/overview/auth/byok
[46] BYOK (bring your own key) - GitHub Docs https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/byok
[47] Model Selector | Nodes https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.modelselector
[48] Make a dreamy AI short with five tools: 1.1K views https://starbelo.com/use-case/sweet-dreams-midjourney-kling-suno-capcut/
[49] OpenAI for Developers in 2025 https://developers.openai.com/blog/openai-for-developers-2025
[50] Building Consistent Workflows with Codex CLI & Agents SDK https://developers.openai.com/cookbook/examples/codex/codex_mcp_agents_sdk/building_consistent_workflows_codex_cli_agents_sdk
[51] Codex App Server https://developers.openai.com/codex/app-server
[52] Exporting your ChatGPT history and data | OpenAI Help Center https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data
[53] CLI commands | Gemini CLI https://geminicli.com/docs/reference/commands/
[54] CLI commands | OpenCode https://opencode.ai/docs/cli/commands/
[55] CLI Reference - Cline https://docs.cline.bot/cli/cli-reference
[56] Options reference https://aider.chat/docs/config/options.html
[57] Configuration - Crew - Docs - Kiro https://kiro.dev/docs/crew/configuration/
[58] Generate a 3D Model with Tripo in Blender https://developers.tripo3d.ai/en/blog/generate-3d-model-with-tripo-in-blender
[59] Deep Agents overview - Docs by LangChain https://docs.langchain.com/oss/python/deepagents/overview
[60] Overview - Together AI docs https://docs.together.ai/docs/dedicated-endpoints/overview
[61] LTX Open Source Documentation | LTX Documentation https://docs.ltx.video/open-source-model/getting-started/overview
[62] Text-to-Audio Workflow | LTX Documentation https://docs.ltx.video/open-source-model/usage-guides/text-to-audio
[63] Kling AI Video Generator: Motion Strength vs CapCut Assemble Path https://www.capcut.com/resource/kling-ai-video-generator
[64] Channels reference - Claude Code Docs https://code.claude.com/docs/en/channels-reference
[65] Rewind | Gemini CLI https://geminicli.com/docs/cli/rewind/
[66] Checkpointing | Gemini CLI https://geminicli.com/docs/cli/checkpointing/
[67] docs.higgsfield.ai https://docs.higgsfield.ai/docs/openapi.json
[68] Newsroom \ Anthropic https://www.anthropic.com/news?_bhlid=42219bf500664aba99eda41056f0b4b1b8ec825b
[69] Evidence from scaling agents at Anthropic https://www.anthropic.com/institute/scaling-agents
[70] Anthropic Economic Index report: Undercurrents https://www.anthropic.com/research/economic-index-december-2026-report?ref=explainx
[71] Newsroom \ Anthropic https://www.anthropic.com/news
[72] Welcome to Claude - Anthropic https://docs.anthropic.com/en/docs/welcome
[73] AI research and products that put safety at the frontier. AI will have a vast impact on the world. Anthropic is a public benefit corporation dedicated to securing its benefits and mitigating its risks. https://www.anthropic.com/
[74] Models https://www.anthropic.com/news/models
[75] Announcements \ Anthropic https://www.anthropic.com/news/announcements
[76] Introducing Claude Fable 5.1 and Claude Mythos 5.1 \ Anthropic https://www.anthropic.com/claude-fable-and-mythos-5-1
[77] Introducing Claude Fable 5.2 and Claude Mythos 5.2 https://www.anthropic.com/claude-fable-and-mythos-5-2
[78] Claude’s values across models and languages https://www.anthropic.com/research/claude-values-models-languages
[79] Meet Claude \ Anthropic https://www.anthropic.com/claude?lang=de?utm_cta=website-marketing-analytics-featured
[80] AI research and products that put safety at the frontier https://website.anthropic.com/
[81] Model system cards https://www.anthropic.com/system-cards
[82] Introducing Claude Sonnet 5.5 https://www.anthropic.com/claude-sonnet-5-5
[83] Introducing Claude Opus 5.5 https://www.anthropic.com/claude-opus-5-5
[84] Claude Platform release notes https://docs.anthropic.com/en/release-notes/api
[85] Anthropic’s Transparency Hub https://www.anthropic.com/transparency
[86] Models | OpenAI API https://platform.openai.com/docs/models
[87] Use of Pervious Interaction ID with the Lyria 3.5 model https://discuss.ai.google.dev/t/use-of-pervious-interaction-id-with-the-lyria-3-5-model/186430
[88] Gemini API - Interactions API | Google AI for Developers https://ai.google.dev/gemini-api/docs
[89] Veo models missing from Rate Limit page on paid Tier 1 (prepay) project https://discuss.ai.google.dev/t/veo-models-missing-from-rate-limit-page-on-paid-tier-1-prepay-project/202338
[90] Gemini Nano Banana 2.1 | Gemini API | Google AI for Developers https://ai.google.dev/gemini-api/docs/models/gemini-nano-banana-2.1
[91] Nano banana 2 performance - Google AI Studio - Google AI ... https://discuss.ai.google.dev/t/nano-banana-2-performance/127096
[92] Veo models missing from models.list on a paid Tier 1 project https://discuss.ai.google.dev/t/veo-models-missing-from-models-list-on-a-paid-tier-1-project/199067
[93] Latest Gemini API topics - Google AI Developers Forum https://discuss.ai.google.dev/c/gemini-api/4?page=7
[95] Page 136 - Google AI Developers Forum https://discuss.ai.google.dev/top?page=135
[96] Veo models not available (404) on paid Tier 1 Gemini API project https://discuss.ai.google.dev/t/veo-models-not-available-404-on-paid-tier-1-gemini-api-project/199442
[97] Page 129 - Google AI Developers Forum https://discuss.ai.google.dev/top?page=128
[98] Page 156 - Google AI Developers Forum https://discuss.ai.google.dev/top?page=155
[99] Free AI Voice Generator & Voice Agents Platform | ElevenLabs https://elevenlabs.io/
[100] Kling 3.0 With ElevenLabs: Professional Video Generation https://elevenlabs.io/video/kling-30
[101] AI video generator https://elevenlabs.io/video
[102] Image To Video AI: Transform Photos Into Videos - elevenlabs.io https://elevenlabs.io/image-video
[103] Krea 3: Fast, Precise Reference-Driven Image Editing https://elevenlabs.io/image/krea-3
[104] ElevenCreative - Creative Platform To Bring Your Content To Life https://elevenlabs.io/creative
[105] What models do you offer and what is the difference between them? https://elevenlabs.io/docs/help-center/technical/what-models-do-you-offer-and-what-is-the-difference-between-them
[106] Transcription | ElevenLabs Documentation https://elevenlabs.io/docs/overview/capabilities/speech-to-text
[107] Text to Speech & Voice Agent APIs | ElevenLabs Documentation https://elevenlabs.io/docs/overview/intro
[108] What is Speech to Text? | ElevenLabs Documentation https://elevenlabs.io/docs/help-center/product/core-capabilities/speech-to-text/what-is-speech-to-text
[109] Modèles | ElevenLabs Documentation https://elevenlabs.io/docs/fr/overview/models
[110] elevenlabs.io https://elevenlabs.io/docs/overview/models.mdx
[111] Speech to Text for Captions and Editable Transcripts https://elevenlabs.io/speech-to-text
[112] OpenAI Developers https://developers.openai.com/
[113] Models | OpenAI API https://developers.openai.com/api/docs/models
[114] Azure Chat Completion models with your own data (preview) https://developers.openai.com/cookbook/examples/azure/chat_with_your_own_data
[115] OpenAI API Platform Documentation https://developers.openai.com/api/docs
[116] All models | OpenAI API https://developers.openai.com/api/docs/models/all
[117] Using GPT-6.3 | OpenAI API https://developers.openai.com/api/docs/guides/latest-model
[118] Configuration Reference https://developers.openai.com/codex/config-file/config-reference
[119] GPT-4o Model | OpenAI API https://developers.openai.com/api/docs/models/gpt-4o
[120] GPT-6 Astra Model | OpenAI API https://developers.openai.com/api/docs/models/gpt-6-astra
[121] GPT-6 Luna Model | OpenAI API https://developers.openai.com/api/docs/models/gpt-6-luna
[122] Model selection | OpenAI API https://developers.openai.com/api/docs/guides/model-selection
[123] Using tools | OpenAI API https://developers.openai.com/api/docs/guides/tools
[124] developers.openai.com https://developers.openai.com/api/docs/quickstart.md
[125] Connect to MCP servers - Claude Code Docs https://code.claude.com/docs/en/mcp-quickstart
[126] Connect Claude Code to tools via MCP - Claude Code Docs https://code.claude.com/docs/en/mcp
[127] Connect to external tools with MCP - Claude Code Docs https://code.claude.com/docs/en/agent-sdk/mcp
[128] Control MCP server access for your organization - Claude Code Docs https://code.claude.com/docs/en/managed-mcp
[129] Claude Code Docs https://code.claude.com/docs/mcp
[130] Debug your configuration - Claude Code Docs https://code.claude.com/docs/en/debug-your-config
[131] Use Claude Code with Chrome - Claude Code Docs https://code.claude.com/docs/en/chrome
[132] Extend Claude Code https://code.claude.com/docs/en/features-overview.md
[133] Connect to external tools with MCP https://code.claude.com/docs/en/agent-sdk/mcp.md
[134] Créer des sous-agents personnalisés - Claude Code Docs https://code.claude.com/docs/fr/sub-agents
[135] Agent SDK reference - Python - Claude Code Docs https://code.claude.com/docs/en/agent-sdk/python
[136] Connect to MCP servers https://code.claude.com/docs/en/mcp-quickstart.md
[137] Console providers - OpenCode https://opencode.ai/docs/console/providers
[138] Config | OpenCode https://opencode.ai/docs/config/
[139] Network | OpenCode https://opencode.ai/docs/network/
[140] Modular models, pricing, and API docs | Models.dev https://models.opencode.ai/providers/modular/
[141] BAAI models, providers, and specs | Models.dev https://models.opencode.ai/labs/baai/
[142] CLI providers - OpenCode https://opencode.ai/docs/cli/providers/
[143] Providers | OpenCode https://opencode.ai/docs/providers/
[144] Usage export API | OpenCode https://dev.opencode.ai/docs/console/api/usage-export
[145] Higgsfield MCP | AI Image & Video Generation for Any Agent https://higgsfield.ai/mcp
[146] Higgsfield AI — AI-native creative suite https://higgsfield.ai/
[147] mcp.higgsfield.ai https://mcp.higgsfield.ai/.well-known/oauth-protected-resource
[148] docs.higgsfield.ai https://docs.higgsfield.ai/docs/mcp
[149] Meet Higgsfield Unlimited MCP: How It Works and What You Get https://higgsfield.ai/blog/unlimited-mcp
[150] Higgsfield MCP | AI Image & Video Generation for Any Agent https://higgsfield.ai/MCP
[151] What is Higgsfield MCP, and how is it different from the web? https://higgsfield.ai/creator-hub/help-center/integrations/what-is-higgsfield-mcp
[152] Connect Higgsfield with MCP or CLI — Enterprise Help Center https://higgsfield.ai/enterprise-help-center/platform/integrations
[153] Authentication - GitHub Copilot https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/authenticate
[154] GitHub Docs https://docs.github.com/api/article/body?pathname=/en/copilot/how-tos/github-copilot-app/use-byok-models
