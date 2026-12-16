# CM-07: Shared work replaces the Wall

Branch `cm-07-shared-work`. Pull request title: **CM-07 Shared work: every piece, every size**.

Decision 4. Match `04-proposed-shared-work.jpg` and the side panel in `03-proposed-post.jpg`.

## Part 0

Plan file. Record:
- `PostWall.tsx`: its cards, "new build", the live draft card and "updated 20m ago", "Built something for this? Reply with a build.";
- the `?view=wall` address;
- `cardWork.ts`;
- the post page's side panel ("1 build in this post").

## Part 1: Shared work

The switch reads "Replies n" and "Shared work n". `?view=wall` keeps working and opens Shared work. The new address is `?view=shared`.

Shared work lists every piece attached to the post or its replies:
- **Order:** by when each was first attached.
- **Duplicates:** the same piece and snapshot attached twice show once, with "View reply" for each.
- **Each card:**
  - its size (Build, Session, Part, Step) and author with the age;
  - the title;
  - the first line of the reply that shared it, in quotes;
  - one relation line where there is one: "Suggested edit to Step 2 of <build>", "Rebuilt from <build>", "Shared from a draft on <date>";
  - then the piece menu's actions that apply (Open, View reply, Copy, Save, Add to a draft, Rebuild, Compare).
- **Drafts:** a live draft is never shown, only its snapshot.
- **"New build" goes.** A build without a source has no relation line.
- **Layout:** two columns at 1024 and up, one below.
- **At the foot:** "Have a step, session or build to share?" with Attach work, which opens CM-06's menu in the reply box.

## Part 2: the side panel

The side panel's "Shared work · n" lists the same pieces as compact rows: the tag, then "<relation> by @<author> · View reply".

## Part 3: hidden work

- A hidden reply's attachments leave Shared work and the side panel.
- A hidden post's attachments are never listed anywhere: Shared work, a space's Shared work tab (CM-10), or search.
- Hiding never deletes the source build.

## Checks

- **Unit tests:**
  - a step and a session appear, not only builds;
  - duplicates collapse;
  - no live draft appears;
  - hidden replies' work is excluded;
  - `?view=wall` still opens it.
- **Playwright:** take it beside `04-proposed-shared-work.jpg` at 1440 and 390.
