# CB-04: the build's post

Branch `cb-04-the-post`. Pull request title: **CB-04 Code in a build's post**.

The target is `post-*`.

## Part 0: plan

Write the audit. Check that a code block's `attrs.language` survives saving, checking and reading (`src/lib/build/thread.ts` and the server's own check). If something drops it, report where: don't change a server check here.

## Part 1: reading

`PostBody.tsx`: its `codeBlock` draws `CodeBlock`, with `attrs.language`. Spacing around it is the post's own. In a feed or a folded post it takes the same room as now, and Copy never opens the post.

Look at every user of `PostBody`, the picture viewer's items included.

## Part 2: writing

The box itself stays as it is: text being typed.

- Typing ```` ```ts ```` and a space already starts a block and keeps its language. Test that it does, and that the post then says TypeScript.
- **Code** in the format bar makes a block with no language, which reads **Code**.
- Text pasted with ``` fences becomes blocks with their languages, through `partsOf`. Text with no closed fence pastes as it does today. Undo takes the paste back in one press.

## Part 3: posts already written

A post saved before this, with ``` typed in ordinary paragraphs, keeps its words. Don't join paragraphs into blocks when reading. Say in the report how many sample posts have them.

## Done when

- The pictures match on desktop and phone, in both themes.
- Tests cover a block with a language, with none, with one the site doesn't know, an empty block, and pasting.
