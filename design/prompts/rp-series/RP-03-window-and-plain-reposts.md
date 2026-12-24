# RP-03: the window and plain reposts

Branch `rp-03-window-and-plain-reposts`. Pull request title: **RP-03 the repost window, plain reposts, and the reposted line in the feed**.

Pictures `01`, `06`, `08`, `09`. Code to start from: `source/rp/window.tsx`, `cards.tsx`.

## Part 1: the window

`RepostWindow`, opened by one hook from anywhere, with what is being reposted.

- **From 768:** 600 wide, the step windows' frame. Repost and Close, the avatar and text box, the exact tile, then one row with what, who, and the green Repost.
- **Below 768:** full screen. Close at the left, Repost at the right, so the keyboard never covers it. The controls sit in a bar above the keyboard. With the keyboard open, the tile is its title and first line.
- **The tile is the one the feed will show,** and can't be pressed here.
- It opens over the step viewer and the session reader, and returns to the same step and place.
- The text box draws no border, ring or fill of its own. It grows with its words.
- Signed out: Sign in to repost, then back to this window.

In this prompt the box is there and words are held, but Repost with words waits for RP-04: until then the box is not drawn.

## Part 2: reposting and undoing

- Repost: the arrows turn active at once, the count goes up, "Reposted" with Undo. If it fails, both go back and "Couldn't repost. Your words are still here." shows in the window.
- Pressing active arrows takes the repost back: "Repost undone."
- What can be reposted: a build, a rebuild, a session, a step, a post, a request for help. A draft, a hidden post and a comment can't.

## Part 3: the card

- **The line** over the unchanged card: two small arrows and "Tom Okafor reposted · 12 min"; two people, "Tom Okafor and Ana Reyes reposted"; more, "Tom Okafor and 4 others reposted". Pressing it unfolds the names with their times, in place. A name opens a profile.
- Your own: "You reposted". The builder reposting their own work: "Reposted by the builder".
- The line takes the place of the card's reason.
- **A reposted step or session** is a card of its own under the builder's name: the build's title, then the step's tile or the session's card (`PieceCard`, `Original`). The session card has the harness mark, "Session 3", its title, "3 steps · 1 output", and its first three step titles.
- Everything on the card acts on the original. There is no page for a plain repost.

Words arriving while someone reads wait for the feed's own New button. Nothing is inserted under their thumb.

## Part 4: the profile

A Reposts filter beside the ones there are, with plain reposts. All includes them. Reposts with words are under Posts.

## Checks

- Unit: the line at one, two, three and seven people; the feed's rules 1 to 7 from the fixture; the row's state after a failure.
- Playwright: repost, undo and repost again from the feed at 390 and 1440; the window over the step viewer and back to the same step; everything by keyboard, with focus returning to the button.
- Everyone holds no plain reposts.
