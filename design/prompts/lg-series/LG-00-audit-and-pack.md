# LG-00: audit, and the Lobe pack brought up to date

Branch `lg-00-pack`. Pull request title: **LG-00 logo audit and Lobe pack 1.107.0**.

## Part 0: audit

Write `design/audits/lg/lg-00-before.md`.

- **Where a logo is drawn today:** every caller of `ModelMark` and `markFor`.
- **Where a tool, model, maker or stack name is drawn without one:**
  - the Builds filters;
  - classification chips;
  - the composer's classification picker;
  - What you need;
  - the old picker on `/upload/blueprint`;
  - profiles;
  - OpenBuilds.
- **Rows that have moved on.** Check `design/reference/logos/logos.csv` against `TOOLS`, `MODEL_MARKS`, `LAB_MARKS` and `STACK_VALUES` on main. List any row added or removed since 16 December 2026, and give each added row its logo by the README's rules.

## Part 1: the pack

Move `@lobehub/icons-static-svg` from 1.95.1 to 1.107.0. Then:
- check every key in `LOGO_KEYS` still has its file;
- take pictures of every logo the site draws, before and after, and list any that changed;
- change no key here.

## Checks

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, `npm run build`. Put the before and after pictures in the report.
