# BP-05 before

Checked against `main` at `099d30d`, after BP-04.

## Assumptions

| Premise | Found |
| --- | --- |
| `whatYouNeed` gives Tools and models and Files with a `kind` on each row (`harness`, `model`, `tool`, `file`) | True (`readerSteps.ts`). A prerequisite row in Tools and models has no kind. |
| `NeedPanel` (desktop) draws Tools and models and Files as one list under `SectionHead` with a count meta | True (`BuildSteps.tsx`). |
| `PhoneNeed` draws every group with its label, and a "Made with" line first | True (`PhoneBuild.tsx`). "Made with" repeats the harnesses as stored ids. |
| Other groups are label and value pairs (`Row`) | True on desktop (`NeedGroupBlock`); on a phone they are `PhoneRow`s. |
| `PhoneRow` has an avatar slot at 40 | True (`lead: { kind: "avatar" }`, radius 9, overflow hidden). |
| `ModelMark` draws a logo through `markFor`, sizes a fixed list including 20 | True. It has no way to draw a key it is given directly; the MCP mark needs one (added as an optional `mark`). |
| `LOGO_KEYS` lives in `src/lib/tools/registry.ts` | True; a test holds every tool's logo to it. |
| The registry has Microsoft 365, Teams, Outlook, Excel, SharePoint | False: none of them. Added as one app entry, `microsoft-365`, with the others as aliases, so the fixture's "Microsoft 365" and a tool named "Outlook" both match through the registry. |
| The fixture's tool is Microsoft 365 over MCP | True. |

## What has no logo today, and whether the pack has one

Tools (`src/lib/tools/registry.ts`):

| Entry | Pack | This prompt |
| --- | --- | --- |
| GitHub | `github` (mono) | added |
| Cloudflare | `cloudflare-color` | added |
| Microsoft 365 (new, with Teams, Outlook, Excel, SharePoint as aliases) | `microsoft-color` | added |
| MCP server with no brand (not an entry: a tool row with an MCP line) | `mcp` (mono) | added as a mark key |
| Ollama | `ollama` | not added: not named by the prompt (question) |
| LM Studio | `lmstudio` | not added (question) |
| LangGraph, LangSmith, CrewAI, Deep Agents (LangChain) | `langgraph-color`, `langsmith-color`, `crewai-color`, `langchain-color` | not added: runtime entries are a neutral mark by CA-13 |
| vLLM, Langfuse, Obsidian, OpenRouter | each `-color` | not added: providers are a neutral mark by SV-27 P8 |
| Character.AI, Muse Code, Base44, Muse, Veo, Gamma | none | letter |
| GitLab, Stripe, Supabase, Postgres, Netlify, Slack, Google Drive, Google Sheets, Linear, Jira, Airtable, Shopify, Twilio, Resend, Google Calendar | none | letter |
| TypeSafe Jev, ScaleDown (4), llama.cpp, MLX, Letta, Mem0, Telegram, WhatsApp, Hume, Claude Design, Grafana, Prometheus, Tailscale | none | letter |

Models (`src/lib/models/`, a lab with no mark in `MODEL_MARKS`):

| Lab | Pack | This prompt |
| --- | --- | --- |
| Microsoft | `microsoft-color` | added (the same key) |
| Moonshot | `kimi-color`, `moonshot` | not added (question) |
| Z.ai | `zhipu-color`, `zai` | not added (question) |
| NVIDIA | `nvidia-color` | not added (question) |
| ByteDance | `bytedance-color`, `doubao-color` | not added (question) |
| Alibaba | `qwen-color`, `alibaba-color` | not added (question) |
| MiniMax | `minimax-color` | not added (question) |
| Black Forest Labs | `bfl`, `flux` | not added (question) |
| Ideogram | `ideogram` | not added (question) |
| TypeSafe, Base44 | none | letter |

## Plan

- Part 1: `needKinds(rows)` groups Tools and models and Files by kind with count heads; `NeedPanel` and `PhoneNeed` draw them, the other groups in the same head style under a hairline, Before you connect under the last group that is not files, the heading flush, no "Made with" on a phone -> verified by: `needIcon.test.ts` (`needKinds` for the fixture), `BuildSteps.test.tsx` group heads and the note's place.
- Part 2: one row: the 36 tile (40 on a phone), the name over `needLine(row)`; Other parts and How it runs rows stacked, a chevron on a row that opens a part, kind words -> verified by: `needLine` for each kind, the kind words, the stacked rows.
- Part 3: `NeedIcon(row)`, and GitHub, Cloudflare, Microsoft and MCP added to `LOGO_KEYS`, `ModelMark` and the registry -> verified by: `NeedIcon` for a harness, a model, Microsoft 365, an MCP server with no brand, a file, a picture and a tool with no logo; registry tests.
- Part 4: film What you need at 1440, 1180, 900 and 390 in both themes into `design/audits/bp/bp-05/` -> verified by: `e2e/build-page/bp-05.spec.ts`, `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
