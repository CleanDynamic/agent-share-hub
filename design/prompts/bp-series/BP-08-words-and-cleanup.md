# BP-08 · Words, cleanup, audits and end-to-end tests

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After BP-01 to BP-07 have merged. Read the README and every BP pull request's report. Pull main. Branch `bp-08-words-and-cleanup`. Open one pull request titled `BP-08 words and cleanup`.

## Part 0: plan

The README's plan file, with every `Questions` and `Dead code seen` line from BP-00 to BP-07.

## Part 1: words

- CONNECTIVITY.md: section 8's Build page row says what the page now does (sessions folded, a step in full, What you need picking, the Map with Details, Copy, Download, Save, Share, Lineage when there is a family, no Like or Comment); section 3 gains Copy, Show all, Show less, Expand all and Collapse all from the README's vocabulary; "Copy for AI" goes everywhere it is written (code comments, prompts, the skill text in `design/`, tests).
- Every new string sits in a `*_COPY` object; check each against section 12 of CONNECTIVITY.md.

## Part 2: cleanup

Remove what the series left unused: `readPostFold` if any reader is left, `downloadPortable` if BP-02 removed its button, `stepsMarkdown` if nothing calls it, the engagement row's `variant="page"` branch if nothing draws it, any `SCRATCH` comment copied from the patch. Dead code the series did not create goes in the report.

## Part 3: the interactions hand-off

`design/audits/bp/interactions.md`: the table from inventory table 2 brought up to date (every place `EngagementRow` and the topic row are drawn, their actions, what each count reads), what the build page does without Like and Comment, and the questions an interactions series must answer: what a like is for, on what (builds, posts, replies, comments, pieces), who sees counts, how Activity and notifications use them, and how Save and Share relate. No code.

## Part 4: end-to-end

`e2e/build-page/build-page.spec.ts`, from the two walks in `design/reference/build-page/fixture/`: open the fixture's page; the title and post open and every session folded; fold and open the title and the post; open Session 3; Show all on Step 9; Expand all and Collapse all; pick Claude Code and see Sessions 3 and 8 lit; pick Step 9 and see Claude Code lit; Copy and compare with the expected words; Download and read the file's first heading; the Map, a click filling Details and a double click opening the window; the comments at the foot. Then the phone walk: the head, the folds, a harness picked. Run by the `desktop` project.

## Part 5: audits

`design/audits/bp/final.md`: every state of `design/reference/build-page/` beside the same state filmed now, at 1440 and 390 in both themes, with one line each saying it matches or how it differs and why. Close the series in the README's Order table.

## Part 6: check

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, the end-to-end spec.
