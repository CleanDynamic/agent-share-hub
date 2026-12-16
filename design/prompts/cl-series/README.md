# Series CL-00 to CL-11: classification that says what it describes

This series makes every classification label say what it describes and where it came from, and adds the depth app builders and ML builders asked for without crowding the screen.

Today the labels mix up four things:
- what was used while building;
- what the finished result is;
- what the result needs when someone uses it;
- what a reader must do to rebuild it.

The causes are in the code:
- **Rules guess from one tile** (`src/lib/classify/derive.ts`):
  - a live link makes a Web app (line 281);
  - one agent makes an Autonomous agent (305), two make a Multi-agent system (303 to 304);
  - any Decision makes an AI feature in a product (306);
  - an MCP tool plus a created repository makes an MCP server (311);
  - a deployed build with an agent "Runs on AI" (325 to 331);
  - the least guarded agent makes the whole build Fully autonomous (432 to 440), and Fully autonomous means No review (451);
  - a repository link means Writing code, and no code evidence means No coding (460 to 466).
- **Missing evidence becomes a negative:** No review, No coding, Free.
- **"Regulated area"** is any tax, law or medicine subject, or health, financial or child data (`regulatedArea` in `facets.ts`).
- **Suggestions match single words out of context.** The inheritance tax build is suggested Setting: Charity from "36% charity rate", and Task: Code because it is a web app (`suggest.ts`).
- **Ids are made from paths** (`parse` in `taxonomy.ts`), so no value can move without breaking stored builds.
- **Lists are thin or mixed:**
  - Techniques mixes prompting, tasks and architecture;
  - Setting mixes roles, organisations and activities;
  - Modality is ten hand-written transformations;
  - the ML side has almost no training, inference or compute vocabulary;
  - synonyms are capped at five.

The reference is `design/reference/classification/`:
- its pictures are the target;
- `register/register.csv` is the merged list of every value;
- `register/migration.csv` says what every value in the code today becomes;
- `register/rule-tests.csv` holds the 74 test cases for the rules;
- `research/` holds the two audits and their tables, as received.

This file is `design/prompts/cl-series/README.md`. Every prompt sits beside it as `CL-nn-<name>.md`.

Every prompt reads these first:
- this file;
- `design/reference/classification/README.md`;
- `design/prompts/cs-series/CONNECTIVITY.md`;
- `design/prompts/wd-series/README.md` (the window recipe).

## When it runs

- **CL-00 to CL-05 can run now.** They touch only the classification code, its lists and the Result tile.
- **CL-06 runs after AG-09 has merged.** It reads AG's Manual steps (a person approving), Checks (a model reviewing) and tool calls.
- **CL-07 to CL-11 run after CL-06.**
- If a prompt it relies on has not merged, stop at Part 0 and say which.

## How every prompt works

As the RT series README says (`design/prompts/rt-series/README.md`, "How every prompt works"), with these differences:
- branches are `cl-nn-<name>`;
- plan files go in `design/audits/cl/`;
- walks go under `e2e/classification/`.

These prompts were written against main at `359d41508` (16 December 2026). Where the code differs, follow the code and list the difference.

## House rules

As the RT series README says, plus:
- **Read the register, don't retype it.** Every value, label, search term, parent and rule comes from `register/register.csv` through the generated module CL-03 makes. Never copy values into code by hand.
- **Ids never change** (Decision 6). A test lists every id in the code today, and it must stay green in every prompt.
- **Missing is never no** (Decision 9). A rule that can't tell gives no value, and the answer reads "Not recorded". A negative ("No human review reported", "No code changes needed", "No paid service required") is only ever the builder's answer, or the result of a complete route the builder confirmed.
- **Say where it came from.** Every shown value carries its source: You said, From n steps, Corrected, or From the file. A value that was only configured is never shown as having happened.
- **No verdicts.**
  - Nothing here grades a build.
  - No pass or fail, no score, no "compliant", "safe" or "approved".
  - No contradiction lines for readers (Decision 10).
- **The step windows' recipe.** Every window this series draws uses the WD shell and its pieces (`modalRecipes.tsx`, `windowHeaderStyle`, `IconSquare`). The reference README lists the measures.
- **Read, never run.** An imported file (`package.json`, a lockfile, a notebook, a ComfyUI or n8n export, a model card) is parsed as text. Never execute it, install from it, unpickle it or call what it names.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| CL-00 | Foundation: audit, the words, the states, the walk | no |
| CL-01 | Ids that never change: explicit ids, a frozen list of today's ids, parents that can move | no |
| CL-02 | Stop the wrong labels: the ten rules, missing is never no, Regulated area goes | no |
| CL-03 | The register: one generated module, every list's new values and words, search terms and bridges | no |
| CL-04 | The record: split lists, states, tool roles, a dated cost estimate, version 2 | written, not applied (facets for moved values) |
| CL-05 | Results that count: which results are the build's, and one main result | no |
| CL-06 | Actions and review from the steps: per action, a person or a model | no |
| CL-07 | The classification window: the builder's window and the reader's | no |
| CL-08 | Filters: six groups first, the rest behind More, roles and Any or All for tools | no |
| CL-09 | Cards, the table, the build page and the card lines | no |
| CL-10 | ML facts: models, training, compute, evaluation, Based on | no |
| CL-11 | Words, cleanup and the walk | no |

CL-01 to CL-04 run in order. CL-05 can run beside CL-04. CL-08 and CL-09 can run in parallel once CL-07 has merged.

## Decisions

1. **One register, one label per concept.**
   - The two audits used different words for the same things: the build-method lists share no labels at all, Result differs on 16 against 8, and the technique lists share only 11 labels. The register keeps one label for each concept.
   - The label on screen is the plain one. The specialist term ("Few-shot examples", "Reranking", "QLoRA") is a search term, so searching for it finds the value.
   - A concept can sit under more than one heading. It has one id; the extra headings are browse paths.
2. **Names with brackets stay whole.**
   - "Adapters (LoRA)", "Language (NLP)", "Retrieval (RAG)" and "Text analysis (NLP)" are one value each.
   - The general audit split them in two. The register takes those rows from the technical audit.
3. **The site's words win.**
   - Reproduction becomes "Based on": a paper's method, a paper's experiment, a model card example, a benchmark, a method rewritten. It records the target and what the builder changed, never a result status.
   - "Reproduction package" is left out: its notebook, dataset or model is the result.
   - Users, revenue and evaluation scores are not recorded for readers.
   - Fields of study keep their standard names ("Formal verification", "Proof assistants", "Reproducible computing"). They name a subject a build can be about, never a claim about the build.
4. **Where both audits have a version of a list, the plainer one is taken.** The stage list ("Trial use", not "Pilot or trial"), the action-control list ("You direct each step"), where it ran, and model access.
5. **The states are the step windows' four.**

   | Audits | On screen |
   | --- | --- |
   | not stated | Not recorded |
   | (none) | Unknown: the builder said they don't know |
   | not applicable | Not applicable |
   | not shared | Not shared |

   They are states of an answer, never values in a list. The register leaves "Not stated", "Not applicable" and "Not assessed" out of every list for that reason.
6. **Ids never change.**
   - Every id in the code today is kept, including when its label changes or it moves under another heading.
   - Only new values get ids: readable slugs, fixed once written.
   - A split keeps the old id readable on old builds, labelled as it was, and asks the builder to choose a successor. It never selects all of them.
   - The audits' random ids are not used.
7. **Old age and cost-band values stay readable and are never offered.** All ages, 13 and over, 18 and over, and the three "Extra usage" bands label old builds as they did. They are never offered, suggested or searchable.
8. **Every worked-out value says what it describes.** The scope is one of three:
   - **Made with:** how the work was made, such as the coding agents that wrote it;
   - **Result:** what was made and how it behaves when used;
   - **To rebuild:** what a reader needs.

   Coding subagents that wrote a report don't make the report a multi-agent system.
9. **Missing is never no.** See House rules.
10. **Every worked-out value can be corrected.**
    - Today only four lists can be disputed (`DISPUTABLE_FACETS`). Every worked-out list can be from now on, with a reason.
    - The correction is kept beside the evidence, never over it.
    - The builder sees where a correction and the steps disagree, in their own window. Readers never do. OpenBuilds records how something was made; it is not proof (CONNECTIVITY.md).
11. **Six groups first.**
    - Filters show Result, Subject, Tools, To rebuild, Actions without approval and AI when used.
    - Everything else is under "More · n".
    - Specialist lists (training, inference, compute, model architecture, Based on) sit under More's "For ML builds" and are found by search.
12. **Subject and Task are the builder's.**
    - Steps and words may suggest them, but never set them.
    - A suggestion needs more than one word out of context (CL-03 Part 5).
    - Using a tool or technique never sets a subject. A build that uses Supabase is not about databases; a build that teaches row-level security is.
13. **The card lines.**
    - **Line 1:** the main result, two tools the builder pins from the route a reader takes, and the code changes needed.
    - **Line 2:** Subject, Task, and the use context where it adds something.
    - **At most one notice,** in this order: sensitive use, paid service, sends without approval, AI needed when used.
14. **Sensitive use replaces Regulated area.** The builder chooses it, and steps may suggest it. It reads "Sensitive use: <use>", and its line says "OpenBuilds has not assessed it." Information handled is a separate list: handling health information and making a health decision are different facts.
15. **Tools carry a role and a relation.**
    - **Role:** what a tool did in this build ("Supabase · Authentication").
    - **Relation:** mentioned, used, required, optional, or made here. A prompt that says "don't use Python" doesn't put Python in the tools.
    - The Claude app and the Claude models stay separate entries, as they are today.
16. **Cost is two things.**
    - **What a reader must pay:** no paid service, a subscription, usage charges, a one-off purchase, or existing institutional access.
    - **A dated estimate:** amount, currency, what it is for (rebuild, run, use), the workload it assumes, and the date.

    The GBP bands are display only.

## Words this series changes

Add these to CONNECTIVITY.md in CL-00.

| Today | Becomes |
| --- | --- |
| Field | Subject |
| What was built | Result |
| Setting | Use context (with Audience, Research context and Organisation type) |
| Role of AI | AI to make it, and AI when used |
| Modality | Inputs and outputs |
| Build method | How it was built |
| Autonomy | Actions without approval |
| Tools and stack | Tools |
| Data handled | Information |
| Human oversight | Review |
| Age suitability | Content notices |
| Skill needed | Code changes, and Setup |
| Cost to run, Cost to use | Paid service |
| Regulated area | Sensitive use |
| Facets shown | Labels shown |
| Classification (the filters group) | About the build |

CONNECTIVITY.md's Result row says "One per build". It becomes: "What the whole build made. A build can make more than one; the builder marks one as main."
