# RE-00 before: the foundation

Branch `claude/dazzling-cerf-6gw1ls` (the session's branch stands in for `re-00-foundation`; RE-01 is on it too). Written against main at `e8918dd9` (28 December 2026).

## Assumptions

### The code

| The prompt says | Found |
| --- | --- |
| `COMPOSE_RULES` tells an AI to compose only from sources and never add knowledge or fill a gap | True. `supabase/functions/mcp/format.ts:64-74`: "do not add knowledge of your own", "Never fill a gap with a guess" |
| Nothing asks it to start from a finished project | True. The prompts in `format.ts:98` onward start from "files, exports, folders or session logs". None names a finished project or an output |
| A written prompt can only be `rebuilt` | True. The five sources are `check.ts:26`. A `rebuilt` value may not have a `source_ref` (`check.ts:241-244`), its gap says "written from memory", and the composer asks Keep or Remove for each (`ComposedPanel.tsx:43-53`, `178-180`). A prompt could be marked `ai_written`, but nothing then tells the builder the prompt itself was written |
| `sessions[].pieces` lets a project with no sessions pass as loose code | True. `check.ts:331` walks them with no rule about how many. A document with one session, no steps and thirty code pieces passes |
| A missing result is a gap, not an error | True. `check.ts:377-379`, `no_result_link` |
| The build page says "prompts quoted from their sessions" whenever none are `rebuilt` | True. `BuildView.tsx:652-657`: the only test is `line.rebuilt > 0` |
| `update_composed_draft` replaces and removes, and can't add | True. Its operations are `replace`, `remove`, `set_title`, `set_description` (`draft.ts:528-532`, `mcp/index.ts:1121`) |
| A draft holds 20 files, one document 400,000 characters | True. `_shared/format/limits.ts:36` and `:33` (`MAX_RAW_TEXT_CHARS`) |
| Nothing on the server remembers work in progress between calls | True for composing. An import in progress is kept (`import_sessions`, `import_chunks`), a composed draft is kept once whole. Nothing keeps what was read, what is left or what was asked |

### A server starting work in a client (read 28 December 2026)

**The core revision the server speaks, 2026-07-28, gives a server no way to start work.** A server may ask a client for something only inside a call the client made (`basic/patterns/mrtr`: "The previous pattern of server-initiated requests is no longer supported"). `subscriptions/listen` carries change notices to a client that opted in, and nothing else.

**The Events extension** (`io.modelcontextprotocol/events`, SEP-3415) is final as a proposal and in beta as an extension; the banner in its repository still says experimental. Both sides opt in. A client polls, holds a stream open, or gives a webhook. Its own text: "Receiving an event never authorizes the agent to act."

| Client | Terms |
| --- | --- |
| Claude Code | Poll and push, public beta from 2.1.345, behind an environment variable. A local, interactive session, signed in, left open. (From a summary of a page too long to read whole; check before relying on the version) |
| ChatGPT | Webhook only, through a plugin, in eligible conversations on the web, or in the desktop app when the task runs in the cloud |
| OpenCode, Docker Agent, Hermes Agent, OpenClaw, Eve, fast-agent, mcp-use, Kody | Listed in the extension's client matrix, each with some of the three ways |
| Claude on the web and desktop, VS Code, Cursor, Goose | Blank in the matrix |
| Codex | Not stated |

So the README's "How the connector triggers someone's AI" is right on this day. Nothing is built on Events.

Read: `modelcontextprotocol.io/specification/2026-07-28` (changelog, patterns, subscriptions), `/extensions/events` (overview, client matrix), `code.claude.com/docs/en/mcp`, `developers.openai.com/plugins/build/mcp-events.md`.

### Tool results that tell the model what to do next (read 28 December 2026)

| Rule | Bears on `openbuilds_next_pass` |
| --- | --- |
| Anthropic, Software Directory Policy (dated 27 October 2026), 2.F: software "must not direct Claude to dynamically pull behavioral instructions from external sources for Claude to execute" | **The risk.** A tool whose answer is a new page of instructions each time could be read this way |
| The same, 2.G: guidance must be human-readable and clearly presented, with nothing hidden | Fine if the method is published |
| The same, 2.D and 2.E: don't make Claude call other software unless asked, don't interfere with it | Fine if a pass names only this server's tools |
| The same, 5.B: be frugal with tokens | One pass at a time, short |
| Anthropic, review criteria for connectors: "Describe what the tool does, and don't tell Claude how to behave" | About tool **descriptions**. The pass tool's description says what it returns |
| OpenAI, plugin guidelines 6.2.a: don't tell the model to use another plugin. Security guide: a response holds only what is relevant to the request and the tool's purpose | Fine on the same two conditions |
| MCP, tools | Silent |

**No rule names tool results, and none forbids `openbuilds_next_pass` outright.** 2.F is the one a reviewer could apply. The nearest form that is clearly allowed, **agreed by Miles on 28 December 2026** and what RE-03 and RE-04 build:

- the method is one published, versioned, human-readable file, served with the format's other files, not text that appears for the first time in a tool's answer;
- a pass is work, not behaviour: which units, which subject, what to record, what done looks like. It points at the published method by name;
- it names only this server's tools, and only in work the builder asked for in that chat;
- nothing read from the project is ever part of it.

One page of Anthropic's (the submission guide) answered 404 on this day, so it wasn't read.

## Plan

- Part 1: the contract in `SKILL.md` and the words in `CONNECTIVITY.md` -> verified by: reading; nothing runs on them.
- Part 2: three projects under `e2e/connector/fixtures/from-output/`, each `project/` (what an AI reads) with `result.json` and `planted.json` beside it, never inside -> verified by: the fixtures test, `npm test` in `invoice-tool/project`, and a real run of its page.
- Part 3: `planted.json` for each -> verified by: every value found in the file that is said to hide it.
- Part 4: `scripts/judge-breakdown.ts` and `design/audits/re/how-to-try.md` -> verified by: the judge test.
- Part 5: `src/test/reFromOutput.test.ts`, in the suite CI already runs.
