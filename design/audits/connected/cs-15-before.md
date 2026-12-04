# CS-15 before

## Assumptions

- Inventory table 7 re-run on current main (`python3 -I design/audits/connected/scan-words.py src`): **667 hits**, not the table's count. Found: `run` 161, `runs` 96, `maker` 74, `publish` 61, `published` 59, `topic` 58, `ran` 34, `topics` 28, `level` 20, `evidence` 17, `publishing` 15, `levels` 13, `anatomy` 10, `score` 7, `challenge` 7, `makers` 4, `badge` 1, `reproduced` 1, `still works` 1.
- "Rebuild" and "Use this" each come from one constant (README Decision 6). Found: **Use this** does (`USE_THIS_COPY.button` in `src/lib/build/useThis.ts`); **Rebuild** does not. It is written out in about 76 strings. Part 2 lists them instead of inventing a constant.
- `making.ts` keeps `workstream` for a part in code. Found, left alone.
- `run`, `runs`, `ran`: an agent's schedule and a harness running a session, not proof. Left (decided in Part 1).
- `level`, `levels`: a decision question's levels and a map's indent, not the game word. Left, except "Who sees your notes and level" (the old XP level), which loses "and level".
- Branch: the session was told to develop on `claude/trusting-cori-708pbo`, so it is used in place of `cs-15-words`.

## Plan

- Part 1: every on-screen string with maker, publish, topic, evidence, anatomy, score, challenge or badge takes section 3's word -> verified by: re-run of the scanner, `npm test`.
- Part 2: list every reader of "Rebuild" and "Use this" -> verified by: `design/audits/connected/cs-15-open-words.md`.
- Part 3: `src/test/wordsOut.test.ts` scans `*_COPY` objects and title files for the out list -> verified by: the test, and a planted bad word failing it.
- Part 4: `npm test`, `npm run lint`, `npx tsc --noEmit`.
