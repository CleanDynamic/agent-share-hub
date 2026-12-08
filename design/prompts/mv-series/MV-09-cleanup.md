# MV-09 · Cleanup, audits and end-to-end tests

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** Last. After MV-08 has merged. Read every report in this series' pull requests (`Dead code seen`, `Questions`). Pull main. Branch `mv-09-cleanup`. Open one pull request titled `MV-09 cleanup`.

## Part 0: plan

The README's audit file and plan, with every `Dead code seen` entry from MV-00 to MV-08.

## Part 1: dead code

Remove what the series left unused: `ReaderMap` and its helpers if MV-06 left nothing on it, the old Uses chip styles, the Thicker lines copy and `map_lines` readers, any map code inventory table 1 named that nothing imports now. Only what nothing imports; list the rest.

## Part 2: audits

- Contrast: every file colour on its tile in both themes (MV-03's test passes); `t.text2` notes on tabs; the same-time line on each background preset.
- Keyboard: every tab opens on focus; the editor's bars, menus and inline fields are reachable and close with Escape; focus returns to the box.
- Words: no "moment", "arrow", "lane" or "node" on screen; harnesses never called apps; no em dashes in `MOMENT_MAP_COPY` or `MOMENT_EDITOR_COPY`.
- Phone: the Map at 390 is the desktop layout scaled; pinch zoom works on a real phone or the closest emulation.

## Part 3: end-to-end

Playwright, against the fixtures:

1. Build page, Map: four fixtures, whole Map screenshots at 1440 and 390.
2. Tabs: hover a tab, it opens to its step; click a List tab, the step it names is selected.
3. Composer: move a step later and earlier, a refused move, change a box's fill and picture, change the background; reload and see them; Undo.
4. Post the draft; the build page shows the same Map.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, the Playwright suite.
