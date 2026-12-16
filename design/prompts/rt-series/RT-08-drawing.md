# RT-08: drawing the route

Branch `rt-08-drawing`. Pull request title: **RT-08 route on tiles, panel, session head and build page**.

Match:
- `06-proposed-step.jpg`;
- `09-proposed-build-page.jpg`;
- `10-proposed-phone.jpg`.

The measures are in the reference README.

## Part 0

Plan file. Record where each of these is drawn today, with the file and line:
- a step tile's title, in the composer and on the build page;
- the session head's harness name and its detail line;
- the details panel's `model` section;
- "What you need";
- `needIcon.tsx`'s logo-or-MCP choice.

## Part 1: the route line

- Under a step's title, in `StepTile` and on the build page's step:
  - draw `routeOf` as marks and names joined by "›";
  - put each tool's connection mark after its name;
  - end with the main model, then "+ <model> · n subagents" when there are any.
- Draw nothing when the route is only the session's harness and the model is the session's: the session head already says it.
- Each link and the "›" before it never break apart, so on a phone the line wraps between links.

## Part 2: the connection mark

- One component, `ConnectionMark`. It shows "MCP", "API", "CLI" or "Plugin" from the link's `connection`.
- `needIcon.tsx` draws the brand logo and the mark together. It no longer draws the MCP logo in place of the brand.

## Part 3: the session head

- After the harness name, draw the tools the session's steps used, as 14 logos, each with its mark.
- The detail line names every model used, with "for n subagents" where that applies. Model switches read "then <model> from Step n".

## Part 4: the details panel

- The `model` section becomes "Route" and moves directly under the head. Its rows are:
  - Harness (one per harness, outer first);
  - Through (one per tool, with its mark and where it ran);
  - Model;
  - Subagents.
- The head's line names the models as the session line does.

## Part 5: subagent cards

- A subagent draws as the nested card. Its eyebrow is the model's 14 mark and "Subagent · <model>". Then:
  - its title;
  - "Its own conversation: n messages.";
  - what it returned.
- Its menu is the piece menu.

## Part 6: What you need

Under its tools, each tool shows its connection and, for MCP, where it ran: "Higgsfield · MCP server · Remote". Custom servers show their link.

## Checks

- **Unit tests:**
  - the route line is hidden when it adds nothing;
  - the mark renders with the logo, never instead of it;
  - the panel's rows.
- **Playwright:** `e2e/routes/drawing.spec.ts` sets the example route and subagents on Step 6 of the `iht` fixture (as the reference does) and takes `06`, `09` and `10` beside the reference pictures, at desktop and phone sizes.
