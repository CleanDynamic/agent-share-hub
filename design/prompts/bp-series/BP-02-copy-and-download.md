# BP-02 · Copy says the build's words; Download gives a file for an AI

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After BP-01 has merged. Read the README (Decision 8) and `design/reference/build-page/outputs/copy.txt` and `outputs/download.md`: they are exactly what this prompt makes for the fixture. Pull main. Branch `bp-02-copy-and-download`. Open one pull request titled `BP-02 copy and download`.

## Part 0: plan

The README's plan file, and one more assumption to check: what reads a downloaded build today. `ImportPage.tsx` and `buildfile.ts` read the Build File (`openbuilds_build`, saved as `.openbuilds.md`); find whether anything reads the `.openbuilds.json` that Download writes now. Write what you found.

## Part 1: the words

A new module `src/lib/build/buildWords.ts` with two pure functions:

- `buildWords(portable, posts)`: the title; the outcome; each post's text (`postPlainText` from `thread.ts`), a blank line between posts; then, for each step in the page's order, "Step n. Title" by the number the page shows (SW Decision 15, `pieceLabel` for a piece without a number) and every piece of prose the step holds (its note, its prompt text, any string payload of three words or more), never a code source, a language, an id, a path or a URL. No field names. Built parts and setup under their session's steps, by their `pieceLabel`.
- `buildFile(portable, posts)`: three sections. "What this file is": what OpenBuilds is and how a build is laid out, in the words of CONNECTIVITY.md section 1 and 3 (build, part, session, step and its numbering, harness, model, tool), and how to read the rest (the post for intent, the steps for method, nothing has been run for you). Then "The post". Then the whole build as `toMarkdown` writes it, its first heading made "Build: <title>". The explanation sits in one `*_COPY` constant.

Fix `toMarkdown`'s Cost line while here: it writes "Cost:" with nothing after it when a build has no cost. Write no line then.

## Part 2: the buttons

- **Copy** calls `buildWords` and puts it on the clipboard, with the confirmation and announcement Copy for AI has today.
- **Download** writes `buildFile` as `<slug>.md` (`text/markdown`), through the anchor and object URL `downloadPortable` uses.
- **The file to import.** If Part 0 found that something reads the JSON, or that the Build File is how builds are imported, keep it reachable: Download becomes the menu it already is when a build has a setup (`DownloadMenu`), with "The build, for an AI (.md)" first and "The build file, to import" second; otherwise remove `downloadPortable`. Say which in the report.
- On a phone, the Download sheet's first row is the `.md`.

## Part 3: check

Tests: `buildWords` for the fixture equals `outputs/copy.txt` after the fixture's SW update (write the new expected text into the test and say in the report what changed from the artefact's); it holds no field name, no code, no id; `buildFile` starts with "## What this file is", then "## The post", then "## Build: "; the explanation is not in `buildWords`; a build with no post has no post section; a build with no cost has no Cost line; Copy and Download call them. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
