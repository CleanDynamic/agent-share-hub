# TR-04: links by id and version

Branch `tr-04-links-by-id`. Pull request title: **TR-04 inputs, Used in and Before you send it by piece**.

Reference README Decision 5. Pictures `02-step-with-pieces.jpg`, `09-panel-workflow.jpg`, `10-composer-added-step.jpg`.

## Part 0: plan

TR-00 item 5: each link and how it is stored. Anything stored as a number or as text gets a migration here that adds the node id beside it (and the version where `codeVersions.ts` knows one); the old field stays and is read when the new one is empty.

## Part 1: inputs

A step's inputs are drawn as "2 inputs" with one reference per piece: an arrow, the name and the number of the piece it points at ("config-by-command.md 2.1"). Never a new number. An input points at the version of a piece the step used; when the piece changed later, the window says "A later version is 5.2".

## Part 1b: picking an input by hand

The input picker in a step's window and in the composer reaches every session of the build, grouped by session, newest last, with a search box ("Find a piece or branch"). When a piece has more than one version (`codeVersions.ts`), the picker offers the version, defaulting to the newest before this step. A session's branch (from its facts) is offered as an input too, for the join steps in the LP series.

## Part 2: Used in

A piece's footer names the steps that use it ("Used in 5 and 7"), worked out from inputs.

## Part 3: Before you send it

`BeforeYouSend.tsx` lists one row per piece a reader must bring: the verb (Paste, Attach or Connect, chosen by kind), the name, "Before Step n", and the piece number. Each row links to the piece.

## Part 4: the map

Lines join a piece to the steps that use it. A piece sits inside its step's box.

## Part 5: tests

In the composer, add a step before Step 5: every input, Used in, Before you send it row and map line renumbers; nothing points at the wrong piece; a comment on 5.4 is on 6.4. Migration only if Part 0 found numbers or text.
