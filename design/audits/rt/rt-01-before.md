# RT-01 before

Read against main at `315dd15` with RT-00 on top, on the session branch `claude/busy-cannon-2uikgc` (not `rt-01-jobs`: this session may push only there).

## Assumptions

- `Tool` has `lists`, `steps`, `kind`, `models` (by `mode`), `deploys`, `facts`, `source`, `checked`, `status` (`current | retired`, no date): **as stated**. See `rt-00-before.md` for how `lists` is decided today (which array an entry sits in, plus `IN_BOTH` and `APP_ONLY`).
- `ProviderFit` includes `host` and `router`. **No tool has `host` today**; only OpenRouter has `router`.
- `toolFor` and `markFor` look names up through one map of id, name and aliases (`BY_SPELLING`); `markFor` calls `toolFor`. Four other places read `tool.aliases` to match names: `toolPickerModel.ts` (`spellings`), `classify/taxonomy.ts` (`spellingsOf`, search terms) and `build/gallery.ts` (two). A former name must reach them too.
- `tool.steps` is only ever asked `includes` (no caller reads its order). `registry.test.ts` checks Ollama's and LM Studio's steps in one order.
- `ModelVersion` has `status` with `retired`, no date; Sora 2 is the only retired model. Sora is the only retired tool.
- Vertex AI: **the registry has no tool for it** (only a `NAME_MARKS` spelling in `models/marks.ts`), so no former name is set for it.
- NotebookLM is an alias of Gemini Notebook, and Windsurf an alias of Devin Desktop: **as stated**.

## Before: every tool

Written by reading `TOOLS` on main before any RT-01 change. The same data, as JSON, is `src/lib/tools/rt01.before.json`, which Part 3's test compares against.

| Tool | lists | steps | kind | models.mode | deploys |
| --- | --- | --- | --- | --- | --- |
| chatgpt | ai | prompt, session, agent, manual, result | chat | fixed |  |
| gemini | ai | prompt, session, manual, result | chat | fixed |  |
| deepseek | ai | prompt, session, manual, result | chat | fixed |  |
| grok | ai | prompt, session, manual, result | chat | fixed |  |
| claude | ai | prompt, session, agent, manual, result | chat | fixed |  |
| perplexity | ai | prompt, session, manual, result | chat | fixed |  |
| ollama | ai | prompt, session, agent, result, manual | chat | any | inference_server |
| lm-studio | ai | prompt, session, agent, result, manual | chat | any | inference_server |
| character-ai | ai | prompt, session, manual | chat | hidden |  |
| claude-code | ai | prompt, session, agent, code, manual, result | coding | fixed |  |
| github-copilot | ai | prompt, session, agent, code, manual, result | coding | fixed |  |
| codex | ai | prompt, session, agent, code, manual, result | coding | fixed |  |
| cursor | ai | prompt, session, agent, code, manual, result | coding | fixed |  |
| devin-desktop | ai | prompt, session, agent, code, manual, result | coding | fixed |  |
| antigravity | ai | prompt, session, agent, code, manual, result | coding | fixed |  |
| muse-code | ai | prompt, session, agent, code, manual, result | coding | fixed |  |
| google-ai-studio | ai | prompt, session, code, manual, result | builder | fixed |  |
| lovable | ai | prompt, session, file, manual, result | builder | hidden | front_end |
| replit | ai | prompt, session, code, manual, result | builder | fixed |  |
| v0 | ai | prompt, session, code, manual, result | builder | tiers |  |
| bolt | ai | prompt, session, code, manual, result | builder | tiers |  |
| base44 | ai | prompt, session, manual, result | builder | fixed |  |
| manus | ai | agent, manual, result | agent | hidden |  |
| openclaw | ai | agent, session, manual, result | agent | any |  |
| hermes-agent | ai | agent, session, manual, result | agent | any |  |
| muse | ai | agent, manual, result | agent | hidden |  |
| n8n | ai, app | prompt, agent, file, tool, manual, result | automation | any |  |
| zapier | ai, app | agent, tool, manual, result | automation | any |  |
| make | ai, app | agent, tool, manual, result | automation | any |  |
| comfyui | ai | prompt, file, manual, result | automation | any |  |
| midjourney | ai | prompt, manual, result | image | fixed |  |
| nano-banana | ai | prompt, manual, result | image | fixed |  |
| kling | ai | prompt, manual, result | video | fixed |  |
| sora | ai | none | video | fixed |  |
| higgsfield | ai | prompt, manual, result | video | fixed |  |
| veo | ai | prompt, manual, result | video | fixed |  |
| suno | ai | prompt, manual, result | audio | fixed |  |
| elevenlabs | ai, app | prompt, tool, manual, result | audio | fixed | voice |
| notion | ai, app | prompt, agent, tool, manual, result | notes | fixed | knowledge_base |
| gemini-notebook | ai | prompt, file, manual, result | notes | hidden |  |
| gamma | ai | prompt, manual, result | notes | hidden |  |
| figma | ai, app | prompt, manual, result | design | fixed |  |
| canva | ai | prompt, manual, result | design | hidden |  |
| vercel | app | tool, manual | app | none |  |
| gmail | app | tool, manual | app | none |  |
| github | app | tool, manual | app | none |  |
| gitlab | app | tool, manual | app | none |  |
| stripe | app | tool, manual | app | none | billing |
| supabase | app | tool, manual | app | none |  |
| postgres | app | tool, manual | app | none |  |
| netlify | app | tool, manual | app | none |  |
| cloudflare | app | tool, manual | app | none |  |
| slack | app | tool, manual | app | none | channel |
| google-drive | app | tool, manual | app | none |  |
| google-sheets | app | tool, manual | app | none |  |
| linear | app | tool, manual | app | none |  |
| jira | app | tool, manual | app | none |  |
| airtable | app | tool, manual | app | none |  |
| shopify | app | tool, manual | app | none |  |
| twilio | app | tool, manual | app | none |  |
| resend | app | tool, manual | app | none |  |
| google-calendar | app | tool, manual | app | none |  |
| microsoft-365 | app | tool, manual | app | none |  |
| typesafe-jev | ai | none | runtime | none |  |
| scaledown-summarize | ai | none | runtime | none |  |
| scaledown-compress | ai | none | runtime | none |  |
| scaledown-extract | ai | none | runtime | none |  |
| scaledown-classify | ai | none | runtime | none |  |
| deep-agents | ai | agent | runtime | any |  |
| langgraph | ai | agent | runtime | any |  |
| langsmith | ai | none | runtime | none | monitoring |
| crewai | ai | agent | runtime | any |  |
| llama-cpp | none | none | runtime | none | engine, inference_server |
| vllm | none | none | runtime | none | engine, inference_server |
| mlx | none | none | runtime | none | engine |
| letta | none | none | runtime | none | memory |
| mem0 | none | none | runtime | none | memory |
| telegram | none | none | runtime | none | channel |
| whatsapp | none | none | runtime | none | channel |
| hume | none | none | runtime | none | voice |
| claude-design | none | none | runtime | none | front_end |
| grafana | none | none | runtime | none | monitoring |
| prometheus | none | none | runtime | none | monitoring |
| langfuse | none | none | runtime | none | monitoring |
| obsidian | none | none | runtime | none | knowledge_base |
| tailscale | none | none | runtime | none | network |
| openrouter | none | none | runtime | none | router |

## Plan

- Part 0: this file and `rt01.before.json` -> verified by: the before JSON names every tool (`rt01.jobs.test.ts`).
- Part 1: `ToolJob` and `jobs` on `Tool`, with each job's detail fields -> verified by: typecheck; every job has a source or is `unverified` or `derived`.
- Part 2: every entry's jobs from its old fields (session -> 1, a model mode but `none` -> 2, the app list -> 9, `deploys` host -> 8, router -> 6), each `derived` with the entry's source -> verified by: `rt01.jobs.test.ts` (Claude Code, OpenRouter, GitHub, n8n).
- Part 3: exported `listsOf(tool)` and `stepsOf(tool)` with one `STEP_OVERRIDES` table; `AI_TOOLS`, `APPS` and `toolsForStep` read them -> verified by: every tool's lists and steps equal the before picture.
- Part 4: `family`, `surface`, `formerNames`; Windsurf and NotebookLM moved to former names; every name lookup reads them -> verified by: `toolFor`, `markFor` and the picker find a former name; pages keep the current name.
- Part 5: `retired` dates on Tool and ModelVersion (Sora, Sora 2); `isSuggested`, `isSuggestedModel` -> verified by: retired tools and models are never suggested, and still match by name.
