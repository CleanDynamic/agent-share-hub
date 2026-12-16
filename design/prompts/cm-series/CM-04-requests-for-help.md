# CM-04: Requests for help replace Still open

Branch `cm-04-requests-for-help`. Pull request title: **CM-04 Ask for help with this piece, and Requests for help**.

Decision 2. Match `01-proposed-landing.jpg` (the filters and kinds) and `08-proposed-ask-for-help.jpg`.

## Part 0

Plan file. Record:
- **`stillOpen.ts` and `stillOpenMarks.ts`:** where publishing posts the marks, and the publish checklist's space choice.
- **Where a builder marks a piece still open today,** and what it stores:
  - `is_gap`;
  - `gap_problem`;
  - `sessions_meta[key].open`;
  - `workstreams[i].open`.
- **Every reader of `still_open` and `stillOpen`** (about 143 references): the filter, the pill, the build page, the composer counts.
- **`pieceState.ts` and the piece menu** (CS-05).

## Part 1: nothing posts automatically

- Publishing a build no longer posts its still-open marks. Remove the call and the checklist's space choice.
- Marks already stored stay on the build. The composer shows each one with "Ask for help with this piece".

## Part 2: Ask for help with this piece

Add "Ask for help with this piece" to the piece menu. It shows only for the builder of the piece, after Edit. It opens Start a post (CM-03) with:
- the kind set to Ask for help;
- the piece attached:
  - a published piece by reference;
  - a draft piece as a snapshot;
- its stored problem words, if any, as the first answer;
- the space last used, or none.

The builder reviews the post and posts it. Several pieces can be attached to one request.

## Part 3: the piece links to its request

When a request post attaches a piece, the piece shows one line under it:
- "Help requested for this step" (session, part), dot in the accent;
- a link to the post, with its state: "1 post, answered" or "1 post, not answered".

The line shows:
- on the build page;
- in the composer;
- on the attached tile inside the post.

When the builder edits the piece later, the post keeps its original snapshot or reference. The composer offers "Share the updated version", which adds a reply with the new snapshot.

## Part 4: the lists

- **The landing page and spaces:**
  - "All posts" and "Requests for help" replace All and Still open;
  - Requests for help is posts of the three answerable kinds;
  - "Not answered" is a separate filter chip, on by itself or with Requests for help.
- **The pill under a card** becomes one line at 13: "Not answered", or "Answered · <name> marked it" (`--text2`). It shows nothing for Discuss.
- **"Discussed in n posts" on a build** becomes "Discussions about this build", a list of links.

## Part 5: the column

`still_open` stays readable until CM-11. Write nothing new to it. CM-03's migration already gave old still-open posts the Ask for help kind.

## Checks

- **Unit tests:**
  - publishing posts nothing;
  - the menu item shows only to the builder;
  - the composer opens with the piece attached and the kind set;
  - Not answered excludes Discuss;
  - the piece line reads the post's state.
- **Playwright:**
  - the landing page filters at 1440;
  - the piece menu and the piece line beside `08-proposed-ask-for-help.jpg`.
