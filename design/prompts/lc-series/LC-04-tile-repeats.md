# LC-04: tiles say each thing once

Read the README's rules R1, R2 and R6, and Decisions 4, 5 and 6. Use LC-00's inventory. Look at `c2-untitled`, `b1-step`, `b1b-steps` and `m2-mv`. Pull request title: **LC-04 no repeats inside tiles**. Branch `lc-04-tile-repeats`.

## Part 1: remove what is said above

Each removal reads `useSaidAbove()` (or `said` in a pure function), never a page name:

- **"Generated with <harness>"** goes when `harness` is provided and is the same harness. A code step made in a different harness keeps it.
- **"Last used <date>"** goes when `sinceShown` covers the same date. "3 test cases · Last used 6 Oct 2026" becomes "3 test cases".
- **"<n> lines"** goes when `codeShownInFull`. It stays on the map and when the code is cut.
- **A "What it built" (Response) box** goes when `responseShown`.
- **The second kind label** goes: "MCP server" under "Tool · MCP server".
- **An agent's instructions shown twice.** The agent's own text box goes when its 3.1 Instructions item shows the same text.
- **"1 prompt" under an agent** goes when its prompts are listed right there.
- **"Add a prompt to this agent"** becomes "Add a prompt" (this may already be done by LC-01).

## Part 2: titles

- **Untitled step (Decision 4).** Inside its own tile, an untitled prompt draws no title line, because the prompt text shows. Everywhere the text doesn't show, it is `Step 4 · "first words…"`, quoted, at text-2. Add `untitledName(step)` beside `promptTitleOf` in `graph.ts`, and use it in menus, tags, notifications, links and map tiles. `promptTitleOf` keeps producing the stored default title. Only what is drawn changes.
- **One-step session (Decision 5).** When a session holds one step and the step's title equals the session's title, the step draws no title line. This applies in the List and on the Map.

## Part 3: Show less and spacing

- **Show less (Decision 6).** While Expand all is on, steps draw no Show less. Turning Expand all off brings back each open step's own toggle.
- **Reflow (R6).** Removing a line removes its row. Delete any wrapper that would otherwise keep a fixed `min-height` with nothing in it. "Open code", "Open check" and "Open tool" sit at the right of their row whether or not anything is on the left.

## Part 4: compare and check

Film `c2-untitled`, `b1-step`, `b1b-steps`, `p1-map` and `m2-mv` into `design/audits/lc/lc-04/`. Tests:

- each removal disappears when its fact is provided and stays when it isn't (R2);
- an untitled prompt's tile has no title element, and its menu's accessible name uses `untitledName`;
- with Expand all on, no step contains a Show less button.
