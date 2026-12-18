# TR-00: foundation

Branch `tr-00-foundation`. Pull request title: **TR-00 tile rule audit, fixture and walk**.

## Part 0: plan

Write `design/audits/tr/tr-00-before.md`. For each item, the file and line, and what it does today:

1. Where a step's group is worked out: `src/lib/build/stepGroups.ts` (`shownNumberOf`, `stepGroupsOf`), `src/lib/build/placement.ts` (`placementOf`), `src/lib/build/graph.ts` (`buildSteps`, `buildStepsBare`, `madeCodeSteps`, `madeByOf`, `attachmentOwners`). Which stored fields say a node came back from a step (`payload.made_by`, `parent_id`, attachments), and which kinds read each.
2. Why made code and made files are drawn as numbered cards of their own: in the fixture (`e2e/fixtures/map-visualiser/builds.ts` writes code outputs with no `made_by`), in imports (`src/lib/build/addSession.ts`, `src/lib/build/intake.ts`), and in the composer. Say whether real builds are affected or only the fixture.
3. Why a made file shows twice ("2.2 · Output" inside the prompt and the next File card).
4. Every place a step number or step count is shown or stored: the session head, `steps-meta`, Builds table and cards, profiles, classification (`src/lib/classify/derive.ts`), `src/lib/build/buildCounts.ts` and `buildCountsWrite.ts`, `BeforeYouSend.tsx`, comments (`src/pages/site/build/commentPieces.ts`), notifications, Library, post attachments.
5. Every stored link between pieces: inputs (`usesOf`), Before you send it, Check criteria, comment targets, suggestion targets, `source_ref`. Is each stored by node id, by number, or as text.
6. The node type registry: the rows, `src/lib/build/nodeTypes.ts`, and every switch over node kinds (`tileSections.ts`, `stepKind.ts`, `kindOfNode`, the composer's tile recipes, the map).
7. Where secrets are scanned for each kind (`src/lib/build/secretScan.ts`, `supabase/functions/_shared/redact`).

Then list every difference from the reference README and say which later prompt handles it.

## Part 1: the fixture under the rule

Change the map-visualiser fixture so its outputs say where they came from: every code and file a prompt made gets `made_by`. Add to the CLI build's Session 3 the pieces in the reference README's sample data (plan 4.1, revision 5.1, three commands, the Check's `tried_with`), and to the newsletter build's Session 7 the workflow file. Keep the old shapes readable in a second fixture, `legacy`, so TR-02 can prove old builds still read.

## Part 2: dev page states

Add the states to the dev pages the CS series uses: Session 3 of the CLI build and Step 7 of the newsletter build, on the build page and in the composer, at 1440 and 390.

## Part 3: the walk

`e2e/tile-rule/walk.spec.ts`, empty steps named for each later prompt, and a contact sheet helper that puts each frame beside its picture in `design/reference/tile-rule/pictures/`.

No change a reader sees.
