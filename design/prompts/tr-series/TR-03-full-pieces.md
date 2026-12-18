# TR-03: pieces inside a step are full pieces

Branch `tr-03-full-pieces`. Pull request title: **TR-03 menu, comments and addresses for every piece inside a step**.

Reference README Decisions 3 and 5. Pictures `02-step-with-pieces.jpg`, `11-composer-moved-piece.jpg`.

## Part 1: the piece

Every piece inside a step has the seven-item menu (CONNECTIVITY.md section 4), its own comment and suggestion count where it sits ("1 comment"), its own address (`#node-<id>`), and opens its own window. Being inside a step makes nothing smaller.

## Part 2: deep links and search

- A link to a piece inside a step, a folded group or a collapsed session opens every ancestor and selects the piece (`src/lib/build/addresses.ts`, `readerAddresses`).
- Find in the build (`findInBuild.ts`, `search.ts`) searches folded text and command output; choosing a hit opens its group.

## Part 3: everywhere a piece is quoted

A quote or suggestion in a comment, a post attachment (`AttachedStep`), Library and Activity show the piece with its current number and its step ("4.2 · Code · Step 4"), and open the same window.

## Part 4: tests

Comment on 5.4, reload, open `#node-<id>` cold: the group opens and 5.4 is selected. Search for a word only in command output finds it. A Library item saved when a code piece was a numbered card opens the same piece.
