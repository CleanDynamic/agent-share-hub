# CS-06 · Addresses for every piece

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-05 has merged. Read `CONNECTIVITY.md` section 4 ("Address") and inventory table 5. Pull main. Branch `cs-06-addresses`. Open one pull request titled `CS-06 addresses`.

Any link to a piece opens the build page with that piece selected and in view.

## Part 0: plan

The README's audit file and plan.

## Part 1: one parser

`src/lib/build/addresses.ts`: `pieceAddress(slug, piece)` and `parseAddress(hash)`, pure, for `#node-<id>` (exists), `#session-<key>`, `#part-<key>`, `#comment-<id>` and `#comments` (exists). Reuse the code that reads `#node-` today; do not add a second reader.

## Part 2: the build page reads them

On load and on `hashchange`: a step is selected and scrolled to (as today); a session or part is unfolded, its head scrolled to and focused; a comment is scrolled to in the comments and briefly marked with the selection ring. A part that is folded opens. In Map view, the same piece is selected on the map.

If the piece no longer exists, the page opens at the top with one line, "That step is no longer in this build", and, when the link carried a snapshot (a quote or a notification from CS-07 and CS-11), a button that opens the snapshot in a read-only window.

## Part 3: links point at pieces

Copy link (CS-05) writes these. Notifications, feed items, Library items and post attachments that point at a piece link to its address, never to the top of the page: list each place changed.

## Part 4: check

Unit tests for the parser. Playwright: open each kind of address, including a removed step. `npm test`, `npm run lint`, `npx tsc --noEmit`.
