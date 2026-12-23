# RT-04 before

Read against main at `5849a62` (RT-00 to RT-03 merged), on the session branch `claude/adoring-gauss-001u64` (not `rt-04-server-and-models`: this session may push only there).

## Assumptions

- **`AddToolDialog` asks five questions**, and each one's answer in the review is:
  1. `app`, "Which tool?": the tool's name (required; for a server by hand, its name).
  2. `connection`, "How was it connected?": `CONNECTION_LABEL`, then where an MCP server ran ("MCP server · Remote (HTTP)").
  3. `did`, "What did it do?": the actions, then what it could do ("Sent replies · Read and write").
  4. `account`, "Whose account did it use?": `TOOL_ACCOUNT_LABEL`.
  5. `needs`, "What does it need?": the plan, "n setup steps", "Alternatives: ...".
  **Present.** An unanswered one reads "Not recorded".
- **`TOOL_DIALOG_COPY.questions`** is an object of titles by question id; the questions are an array built in `Form`, each naming its title from it. **The count** comes from that array: `ProgressionWindow` passes it to `shownQuestions`, and `PROGRESSION_COPY.counter(base, at, total)` writes "Question n of m". Nothing writes a number by hand. **Present.**
- **The tool's own server is in its job 4 entry.** Present as `server: { kind, runs }`. **Difference:** it holds no address, so "<tool>'s own · <host>" has nothing to show. An optional `host` is added to it. The research names one: `mcp.higgsfield.ai` (`pass-1.md`, line 721). Replicate's is not in the research, so its line reads "Replicate's own".
- **"The tool's models":** `ToolModels` also has `tiers`, `hidden` and `none`. A tool with tiers lists its tiers, as the model picker does; one that hides its model or runs none is not asked.
- **The Another model window** (RT-03, `AnotherModelDialog`) keeps a name, or a whole entry through `onEntry`. **Present**, reused as is.
- **Where the payload is cleaned:** `cleanExtras("integration", ...)`, extended by `registerCleaners`. Adding and editing a tool both go through it. **Present.**

## For AG-06

`server` and `models` are two keys of the integration payload, beside `connection` and `runs_at`. Neither is nested in the connection, so AG-06's four fields can sit beside them. `ToolConnection` gains no value.

## Plan

- Part 1: `src/lib/build/toolServer.ts` (`server`, read and cleaned; a pasted link's name) and the "Which server" row -> verified by: `toolServer.test.ts`, `AddToolDialog.test.tsx`.
- Part 2: `models` in the same file, the question "Which models did it run?" after the connection, two columns with marks -> verified by: the same tests, and the round trip through `addToolTile`, `toolCurrent` and `saveTool`.
- Part 3: the new words in `TOOL_DIALOG_COPY`; the count follows the list -> verified by: "Question 3 of 6" in the render test.
- Checks: `e2e/routes/add-tool.spec.ts` takes `02-server.png` and `03-models.png`.
