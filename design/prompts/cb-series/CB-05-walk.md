# CB-05: the whole walk

Branch `cb-05-walk`. Pull request title: **CB-05 Code blocks, checked everywhere**.

Runs after CB-01 to CB-04 have merged. It fixes what it finds and adds nothing new.

## Part 0: plan

Write the audit. Search `src/` for a component that still looks for ``` itself, and for the words "pre-wrap" and `<pre`. Each one either uses `src/components/code/`, or is listed with the reason it doesn't.

## Part 1: the example, end to end

One walk under `e2e/code-blocks/`, on desktop and phone, in Dusk and Noon, with the reference's example. Take each scene and put it beside its Proposed picture. Use the sample data the existing walks use.

## Part 2: what the prototype got wrong

One test on the real page for each:

- Find a word that is only inside a code block: it is marked, scrolled to and counted once.
- Make the build with a value filled in inside a block.
- Read a prompt with words to change, in words and in a block.
- An untitled prompt that starts with a block, folded and open.
- A post, a comment and a message that start with a block, in every list, search result and Library row that names them.

## Part 3: hands and keyboards

- **Copy:** each block's gives its code; each step's gives the stored text.
- **Keyboard:** every block and its Copy can be reached, in reading order, with the ring in view. In a viewer, Left and Right scroll a focused block and don't change the step.
- **Phone:** dragging a block sideways scrolls it and never moves to the next step or closes the sheet. Dragging up or down over one scrolls the page.
- **Width:** at 320 and 390, and at 200% zoom, no page scrolls sideways.
- **Accessibility:** the site's own walk (`e2e/a11y/`) passes on the pages with blocks, in both themes.

## Part 4: size and speed

- `npm run audit:size` against CB-00's figures.
- `highlight.ts` is in no file the first page or Home downloads before code is on screen.
- The longest sample build opens as fast as on `cb197affb`, all steps expanded. Give both times.

## Part 5: words

Add **Code block** to `CONNECTIVITY.md`'s terms: "Code inside someone's words, with its language and its own Copy". Mark the series done in `CLAUDE.md`.
