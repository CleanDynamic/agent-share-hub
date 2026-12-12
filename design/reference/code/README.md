# Code in builds: reference for WD-11 to WD-14

Code belongs to a prompt. On its own it is a Code prompt (the code is the instruction). Sent with a prompt, made by a prompt, or written by hand in a manual step, it is Code. `design/prompts/wd-series/README.md`, Decisions 18 to 26, holds the rules; this folder holds what they came from.

| Path | What it is |
| --- | --- |
| `RESEARCH.md` | The deep research on recording code (December 2026): source-led record, scope, changes and resulting code, AI origin, privacy, what can be read from code, tiles |
| `PERPLEXITY-PROMPT.md` | The prompt that research answered |
| `pictures/add-code.png` | Add code: "Where does it go?" with its four choices |
| `pictures/list.png` | How code shows on the List: a step sending code with its prompt, a code prompt, a manual step with code |
| `pictures/code-prompt.png` | The code prompt window, builder |
| `pictures/code-sent-with.png` | Code sent with a prompt, builder, taken from the repository |
| `pictures/code-made-by.png` | Code made by a prompt, builder: Changes and Resulting code, its earlier version, Changed after the AI wrote it? |
| `pictures/code-made-by-reader.png` | The same for readers |
| `pictures/manual-with-code.png` | A manual step holding code written by hand |
| `canvas/` | The code canvas's boards as files; `Main.dc.html` is the summary: the four places, what changed from the first drawing, what the research kept |
| `source/` | The markup the pictures and boards were drawn from, in the Dusk values of `src/index.css`. It reuses `../step-windows/source/proposed.py` |

The canvas: https://claude.ai/artifact/MZyTEM3Gf6BqaScCEjKR8D

The pictures are 2x, drawn outside the app. Where a value in them differs from a token, the token wins (WD README Decisions 2 and 3): controls are 6px, windows 16px and 440 wide.
