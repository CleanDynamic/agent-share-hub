# CM-08: Compare replaces Line up steps

Branch `cm-08-compare`. Pull request title: **CM-08 compare a suggestion with its original**.

Decision 5. Match `07-proposed-compare.jpg`.

## Part 0

Plan file. Record:
- `LineUpSteps.tsx`: its table, a column per step number, dashed still-open slots;
- where Shared work mounts it;
- how a suggestion stores its target and snapshot (CS-07);
- `matchNodes` and `changeSet` in `src/lib/build/rebuild.ts`.

## Part 1: the window

"Compare with the original" (CM-06) and "Compare" (CM-07) open a window in the WD recipe:
- **Header:**
  - the eyebrow "Step n · <kind>";
  - the step's title;
  - the place line "Suggested edit in reply to <name>".
- **Choices:** Changes, Original, Suggested. Changes is first.
- **Changes:** a well with the removed text (`--label`, struck through) and the added text (`--text` on a faint accent fill), line by line, for each field that changed: prompt, model, harness, code.
- **"Compared against" fact rows:**
  - Original: "<step> as <name> posted it", with its time;
  - Suggested: "@<author>'s edit", with its time;
  - Changed: the fields.
- **Footer:**
  - "Original unchanged until <name> uses it" on the left;
  - "Use this in a draft" on the right, for the builder only, calling CS-08's Use this.

## Part 2: matching

- **The original is the suggestion's target,** read from its stored reference and snapshot. Never from a step number.
- **If the target has changed since,** show three choices (Original as it was, Suggested, Original now), as CS-08's Use this does.
- **If the target was deleted,** show the snapshot with "This step has since been removed".

## Part 3: Line up steps goes

Remove `LineUpSteps.tsx`, its tests and its mount. Comparing many builds waits (Decision 11).

## Checks

- **Unit tests:**
  - matching uses the stored target, never the position;
  - a changed target offers three choices;
  - a deleted target shows its snapshot.
- **Playwright:** take it beside `07-proposed-compare.jpg` at 1440 and 390.
