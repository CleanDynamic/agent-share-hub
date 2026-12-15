# CN-06: OpenBuilds finds conversations

OpenBuilds' job is to find conversations worth joining. Look at `page/openbuilds-proposed.jpg`, `page/space-proposed.jpg` and `page/topic-proposed.jpg`. Pull request title: **CN-06 OpenBuilds lists, spaces show their work**. Branch `cn-06-openbuilds`.

## Part 0

Plan file `design/audits/cn/cn-06-before.md`. Record:

- `OpenBuildsFeedView.tsx`'s panels;
- `BusyThisWeek` and `spacesFeed.ts`;
- the pills;
- `SpaceView.tsx`'s tabs;
- `PostView.tsx`'s actions.

## Additions

**H5. Spaces, listed.**
- What it is: `BusyThisWeek` becomes "Spaces". It holds a search field, then spaces newest first. Each row shows name, purpose and its own post count, plus Join. The weekly ranking read goes (Decision 3).
- Host: the same right panel.
- Sits: the field uses the site's field recipe at control height; rows keep today's row height.

**H7. Still open, defined.**
- What it is: "Still open: not marked answered by whoever asked", shown as the pill's description and its accessible name.
- Host: under the pill row, at meta size.
- Shown only while the pill is selected (F5).

**H9. A space's work.**
- What it is: `SpaceView` gets Posts · Work in the page's text-tab recipe. Work lists every build or piece attached in that space's topics and replies, read from `useRelations`. Each row shows the piece's name, its builder, and why it is there: Used to answer ‘…’, Quoted in ‘…’ or Shared in ‘…’. Members' other builds never appear.
- Host: the space page's centre column.
- Sits: the rows use `PostCard`'s spacing, and each reason sits at meta size where a card's body would be.

**H10, topic side. Answer with a build.**
- What it is: on a topic, Reply plus "Answer with a build", which is the primary button. It opens the composer with the topic as its origin (CN-07).
- Host: the topic's action row.
- One primary button in that row (F3).

**H20 on topics.**
- What it is: the topic page renders CN-04's unfolded links.

## Fit

Film, beside the reference pages:

- OpenBuilds on Your spaces and Everyone, All and Still open;
- a space on Posts and Work;
- a topic.

Check:

- the right panel's search field lines up with the panel's text column;
- Work rows have the same gaps as post cards.

Report the F table.
