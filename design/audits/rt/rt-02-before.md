# RT-02 before

Read against main at `7d7ce5e` (RT-00 and RT-01 merged), on the session branch `claude/determined-cori-ecb68d` (not `rt-02-pickers`: this session may push only there).

## Assumptions

- `toolsForStep(step, list, runtime)` in `src/pages/site/compose/toolPickerModel.ts`: **present**. It reads `APPS` or `AI_TOOLS` (runtime excluded unless asked) and filters with `fits` (`stepsOf(tool).includes(step)`, or any tool in the app list).
- `OTHER_LIST_COPY` (`isAiTool`, `isApp`) and `otherListNotes`: **present**, at most two note rows. Nothing outside the picker and its test reads them.
- CA-02's step fit: **present** and also a refusal. A typed tool that does not fit the step is drawn last, dimmed and `aria-disabled` (`unavailableRow`), with a line saying where it goes; only a tool that runs prompts by itself stays pickable on a prompt. Nothing outside the picker reads `TOOL_PICKER_COPY` or `runsItself`.
- `Use "{query}"` row: **present**, for a typed name of 40 or under that `toolFor` does not find.
- The jobs: RT-01 gave every entry jobs derived from its old fields (1, 2, 9; 6 for OpenRouter). **No tool has jobs 3, 4, 5, 7 or 8 yet**; RT-09 fills them from the research. So "the tools that do the job" for Add a tool (4, 5, 6, 9) is, today, the apps (9) and OpenRouter.
- **Difference:** Higgsfield's row must read "Video and image · MCP, API, CLI" (the picture). Its entry has only job 2. Part 3 adds its jobs 4 (official, remote) and 5 (API, CLI) from `research/products.csv` (sources `higgsfield.ai/mcp` and the enterprise help centre's "Connect Higgsfield with MCP or CLI", read 2026-12-16). Neither job changes `listsOf` or `stepsOf`. Every other registry fact waits for RT-09.
- `Modality` on `ModelVersion` (`text`, `image`, `video`, `audio`, `music`, `decision`): **present**. The job 2 words ("Video and image") are read from the modalities of the tool's own models.
- "Question 1 of 6" in the picture is RT-04's new question. RT-02 keeps 1 of 5.

## Every picker call site, before

"Offers first" is the collapsed list with no query. "Refuses" is what a typed name cannot pick.

| Call site | step, list | Offers first | Refuses today |
| --- | --- | --- | --- |
| Session harness, `SessionHead.tsx:291` | session, ai | In this build, then Suggested (ChatGPT, Claude, Claude Code, Gemini, Cursor, Lovable) | Apps (note "X is an app. Add it with Add › Tool."); AI tools with no session (Midjourney, Higgsfield, n8n: dimmed, "Add it with Add › Prompt") |
| Session "App", `SessionDialog.tsx:397`, `:412` | session, ai | as above, with No app | as above |
| Prompt tool, `BuildList.tsx:2816` | prompt, ai | No tool, In this build, Suggested | Apps (note); agents (Manus, Hermes Agent) drawn dimmed but pickable, "answers prompts by itself"; Zapier, Make dimmed |
| Agent "Runs in", `AgentSetupFields.tsx:205`, `:228` | agent, ai, runtime, code row | Runtime models and services first, then In this build, Suggested | Apps (note); chat tools with no agent step dimmed |
| An agent's tools, `AgentSetupFields.tsx:281`, `:318` | tool, app | Suggested apps (GitHub, Supabase, Stripe, Slack, Gmail, Google Drive) | AI tools (note "X is an AI tool. Add it to a session or a prompt.") |
| Add a tool, `AddToolDialog.tsx:230` | tool, app | Suggested apps | AI tools (note): Higgsfield, Lovable, any AI-only tool |
| Add a tool alternatives, `AddToolDialog.tsx:319` | tool, app | Suggested apps | AI tools (note) |
| Result application, `AddResultDialog.tsx:377` | tool, app | Suggested apps | AI tools (note): Lovable, Replit |
| Decision provider, `DecisionFields.tsx:375` | agent, ai, runtime | Runtime first, then In this build, Suggested | Apps (note); tools with no agent step dimmed |
| Code "Written with", `AddCodeDialog.tsx:296`; repo "Generated with", `AddRepoDialog.tsx:339`; details field, `detailsOptional.tsx:142` | code, ai | No tool, Suggested coding tools | Apps (note); tools with no code step dimmed |
| Manual step "Where was it done?", `AddManualStepDialog.tsx:263` | manual, app | Suggested apps | AI tools (note) |
| Kit page, `KitPhoneSheets.tsx:106` (dev) | session, ai | Suggested | as Session harness |

## Plan

- Part 0: this file -> verified by: reading it against the code (above).
- Part 1: `toolsFor(jobs, { inBuild, runtime })` replaces `toolsForStep`; `PICKER_JOBS` names each call site's jobs (session 1, prompt 1, Runs in 1, an agent's tools 3 4 5 9, Add a tool 4 5 6 9, Result application 8 then 9, Decision provider 2; not in the prompt: code 1, manual step as Add a tool); `ToolPicker` takes `jobs` for `step` and `list`. Rows: In this build, Suggested (does the job), More (the rest), each collapsed after six, then Show all -> verified by: `toolPickerModel.test.ts` (order, every current tool offered).
  - Kept, because they are about the build: the runtime subcategory first, under its heading, only where the picker asks for it (`runtime`: Runs in, Decision provider); `excludeRuntime` everywhere else; the No tool and Built in code rows; the suggested lists (`SUGGESTED_TOOLS`, `SUGGESTED_APPS`) lead the tools that do the job.
- Part 2: no refusals: `OTHER_LIST_COPY`, `otherListNotes`, the unavailable rows and `TOOL_PICKER_COPY` go; a typed name matching a tool picks it; `Use "{query}"` stays -> verified by: `toolPickerModel.test.ts` and `ToolPicker` render tests (no note renders; Higgsfield, Lovable in Add a tool and Result; Midjourney, n8n as a session harness).
- Part 3: Add a tool's words ("Which tool?", "Tool", "Select a tool"); `JOB_COPY` and `jobLine(tool)` under each row in 13 muted; Higgsfield's jobs 4 and 5 -> verified by: `jobCopy.test.ts` (Higgsfield reads "Video and image · MCP, API, CLI"), the dialog tests with the new words, `e2e/routes/pickers.spec.ts` (`01-picker.png`).
