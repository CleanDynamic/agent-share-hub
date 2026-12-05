# SW-00 plan

## Assumptions (checked at `0071be4` on main, 5 December 2026)

- CS-16 has merged: `0071be4` is the merge of the last CS-16 follow-ups (PR #567), so every CS prompt the series relies on is on main.
- The series README, the CS README and `CONNECTIVITY.md` are on main (`design/prompts/sw-series/`, `design/prompts/cs-series/`).
- `connectedBuild()` is in `src/dev/fixtures/connected.ts` and returns `{ tree, steps, groups, making, post }` from `buildSteps` and `sessionGroups(…, sessionsMetaOf, sessionOrderOf, storedWorkstreamsOf)`. `groupedBuild()` follows it.
- The connected dev page is `src/pages/dev/ConnectedDemo.tsx`, registered as `connected` in `KitPages.tsx` (unframed), at `/dev/kit/pages/connected`.
- Five of its shots (`home`, `library`, `pieces`, `use-this`, `post&view=openbuilds`) draw data of their own (a café build, a long part), not the bakery, so `&build=grouped` cannot swap their build; the `everywhere` shot draws the grouped build in those places instead.
- `NestButtons` reads `NEST_LIST_COPY.sendWithAbove`, which CS-15 renamed to "Attach to the step above" (and "Attached to step 1" on a nested tile). The README's "Send with the step above" is the older label.
- No kind other than File can be an attachment (`attachmentOwners`, `graph.ts:1242`), but any step kind except into an agent, team, file or result can be nested (`nestRefusal`, `graph.ts:2727`). The fixture uses both, as the code does.
- No session approvals are stored anywhere: approvals exist only on an agent (`approval_mode`, `agentFields.ts:81`).
- `npx tsc -p tsconfig.app.json --noEmit` reports no errors on main (CS-00 recorded 30 in the map modules; they are gone).
- The project pins a Playwright whose browser is not installed here; pictures use the preinstalled Chromium at `/opt/pw-browsers/chromium`. The dev server must listen on `127.0.0.1` (IPv6 `::` is refused in this container).
- The session runs on branch `claude/blissful-bohr-pyuyh8` (the environment's branch), not `sw-00-foundation`.

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 1: `design/audits/sw/inventory.md`, seven tables, every answer with file and line -> verified by: each row's file and name found with `grep` on disk.
- Part 2: `src/dev/fixtures/grouped.ts` (`groupedBuild()`) -> verified by: `src/dev/fixtures/groupedBuild.test.ts` (builds without throwing, the shapes of what was sent with each step, every use, maker, setup, post reference and comment resolves).
- Part 3: `&build=grouped` on the connected dev page, and `?shot=groups`, `?shot=everywhere`, `?shot=windows&window=<key>` in `src/pages/dev/ConnectedGrouped.tsx` -> verified by: every shot and every window key loaded in Chromium with no page error.
- Part 4: pictures in `design/audits/sw/sw-00/` from `design/audits/sw/sw-00-shots.cjs`; `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
