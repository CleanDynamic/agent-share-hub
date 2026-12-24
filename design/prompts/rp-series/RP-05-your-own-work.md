# RP-05: your own work

Branch `rp-05-your-own-work`. Pull request title: **RP-05 attach sessions, steps and tiles of your own to reposts and replies, from drafts too**.

Pictures `11`, `12`, `17`, `18`. Reference README, Decisions 12 and 13. Code to start from: `source/rp/work.tsx`.

## Part 1: Attach work in the window

Attach work sits beside the two controls and opens the reply box's menu (`AttachWorkContent`): a popover from 768, a sheet with Done below it. A draft opens into its sessions and its steps, each with its tiles under it, as ticks. Several can be ticked. Take the menu out of the reply box so both use one, and change nothing about how replies use it.

Each piece shows under the post's words, as its real tile, with where it came from above it and a remove button named for the piece.

- In the box: "From your draft Payroll engine for a small charity · Snapshot of 24 Dec".
- With any draft piece in the box: "Readers get a copy. The rest of your draft stays private."

A repost with a piece and no words is a repost with words: it posts.

## Part 2: the tiles readers see

The same tile, read from the copy (`PieceView` with `saved`), never from the draft.

- From a draft: "Payroll engine for a small charity · Draft, 24 Dec". No link.
- From a posted build: the build's title, which opens it. The piece is live.
- Once the draft is posted, its title becomes a link and "Draft" goes. The copy stays as it was.

On a card with an original, your own pieces come after it. Replies on the post page and in topics draw the same tile.

## Part 3: opening a copy

Pressing a copy opens it full screen: Close, "Session 2" and where it came from, then its steps, all open, in one scroll. Pressing a step's title on the session's card opens it at that step. One step opens on its own.

It has Copy and Add to a draft, which credits its builder. It has no Rebuild, no comments and no address: it is part of the post it is in. When RP-07 has merged, use its reader's column, so there is one way a session is read.

## Part 4: reposting a copy

A copy has no Repost of its own. The post's Repost passes on the whole post.

## Checks

- **Nobody reads a draft through this.** Signed out and as another person: the copy shows; the draft's address, its other steps and its build record answer nothing; the page's own requests carry none of them.
- Editing the draft, then deleting it, leaves the copy as it was.
- A key inside a draft step stops the post, named in the check's own words.
- A session of 40 steps, over the copy's size limit: say what is kept, as `attach.ts` does for a part, and never fail silently.
- Playwright: `11`, `12`, `17` and `18` at 390 and 1440, by keyboard and by touch.
