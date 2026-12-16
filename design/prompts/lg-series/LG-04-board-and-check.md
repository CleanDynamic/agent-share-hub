# LG-04: the board and the check

Branch `lg-04-board`. Pull request title: **LG-04 logo board**.

## Part 1: the board

A dev page, `/dev/logos` (inside the dev kit, not linked from the site), lists every row of the tool list, the model makers and the stack facet, grouped as those lists are. Each row shows:
- its logo at 16 and 20 in both themes;
- its name;
- its key.

Rows with no logo come under a heading of their count, such as "8 tools with no logo".

## Part 2: the check

- Take pictures of the board in both themes at 1440.
- List any logo that reads badly at 16 or on dark, such as a one-colour mark on dark or a wordmark too wide.
- Suggest another variant where one exists, but change no file without listing it.

## Part 3: the missing list

Copy the README's "Still missing" list into the report, with a link to each company's press or brand page. Download nothing.

## Checks

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
