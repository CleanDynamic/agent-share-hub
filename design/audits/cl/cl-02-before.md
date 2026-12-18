# CL-02: before

Read against main at `c4424cf` (18 December 2026). The series was written against `359d41508`; where the code differs it is listed under Differences. CL-01 has merged (`d209dba` is on main).

## Assumptions

### Each rule at its line today (`src/lib/classify/derive.ts`)

| Rule | Line today | Found |
| --- | --- | --- |
| A live link or deployed result makes it a Web app | 273 to 275, 281 | `hasDeployed` is any result with a link, any `kind: "deployed"` result, or `build.live_url`. Confirmed |
| One agent makes an Autonomous agent | 305 | Confirmed: `agents.length === 1` |
| Two top-level agents, or a team, make a Multi-agent system | 302 to 304 | Confirmed |
| Any Decision makes an AI feature in a product | 306 | Confirmed |
| An MCP tool plus a created repository makes an MCP server | 308 to 311 | Confirmed |
| Deployed with an agent or decision means Runs on AI | 324 to 334 | Confirmed. Also: any Decision or any scheduled agent alone gives Runs on AI, and any prompt, agent or session gives Made with AI |
| The least guarded agent makes the build Fully autonomous | 425, 430 to 441 | Confirmed, in two places: `autonomyFromApprovals` (an agent with `approval_mode: "full"`) and the scheduled branch (a scheduled agent with no gate) |
| Fully autonomous means No review | 451 | Confirmed |
| A repository link means Writing code | 457 to 460 | Confirmed: `build.repo_url`, and a GitHub or GitLab tile marked owned or created |
| No code evidence means No coding | 466 | Confirmed |
| Paid plan named means Needs a paid plan | 474 to 475 | Confirmed |
| Monthly band from a day or hour rate | 470 to 479 | Confirmed: `per: "day"` times 30, `per: "hour"` times 720 |

Kept as they read a fact: Image set, Video, Audio, Document or report, Spreadsheet or data model (a `table` or spreadsheet result), Fine-tuned model, Dataset, Automation workflow, Prompt library, Script or tool, every Technique, Modality, Build method, Tools and stack, the gate-based autonomy values, the oversight values other than No review, Some setup, a stated monthly cost's band, Cost not stated.

### Tests that assert the old answers

- `derive.test.ts`:
  - "reads a deployed result or a link as a Web app" (30 to 36);
  - "reads a single agent as an Autonomous agent and a team as a Multi-agent system" (61 to 64);
  - "reads Decision tiles as an AI feature in a product" (66 to 68);
  - "reads MCP with a repository made in this build as an MCP server" (70 to 74);
  - "is Made with AI for prompts alone" (94 to 96);
  - "is Runs on AI for a Decision, a scheduled agent, or a deployed result with an agent" (98 to 102);
  - "is Both when it also produced results from prompts" (104 to 108);
  - "reads agents by trigger and guard" (115 to 122): the two `fully-autonomous` lines;
  - "is No review for Fully autonomous with no checks" (249 to 252);
  - "is Writing code for a repository…" (259 to 265): the `owned` and `repo_url` lines;
  - "is No coding otherwise" (274 to 276);
  - "reads a per-day run cost on a tile as a monthly estimate" (292 to 295);
  - "reads a paid Required plan on a Tool tile" (297 to 301);
  - the gap questions (325 to 369): the language question now needs a step asking for code;
  - "derives nothing and asks nothing from an empty build" (371 to 376): `skill` is no longer derived;
  - SV-28 P4 (385 to 398): "Without the gate the same build is fully autonomous".
- `deriveSv29.test.ts`: no test asserts a changed rule (all are Techniques). Unchanged.

### Regulated area

- `regulatedArea` (`facets.ts:106`), `REGULATED_TAG` and `REGULATED_NOTICE` (`lines.ts:82`), `REGULATED_FIELD_ROOTS` and `REGULATED_DATA` (`taxonomy.ts:1136`, `1139`).
- Drawn by: `RegulatedTag` (`ClassificationBits.tsx`), used in `FeedPost.tsx` and `CardPreview.tsx`; the notice in `ClassificationSection.tsx` (twice); `classificationModel.ts`'s subtitle; the vision fixture `src/dev/fixtures/vision/builds-classification.ts`; `CardLines.regulated` in `lines.ts`.
- Tests: `facets.test.ts`'s `regulatedArea` block, `suggest.test.ts`'s "carries the Regulated area flag" (it tests `classificationLines`), `ClassificationSection.test.tsx`'s notice test, `classificationModel.test.ts` and `BuildsClassificationView.test.tsx`'s subtitles.

### The gap questions

Four in `derive.ts:505 to 529`, ids `deployed-no-source`, `trigger-no-run:<tile>`, `paid-plan-no-cost:<tile>`, `language-no-code:<language>`. `questions_dismissed` holds the ids. The ids are kept, so a question dismissed before stays dismissed.

## Plan

- Part 0: this file -> verified by: reading the code (no test).
- Part 1: the twelve rules in `derive.ts`; a Web app suggestion beside the derived values -> verified by: `derive.test.ts`, its changed tests listed in the report.
- Part 2: `src/lib/classify/ruleTests.test.ts`, the 74 rows, live or `it.todo` -> verified by: the file itself.
- Part 3: Regulated area removed, with its pieces and tests -> verified by: `npm test`, typecheck.
- Part 4: the four new questions in `GAP_QUESTION_COPY`, Python asked only when a step asks for code and no file is linked -> verified by: `derive.test.ts`'s gap questions.
- Checks: `npm test`, lint, typecheck, `e2e/classification/frames.spec.ts`'s editor frame.

## Differences

- **Branch.** The prompt asks for `cl-02-wrong-labels`; this session must work on `claude/hopeful-cannon-2f5jki`.
- **Line numbers** match the README's within a line or two.
