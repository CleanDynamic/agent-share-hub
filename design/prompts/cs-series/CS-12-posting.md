# CS-12 · Posting: secrets blocked, reuse stated

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-11 has merged. Read `CONNECTIVITY.md` sections 4 ("Posting a build means others may reuse it") and 10. Look at the Post step in `05-use-this-and-rebuild.png`. Pull main. Branch `cs-12-posting`. Open one pull request titled `CS-12 posting`.

## Part 0: plan

The README's audit file and plan. Read `publishReadiness`, the composer's Post step, the connector import path (`supabase/functions/mcp/`, the Build File import on `/import`), and any secret checks that already exist (search for "token", "secret", "key" detection).

## Part 1: one scanner

`src/lib/build/secretScan.ts`, pure: finds likely keys, tokens and passwords in text (provider prefixes such as `sk-`, `ghp_`, `xoxb-`, `nfp_`, `AKIA`, JWT shapes, `PASSWORD=` and `*_TOKEN=` assignments, PEM blocks), returning each with the step it is in and a masked preview ("nfp_…4f2a"). If a scanner exists, extend it instead. Tests with true and false cases.

## Part 2: where it runs

- The composer's Post step and the rebuild's Post step scan every text a step holds, its note and every optional detail included, not only its prompt. A found secret blocks Post with "Step 6 contains something that looks like a key: NETLIFY_AUTH_TOKEN=nfp_…4f2a. Remove it before posting." and a link to the step.
- Connector and Build File imports: found secrets are listed on the draft's Sessions row before anything is posted.
- Comment outputs and post attachments (CS-07, CS-10): a text or file with a secret can't be posted.

## Part 3: reuse stated

The Post step says, in one line under the button row: "Anyone can copy, quote, suggest edits to and rebuild this, with credit." Keep it in the Post step's `*_COPY`.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc --noEmit`. Playwright: a draft with a token can't be posted until it is removed.
