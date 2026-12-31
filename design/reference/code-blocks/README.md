# Code blocks: the reference

Code inside someone's words is drawn as code: its own block, with its language, a Copy button and colours. `Inline code` stands out in its sentence. The site's other code (tiles, files, the code viewer) takes the same colours.

Everything a session needs is in this folder.

## Pictures

`pictures/<scene>-<size>-<when>-<theme>.webp`: `d` desktop or `p` phone, then `b` Today or `a` Proposed, then `d` Dusk or `n` Noon. `step-p-a-d.webp` is the step viewer on a phone, Proposed, Dusk.

| Scene | Shows | Prompt |
| --- | --- | --- |
| `page` | A step open on the build page | CB-01 |
| `step` | The step viewer | CB-01 |
| `tile` | A code tile | CB-02 |
| `viewer` | The code viewer | CB-02 |
| `comments` | A comment with a test in it | CB-03 |
| `reply` | A reply in OpenBuilds | CB-03 |
| `post` | The build's post | CB-04 |

They were taken on the site's own pages at `cb197affb`, with the sample data in `e2e/reposts/sample`. Match the look and the behaviour, not the page around it.

## The block

| Thing | Desktop | Phone |
| --- | --- | --- |
| Fill, edge, corners | `t.well`, 1 px `t.hairline` inset, 8 | the same |
| Header height | 32 | 44 |
| Header text | 13/18 `t.label`: the language on the left, Copy on the right | the same |
| Copy | 24 high, 6 corners, 14 icon, 13/500 `t.text2`; hover fills with `t.control` | 44 high |
| Code | DM Mono 13/20, `t.text`, 8 above, 12 either side, 10 below | 12.5/20 |
| Space above and below | 10 from the words | the same |

- A long line scrolls sideways inside its block. The page never moves sideways.
- No line numbers: a pasted snippet's lines aren't the file's. Files and code tiles keep theirs.
- A block with no language says **Code**. One the site doesn't know shows its name as written, uncoloured.

**Inline code:** DM Mono at 0.88 em, 2 by 5 padding, 4 corners, `tokenAlpha("label", 0.18)`. It wraps with its sentence.

## The colours

All are tokens the site has. Contrast on the well, worked out from `src/index.css`:

| Part | Token | Noon | Dusk |
| --- | --- | --- | --- |
| Comment | `t.label` | 6.2 | 5.8 |
| Keyword, tag, CSS property | `--kind-comment` | 6.3 | 7.4 |
| String | `t.evidence` | 6.3 | 10.1 |
| Number, CSS colour | `--kind-published` | 5.0 | 8.1 |
| Call, YAML key | `--kind-topic` | 5.1 | 9.0 |
| Added, removed (`diff`) | `t.evidence`, `t.dangerText` | 6.3, 6.5 | 10.1, 6.5 |

Everything else is `t.text`. Coloured: TypeScript, JavaScript, JSON, CSS, Python, Shell, YAML, TOML, environment files, SQL, HTML and its relatives, and `diff`.

## Source

- **`source/fences.ts.txt`** cuts words into words and code. **`source/highlight.ts.txt`** colours code. **`source/code.test.ts.txt`** is their 45 tests, all passing. CB-00 copies these three into `src/lib/code/` as they are. They import nothing; together they are about 3 KB compressed.
- **`source/prototype.patch.txt`** is how the pictures were made, against `cb197affb`. Read it to see where each place draws its words. **Don't apply it**: its parsing and its shortcuts are replaced here.
- **`source/capture.spec.ts.txt`** took the pictures, and holds the example's words.

## What the prototype got wrong

The prompts fix each of these. They are why the patch isn't the answer:

1. **Parsing.** It missed Windows line endings, `~~~`, empty blocks and longer fences, and kept a list's indentation inside the code. An apostrophe typed as a mark ("it`s and that`s") became code. `fences.ts` handles them.
2. **Find.** A word found inside a code block was not marked.
3. **Words to change.** A prompt with changed words marked fell back to raw marks for its whole text.
4. **Values filled in.** While someone is making the build, `MakingText` drew the raw text.
5. **Code across lines.** The code viewer coloured each line on its own, so a comment or string over several lines lost its colour.
6. **Folded tiles.** An untitled prompt could say its title twice.
