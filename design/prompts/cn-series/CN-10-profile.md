# CN-10: profiles show where the work went

Look at `page/profile-*`. Pull request title: **CN-10 where your work went**. Branch `cn-10-profile`.

## Part 0

Plan file `design/audits/cn/cn-10-before.md`. Record:

- `ProfileFeed`'s pills;
- `ProfileSide`'s list with "Rebuilt from here <n> times".

## Additions

**H18. Suggestions.**
- What it shows: a pill after Replies, cloned from the row, shown only above 0. Its feed lists each used suggestion: `Step <n> · <title>`, then `<build> · @<builder> · <date>`.

**H31. Where the work went.**
- What it shows: in `ProfileSide`'s list, after "Rebuilt from here <n> times", two items:
  - "Step <n> used in <n> builds", for the person's most reused step;
  - "<n> suggestions used".
- Each is a link. No totals are ranked.
- Host: the list's own `li` and link, cloned.

## Fit

Film a profile with and without reuse. Report the F table.
