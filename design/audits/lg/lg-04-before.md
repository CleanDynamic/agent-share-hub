# LG-04 before: the board and the check

## Assumptions (each checked)

- LG-00 to LG-03 are on main (merge of #659 and the LG-03 follow-up `be0f45f`).
- The three lists the board reads, as the code holds them:
  - **The tool list:** `TOOLS` in `src/lib/tools/registry.ts`, grouped by `TOOL_GROUPS` then `RUNTIME_GROUPS` (`toolsInGroup`);
    each tool's key is `tool.logo`.
  - **The model makers:** `LABS` in `src/lib/models/registry.ts`; each lab's key is `MODEL_MARKS[lab]` in
    `src/lib/models/marks.ts` (the mark its models show). `MODEL_MARKS` is not exported today.
  - **The stack facet:** `STACK_VALUES` in `src/lib/classify/taxonomy.ts`: headings (`selectable: false`) and the values under
    them (`parent`), each with `logo`.
- `ModelMark` takes `mark` (BP-05), a key drawn as it is, so the board draws every row through it and imports no logo.
- The themes are painted from `<html data-theme>` only (`index.css` `:root[data-theme=...]`, and `useRoom` reads the root), so one
  page cannot draw both themes side by side without changing `ModelMark`. The dev pages take `?theme=noon|dusk`
  (`useDesignTheme`), and the board does the same: one theme per load, a link to the other, a picture of each.
- Dev pages are registered in `App.tsx` behind `import.meta.env.DEV`, so they never ship.

## Plan

- Part 1: `/dev/logos` (`src/pages/dev/LogosBoard.tsx`), registered like `/dev/map-visualiser`; `MODEL_MARKS` exported for it
  -> verified by: `LogosBoard.test.tsx` (every tool, lab and stack value has a row; each row with a key draws it at 16 and 20;
  the counts of rows with no logo match the lists).
- Part 2: pictures at 1440 in Noon and Dusk; the logos that read badly listed with a suggested variant, no file changed
  -> verified by: looking at the pictures.
- Part 3: the README's "Still missing" list with each company's press or brand page, in the report -> verified by: the list
  matches the README.

## Result

- Part 1: `/dev/logos` (`src/pages/dev/LogosBoard.tsx`, its rows in `logosBoardRows.ts`, dev only). Three lists, grouped as the code groups them: the tool list
  (87 rows, 79 with a logo; the 12 groups of `TOOL_GROUPS` and "Apps and services", then the four runtime groups), the model
  makers (25 rows, 24 with a logo) and Tools and stack (154 values, 142 with a logo, under its 8 headings). Each row: the logo
  at 16 and 20 through `ModelMark` (`mark`), the name, the key. Rows with no logo come last in their list under "8 tools with no
  logo", "1 model maker with no logo", "12 stack values with no logo", each with the group it sits in.
- Part 2: `pictures/lg04-board-noon-1440.png` and `pictures/lg04-board-dusk-1440.png`. The list of logos that read badly is in
  the pull request's report. No file was changed.
