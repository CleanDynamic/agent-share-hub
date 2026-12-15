# CN-10: profiles show where the work went

Look at `page/profile-proposed.jpg`. Pull request title: **CN-10 where your work went**. Branch `cn-10-profile`.

## Part 0

Plan file `design/audits/cn/cn-10-before.md`. Record:

- `ProfileFeed.tsx`'s pills;
- `ProfileSide.tsx`'s "What others did with it" and "Rebuilt from here <n> times".

## Additions

**H18. Suggestions.**
- What it is: a Suggestions pill after Replies, shown only when there are any. Rows read `Step <n> · <title>` and `Used in <build> by @<builder> · <date>`, matching the "Suggested by" credits on steps.
- Host: the pill row and the feed.
- Sits: pills keep the row's gap; rows use the feed's card recipe.

**H31. Where the work went.**
- What it is: under "What others did with it", add "Step <n> · <title> is used in <n> builds" for the person's most reused step, and "<n> suggestions used". Read from `useRelations` and credit. Each line is a link.
- No grid and no totals ranked (Decision 3).
- Host: `ProfileSide`'s existing section.
- Sits: its row gap.
- Size: the section's text step.

## Fit

Film a profile with and without reuse, beside `page/profile-proposed.jpg`. Report the F table.
