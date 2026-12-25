# RP-01 plan

Written against the branch after RP-00. RP-01 changes one thing a reader sees now: the Rebuild icon. Everything else waits for `repostsLive()`.

## Assumptions

1. **One check.** A component is given an optional `repost` and passes it through `useLiveRepost`. No page passes one until RP-03, and none is drawn until the tables answer, so no page changes before both.
2. **The active arrows take a saved item's colour**, as the prompt says: `t.text` on the phone's icons and `t.action` on the desktop's. The prototype used the brand accent. The arrows are never filled.
3. **Repost is the two arrows alone.** The phone's old Rebuild also had two bars between them. The pictures show the arrows without.
4. **Copy uses the phone set's drawing at both sizes.** The desktop set has no copy glyph, and one new drawing for one place isn't in the prompt.
5. **"Its rebuilds" is `/b2/<slug>/lineage`**, where the build page's own "3 rebuilds" goes. The rebuilds panel on the build page has an id but the page doesn't scroll to it from an address.
6. **The build line keeps its 12 gap** where the prompt writes a dot. Picture 01 has the gap, and so do the line's other facts.
7. **A build's card has no `...` from 768 today.** Decision 4 puts Rebuild in that menu, so it gets one when reposts are live: Rebuild, Open build, the builder, Copy link. It is the phone sheet's list.
8. **"Builds cards".** The Builds page's table, maps and classification cards have no action row and no menu, so nothing on them changes. `GalleryCard`'s row is given `engagement` by no page.
9. **`BranchIcon.tsx`**, the 11px mark on `GalleryCard`'s plaque, is a branch of its own drawing already and stays.
10. **A step's and a session's row are drawn by nobody yet.** `TopicEngagementRow` takes `copy` in place of likes for them; RP-04 and RP-05 give it one.

## Plan

| Part | What changes | Verified by |
|---|---|---|
| 1 | `repost` in both icon sets, `rebuild` redrawn as the branch in both | `glyphs.test.tsx`, `mobileIcons.test.tsx`, `?shot=icons` at 14, 16, 18, 20 and 22 |
| 2 | `src/lib/reposts/live.ts` and `copy.ts` | `live.test.tsx` |
| 3 | `EngagementRow` and `TopicEngagementRow` take `repost` | `rp01.rows.test.tsx`: live and not live, names read aloud, the place Rebuild had |
| 4 | Rebuild first in More, "3 rebuilds" on the build line | `rp01.rows.test.tsx` at 0, 1 and 3; `e2e/reposts/rp-01.spec.ts` |
| Checks | A scan of `src/` for either icon beside the other's word | `rp01.rows.test.tsx`, with a case that shows it would catch one |

Pictures: `rp-01/` at 1440, 1180, 900 and 390. `not-live` is the row as it is until the tables answer.
