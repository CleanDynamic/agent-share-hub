# PV-03: the Map in the phone viewer

Branch `pv-03-phone-map`. Pull request title: **PV-03 the Map in the phone viewer**.

## Part 0

Plan file. Record:
- how the phone build page draws its Map today;
- what the Map needs as props (the reader view, `onRead`, `onPick`, `phone`);
- how a step's phone sheet opens from it.

## Part 1: the Map item

The last item is the build's own Map component, given the same reader view the build page builds:
- fitted to the screen width less 24 and centred, as `pictures/phone-6-map.jpg` shows;
- its caption is the build head line ("8 sessions · 1 agent · 22 steps · 24 Nov–1 Dec");
- it has the same pill row and comment box as a picture.

The view is loaded with the build page's own read when the viewer opens from a page that does not already hold it (PV-06).

## Part 2: touch on the Map

- **Pinch and pan:** pinch zooms the Map, and while it is zoomed, one finger pans it.
- **The vertical swipe:** at rest, a vertical swipe on the Map moves the track as on a picture.
- **Tiles:** tapping a tile opens that step's phone sheet above the viewer. Back returns to the viewer.

## Checks

- **Playwright:** the walk zooms the Map, taps a tile, and returns.
- **Unit tests:** the Map item takes the same view the page builds.
- **The end:** swiping past the Map gives and settles, nothing follows.
