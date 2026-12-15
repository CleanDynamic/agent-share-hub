# LC-08: sweep and cleanup

Pull request title: **LC-08 language sweep**. Branch `lc-08-sweep`.

## Part 1: everywhere else

Run the dev check from LC-00 (`?said=1`) on every surface in the README's list and on every fixture the dev kit has (`/dev/kit/pages/*`, `/dev/map-visualiser`, `/dev/map-sandbox`, `/dev/kit/phone`), in both themes, at 1440 and 390. Fix every outline still showing, or list it under `Differences from the prompt` with the R2 reason it stays.

Also check:

- comment quotes and suggestions;
- post attachments;
- Library items;
- notifications ("suggested an edit to Step 4 of <build>" names the step by R3);
- the phone sheets.

## Part 2: remove the dead words

Delete every `*_COPY` key no longer used after LC-01 to LC-07, along with tests that only checked removed strings. Replace those tests with rule tests. Keep the `?said=1` check in the dev build only.

## Part 3: final pictures

Film all 13 reference pairs again into `design/audits/lc/lc-08/` and put each beside its Proposed picture. Write the differences the series accepted, with the reason for each, into `design/reference/language/README.md` under a new heading "As built".
