# LG-01 before: the logo files and their keys

## Assumptions (each checked)

- LG-00 is in: `@lobehub/icons-static-svg` 1.107.0, which has every pack key `logos.csv` names (`muse-color`, `typesafeai` among them).
- `design/reference/logos/files/` holds 83 SVGs; none has the name of a file already in `src/assets/tool-logos/` (`bolt-color`,
  `canva-color`, `higgsfield`).
- `logos.csv`'s `logo` column names 178 keys; 61 are in `LOGO_KEYS` already, so **117 are new**: 83 file keys and 34 pack keys
  (24 `-color`, 10 one-colour).
- Ten files are `<name>-mono.svg`. `logos.csv` gives each the key without `-mono` (`googlesheets` uses `googlesheets-mono.svg`).
- `apple` is in the Lobe pack and in `files/`. `logos.csv` gives `apple.svg` from gilbarbara/logos, so the file in `files/` is used.
- `ModelMark` drew every key without `-color` as a mask. The 73 full-colour files in `files/` have no `-color` in their names.
- Vite takes `?no-inline` natively (`src/vite-env.d.ts` types it).

## Plan

- Part 1: copy the 83 files, check each, write `LICENCES.md` -> verified by: the viewBox and safety test, the licence test.
- Part 2: the 117 keys in `LOGO_KEYS`, grouped; `ModelMark` imports each with `?no-inline`; a `-mono` file draws as a mask, a
  full-colour file as an image -> verified by: `lg01.logos.test.tsx` (every key resolves to a file and draws; no file imported
  outside `ModelMark`; each `-mono` file is a mask), `npm run build` (inlined set unchanged, new files as their own assets).

## Part 1 result: the files

- 83 files copied, names kept. Every file has a `viewBox`.
- **Dropped: nothing.** No file has a script, a foreign object, an event attribute or an external reference. Four files use
  internal references only (`#id` gradients and `xlink:href="#a"`): `google-drive`, `librechat`, `llama-cpp-server`, `nextjs-icon`.
- `src/assets/tool-logos/LICENCES.md`: one line per file (86), with key, names and source from `logos.csv`. The three files
  already there have no source in `logos.csv` ("already in the repo"), and their line says so.

## Part 2 result: the keys

- `LOGO_KEYS` gains four groups, each with a comment: pack `-color` (24), pack one-colour (10), full-colour files (73),
  `-mono` files (10). No existing key changed.
- `ModelMark` imports each new file with `?no-inline`. `OWN_COLOUR` lists the 73 full-colour files so they draw as an image,
  unaltered; a `-mono` file and a pack file without `-color` draw as a mask over `currentColor`, as before.
- No caller changed: no row uses a new key until LG-02 and LG-03.

## Differences from the prompt

- **`-mono` keys.** The prompt and the reference README say a `-mono` file draws as a mask; `logos.csv` gives those ten rows a
  key without `-mono`. The keys follow `logos.csv` (`googlesheets`) and the files keep their names (`googlesheets-mono.svg`).
- **"Every other file draws as an image."** Read as every other *new file in `tool-logos/`*. Applied to the Lobe pack it would
  turn the one-colour pack files (`openai`, `cursor`, `grok` ...) from masks into black images, which the house rules forbid
  ("a one-colour file draws as a mask"). So pack files keep the `-color` rule.
- **Tests.** `bp05.need.test.tsx` had two lines LG-01 makes untrue: it looked for `<key>.svg` only (now also `<key>-mono.svg`),
  and it held `langchain-color` out of `LOGO_KEYS` (LG-01 adds it, for LangChain; Deep Agents still has no logo until LG-02).
- `continue` is a reserved word, so its import is named `continueLogo`.

## Questions

- **Dark logos on Dusk.** These full-colour files are black or near-black and draw as an image, unaltered, so on the dark theme
  they all but vanish. Measured on `#17171c` (share of the mark brighter than the background): `apple`, `flowise`, `gpt4all`,
  `hume-icon`, `linear-icon`, `localai`, `pipedream`, `resend-icon`, `rust`, `solidity`, `unity`, `unrealengine-icon` (0%),
  `nextjs-icon` (11%), `raspberry-pi` (17%). The safer reading kept the rule (never recoloured). Should these be `-mono` files
  instead, drawn over `currentColor`? See `pictures/lg01-dark.png`; LG-04's board is the place to decide.

## Checks run

- `npm test`: 991 files pass, 24 fail. The same 24 fail on main with the old pack (LG-00 ran them there); none touches a logo.
  The new `src/components/brand/lg01.logos.test.tsx` passes (10 tests), and so do `modelMark`, `madeWithMarks`, `registry`, `bp05.need`.
- `npx tsc -p tsconfig.app.json --noEmit`: clean.
- `npm run lint`: fails on main already (802 errors in other files); `eslint` on every file LG-01 changed is clean.
- `npm run build`: passes. Inlined SVGs: 12 data URIs before and after (unchanged). Emitted SVG assets: 53 before, 170 after;
  the 117 new keys each ship as their own file, none removed.

## Pictures

- `pictures/lg01-light.png` and `pictures/lg01-dark.png`: every key `ModelMark` draws (181 files), drawn by its rule.

## Follow-up: dark logos on Dusk (answer to the question)

Miles's answer: use the text colour on Dusk only, and remove Raspberry Pi.

- `DUSK_INK` in `ModelMark`: `apple`, `flowise`, `gpt4all`, `hume-icon`, `linear-icon`, `localai`, `pipedream`, `resend-icon`,
  `rust`, `solidity`, `unity`, `unrealengine-icon`. On Noon each draws as an image, unaltered; on Dusk the same file draws as a
  mask over `currentColor`. The room comes from `useRoom()`, which reads `<html data-theme>`, so a mark follows the switch.
- `nextjs-icon`: as a plain mask its N vanished (a solid disc). On Dusk it now draws as Next.js's own dark mark: a disc in
  `currentColor` with the N cut out (`mask-composite: subtract` of the file's light parts). On Noon it is the image, unaltered.
- Raspberry Pi: `raspberry-pi.svg`, its key, its import and its `LICENCES.md` line are removed. `logos.csv` marks the row
  `missing` with a note, and the reference README's counts (add 137, missing 39) and missing list say so.
- Tests: `lg01.logos.test.tsx` now also checks each of the twelve on both rooms, that a mark follows a room change, the Next.js
  cut-out, that other full-colour files stay images on Dusk, and that there is no `raspberry-pi` key (15 tests).
- Picture: `pictures/lg01-dusk-ink.png`, the real `ModelMark` rendered by Vite in Chromium on Noon and Dusk.
