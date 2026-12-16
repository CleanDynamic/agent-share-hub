# RT-02: pickers suggest, never refuse

Branch `rt-02-pickers`. Pull request title: **RT-02 any tool in any picker**.

Decision 2. Match `01-proposed-picker.jpg`, leaving out its two rows "Add another MCP server" and "Paste an MCP config", which RT-03 adds.

## Part 0

Plan file. For every picker call site RT-00 listed, record what it offers first and what it refuses today. Include the typed-name row and the `OTHER_LIST_COPY` notes.

## Part 1: order by job, offer everything

- `toolsForStep(step, list)` becomes `toolsFor(job, options)`. It returns every current tool, ordered:
  1. the tools already in this build;
  2. the tools that do the job;
  3. the rest, under a "More" heading, collapsed after six.
- Which job each call site asks for:

  | Call site | Job |
  | --- | --- |
  | Session harness | 1 |
  | Prompt tool | 1 |
  | Agent "Runs in" | 1 |
  | An agent's tools | 3, 4, 5 and 9 |
  | Add a tool | 4, 5, 6 and 9 |
  | Result application | 8, then 9 |
  | Decision provider | 2 |

- Keep the step-specific rules that are about the build, not the tool (runtime groups in an agent's "Runs in", `excludeRuntime`). List each one kept in the plan file.

## Part 2: no refusals

- Remove the "X is an AI tool. Add it to a session or a prompt." and "X is an app" notes. Remove `OTHER_LIST_COPY` once nothing reads it.
- A typed name that matches a tool picks that tool.
- A typed name that matches nothing keeps its `Use "{query}"` row. RT-03 makes it a custom entry.

## Part 3: the words

- Add a tool: "Which app?" becomes "Which tool?". The field "App" becomes "Tool", and "Select an app" becomes "Select a tool".
- Each picker row shows the tool's jobs under its name, in 13 muted text, joined by " · " and kept short. Higgsfield reads "Video and image · MCP, API, CLI". The words come from one `JOB_COPY`.
- Update every test that asserted the old words.

## Checks

- **Unit tests:**
  - Higgsfield, Lovable, the OpenAI API (once RT-09 adds it, or any AI-only tool now) can be picked in Add a tool and as the Result's application;
  - Midjourney and n8n can be picked as a session's harness;
  - the order puts tools that do the job first;
  - no refusal note renders.
- **Playwright:** `e2e/routes/pickers.spec.ts` types Higgsfield in Add a tool and takes `01-picker.png` beside `01-proposed-picker.jpg`.
