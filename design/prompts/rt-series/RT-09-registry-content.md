# RT-09: registry content from the research

Branch `rt-09-registry-content`. Pull request title: **RT-09 products, surfaces, jobs and models from the research**.

Data only, from `design/reference/routes/research/`. It can run any time after RT-01.

## Part 0

Plan file. Load `products.csv` and `models.csv`. Count, and record:
- the rows by `mark` (NEW, CHANGE, OK) and by `on_site_today`;
- the rows whose claims are mostly `U`.

Re-read the source of any row you change, if your harness can reach it. A source that now says something else wins: record the difference.

## Part 1: jobs for every product

- Replace the `derived` jobs from RT-01 with the research's jobs, each with its source and `checked_date`. A `U` cell adds no job and removes none.
- Mark MCP servers by kind (official, docs-only, experimental), as Decision 8 says. For example:
  - Twilio Docs MCP is docs-only;
  - Twilio Labs is experimental;
  - Canva Dev MCP is docs-only, and Canva's operational MCP is official.
- Set `other: true` on fixed model lists where the research shows your own key or other providers: Codex local clients, GitHub Copilot, and Antigravity (Gemini keys only).

## Part 2: new products and surfaces

- Add every NEW product or surface that has at least one sourced job. Give each:
  - its group and kind;
  - its jobs;
  - its family and surface;
  - its logo from LG's files, or `null` (and add it to LG's missing list).
- Split families into surfaces where the research does:
  - Antigravity App, CLI and SDK;
  - Codex local, cloud and App Server;
  - Kiro IDE, CLI and Crew;
  - ChatGPT's cloud browser, desktop browser and Chrome extension;
  - Devin Desktop, Devin Local and the CLI;
  - Cursor desktop and Cloud Agents;
  - Copilot IDE, CLI and cloud agent;
  - Runway and Runway Dev;
  - Perplexity, Comet, Computer and the API;
  - Bedrock and AgentCore;
  - Foundry and its Agent Service;
  - ElevenLabs' API, ElevenAgents and ElevenCreative;
  - Comfy and ComfyUI;
  - Base44's builder and backend.
- A current surface that takes an old product's place gets the old name in `formerNames`, not a second entry. For example:
  - Windsurf;
  - ChatGPT agent, now the cloud browser;
  - Roo Code Cloud, retired while the extension stays current.

## Part 3: models

From `models.csv`:
- add every NEW model with its id, aliases, modality and status;
- set `retired` dates;
- add redirects (`redirects_to`) as data, for RT-07.

Fixes the research confirms:
- Nano Banana 2: the stable endpoint is current; its preview is retired.
- Add Nano Banana 2.1 and 3, and Gemini 4 Carbon, Hydrogen and Neon.
- Gemini 4 Argon is deprecated and redirects to Carbon.
- The Veo 3.1 preview ids are retired on the Gemini API only.
- Kling O3 becomes Kling VIDEO 3.0 Omni, with Kling IMAGE 3.0 Omni as its own entry; keep "Kling O3" as an alias.
- Split the generic entries:
  - Seedream 5 into 5.0 Lite, 5.0 Pro and 5.5;
  - Flux 2 into FLUX.2 [max], [pro], [flex] and [klein] 4B and 9B;
  - Happy Horse into Happyhorse 1.0 and 1.1, HappyWan and HappyWan Prime.
- Add Midjourney V9 and Niji 8; Suno v6.1 and v6.1-wild; FLUX 3 and 3.1.
- Retire:
  - Sora 2 (24 September 2026; the app ended 26 April 2026);
  - Claude Sonnet 4.5 (30 November 2026 on Anthropic-operated platforms);
  - GPT-5 mini (11 December 2026).

## Part 4: holes stay visible

Write `design/reference/routes/research/still-unverified.md`. It lists every product or model this prompt did not add, or added with `unverified`, and what would settle it. Start from pass 2's "Still unverified" section.

## Checks

- **Unit tests:**
  - every new job has a source;
  - no `U` became a "no";
  - former names match;
  - redirects resolve;
  - every NEW product appears in exactly one group.
- Run LG's logo board walk and list new products without a logo.
