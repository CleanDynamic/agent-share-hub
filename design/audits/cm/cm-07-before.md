# CM-07 before: Shared work replaces the Wall

Written before the change, from the code as it stands after CM-06.

## What is there today

- **`PostWall.tsx`** draws the Wall: one card per reply that holds a build, pinned first, then newest. A published build's card says
  "Rebuilt from @maya" or "new build", with Open and Rebuild. A build attached from a draft draws the live draft: "In progress · 2
  sessions" and "updated 20m ago", read from the draft as it is now, not as it was when it was shared. Steps, sessions and parts are
  never on the Wall. Its foot says "Built something for this? Build a reply." (CM-06 changed "Reply with a build").
- **The address:** `?view=wall` opens the Wall; `?view=thread` the replies. A space's `default_view` is `thread` or `wall`, and a
  space whose default is `wall` opens its posts on the Wall (`SpacePage` passes `topicHref(id, { view: "wall" })`).
- **`cardWork.ts`** reads the builds, nodes and their facts for every attachment on a page of posts, and leaves out hidden posts
  (`.is("hidden_by", null)`). `postPage.ts`'s `WallBuildFacts` reads each build's parent and its maker's handle.
- **The side panel** says "1 build in this post" and lists each reply's build with "@kit · Rebuilt from @maya".
- The switch reads "Thread 6" and "Wall 3 builds".

## Assumptions

- `default_view = 'wall'` stays the stored value; the setting reads "Shared work" and opens Shared work. No migration.
- Pieces are drawn with the same `cardAttachment` the thread uses, so a step, part or session shows exactly as it does in its reply.
- "The same piece and snapshot" is the attachment's kind and ids plus its snapshot's JSON. Two copies of one draft step taken on
  different days are two pieces.
- A post's own attachments are listed first among equals by time; "View reply" is for replies only.
- Copy is offered for a step's words; Save for a published step or session (what Saved work holds); Add to a draft for a step;
  Rebuild for a published build; Compare only once CM-08 gives the page a Compare window.
- Search already lists no hidden post (`phoneSearch` reads `hidden_by is null`), so Part 3 needs nothing there.

## Plan

1. `sharedWork.ts`: `sharedWorkOf(thread, extras, now)`, every piece by when it was first shared, duplicates collapsed with every
   reply that shared them, media left out (pictures are not work), hidden replies left out, a hidden post nothing. Copy in
   `SHARED_WORK_COPY`.
2. `SharedWork.tsx`: the cards, two columns at 1024 and up, the foot's "Have a step, session or build to share?" with Attach work,
   which opens the foot's reply box with CM-06's menu open.
3. `postModel.ts`: `PostTab` is `thread | shared`; `?view=wall` reads as `shared`; labels "Replies n", "Shared work n". The Wall's
   model goes.
4. `PostView.tsx`: the switch and the side panel's "Shared work · n" rows.
5. `PostPage.tsx`: wire it; delete `PostWall.tsx` and its test.
6. Tests: unit tests for the five checks; a walk beside `04-proposed-shared-work.jpg` at 1440 and 390.
