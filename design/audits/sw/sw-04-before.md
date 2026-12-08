# SW-04 plan

## Assumptions (checked at `f0d928d` on main, 8 December 2026)

- SW-02 and SW-03 have merged (`stepGroups.ts`, `pieceLabel`, `STEP_GROUP_COPY` are on main).
- The session runs on the environment's branch `claude/stoic-thompson-1blxvx`, not `sw-04-import-groups`.
- Readers (`supabase/functions/_shared/intake/readers/index.ts`): `lovableReader`, `claudeReader`, `transcriptReader`.

| Reader or writer | What it keeps of a message's files today | What lands |
| --- | --- | --- |
| `readers/claude.ts` | `attachments[].extracted_content` inlined in the turn's text under `[attachment: <name>]`; `files[]` named only, as `[files on this turn: a, b]` at the end of the text. The same for an assistant turn. Nothing structured | see the two client paths below |
| `readers/transcript.ts` | Adapter over `parsers/transcript.ts`; no attachments, no files. A fenced block is part of the typed text | unchanged |
| `readers/lovable.ts` | Adapter over `parsers/lovable.ts`. A trajectory's `patch[]` (files an assistant message changed) becomes a `code` node with `source_ref.index` of that message; fences become `code` nodes | `materialiseProposal` writes the nodes to the tray; `addSessionToBuild` drops them |
| `src/lib/build/intake.ts` `materialiseProposal` | Events and nodes as proposed, position null (tray). No File node for an attachment | unchanged (the old upload page) |
| `src/lib/build/addSession.ts` `addSessionToBuild` | One prompt tile per prompt event, `payload.text` verbatim, so the `[files on this turn: …]` marker stays in the prompt's text and no file is written | prompts only |
| `useComposePrompts.ts` `add` (one prompt picked) | `namedFilesOf` strips the marker; each name becomes a placeholder File (`attached: true`) used by the prompt, one request each | prompt, then placeholders, not in one go |
| `buildFileImport.ts`, `repo.ts` | A build file and a repository: no messages, so no group to place | unchanged |

- The review before an import lands: there is no review on the composer path. `addSessionToBuild` writes at once and `arrival.tsx` / `ImportingPieces.tsx` draw the sockets while it lands; the old upload page (`/compose/start`, `IntakeProposal.tsx`) reviews a proposal before `materialiseProposal`.
- An attachment (`attachments.ts`) is a top-level File node with `attached: true`, used by one prompt as a `file` input. A File node has no field for a file's whole text (`title`, `summary`, `url`, `media_id`, `preview` of 4 lines).
- A made file is a top-level File node with `payload.made_by` (`madeByOf`), noted "made in step n" in Sources.
- The Claude export carries a `file_uuid` on each `files[]` entry: that is the reference used to know the same file was sent again. `source-ref.ts` refs name a turn, not a file.
- Deno is not installed in this container: the Deno suites (`readers/*.test.ts`, `mcp/index.test.ts`) are written and not run here.

## Plan

- Part 1: `ProposedItem` on an event's payload (`items`, optional); the Claude reader fills it (sent with a human turn; made, on the human turn an assistant turn answered; loose when there is none); the Lovable parser adds each `patch[]` path as made on the prompt it answered; `src/lib/build/importGroups.ts` turns a prompt and its items into rows with ids made here, so a group is written in one batch with its prompt; `addSessionToBuild`, `fillMissingTiles` and the one-prompt add use it -> verified by: `importGroups.test.ts`, `addSession.test.ts`, `claude.test.ts` (Deno).
- Part 2: not on the composer path (no review there); left, see the report.
- Part 3: Sources notes "sent with step n"; a file sent again in the same session is used again, not written twice, so every count sees one file -> verified by: `sourcesModel.test.ts`, `importGroups.test.ts`.
- Part 4: the connector's begin and append descriptions, the extractor skill and the handover say a file goes with its message -> verified by: `mcp/index.test.ts` (Deno), `edgeBundles.test.ts`.
- Part 5 and the pictures of Part 6: left, see the report.
- Part 6: `src/test/intake.test.ts` gains a grouped export; `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
