# SW-09 · Describe it: an optional description that fills a progression

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-08 has merged. Read the README (Decision 7). Pull main. Branch `sw-09-describe-it`. Open one pull request titled `SW-09 describe it`.

A builder who knows what they did can type it in a few sentences ("Claude Code in a git worktree, asked before risky edits, Sonnet on high, set up with our repo's CLAUDE.md and the GitHub MCP server") and have the progression filled from it. They then answer only what the description left out, and check everything on the review. Every answer stays the builder's to change.

**Behind a flag that is off.** This sends what the builder types to a language model. Build all of it; ship it switched off; Miles decides when to switch it on and which provider's key to set. Nothing in this prompt sets a secret, deploys a function or switches the flag on.

## Part 0: plan

The README's audit file and plan. Name:

- the flag mechanism the site already has, or say there is none; then use `VITE_DESCRIBE_IT`, off unless set to `on`;
- how `supabase/functions/generate-build-layers/model.ts` resolves a provider and key (`resolveModel`, `missingKeyMessage`), which this prompt reuses rather than writing a second;
- the secret scanner `supabase/functions/_shared/redact` (`redactSecrets`) and the client's `removeKeys` in `src/lib/build/decisionImport.ts`;
- where each progression's step keeps a note today, if anywhere.

## Part 1: the edge function

`supabase/functions/describe-step/`:

- Signed-in builders only, through the same auth check the other functions use. A per-builder limit of 20 calls an hour, refused with a plain line.
- Input: `{ kind: "session" | "tool" | "agent" | "team" | "manual" | "check", text }`, `text` at most 2,000 characters.
- `redactSecrets` runs on the text before anything else; the model never sees a key.
- Provider and key through a shared copy of `resolveModel` moved to `supabase/functions/_shared/model/`, reading its own optional names `DESCRIBE_STEP_PROVIDER` and `DESCRIBE_STEP_MODEL`, with `generate-build-layers` switched to import it. With no key it answers 503 with `missingKeyMessage`.
- The model is asked for JSON holding only the progression's keys. Its answer is parsed with the existing `extractJson`, then checked against the option keys the progression uses (`APPROVAL_MODES`, `TOOL_CONNECTIONS`, `RunsHow` and the rest). Any key or value not on those lists is dropped, never stored. Free text values are cut to the field's own maximum.
- It writes nothing. It returns `{ answers, unread }`, where `unread` lists the required questions it could not answer.
- A README beside it as the other functions have, saying what is sent, to whom, and what is kept.
- Tests with a fake model: a full description, a partial one, one with a key in it, one naming a model the harness does not have, a reply that is not JSON.

## Part 2: the Describe it screen

With the flag on, every progression from SW-06 to SW-08 gains an optional first screen when a step is added (never when one is edited):

- Eyebrow "Session 2 · Describe it", title "Describe it in your own words", one text box in the notepad layer, then one line in `t.label`: "What you type is sent to a language model to fill in the answers, and saved as this step's note. Leave out keys and passwords."
- Footer: "Answer the questions instead" (goes to question 1) on the left; "Fill in from this" the primary on the right. `removeKeys` runs on the text before it is sent, and `KEY_REMOVED_LINE` shows if it removed one.
- While waiting, the footer's primary shows the button's existing busy state. No new spinner.
- **What was found.** The next screen lists each answer found, as review rows with "From your description" after the value in `t.label`, then the required questions still to answer. Next goes through those questions only, then to the review.
- Errors (no key, the limit, a failure) show as one line under the text box and leave the questions open as normal.
- The description is saved as the step's note (the place Part 0 names). The secret scanner before Post (`secretScan.ts`, CS-12) scans that note as it scans the step's other text; Part 0 checks it does, and adds the note if not. Answers from the description are saved as ordinary answers once the builder presses Save; the "From your description" marker is not stored.

## Part 3: readers

Nothing about Describe it reaches the build page. The note shows where the step's note shows today, as the builder's words.

## Part 4: phone

The screen in the phone sheet at 390 wide in both themes, keyboard open, with the privacy line visible above the footer.

## Part 5: check

Function tests above. Client tests: a key typed into a saved description blocks Post; the flag off hides the screen everywhere; a found answer outside the option keys is never shown; an edit never shows Describe it. Dev page: the sandbox session progression with a fake function. Screenshots at 1440 and 390 in both themes into `design/audits/sw/sw-09/`. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, and the edge bundle test.

In the pull request description, under Questions: which provider Miles wants, and that the flag stays off until he says yes. Under Done: `generate-build-layers` now imports the shared `resolveModel`, so Miles redeploys it along with `describe-step`; its behaviour is unchanged and its tests show it.
