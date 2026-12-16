# PV-03 the Map in the phone viewer

## Done

- **The Map item.** The last item is the build page's own Map (`ViewerMap.tsx`: `MomentMap`, or `ReaderMap` where the view has no sessions to place), given the same reader view the page builds (`BuildThreadView.mapView`, set from `stepsView` in `BuildPage`). `PostGroup` passes it to the viewer as `renderMap`. It is fitted to the screen's width less 24 (`mapSide`), from the top room, and its caption is the build's head line. It has the same pill row and comment box as a picture.
- **Touch.** `MapTouch`: two fingers zoom (1 to 4, about their centre); while zoomed one finger pans; at rest a vertical swipe moves the track. A second finger takes the first finger's swipe back from the track.
- **Tiles.** A tile press reads its step through `requestOpen`, so the step's sheet opens above the viewer; closing it returns to the viewer.
- **The end.** Past the Map the track gives and settles.
- **Walk.** `film-phone.spec.ts` now zooms the Map with two real touch points (CDP), zooms back, taps a tile, sees its window above the viewer, closes it and finds the viewer.

## Differences from the prompt

- **Where the step's sheet comes from.** The page's List owns the windows, so a tile asks it to open one (`requestOpen`). It answers when the List is mounted: on desktop-width pages always, on the phone page only while its Steps section shows. If it is not mounted, a tile press does nothing. A window of the viewer's own would need `FullPromptWindow`'s whole kit; not done.
- **The bar.** The Map keeps its own bar (Start, Expand all) above the frame, so the Map starts lower than the reference's picture, which shows the frame alone.
- **Back.** The sheet's own close returns to the viewer; there is no separate Back control.
- **Taller than the screen.** The Map is fitted by width and clipped by the screen, so its lower part is reached by zooming and panning, as the reference shows it cut at the bottom.
- **"Loaded with the build page's own read when the page does not hold it"** is PV-06's, as the prompt says; PV-03 uses the page's view only.

## Questions

- Should a tile press on a phone page with another section showing open the step anyway? It needs the viewer to hold its own window.

## Dead code seen

- None new.

## Checks run

- `npx vitest run`: 18 tests in 13 files fail, the same 13 files as on main; nothing else (14260 pass).
- New: `pv03.phoneMap.test.tsx` (2): the item holds the page's Map and head line, the recipe's side; the pinch takes the swipe from the track and pans.
- `npx tsc -p tsconfig.app.json --noEmit`: clean. `npx eslint` on changed files: 0 errors.
- Playwright `film-phone.spec.ts`: passes with the Map walk.

## Pictures

`design/audits/pv/films/phone/07-map.jpg` (beside `phone-6-map.jpg`), `09-map-zoomed.jpg`, `10-map-step-window.jpg`, `08-end.jpg` (beside `phone-7-end.jpg`).
