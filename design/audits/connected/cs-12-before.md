# CS-12 plan

## Assumptions (checked on disk before any code)

- "`src/lib/build/secretScan.ts`, pure ... If a scanner exists, extend it." Three scanners exist: `src/lib/secrets/scan.ts` (CS-07, comments and outputs), `looksLikeSecret` in `sourceTiles.ts` (run instructions), and the connector/Build File one in `buildfile.ts` (`scanForSecrets`, banner in `IntakeProposal`). I extended `secrets/scan.ts` (adds `nfp_`, a located and masked `locateSecrets`, PEM span, and a shorter minimum for `PASSWORD=` style lines) and added `src/lib/build/secretScan.ts` for the step-by-step part. The other two are left as they are.
- "`publishReadiness`, the composer's Post step". The Post step is `PublishControl` opening `PublishSheet`; the rebuild uses the same pair (`RebuildPage` draws the composer), so one change covers both.
- "Connector and Build File imports: found secrets are listed on the draft's Sessions row". The connector redacts on the server and `WaitingImports` says how many were removed; Build File imports list each finding in `IntakeProposal`'s `SecretsBanner` before anything is written. Nothing is posted by an import, so no change.
- "Comment outputs and post attachments". Comments already scan text and files (CS-07, `CommentWork`). OpenBuilds posts could attach a file and take words with no scan: added to `NewPostWindow`.
- The Post step has no separate `*_COPY`: the sheet's strings are module constants. The new strings are in `POSTING_COPY`.

## Plan

- Part 0: this file.
- Part 1: scanner -> verified by `secretScan.test.ts`, `secrets/scan.test.ts`.
- Part 2: Post step blocks, with a link to the step; post words and files -> verified by `PublishSheet.test.tsx`, `NewPostWindow.test.tsx`.
- Part 3: reuse line under the button row -> verified by `PublishSheet.test.tsx`.
- Part 4: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
