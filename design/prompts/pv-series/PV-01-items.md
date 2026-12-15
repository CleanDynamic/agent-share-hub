# PV-01: what the viewer shows

Branch `pv-01-items`. Pull request title: **PV-01 the viewer's items**.

README Decisions 2 and 3.

## Part 0

Plan file. Record:
- how the post document is stored and drawn: the paragraph and grid nodes, the `postMediaGrid` `step` attribute that gives "From step n";
- how `PostMediaGrid` builds its `ViewerItem`s today.

## Part 1: `viewerItemsOf`

Create `src/lib/post/viewerItems.ts`. It is pure.

`viewerItemsOf(doc, media, options)` gives the build's items in order:
- every `postMedia` in the post, in document order, as `{ kind: "picture", media, alt, step, caption }`. Here `step` is the grid's step reference, and `caption` is the list of paragraph nodes between the previous picture and this one;
- then `{ kind: "map" }` when the build has steps to draw.

Rules:
- A picture with no paragraph before it takes its ALT text as its caption, and one with neither has none.
- Video items keep their kind.
- The function never reads anything outside its arguments.

## Part 2: opening on the picture pressed

`useMediaViewer()` gains a way to open a build's items at an index:
- `open({ build, items, index, returnTo })`;
- the press handler in `PostMediaGrid` finds the pressed picture's index in the build's items;
- the old grid-only request still works for any caller not yet moved; PV-06 moves the rest.

## Checks

Unit tests on the BP fixture's post:
- 4 pictures then the Map, in order;
- each caption's paragraphs, against the reference README's list;
- each step reference;
- a post with a picture first and no text;
- a post with no pictures (only the Map);
- a build with no steps (no Map);
- opening on the third picture gives index 2.
