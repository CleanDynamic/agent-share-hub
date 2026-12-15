# LC-00: the "said above" context and the inventory

Read `design/prompts/lc-series/README.md` and `design/reference/language/README.md` first. Open `design/reference/language/source/compare.html` in a browser to see every pair.

Pull request title: **LC-00 said-above context and repeat inventory**. Branch `lc-00-foundation`.

## Part 0: check and ask

1. Confirm WD-15, WD-04 and MV-03 have merged. If not, stop and say which.
2. Ask Miles the two open questions from the README, and write his answers into the plan file:
   - **Decision 2:** name an output by its file, or always by its step?
   - **Decision 3:** "3 attached", or "3 attached to Step 1"?

   If nobody answers, go on with the README's choices and say so in `Questions`.

## Part 1: the inventory

Plan file `design/audits/lc/lc-00-before.md`. For each surface in the README's list, film it with its fixture (`source/shoot.cjs` shows how) and list every line that repeats something already on that screen. For each line, give:

- the text;
- the component and `*_COPY` key it comes from;
- what already says it (the session header, the window header, a sibling line, the tile's content);
- the README rule (R1 to R6) and the LC prompt that removes it.

Start from the red outlines in every `*-today.jpg`. Then look for repeats the pictures don't show: other fixtures, other step kinds, the phone layout, Details, comment quotes, post attachments.

## Part 2: one context for what is already said

Add `src/lib/build/saidAbove.ts`, with a React context `SaidAboveContext` and a hook `useSaidAbove()`. A container provides what it already shows:

- **Facts:** `harness`, `model`, `date`, `stepNumber`, `stepTitle`, `sessionTitle`, `codeShownInFull`, `responseShown`, `sinceShown`.
- **Counts:** `commentCountShown`.

Containers merge what they provide with what their parent already provides. Session tiles and headers, step tiles, windows, map tiles and the map visualiser's session boxes provide it. Lines read it to decide whether to draw. Rules:

- A fact is provided only where it is visibly drawn. If the session header is folded and doesn't show the harness, it doesn't provide `harness`.
- Pure functions get the same facts as an argument (`said: SaidAbove`). That way `tileLines.ts`, `sessionFacts.ts` and `readerFacts.ts` stay testable without React.
- Nothing is removed in this prompt. Wire the context, then add a dev-only check: `?said=1` on the dev kit pages outlines every line that would go under R1, in the same red dashed style as the reference pictures. Use it to compare with the Today pictures.

## Part 3: compare and check

Film every surface with `?said=1` into `design/audits/lc/lc-00/`, each beside its `*-today.jpg`. Every red outline in the reference must also be outlined by the check. List any extra outline the check finds, and decide for each whether it is a real repeat (add it to the inventory) or a mistake in the check (fix the check). Tests: the context merges correctly from parent to child, and each pure function given `said` leaves out exactly the lines the inventory lists.
