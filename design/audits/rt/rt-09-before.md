# RT-09 before

Read against RT-08 on the session branch `claude/blissful-ramanujan-coubo9` (not `rt-09-registry-content`: this session may push only there).

## The tables

| Table | Rows | By mark | On the site today |
| --- | --- | --- | --- |
| `products.csv` | 169 | CHANGE 83, NEW 81, OK 5 | n 83, y 86 |
| `models.csv` | 281 | CHANGE 39, NEW 191, OK 51 | n 214, y 67 |

Rows mostly `U` (five or more of the eight detail columns): Kiro, Kiro Crew, Goose, Aider, Krea, Pika, Pika Agent, ElevenCreative, Recraft Studio, Gemini Notebook, Qwen Code, Qwen Studio, Grok Build, Roo Code Cloud (cloud dashboard), Roomote (web and chat surfaces), Freepik / Magnific (creative suite), Gemini (consumer app), DeepSeek (consumer app and web), Grok (consumer web and mobile), Midjourney (web and Discord), Kling (web and Open Platform), Suno (Create and music workspace), Figma (Design FigJam Slides Make and Agent), Canva (creative app and operational MCP), Claude Design (design canvas), Hume (EVI and TTS APIs), Character.AI (web/mobile), Adobe Firefly (creative studio and Creative Agent), AutoClaw (agent workspace), Google Stitch (design tool), DeepSeek Harness (coding/work harness).

## Reading the sources again

Of the 174 sites the two tables name, this session's network allows four: `code.claude.com`, `platform.claude.com`, `www.anthropic.com` and
`cloud.google.com`. Read again on 22 December 2026:

| Row | Page | What it says now |
| --- | --- | --- |
| Claude Sonnet 4.5, Opus 4.1, Sonnet 4, Opus 4 | platform.claude.com, model deprecations | The dates agree: 30 November, 5 August, 15 June and 15 June 2026 |
| Claude Opus 4.5 | the same | Deprecated on 23 November 2026, retires on 22 January 2027. Still served, so it stays legacy |
| Claude Code | code.claude.com, `mcp.md` and `sub-agents` | A local server through `claude mcp serve`, and a subagent has its own model: both agree |
| Claude in Chrome | code.claude.com, `chrome` | Shares the visible browser's sign-in: agrees |
| Claude Console | platform.claude.com, release notes | Workbench is now Playground: agrees. Legacy access ended on 17 August 2026 |
| Claude Design | www.anthropic.com | Launched on Opus 4.7 as a research preview: agrees |

**One difference.** The release notes list two Claude models launched on 21 December 2026, five days after the tables were read. They are not in
`models.csv`, so they are not added here.

Every other job keeps the table's own `checked_date`.

## Assumptions

- Pass 2 read Goose and Aider again, so its rows replace pass 1's.
- A product's jobs are the research's. A job the entry already claimed and the research could not confirm stays, marked `derived`.
- A docs-only server is recorded on job 5 (how else it connects), so it never counts as job 4.
- A provider only deployments named (OpenRouter, Telegram, Letta) is a tool like any other once its jobs have a source. A researched job orders a
  picker and never hides a product (Decision 2).
- The app or API of a single maker offers that maker's current models. One that takes several makers' models offers any.
- "Seedream 5", "Flux 2" and "Happy Horse" stay as legacy entries, so an old build reads as it was written.
- The site's `Modality` has no kind for segmentation, embedding, reranking, 3D, world or memory models. They are listed, not added.
- A logo in the Lobe pack is one of LG's files: the pack is where LG took most of its logos from.

## Plan

- Part 1: `src/lib/tools/research.ts`, merged in `registry.ts` -> verified by: `research.test.ts`, `rt01.jobs.test.ts`.
- Part 2: its new entries; logos in `ModelMark.tsx`, `logos.csv` -> verified by: `research.test.ts`, `lg02.logos.test.ts`, the logo board.
- Part 3: `src/lib/models/registry.ts` -> verified by: `research.test.ts`, `registry.test.ts`.
- Part 4: `still-unverified.md` -> verified by: `research.test.ts` (every new model is added or listed there).
