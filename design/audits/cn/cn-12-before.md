# CN-12 before: the places that used to end

Pictures: `cn-12/`, one page of the dev kit per place (`dead-ends?place=…`), before and after, at four widths in both themes.

## What is there

| Place | Host | Today |
|---|---|---|
| Removed piece | `AddressGone.tsx`, above the build's head | one line: "That step is no longer in this build" |
| Not found | `NotFoundView.tsx` | Go to Home, Browse builds, OpenBuilds |
| After posting | the composer's status strip (`SandboxView.tsx`) | "Posted. It is in the Gallery now. See it" |
| After Copy | the tile's foot (`TileFooter`) and the step window's Copy | an announcement |
| Watched builds by email | Notification settings (`NotificationsView.tsx`) | no email of any kind is sent |
| A run sent back | the connector's `create_draft`, and the draft's row | a draft with no link to the build it came from |
| Empty comments | `Comments.tsx` | "No comments yet" twice, and the box |
| Sign-in from an action | `/login?redirect=` | back to the page, with the press lost; Follow lost the address's filter |
| A used suggestion | a Notifications row | "used your suggestion", then nothing |
| Variables | `TileFooter`'s facts | "1 variable" |
| Compare | `CompareView.tsx`'s step cells | names only |

## F0

| Addition | Choice | Host |
|---|---|---|
| Removed piece | 2, a line under the line there; the step itself is `PieceView`, on request | its panel |
| Not found | 4, `SearchField` | the page's column |
| After posting | 2, the same strip | the strip |
| After Copy | 2, the foot's link slot, or beside Copy | the foot, the window's head |
| Weekly email | 4, a settings row | a group of one, drawn only when the email can be sent |
| A run sent back | 2, the draft row's "For @maya's post" line | the draft's row |
| Empty comments | 2, one line; the second "No comments yet" goes | between the heading and the box |
| Sign-in | 1, nothing drawn | none |
| A used suggestion | 4, a Notifications row | the list |
| Variables | 1, in place of "1 variable" | the foot's facts |
| Compare | 4, the 32 default buttons | the step's cell |

## Assumptions

- **Nothing a builder removed is kept.** A step may have been taken out because it held a secret. So the snapshot shown is a copy another posted build still holds, and `removed_steps` stores two ids and no words. No copy anywhere, no snapshot.
- **"The nearest now"** is the step before it at its level, else the one after, followed through later removals.
- **Filled in** is read only where the words round the variable are unchanged. Three values at most, each 24 characters at most.
- **Who was told** is the builder it was rebuilt from. Followers are not named: how many asked for the bell is private.
- **Compare's Use this** is offered on the other build's step when the reader made the build beside it and the kinds match. It opens CS-08's panel. The credit is "From <build> by @<builder>".
- **The weekly email has no sender.** The repository sends no email. The switch, the words, the digest and the function are written, and all are off.
- **A run sent back** is the builder's own AI, through `create_draft` with `rebuild_of`. No new tool, and it still never publishes.

## Plan

- Part 1a: sign-in finishes the action -> verified by: `finishAction.test.ts`, the OpenBuilds feed's tests.
- Part 1b: Compare and Not found -> verified by: `stepUse.test.ts`, `ComparePage.test.tsx`, `notfound.test.tsx`.
- Part 1c: the notification, the connector, the email and the migration -> verified by: `cn12Migration.test.ts`, `compose.test.ts`, `core.test.ts`, and the SQL run on a scratch PostgreSQL.
- Part 1d: the removed step, posted, Copy, no comments, variables -> verified by: `goneStep.test.ts`, `AddressGone.test.tsx`, `PostedLine.test.tsx`, `justCopied.test.tsx`, `filledIn.test.ts`, `Comments.test.tsx`.
- Part 2: films -> verified by: `cn-12/`.

## Fit

Heights are of the place's own block, in px.

| Addition | F0 | Host | Spacing token | Type step | 1440 before / after | 390 before / after | F0 to F8 |
|---|---|---|---|---|---|---|---|
| Removed step | 2 | `AddressGone` | xs | body, text-2 | 78 / 104 | 62 / 128 | holds |
| Not found search | 4 | the column | the column's own | body | 412 / 468 | 280 / 336 | holds |
| Posted | 2 | the strip | its own 4 | meta | 84 / 84 | 68 / 68 | holds |
| Share what you got | 2 | tile foot | 12 | meta, text-2 | 1021 / 1021 | 1062 / 1097 | holds; on a phone it takes a line for its minute |
| Filled in by rebuilds | 1 | tile foot's facts | none | meta | in the row above | in the row above | holds |
| Elsewhere, with no comments | 2 | the section | the section's own | meta, text-2 | 162 / 162 | 154 / 154 | holds: the repeated line left |
| Compare's buttons | 4 | step cell | the cell's own | 13 | 770 / 770 | 818 / 826 | holds; at 900 they wrap under the name, 770 / 846 |
| Edited step row | 4 | Notifications list | the row's own | the row's | 476 / 476 | 190 / 292, one more row | holds |
| Weekly email | 4 | settings group | the group's own | the row's | 922 / 1038 | 932 / 1083 | holds; not drawn today |
| Rebuild of, on a draft | 2 | the draft's row | none | meta, label | one 16px line | one 16px line | holds |

What `fit.cjs` flags, and why it stands: `gap` at 390 is the dev page's frame, before and after alike; `moved` on `variables` is the foot's facts giving room to "Share what you got", and the rebuild count moving along after the longer fact.
