# WD-10: Hide optional details

Read `design/prompts/wd-series/README.md` (Decisions 12 to 17) first. Watch `design/reference/step-windows/hide-optional/hide-optional.mp4` and look at its `stills/`: the button, the count, a filled section moving up, the Hidden row, one name bringing one back, Show all.

Pull request title: **WD-10 hide optional details**. Branch `wd-10-hide-optional`. Run after WD-09 has merged.

## Part 0

Plan file `design/audits/wd/wd-10-before.md`: for every builder window (the 15 kinds, adding and editing, and every progression's review), list its sections in order and mark each needed or optional, from the window's own save rules (`missingLabels`, each kind's `canSave`, the cleaners). Where a save rule and the reference disagree, the save rule wins; list it. List the easing and duration tokens the site has for motion, and whether any is within 50ms of 420ms and 550ms.

## Part 1: one list per window

Each window declares its sections once, in order, with `needed: true` on the ones it can't save without. One hook, `useOptionalSections(sections, values)` in `modalRecipes.tsx`, returns for each section whether it is filled (Decision 12: a value, Unknown, Not applicable, Not shared, read from a file, from the session or carried from a step), whether it is hidden, the order (Decision 14) and the count. Nothing else decides any of these.

## Part 2: what the builder sees

- Each optional section's head has Hide on the right, at meta size in `t.label`, as a real button, while the section is empty. It fades out when the section fills.
- "Hide n optional" (Decision 13): one button, as wide as its words, centred, directly under the last needed or filled section. Pressing it hides every empty optional section, top to bottom, 90ms apart.
- The Hidden row (Decision 15) at the foot of the body: "Hidden · n", then one button per hidden name in window order, then Show all on the right. A name brings that section back in its place; Show all brings all back, bottom to top, 70ms apart.
- Filling a section moves it above the button when focus leaves it or the window is reopened (Decision 14). Emptying it moves it back the same way.
- Progressions: in the review, each optional question's row has Hide; a hidden question is skipped when the progression is walked again, and the counter counts what is left.
- Readers never see Hide, the button or the Hidden row.

## Part 3: the motion (Decision 16)

Height and opacity for hiding and bringing back, a slide for moving, as the video draws them; the window's top fixed, the body's scroll position kept, the caret never moved. One component draws all three, so every window moves the same way. `prefers-reduced-motion`: no motion at all.

## Part 4: keyboard and screen readers

Hide, the button, each name and Show all are buttons with names that say what they do ("Hide Response", "Bring back Response"). Hiding moves focus to the next section's first control, or to the button; bringing one back moves focus to its first control. The page's live region says "Response hidden · 4 optional left to hide" and "Response back".

## Part 5: compare and check

Film the WD fixture's prompt, dataset, tool and session windows at 1440 and 390, both themes, at the moments in `stills/`, into `design/audits/wd/wd-10/`, each beside its still. Tests: the count for each state; a filled section is never hideable; a section moves on blur, not on input; the progression skips a hidden question; reduced motion has no transitions.

Ask under `Questions`: "Should what a builder hides be remembered for the next tile of the same kind (for example every new prompt opens without Response), stored on their profile? Today it lasts for the visit (Decision 17)."
