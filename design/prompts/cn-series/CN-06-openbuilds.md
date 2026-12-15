# CN-06: OpenBuilds finds conversations

Look at `page/openbuilds-*`, `page/space-*` and `page/topic-*`. Pull request title: **CN-06 spaces listed, spaces show their work**. Branch `cn-06-openbuilds`.

## Part 0

Plan file `design/audits/cn/cn-06-before.md`. Record:

- `OpenBuildsFeedView`'s panels;
- `BusyThisWeek` and `spacesFeed.ts`;
- the pills;
- `SpaceView`'s tabs;
- `PostView`'s links ("Open in the build").

## Additions

**H5. Spaces (F0 choice 4).**
- What it shows: `BusyThisWeek` becomes "Spaces", listing spaces newest first. Each row: name, then `<purpose> · <n> posts`, then Join.
- The weekly ranking read goes (Decision 3).
- Host: the same panel and rows.
- Search for spaces lives in the site search (CN-08). There is no field in the panel.

**H7. Still open, defined.** The Still open pill's hover title and accessible description read "Not marked answered". No text is added to the page.

**H9. Work (F0 choice 4).**
- What it shows: a space's tabs become Posts · Work. Work lists builds and pieces attached in this space's topics and replies (`useRelations`). Members' other builds never appear.
- Cards: `PostCard`, with the piece's name as the heading and, as the text, `Answers ‘…’`, `Quoted in ‘…’` or `Shared in ‘…’`.
- Host: the tab recipe and `PostCard`.

**H10. Answer with a build (F0 choice 2).**
- What it adds: on a topic, "Answer with a build" after "Open in the build", in the same link style.
- What it does: opens the composer with the topic as the draft's origin (CN-07).

**H20.** The topic renders CN-04's unfolded links.

## Fit

Film:

- OpenBuilds, on Your spaces, Everyone and Still open;
- a space, on Posts and Work;
- a topic.

Report the F table.
