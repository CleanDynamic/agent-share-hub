# CS-04 · Step and session windows on the build page

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-03 has merged. Read the README (Decision 3, house rule "Detail lives in the window") and `CONNECTIVITY.md` sections 4, 4b and 5. Look at `08-step-windows.png`, each window picture, and `split-window.png`, `stacked-window.png` and `phone-window.png`. Pull main. Branch `cs-04-step-windows`. Open one pull request titled `CS-04 step windows`.

What a builder adds through the composer's window, a reader reads in the same window on the build page. A tile carries counts; its window carries everything.

## Part 0: plan

The README's audit file and plan. List every optional field the composer's prompt window offers (`FullPromptWindow` in maker mode: Model settings with model, effort and instructions; What the app added with sent from, its name, web search, memory, project files, earlier messages and connectors; Variables; titled boxes), and what reader mode shows of each today (a one-line summary and a folded "Optional" with a count).

## Part 1: prompt window, every detail shown

In `FullPromptWindow` reader mode, each filled optional field becomes a section of the window's own recipe (the heading as "Response" is drawn, then rows of label in `t.label` and value in `t.text`), in this order after the Response:

1. **Model settings**: Model, Effort (`EFFORT_LABEL`), Instructions. Only the rows that hold a value.
2. **What the app added**: Sent from (`SENT_FROM_LABEL` and the name), It could see (web search, memory, project files, joined), Earlier messages, Connectors used.
3. **Variables**: each `{name}` in the data face with its description.

When these sections are drawn, the one-line summary under the prompt and the folded Optional section are not. An unfilled field draws nothing. Uses, Used by and "Before you send it" stay as they are. The prompt box keeps its focus on open, so its accent green ring shows, as in the composer.

A titled box (the Response, or Model settings' instructions) has an Expand button that opens the read-only `Notepad` (field name in green, title, text, count, Copy), as `page-notepad.png` shows.

## Part 2: credit and the step's conversation

- Under the step's place line ("Step 6 · 2 of 3 in Session 4 · Claude Code · 6 Oct"), the credit when the step has one, from the node's payload (CS-07 and CS-08 write it; read it if present): "Suggested by @kofi · used 2 Dec" or "From <build> by @<builder>". Until then, read `source_ref` for "From" credit.
- After the detail sections: the step's conversation, headed by its counts ("3 comments · 1 suggestion"), the comments on this step in time order (author, words), and "Comment on Step 4" at the head's right, which opens the build's comment box set to this step. A used suggestion shows here as "1 suggestion · Used" with the suggester's reason and the line it replaced (`step6-window.png`).
- The footer: Suggest an edit beside Close (CS-07 makes it work; until then it opens the comment box set to this step). The builder sees Edit instead, which opens the composer at this step.

## Part 3: every other kind

`PartWindow` for code, check, tool, agent, team, file, manual, decision, repo, dataset and result: show every field the builder filled in that kind's composer dialog (`AddCodeDialog`, `AddCheckDialog`, `AddToolDialog` and the rest name them), as sections of label and value, each kind's existing body kept (the code well with Copy code, the check's runs). Add the credit line under the facts, and Comment on this step and Suggest an edit beside Done.

The session window: Comment on this session and Rebuild from here beside Done, and the session's comment count with its facts.

## Part 4: at every width

The window holds every detail at every tier (README Decision 7). From 768 up it is the centred window, scrolling inside itself, the page held where it was. Under 768 it is `FullPromptWindow`'s phone sheet (Back and Next between the session's steps); the detail sections, the conversation and Suggest an edit are in the sheet's body and footer the same way, and a titled box opens the `Notepad` phone sheet. `PartWindow` follows the same rule.

## Part 5: check

Dev page states: `?shot=prompt&open=<prompt>` with every field filled, `?shot=part&open=node:<code>`, a check, a tool, a session. Each matches the matching picture in shape. Playwright: Tab through a window; Escape closes and returns focus to the tile. Screenshots at 1180, 900 and 390 wide. `npm test`, `npm run lint`, `npx tsc --noEmit`.
