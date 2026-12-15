# CN-04: references both ways

Look at `page/topic-proposed.jpg` and `page/window-proposed.jpg`. Pull request title: **CN-04 references link both ways**. Branch `cn-04-references`.

## Part 0

Plan file `design/audits/cn/cn-04-before.md`. Record:

- how `MentionInput.tsx` and `mentions.ts` complete people today;
- where comments, posts, replies and prompt text are written and rendered;
- what `SeoHead.tsx` sets.

## Additions

**H19. Typed references.**
- What it is: in comments, posts, replies and composer notes, typing `Step 4`, `@handle` or a build's title opens `MentionInput`'s list. The list holds steps of the current build first, then builds, then people, each named by LC's rule.
- What it stores: an address. Saving writes `mentioned_in` rows, which CN-03 shows.
- Rendering: a reference renders as a link in the surrounding text's style. Only an output gets LC's chip.
- Host: `MentionInput`'s existing list. Same row height, same width.

**H20. Pasted links unfold.**
- What it is: a pasted OpenBuilds address in a comment, post or reply renders as the piece's card (`PieceView`), with the piece menu.
- Host: the place `PostCard` attachments render, so it uses the same card as an attached step, at the same width and the same gap after the text.
- Size: one card per link, at most three; any further links stay as text links.

**H21. Share previews and embeds.**
- What it is: each piece address gets its own share title, description and picture through `SeoHead`.
- Embeds: `/embed/b2/<slug>#node-<id>` serves a small, read-only card.
- Fit check: on its own page at 400 wide, film the card in both themes.

## Fit

Film:

- a comment with a typed reference;
- a reply with a pasted link (beside `page/topic-proposed.jpg`);
- the embed card.

Check:

- the unfolded card matches an attached card's box exactly;
- the list matches `MentionInput`'s existing list.

Report the F table.
