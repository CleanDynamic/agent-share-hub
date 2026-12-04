# CS-16 Part 2: audits

The checks behind this file are repeatable:

- `e2e/audit/cs-16-audit.spec.ts`: the places, their pictures and counts, and the keyboard.
- `src/pages/site/compose/BuildList.keyText.test.tsx`: which kinds draw the notepad layer.
- `src/lib/theme/notepadContrast.test.ts`: the contrast numbers.
- `src/test/wordsOut.test.ts`: the words, in copy.
- `design/audits/connected/scan-bundle.py`: the words, in the built bundle.

Pictures are in `design/audits/connected/cs-16/<place>-<theme>-<width>.png`, and the counts are in `cs-16/places.json`.

## 1. Every place draws the composer's tile with the notepad layer

The notepad layer is `KeyText` and `KEY_TEXT_LAYER` in `tileRecipes.tsx`: `t.notepad`, inset `t.notepadEdge`, `r.card`, indented by `TILE_INDENT`.

Before this part only a prompt's text was on the layer. Part 2 puts the key text of four more kinds on it:

- system prompt: the prompt
- manual step: the instructions
- check: the criteria
- agent: the instructions line

Code has no layer, because it draws its own well. A prompt's Response stays off the layer, as CS-03 decided.

| Place (inventory table 1) | Dev page shot | Tiles | Layers | Pictures |
|---|---|---|---|---|
| Composer, List | `shot=list` | 7 | 5 | `composer-list-{noon,dusk}-1440.png` |
| Build page, List | `shot=page&fluid=1` | 7 | 5 | `build-page-*-1440.png` |
| Build page, Map | `shot=page&fluid=1&view=map` | 18 | 14 | `build-page-map-*-1440.png` |
| Build page, phone | `shot=page&fluid=1` at 390 | 7 | 5 | `build-page-phone-*-390.png` |
| Comments, quoted step | `shot=comments` | 9 | 9 | `comments-*-1440.png` |
| OpenBuilds post | `shot=post&view=openbuilds` | 1 | 2 | `openbuilds-post-*-1440.png` |
| Post attachment, part | `shot=pieces&place=post` | 12 | 12 | `post-attachment-part-*-1440.png` |
| Comment quote, part | `shot=pieces&place=comment` | 12 | 12 | `comment-quote-part-*-1440.png` |
| Library, steps | `shot=pieces&place=library-steps` | 2 | 2 | `library-steps-*-1440.png` |
| Post, steps | `shot=pieces&place=post-steps` | 2 | 2 | `post-steps-*-1440.png` |
| Home | `shot=home` | 0 | 0 | `home-*-1440.png` |
| Library | `shot=library` | 6 | 6 | `library-*-1440.png` |
| Use this | `shot=use-this` | 0 | 3 | `use-this-*-1440.png` |

How to read the table:

- Where Tiles is more than Layers, the extra tiles are code steps, which draw their own well.
- Home draws no steps: its feed cards are builds, not steps.
- Use this draws the key text in its own rows, without a `step-card`.
- The OpenBuilds post's second layer is the post body's quoted step.
- No place threw a page error, in either theme.

## 2. Every link to a piece goes through `pieceAddress`

A grep for hand-built piece hashes (`#step-`, `#session-`, `#comments`, `#rebuild`) finds none outside dev files and `addresses.ts`.

Part 2 moved these onto `pieceAddress` and `pieceHash`:

| File | Link |
|---|---|
| `components/social/EngagementRow.tsx` | the comment count goes to `pieceAddress(slug, { kind: "comments" })` |
| `pages/site/home/homeModel.ts` | a feed item's comments link |
| `pages/site/library/LibraryPage.tsx` | the rebuild link (`pieceHash`) and the comment link (`pieceAddress`) |
| `pages/site/build/BuildPage.tsx` | `onRebuild` and the menu's Rebuild (`pieceHash`) |
| `pages/site/openbuilds/PostPieceActions.tsx` | Rebuild (`pieceHash`) |

## 3. Contrast

The numbers come from `notepadContrast.test.ts`, which reads the theme tokens. The floor is 4.5:1 for text.

| | Noon | Dusk |
|---|---|---|
| `t.text` on `t.notepad` | 16.75 | 14.05 |
| `t.text2` on `t.notepad` | 6.87 | 6.86 |
| `t.text` and `t.text2` on the tile | 4.5 or more | 4.5 or more |
| Tile on the page (surface 1) | 1.12 | 1.10 |
| Notepad edge on the tile | 1.39 | 1.46 |
| Notepad edge on the notepad | 1.37 | 1.42 |

All the text passes. The tile and the notepad are told apart by their edges and indent, not by fill: the fills are 1.1 to 1.5:1, which is under the 3:1 a control's boundary would need. They are not controls, so this is recorded rather than failed. The test pins these values, so a change shows up.

## 4. Keyboard

Each check is run by `cs-16-audit.spec.ts`, desktop Chromium.

| What | Opens with | Closes with | Focus goes back |
|---|---|---|---|
| A tile's options menu | Enter | Escape | to the options button |
| A step's window, 768 to 1023 (900) | Enter on the tile | Escape | to the tile |
| A step's window, 1024 and up (1440) | Enter on the tile | Escape | to the tile |
| A titled box ("What it built") in the notepad | Enter on the row | Escape | to the row (**fixed in this part**) |
| The post group | Enter folds, Space unfolds | | stays on the head |
| A session | Enter on Collapse | Enter on Expand | stays on the toggle |
| A part ("Collapse Part 2") | Enter | Enter | stays on the toggle |

The fix: `BuildSteps.tsx` didn't record what opened a titled box's notepad, so focus fell to the body when it closed. It now keeps the opener in `boxOpener` and passes it as the Notepad's `returnFocusTo`.

Not checked, because the build page offers no row for it: a session's window. It opens only from a link or an address (listed under findings).

## 5. Words

**Copy:** `src/test/wordsOut.test.ts` passes (3 tests).

**Bundle:** `scan-bundle.py` over `dist/assets` after `npm run build` found five strings. Three are fixed in this part and one is in legal text; the old pages it found are listed below.

| String | Where | What happened |
|---|---|---|
| "Publish {title}" | `components/compose/PublishSheet.tsx` | fixed: "Post {title}" |
| "Publish" | `compose/phone/PhoneEditor.tsx`, the preview's primary | fixed: `PHONE_EDITOR_COPY.post`, "Post" |
| "Published. It is in the Gallery now." | `compose/ComposeView.tsx` | fixed: `COMPOSE_VIEW_COPY.posted`, "Posted. It is in the Gallery now.", as SandboxView words it |
| "Publish" | `article/ArticleEditor.tsx`, `canvas/CanvasToolbar.tsx` | listed: old editors outside the CS pages |
| "Publish as a reusable template for the Architect track." | `remix/RemixSettingsRow.tsx` | listed: old remix settings |
| "Writing build explanations, when a maker asks" | `content/legal/privacy.ts` | listed: legal text, which the scanners skip on purpose |

On-screen "Publish" text that the bundle scan's filter passes over but a read of the source finds:

- `pages/PostPreview.tsx`: "Publish '{title}'?"
- the CA-25 checklist comments in SandboxView and publishChecklist

Both are listed. The second are comments, not text.

## 6. Findings for the report

1. Rebuild from a session copies every step of the build, not only the steps from that session on.
2. A step attached to a freshly made OpenBuilds post reads "No longer in the build" on the post page.
3. A code step attached to a post shows an empty well, because the reader selects only `payload->>text`.
4. A suggestion tile in the comment box offers "Remove the output".
5. On the build page a session's window opens only from a link or an address.
6. Tile labels read "Prompt 1" while the window says "Step 1".
7. The Map draws dark tiles in Noon (see `build-page-map-noon-1440.png`).
8. Many CS e2e specs still look for "Publish" (for example `rebuilds.spec.ts`), and need "Post" after CS-15.
