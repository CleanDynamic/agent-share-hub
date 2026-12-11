# BP-07 · The Map with Details beside it

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After BP-06 has merged. Read the README (Decision 13) and `design/audits/bp/inventory.md` table 5. Look at `design/reference/build-page/features/desk-07-map-click-details.jpg` and `desk-08-map-double-click-opens.jpg`. Pull main. Branch `bp-07-map-and-details`. Open one pull request titled `BP-07 map and details`.

## Part 0: plan

The README's plan file.

## Part 1: a click picks, a double click opens

- `MapCanvas` gains one optional prop for reader mode, `onPickTile`. With it, a click or Enter on a tile picks it and a double click opens it (`onOpenTile`); without it, reader mode does what it does today. The editing canvas never changes.
- `ReaderMap` passes `onPickTile` at 1024 and up, where Details is drawn; under 1024 it does not, so a click opens the window as CS Decision 7 says.
- The picked step shows on the Map with the Map's selection ring (`selected`), beside whatever an address selected.
- A step picked on the Map is opened in the List with BP-06's `revealStep(id)`: its part and session open if they are folded, and it is scrolled to and lit when the List shows. Never a second way of opening.
- The hint under the Map head reads "Click a tile for its details, double-click to read it" at 1024 and up, from the copy object.

## Part 2: Details beside the Map

- While the Map shows at 1024 and up, the side column holds Details alone and is named Details; What you need comes back with the List.
- The side column stays in view as the page scrolls past the Map (sticky, under the site header, from `chromeSize.ts`).
- Details' Open Step n opens the step's window, as on the List.
- BP-06's lit steps light on the Map too, through `data-tile-id`.

## Part 3: check

Tests: a click on a Map tile fills Details and does not open the window; a double click opens it; Enter picks; under 1024 a click opens; the side column is Details alone with the Map and What you need with the List; the side column stays in view while scrolling the Map; lit steps on the Map. Film the two states at 1440 and 1180 in both themes, and the Map at 900 and 390 to show it unchanged, into `design/audits/bp/bp-07/`, each beside its picture. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
