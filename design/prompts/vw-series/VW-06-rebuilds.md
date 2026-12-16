# VW-06: the rebuild viewer

Branch `vw-06-rebuilds`. Pull request title: **VW-06 rebuild viewer**.

Match the fourth section of `openbuilds-five-viewers.mp4`, and `pictures/panel-*-6-rebuild.jpg`.

## Part 0

Plan file. Record:
- `changeSet`, `matchNodes` and `serialiseChangeSet`;
- `useRebuildDiff`;
- where "Rebuilt from" and a rebuild count are drawn today: `RebuildCredit`, `RebuildsPanel`, the comments' rebuild cards, feed cards.

## Part 1: items and stage

**Items:** the changed steps only, in step order, from `changeSet`. Steps that are only Moved show as one line in the list, not as items.

**The stage:** the original and the rebuild side by side, each marked against the other, under "Original · @builder" and "Rebuild · @builder".
- **Phone:** tabs, opening on Rebuild.
- **A step whose match is uncertain** (`matchNodes`) says so on the stage, not as a guess.

## Part 2: the panel

- Context: "Rebuilt from @builder's build".
- Title: the rebuild's title.
- Meta: "builder · day · n of m steps changed".
- Text: the rebuild's note.
- List: each change as its Δ line, the current one marked.
- Actions: Open (the rebuild), Compare (`/b2/<slug>/compare/<other>`), Save, Share.
- Conversation: the rebuild's comments.

## Checks

- **Unit tests:**
  - the items come from `changeSet`;
  - the list marks the current change;
  - an uncertain match is labelled.
- **Playwright:** the rebuild section at both sizes. The Edinburgh rebuild is a test fixture.
