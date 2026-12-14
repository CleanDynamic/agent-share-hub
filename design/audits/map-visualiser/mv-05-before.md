# MV-05 before

Checked against `main` at `bccb668` (MV-04 merged, #606).

## Assumptions

| Premise | Found |
| --- | --- |
| MV-04 has merged | True: `MomentMap.tsx` draws the same-time lines (`sameTimeLines`, one SVG) and `MapBar` above the frame. |
| `DESK_WIDTH`, `fit` and `zoomOf` in the source | In `source/MomentMap.tsx.txt`: `DESK_WIDTH = 1120`; `fit = min(1, (scroller.clientWidth − 24) / 1120)`, re-measured by a `ResizeObserver`; `zoomOf = fit` on a phone. The source's layout reads `phone = false` throughout, so placement never branches. |
| No phone branch in placement, lanes, boxes, tiles, tabs or lines | True on main already: since MV-02 the only use of `phone` is `MapBar` (the hint and key row hidden). The layout does not read it. |
| The measure divides by the zoom | True: MV-04 wrote `const zoom = 1` and divides the measured rects by it. MV-05 sets it to the fit. |
| The frame's measures | In `momentMapRecipes.ts` (`framePad`, `frameMaxHeight`). The desk width and the phone's frame padding join them there (`deskWidth`, `phonePad`), not as constants in the component. |
| The phone's bar is Start and Expand all only | True on main: on a phone `MapBar` draws the buttons alone, without the hint and the key. While playing it keeps Back, the row, Next and Show all (the source does the same, without the shared row's names, which main already shows; the source hides them on a phone, so that is followed). |
| `touch-action` | Nothing in `MomentMap`, `EdgeTabs`, `StepTile` or `canvasRecipes` sets it. |
| `index.html`'s viewport meta allows pinch zoom | True: `width=device-width, initial-scale=1.0, viewport-fit=cover`, with no `maximum-scale` or `user-scalable=no`. |
| The phone | `useIsPhone()` (under 768) on the dev page, passed as `phone`. |
| Branch `mv-05-phone` | This session must work on `claude/inspiring-planck-ghl51v`; the work goes there. |

## Plan

- Part 1: on a phone, the inner grid is laid out at `deskWidth` (1120) and scaled with CSS `zoom` to `(frame width − padding) / 1120`, re-measured by a `ResizeObserver`; the frame doesn't cap its height or scroll inside itself; the same-time measure divides by the fit; the bar hides the shared row's names -> verified by: `MomentMap.test.tsx`.
- Part 2: tests at 390 wide (laid-out width 1120, zoom the fit, same-time lines drawn, same stages and lanes as at 1440) -> verified by: `MomentMap.test.tsx`; Playwright `e2e/map-visualiser/mv-05.spec.ts` (each box's place at 390, divided by the fit, matches its place at 1440).
- Part 3: `npm test`, `npm run lint`, `npx tsc --noEmit`; screenshots of the newsletter fixture at 390 and 1440 into `design/audits/map-visualiser/mv-05/`.
