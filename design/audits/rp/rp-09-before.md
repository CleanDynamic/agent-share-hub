# RP-09 plan

Written against `aed0dcb9` (RP-06 to RP-08 on `main`). RP-02's migrations are applied, so the database already answers every state below. Everything still works where they are absent: there is then nothing new.

## What is there today

- **The database already withholds.** `get_repost_cards` answers a state and nothing else for a post that was deleted, blocked, unavailable or hidden, and for work that was removed, taken out, blocked, unavailable or hidden. The card already has a line for each (`REPOST_COPY.withheld`, `withheldWork`).
- **A step under words is its copy.** Nothing compares it with the live step. The card reads the build anyway, for the line under the tile.
- **A session under words is live.** `seen_steps` is stored and read, and dropped on the way to the tile. The window sends `group.stepNumbers.length`; the tile counts its steps another way.
- **The window's step is live**, read once when it opens. An edit made meanwhile isn't noticed.
- **The box for work that has gone** is 13px in a tile's ground. A step the build no longer has is still drawn from its copy until the feed is read again.
- **`remove_my_work`** is in the database, and `removeMyWork` in `src/lib/reposts/writes.ts`. Nothing calls it.
- **Work that has gone from an ordinary post, a reply or a later post of a thread is left out**, with nothing in its place (`isWork` in `src/lib/openbuilds/types.ts`). The reason (`post_attachments.removed`) isn't read.
- **The sample database knows no blocks, no hidden posts and no hidden steps.** The rules were tested in SQL only.

## Assumptions

1. **A step's copy and the live step are made into the same kind of copy, then compared.** `partSnapshot` makes the live one, which is the database's copy to the letter. Both go through the piece directory and `changedSince`, as a quote's do. So nothing that a copy can't hold reads as a change.
2. **The step's own number, its place and its session are not in the comparison**, so moving it says nothing.
3. **"Changed since" is a line under the tile**, as picture 25 draws it, 13px. "See Step 4 now" is a link to the step's address. Nothing opens over the page: it is the build as it is now.
4. **A session's "5 steps now" is the same line, under its card.** The count is the number of steps the List numbers in the session. The window, its What menu, the card's facts and the line all read it from one function.
5. **"This step changed."** is said while the window is open. The window asks for the step's version, one small read of ids and times, on coming back to the page and every 20 seconds while the page is in front. The build is read again only when that is another. The comparison is with the step as the window first showed it. The words, the thread and what is attached aren't touched. It isn't said for a session or a build, which are live.
6. **A step that goes while the window is open** shows "Step removed", and Repost is off until something else is chosen.
7. **The nearest step** is offered where the step's id is still known: a card on the screen whose build has since lost the step. The database clears the id when a step is deleted, and `get_repost_cards` answers only "removed", so a card read afterwards can't ask `removed_steps`. It is reported for Miles, with what it would take.
8. **On an ordinary post, a reply or a later post, a piece that has gone shows the same box** in the piece's place. A piece whose build this reader can't read stays left out of an ordinary post, as today.
9. **The writer's own work in a repost, its thread or a comment** says "Build removed" when its build is a draft again, as an original does.
10. **"Remove my work from this post"** takes out every piece of the reader's in that one post: the original, or work attached to it. It isn't offered for a suggested edit, a step written in a reply, or a file. It is there on the reader's own posts too, because the database allows it and a post's work can't be changed any other way.
11. **On a thread it is per post**: the card's menu is the first post's. A later post has it in its own menu, on the thread's page, where Delete post is.
12. **A post a moderator hid has no Repost in any row**, for the moderators and the writer who can still see it.
13. **Blocks are the database's.** No name or words are filtered in the browser. The walk reads each answer, and the SQL tests read the database's own.

## Plan

| Part | What changes | Verified by |
|---|---|---|
| 1 | `src/components/reposts/changedStep.ts` (new); `ChangedSince` under the copy and the session; `sessionSteps` in `src/lib/reposts/scopes.ts` for every count; `useStepWatch.ts` and `src/lib/reposts/stepVersion.ts` (new) for the window's "This step changed." | `changedStep.test.ts`, `Original.test.tsx`, `RepostWindow.test.tsx`, `rp-09.spec.ts` |
| 2 | One `Gone` box for every card; a step the build has lost says so, with the nearest; `removed` read with a post's attachments (`attachmentsEmbed`) and drawn where the piece was | `types` and `postCardModel` tests, `rp-09.spec.ts` |
| 3 | `AskOnce.tsx` (new, in place of `DeletePost.tsx`: one window asks for both), `removeWork` on `Reposts`, `useRemoveMyWork` (new) on the card, the reply, the later post and the post page | unit tests of the menu and the provider, `rp-09.spec.ts` |
| 4 | Sample database: blocks both ways, hidden posts, hidden steps, drafts, and who may read which row (`rules.ts`, `states.ts`); no Repost on a hidden post | `rp-09.spec.ts` reads each answer; `supabase/tests/rp09-states.sql` reads the database's |
| Checks | `e2e/reposts/rp-09.spec.ts`, scene `25-states`, pictures in both themes at 1440, 1180, 900 and 390 in `design/audits/rp/rp-09/` | the walk |

## Found while checking

**Fixed here.** A post whose only piece is kept from a reader (a hidden step, or work across a block) comes back with no pieces at all, because row security leaves the row out. The site then took it for an ordinary post and said nothing where the step had been. It now goes by `is_repost` (`toPost` in `src/lib/openbuilds/types.ts`).

**In the database, for Miles.** RP-02 writes every migration in this series, so none is added here.

1. **A step's copy can still be read after its build goes back to a draft.** The card says "Build removed" and `get_repost_cards` answers nothing of it, but the copy is still in `post_attachments.snapshot`, and a plain read of the post returns that row. So the words of the step are in the page's own answer, and open to anyone who asks the API. This policy closes it. It was tried on a local copy of the database, where the copy was then no longer returned and all seven files in `supabase/tests/` for RP-02 and RP-09 still passed.

   ```sql
   CREATE POLICY "RP-09 no original from a build that is not posted" ON public.post_attachments
     AS RESTRICTIVE FOR SELECT TO anon, authenticated
     USING (role IS DISTINCT FROM 'original' OR build_id IS NULL
            OR EXISTS (SELECT 1 FROM public.builds b WHERE b.id = build_id AND b.status <> 'draft' AND NOT b.is_hidden));
   ```

2. **A post deleted in the middle takes the way to the ones before it.** `delete_own_post` removes the post's pieces, and the link to the earlier post is one of them. So under "Post removed" there is no "1 earlier post", which picture 25 shows. Keeping it would mean `repost_empty` leaves the row whose role is `earlier`, and a post someone has reposted with words is emptied rather than deleted.
3. **The nearest step can't be offered on a card read after the step went.** The database clears the step's id when the step is deleted, and the card answers only "removed". It is offered where the page still knows the id. Offering it always would mean keeping the id of a removed step beside `removed`, and answering `removed_steps.nearest_id` with the card.
