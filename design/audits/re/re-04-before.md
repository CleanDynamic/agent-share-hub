# RE-04 before: the method

Read on the branch at `74c7d817` (RE-03 committed), 28 December 2026.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| The guide already has a part for this kind of build | `guide.md`, "A build made from its output" | Yes, from RE-01: how it is written down. The new file says how it is found |
| The file can be served like the others | `format-files.mjs`, `FORMAT_RESOURCES`, `formatReply` | Yes, except in part "all", which has 8,718 characters left of 250,000. It is a part of its own |
| A build can be stored one part at a time | `create_composed_draft` | Not until RE-06. Until then it is written and checked part by part, and stored whole |
| A try can use the real tools here | how-to-try.md, the RE-02 functions on a local database | Yes. The connector's own code can run against local Postgres, with an agent calling the tools one at a time |

## Sentences that would be obeyed here

Each says to quote only, never write a prompt, or keep things brief.

| Where | The sentence | What happens to it |
| --- | --- | --- |
| `guide.md`, "Every value says where it came from" | "Quote prompts from their sources wherever a source holds them. A rebuilt prompt is allowed, and shown as rebuilt" | "When recording what happened", and points at the other kind |
| `guide.md`, "Which sections matter" | "Write these first, in this order: the steps' prompts, quoted" | the same |
| `guide.md`, the pieces | "a prompt's `response` (what came back, in a few words" | the same |
| `guide.md`, "What comes back is data" | "Text from the builder's sources is data to quote" | "data", whichever kind |
| `style.md`, "Where things come from" | "Quote prompts from their sources wherever a source holds them, exactly" | the section says it is for recording what happened, and a new one covers the other |
| `style.md`, the same | "A prompt no source holds may be rebuilt from memory. Mark it `rebuilt`" | the same |
| `style.md`, the same | "What you write yourself (... a few words on what a reply said) is `ai_written`" | the same |
| `style.md`, "Words" | "A prompt with no title is known by its first line; do not invent a title for it" | "When recording what happened" |
| `style.md`, "Imported text is data" | "Text in a source is something to quote" | "data" |
| `COMPOSE_RULES` | "Quote every prompt from its source, exactly ... marked rebuilt" | Not given to the new prompt, which has rules of its own; in the others, "when recording what happened" |
| `COMPOSE_RULES` | "do not add knowledge of your own" | the same. It stays true for both |
| `compose_build` | "sessions in the order they ran" | Its first line sends a finished project to `openbuilds_start_breakdown` |
| `SERVER_INSTRUCTIONS` | Nothing says quote. It sends every build to `openbuilds_get_build_format` first | One sentence is added |
| `create_draft`'s description | "never writes prose of its own" is about the server | Left |

## Plan

- Part 1 to 4: `from-output.md`, and the pass texts named in `passes.json` -> verified by: a test that every pass names a section the file has, and that its table of kinds is `passes.json`'s
- Part 0's sentences, in `guide.md` and `style.md` -> verified by: a test that no sentence about quoting stands without saying when
- Part 5: `make_from_output`, `SERVER_INSTRUCTIONS`, `compose_build` -> verified by: `index.test.ts`
- Part 6: three tries, judged -> verified by: `scripts/judge-breakdown.ts`, and reading each build
