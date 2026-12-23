# RT-11, before: the real cases, and what is left to clear

Read at RT-10's last commit on 22 December 2026.

## Each case, what made it possible, and how to build it

Every case starts with a session and its harness ("Add session", then "Choose harness") and a prompt in it. "Through" is the prompt's window: Route, "Add a link".

| Case | Made possible by | In the editor |
| --- | --- | --- |
| `higgsfield-mcp-claude-code` | RT-02 (Higgsfield as a tool), RT-04 (server and models) | Add a tool: Higgsfield, MCP server, Remote, Seedance 2.5. Through Higgsfield |
| `opus-haiku-subagents` | RT-06 | The prompt on Opus 5.5; "Add a subagent" twice, each on Haiku 5.5 |
| `antigravity-planner-executor` | RT-06 | The prompt's Models: Gemini 4 Neon, then "Add a model": Gemini 4 Hydrogen, Acts |
| `amp-model-switch` | RT-06, RT-09 (Amp) | "Change" on the second prompt: GPT-6.1 Sol. Later prompts carry it. The session's own switch (`model_changes`) has no control: only an import writes it |
| `krea-seedance` | RT-09 (Krea) | A Krea session on Seedance 2.5 |
| `n8n-fal` | RT-04, RT-09 (fal, OpenRouter) | Three tools by API key, fal with its models; the step goes through each |
| `openrouter-serving-hosts` | RT-05, RT-07 | Route: OpenRouter as a host. "Served by" on each step |
| `codex-local-model` | RT-03, RT-07 | "Another model": Checkpoint, ran in LM Studio or Ollama. "Served by" |
| `copilot-own-key` | RT-05 | Route: GitHub Copilot, then the provider as a host |
| `claude-code-codex-plugin` | RT-05 | Route: a harness after a harness |
| `goose-claude-code-provider` | RT-05, RT-09 (Goose) | The same |
| `conductor-codex` | RT-05, RT-09 (Conductor) | The same |
| `midjourney-session` | RT-01 (jobs), RT-02 | A Midjourney session on V8.2 |
| `suno-session` | RT-01, RT-02 | A Suno session on v6 |
| `comfyui-components` | RT-06 | The prompt's Models: LTX-2.3, then Encoder, Adapter and Upscaler |
| `media-by-hand` | RT-02 | A Midjourney session, a Kling session, then a Manual step done in CapCut |
| `lovable-on-lovable` | RT-02 (Lovable as a host) | A Lovable session, then a Deployed result |
| `lovable-to-netlify` | RT-02 | GitHub and Netlify as tools on the step, then a Deployed result |
| `bolt-supabase-stripe` | RT-02 | Supabase and Stripe as tools on the step |
| `unlisted-mcp-server` | RT-03 | "Paste an MCP config", or "Add another MCP server" |
| `lora-on-flux-klein` | RT-03, RT-09 (the model) | "Another model": LoRA, built on FLUX.2 [klein] 9B, ran in ComfyUI |
| `chatgpt-cloud-browser` | RT-01 (surfaces), RT-09 | ChatGPT cloud browser as a tool on the step |
| `retired-sora-2` | RT-01, RT-07 (retired models last) | A Sora session on Sora 2 |
| `argon-ran-as-carbon` | RT-05, RT-07 | The prompt on Gemini 4 Argon, "Ran as" Gemini 4 Carbon |

Six cases name no model, or leave the harness or key open. The test picks one and marks it `chosen`: the source does not name it.

## What still reads the old fields

| Thing | Where | Today |
| --- | --- | --- |
| `OTHER_LIST_COPY` | nowhere | RT-02 removed it |
| `tool.lists` | tests only | `AI_TOOLS` and `APPS` ask `listsOf(tool)` |
| `tool.steps` | `fitsStep`, called once with "session" (`replyDraft.ts`); `BuildList.tsx`'s "Add as an agent" | Both ask one thing a job answers |
| `STEP_OVERRIDES` | `registry.ts` | Twelve rows. None agrees with the jobs by itself, but nothing asks for what they change, except that Zapier and Make are run and not prompted |

## Admin

`/admin` has a Reports tab (`ReportsQueue`). Admins are `public.is_admin(uid)`.

## Plan

- Part 1: `realCases.build.test.ts` builds each case with the editor's own functions; `realCases.test.ts` fails on a case with no source.
- Part 2: `e2e/routes/real-cases.spec.ts`; the pictures again; `rt-11-contact-sheet.jpg`.
- Part 3: the view `custom_entry_names`, not applied; `CustomEntryNames.tsx` in the Reports tab -> verified by: `rt11Migration.test.ts`, `CustomEntryNames.test.tsx`.
- Part 4: `lists`, `steps`, `stepsOf`, `fitsStep` and the overrides go; `hasJob` and `runsAsAgent` answer instead -> verified by: `rt01.jobs.test.ts`, and the same two lists before and after.
