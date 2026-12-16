# LG-03: the classification lists and the old picker draw logos

Branch `lg-03-stack`. Pull request title: **LG-03 logos in the classification lists**.

## Part 1: one lookup

Add a `logo` to each stack value in `taxonomy.ts`:
- values built from the tool list take the tool's logo;
- the base list's values take theirs from `logos.csv`.

`markFor` also takes a stack value id or label, so every place asks the same question. A value with no row, or a missing row, has no logo.

## Part 2: the places

The logo sits before the name, at the size each place already uses for a tool's logo, in:
- the Builds filters;
- classification chips;
- the composer's classification picker;
- the build's classification block.

## Part 3: the old picker

`WorksWithPicker` asks the same lookup by name. If nobody reaches `/upload/blueprint` any more, say so in the report instead of polishing it.

## Checks

- **Unit tests:** lookup by id and by label; a missing row has no logo; the old picker's names resolve.
- **Pictures:** the Builds filters and a build's classification block at 1440 and 390.
