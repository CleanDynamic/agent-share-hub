# VW-06 before

The rebuild viewer. The prompt is `design/prompts/vw-series/VW-06-rebuild.md`; the measures are `REBUILD` in `viewerRecipe.ts`.

## Assumptions

| The prompt says | Found |
| --- | --- |
| `changeSet`, `matchNodes` and `serialiseChangeSet` decide what changed | All three are in `src/lib/build/rebuild.ts`. `changeSet` reads two whole records; `matchNodes` takes the builder's own pairs from the rebuild's `making` and says `sure: false` where a pair rests on place alone |
| `useRebuildDiff` | The composer's hook, on a draft as it is typed. It is not for a posted build. The viewer calls the same functions on the two posted records |
| Items are the changed steps | A change set also has steps added and taken out. They are changes to steps, so they are items too, in the rebuild's order; the other build's side says the step is not in it |
| Steps that only moved are one line in the list | `changeSet.places.moved`. A step that moved and was edited is still an item, and its line is the move, as `serialiseChangeSet` says it |
| Marked against each other | `markChanges` marks words. A change to a list, a setting or a link has no words to mark: the stage names it under the words ("Also changed: Approvals"). A code step that is not shared, on either side, never shows its lines |
| "3 of 22 steps changed" | Counted in numbered steps, not items: two changes in one step are one step |
| "Rebuilt from" and the rebuild count are drawn in `RebuildCredit`, `RebuildsPanel`, the comments and the feed cards | On the build page they are the byline (`BylineLinks`) and `RebuildsPanel`; `RebuildReplyCard` in the comments; `RebuildCount` and `RebuildPost` in the feed. VW-08 connects the ones off the build page |
| Suggestion viewer's two versions | `SuggestionVersions.tsx` holds the tabs and their sideways swipe. The tabs are moved to `pieceViewer/VersionTabs.tsx` and both viewers use them |
| Comment box "Comment on the rebuild" | `Comments` named its box only for a step. It takes a name for a build's box too |

## Plan

- Part 1: `src/lib/build/rebuildItems.ts` (items, list, count, the two versions), the shared tabs, the stage -> verified by: `rebuildItems.test.ts`, `vw06.rebuild.test.tsx`, the VW-02 tests unchanged.
- Part 2: the panel, its list and actions, the ways in on the build page -> verified by: `vw06.rebuild.test.tsx`, `film-five-viewers.spec.ts` (rebuild), `panels.spec.ts` (rebuild) at both sizes.
