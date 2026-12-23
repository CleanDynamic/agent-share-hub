# Logos for every tool, model maker and stack entry: reference for LG-00 to LG-04

These are the names the site shows, with no logo shown on screen for most of them today:
- **The tool list:** `src/lib/tools/registry.ts`, 87 entries.
- **The model makers:** `MODEL_MARKS` in `src/lib/models/marks.ts`, 25 labs.
- **The classification lists:** the stack facet in `src/lib/classify/taxonomy.ts`.
- **The old upload page's picker:** `src/components/WorksWithPicker.tsx`, reached only by `/upload/blueprint`.

They make 251 rows in `logos.csv` (16 December 2026).

| Status | Rows | Meaning |
| --- | --- | --- |
| has it | 75 | Drawn with a logo today, and the logo is right |
| add | 137 | A logo exists: in the Lobe pack at 1.107.0, or as a file in `files/` |
| missing | 39 | No open library has a mark; the file has to come from the company |

RT-09 added 90 rows at the end of `logos.csv` for the December 2026 research's products and model makers (note `RT-09`): 27 add, 55 has it,
8 missing. The missing ones are Leonardo.Ai, Freepik, Conductor, Conductor Cloud, Browserbase, Base44 backend, ScaleDown Agent and
Letta Code. HeyGen, already missing above, is now in the tool list too.

## The files

| Where | What |
| --- | --- |
| `logos.csv` | Every row, with its columns (listed below) |
| `files/` | 83 SVGs not in the Lobe pack (`raspberry-pi.svg` stays here but is not used), plus `julia-mono.svg` and `arduino-mono.svg` (LG-04), which replace `julia.svg` and `arduino.svg` in the site. A `-mono` file is one colour and is drawn as a mask over the ink |
| `pictures/from-the-lobe-pack.png` | The 52 pack logos the rows will use. `muse-color` and `typesafeai` are new in 1.107.0 |
| `pictures/new-files.png` | The 83 files in `files/` |

The columns of `logos.csv`:
- **name;**
- **where:** which list holds it;
- **status;**
- **today:** its key now;
- **logo:** the key to use;
- **file;**
- **source;**
- **note.**

## Sources and licences

- **Lobe Icons** (`@lobehub/icons-static-svg`): MIT. The repo has 1.95.1. LG-00 moves it to 1.107.0.
- **gilbarbara/logos** (through `@iconify-json/logos`): CC0, full colour.
- **Simple Icons** (through `@iconify-json/simple-icons` 16.41): CC0, one colour.
- **theSVG** (`@thesvg/icons` 4.1.4): MIT.

Every mark is its owner's trademark. It is shown only to name the product, never recoloured, cropped or redrawn.

## Rules the rows follow

- **A logo names the product.** Where there is none, it is the maker's own mark, never a different product's:
  - Muse and Muse Code take Meta's Muse mark;
  - Veo takes DeepMind's mark;
  - Llama and CUDA take their maker's mark;
  - MLX takes Apple's mark.
- **Alibaba takes `alibaba-color`.** Today its models show Qwen's mark.
- **Gmail takes Gmail's mark.** Today it shows the plain `mail` glyph.
- **Excel keeps the Microsoft mark,** because no open library has Excel's.
- **An icon is used over a wordmark.** Go, JAX, Aider, Pipedream and Flowise have only a wordmark, so their wordmark is used.
- **Rows that are one product share one logo:**
  - Postgres and PostgreSQL;
  - Hugging Face and Transformers.
- **Windsurf takes Devin's mark; Codeium takes the Windsurf mark.** Windsurf became Devin Desktop on 2 June 2026, so the name
  Windsurf finds Devin Desktop and its `devin-color`. Codeium, the company that made Windsurf, keeps the `windsurf` mark.

## Still missing

These are in no open library checked. Their files have to come from each company's press or brand page.

- **tool list:** Base44, Character.AI, Gamma, Letta, ScaleDown Classify, ScaleDown Compress, ScaleDown Extract, ScaleDown Summarize.
- **classification:** SQL, Stata, pgvector, Raspberry Pi (its file was removed after LG-01: the full-colour mark did not suit Dusk).
- **old picker only:** Bardeen, Botpress, Consensus, Copy.ai, Elicit, Gumloop, HeyGen, Jan.ai, Jasper, KoboldCpp, Leonardo AI, Lindy AI, Msty, NightCafe, Playground AI, Relevance AI, SciSpace, Stack AI, Synthesia, Tabnine, Text Generation WebUI, Typebot, Voiceflow, Writesonic, You.com, llamafile.

Character.AI's theSVG file is only its wordmark, so it is counted as missing. SQL has no brand. Base44 is listed twice, as a tool and as a model maker.
