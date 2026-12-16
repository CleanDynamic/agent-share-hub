# Series LG-00 to LG-04: logos for everything

Every tool, model maker and stack entry the site names gets its logo, from one place.

The reference is `design/reference/logos/`:
- `logos.csv` holds every row and its logo;
- `files/` holds the 83 SVGs not in the Lobe pack;
- the README holds the rules, the licences and the rows still missing.

This file is `design/prompts/lg-series/README.md`. Every prompt sits beside it as `LG-nn-<name>.md`.

Every prompt reads these first:
- this file;
- `design/reference/logos/README.md`;
- `ModelMark.tsx`'s header;
- `tools/registry.ts`'s header.

## How every prompt works

- **One Claude Code session** on `CleanDynamic/agent-share-hub`, default branch. Pull main first.
- **Branches and pull requests:** branch `lg-nn-<name>`, a commit at the end of every part, and one pull request titled as the prompt says.
- **Plan first.** Part 0 writes `design/audits/lg/lg-nn-before.md` with:
  - `Assumptions`: each fact checked;
  - `Plan`: `Part n: what changes -> verified by: which test`.
- **The file on disk wins.** Never invent a key or a file. List each difference.
- **Surgical.** Every changed line traces to the prompt.
- **Questions.** Miles is not watching: take the safer reading and put the question in the report.
- **The report** goes at the end of the pull request description, under these headings:
  - `Done`;
  - `Differences from the prompt`;
  - `Questions`;
  - `Checks run`;
  - `Pictures`.

## House rules

- **One owner.** `ModelMark.tsx` owns the files. The registries name keys. No other component imports a logo.
- **Never altered.** No logo is recoloured, cropped, redrawn or put on a tile. A `-color` file draws as an image; a one-colour file draws as a mask over `currentColor`.
- **Lazy.** New files are imported with `?no-inline`.
- **A name always shows.** The logo is `aria-hidden` decoration beside the name.
- **Licences.** `src/assets/tool-logos/LICENCES.md` has one line per file, from `logos.csv`.
- **Tests:** `npm test` after every part. Before the pull request, `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit`.

## Order

| Prompt | What it does |
| --- | --- |
| LG-00 | Audit, and the Lobe pack moved from 1.95.1 to 1.107.0 |
| LG-01 | The 83 files into `src/assets/tool-logos/`, their keys, `ModelMark` drawing them |
| LG-02 | The tool list and the model makers take their logos |
| LG-03 | The classification lists and the old picker draw logos |
| LG-04 | A board of every logo, the missing list, and the check |
