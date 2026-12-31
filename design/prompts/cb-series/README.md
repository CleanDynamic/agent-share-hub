# Series CB-00 to CB-05: code blocks

Today a prompt, a response, a comment or a reply shows its ``` marks as plain text, and no code on the site has colours. This series draws code as code everywhere people read it.

The reference is `design/reference/code-blocks/`: its README holds the measurements, the colours and what the prototype got wrong; `pictures/` holds Today and Proposed on the real pages; `source/` holds tested code to start from.

This file is `design/prompts/cb-series/README.md`. Every prompt sits beside it as `CB-nn-<name>.md`. Every prompt reads this file and the reference's README first.

It can run now. It changes no stored data and has no migration.

## How every prompt works

- **One Claude Code session** on `CleanDynamic/agent-share-hub`, default branch. Pull main first.
- **Branches and pull requests:** branch `cb-nn-<name>`, a commit at the end of every part, and one pull request titled as the prompt says.
- **Plan first.** Part 0 writes `design/audits/cb/cb-nn-before.md` with:
  - `Assumptions`: each fact the prompt states about the code, checked;
  - `Plan`: `Part n: what changes -> verified by: which test`.
- **The file on disk wins.** These were written against main at `cb197affb` (30 December 2026). Where a name differs, follow the code and list the difference. Never invent a token, a component or a function.
- **Surgical.** Every changed line traces to the prompt.
- **Questions.** Miles is not watching: take the safer reading and put the question in the report.
- **The report** goes at the end of the pull request description: `Done`, `Differences from the prompt`, `Questions`, `Checks run`, `Pictures` (each beside the reference picture it matches).

## House rules

- **One owner.** `src/lib/code/` reads code and `src/components/code/` draws it. No other file looks for ``` or picks a colour for code.
- **What is stored never changes.** This is drawing only. Every Copy that copies a whole prompt, response, comment or step still gives the stored text exactly, marks included.
- **Never HTML.** Every character is a React text child. No `dangerouslySetInnerHTML`.
- **No new dependency,** no new colour, no hex.
- **Marks win over colours.** A line with a found word, a word to change or a filled-in value is drawn plain with its marks. Other lines keep their colours.
- **Compared text stays as written.** Suggested edits, rebuild comparisons and anything else drawn with `MarkedText` or a changes view keep their ``` marks, because the marks may be the change.
- **Text being typed stays as typed.** No box someone writes in changes.
- **A block is not a paragraph.** A `<p>` that can hold one becomes a `<div>` with the same style and test id.
- **Copy text:** sentence case, no em dashes, strings in a `*_COPY` object.
- **Size.** The colouring must not join the first download. Where `scripts/check-size.mjs` already fails on main, record its figures before and after: no figure may go up by more than 5 KB.
- **Tests:** `npm test` after every part. Before the pull request, `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit`. If a check already fails on main, say so with the same failure from main beside it.

## Order

| Prompt | What it does | Needs |
| --- | --- | --- |
| CB-00 | The reader, the colours, and the two parts that draw them | |
| CB-01 | Steps: tiles, the step viewer, sessions, the prompt window | CB-00 |
| CB-02 | Code tiles, files, the code viewer, markdown files | CB-00 |
| CB-03 | Comments, replies, posts, messages, and previews of them | CB-00 |
| CB-04 | The build's post | CB-00 |
| CB-05 | The whole walk: Find, copying, keyboards, phones, size | CB-01 to CB-04 |

CB-01 to CB-04 can run on separate branches once CB-00 has merged.

## Decisions

1. **Only code is drawn differently.** Headings, bold and lists in a prompt stay as typed. A prompt is shown as it was sent.
2. **A fence never closed stays as typed.** Nothing is guessed.
3. **No language is guessed.** A block says its language only when its writer did. A file's comes from its name.
4. **A folded tile shows words only.** Its code comes when it is opened. A step that is only code shows its first line.
5. **References inside code are not links,** and an output's name inside code is not a chip.

## Not in this series

- A button that writes a code block in a comment box. Typing ``` works.
- Colours in the boxes where code is written.
- The older article, blog and document pages.
