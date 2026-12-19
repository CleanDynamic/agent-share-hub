# TR-09: what is missing and where it came from

Branch `tr-09-missing-and-source`. Pull request title: **TR-09 Folded, cut by the source, secrets removed; producing step not recorded**.

Reference README Decisions 11 and 12. Picture `05-window-command.jpg`.

## Part 1: completeness

`payload.completeness` on command, text, code and file pieces, read by one function. The window shows three rows: Folded here (worked out from the view, with the exact count and Show all), Cut by the source (from `cut_by_source`), Secrets removed (counts by kind, never values). "Show all" never promises text that was not captured.

## Part 2: provenance

Imported values keep their source line ("From the session log, 4 Nov"). A builder's edit after import is recorded beside it ("Edited by the builder") and the original stays readable in More details. Quiet text, never a badge.

## Part 3: producing step not recorded

A piece an import could not place inside a step goes to the session with "Producing step not recorded"; the builder can move it into a step in review. No prompt or manual step is invented for it.

## Part 4: by hand

Wherever a builder pastes content (Text, a Command's output, Code), one tick: "I pasted only part of it". It sets `cut_by_source` with no count, shown as "Cut by the source · how much not known". A builder can add the count if they know it.

## Part 5: tests

A command whose output the source cut at 200 lines says so and Show all shows the 200; a file with two removed keys says "Secrets removed · 2"; an unplaced piece sits on the session and moves into a step without changing its id.
