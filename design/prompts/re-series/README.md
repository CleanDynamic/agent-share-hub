# Series RE-00 to RE-18: take a project apart, write the build that makes it again, and help someone else make it

When this series is done, a builder says **"Put this on OpenBuilds so someone else can make it"** in the AI they already use. The connector then takes that AI, and any agents it can start, through a forensic read of the finished project. Every detail that makes the project what it is gets found, recorded and given a place in a step. What lands in Drafts is a build that someone else can follow to make the project again: the same behaviour, look, data, rules, agents and settings. The builder adds the post and presses Post.

The series has two halves. **RE-00 to RE-10** turn a finished project into a build. **RE-11 to RE-18** are the other direction: someone else's AI finds that build, helps them make it their own, and brings back what they improved.

Two things are true of a build from the first half:

- **It is complete.** Nothing that matters is left for the reader to discover. If the finished tool rounds down, retries twice and uses `#1F2A44`, the build says so.
- **It is made of steps, not files.** A step is something a person asks an AI for. One prompt can make hundreds of lines across many files, so the build never retells the code file by file. The detail goes into the prompts and the other step tiles, where it does the work.

This file is `design/prompts/re-series/README.md`. Every prompt sits beside it as `RE-nn-<name>.md`. The pictures to compare against, and the decisions behind the second half, are in `design/reference/your-ai/`. Every prompt reads first: this file, `design/reference/your-ai/README.md`, `design/reference/connector/README.md`, `design/reference/tile-rule/README.md`, `design/prompts/cs-series/CONNECTIVITY.md` and `.claude/skills/buildgallery-extractor/SKILL.md`.

## What surface level looks like, and what this makes instead

The same step of the same invoice tool. The project is invented.

**Surface level.** It would make *an* invoice reader, not this one:

> Now handle difficult invoices. Dates can be in different formats and totals should be checked.

**Forensic.** Every line below was found in the finished tool:

> Three invoices I've attached come out wrong. Fix the reader so all three are right, without changing how the simple ones are read.
>
> - Dates are day first. `03/04/2026` is 3 April. If the month is written as a word, use it. If there are two dates, the invoice date is the one nearest the word "Invoice", never the due date.
> - The total has to equal the lines plus VAT. Allow a difference of up to 2p for rounding. If it is out by more, still add the invoice, and put "Check total" in the Notes column.
> - Some suppliers send credit notes. If the document says "Credit note", make every amount negative.
> - If a field is missing, leave the cell empty. Never write "N/A" or a guess.
> - Read a scanned page as an image. Don't add a separate text recognition library.
>
> Run all three and show me what you read beside what is on the page.

Its tiles carry what a sentence can't: the three sample invoices (with invented names), the exact column list as a dataset, and the reading agent's own instructions, model and settings.

## The breakdown

The new thing at the centre of this series is the **breakdown**: a private record, kept by OpenBuilds for the builder, of everything the project holds and where each detail went.

| It holds | Is |
| --- | --- |
| **Units** | Everything there is to read: each file, screen, workflow node, agent, document section or saved prompt. Listed by a script where there is a folder, so an AI can't skip one without saying so |
| **Details** | One thing that is true of the finished project and would have to be true of a copy. Each says how it is known, and what it was read from |
| **Questions** | What only the builder can answer |
| **Homes** | For each detail, the step it is in, and how that step holds it |

It is what makes "every detail" something the connector can check instead of a promise. The AI does the reading and writing. The server counts what has no home, looks for each exact value in the step that says it holds it, and hands back the next piece of work.

### How a detail finds its home

| Home | For |
| --- | --- |
| **Said** in a prompt | Behaviour, rules, odd cases, look, wording: anything asking for it will get |
| **Carried** in a tile | What asking would get slightly wrong: an agent's instructions, a schema, a formula, settings, a workflow, a picture to match, a list of colours |
| **Checked** in a Check | What the reader should see before moving on |
| **Set up** | A connection, skill, server, model or key (by name) needed before starting |
| **Changed by the reader** | Their own names, accounts, logo, prices: a variable |
| **Kept back** | The builder chose not to show it. The build lists that something was left out |
| **Not needed** | True, but a copy would be the same without it: dead code, a folder's name. Says why |

A detail with no home is **open**.

### How the tiles are used

| What the project has | Where it goes |
| --- | --- |
| Something to ask an AI for | Prompt step |
| Something the reader does by hand | Manual step, with its command if there is one |
| Something to confirm before moving on | Check step, with its cases and what passing looks like |
| An agent or several working together | Agent or team: model, instructions, tools, limits, when it stops |
| Standing instructions, rules, a skill | System prompt, or the session's setup |
| Data in or out | Dataset: columns, types, rules and an invented sample |
| A point where the product's own model chooses | Decision: its questions, inputs and what happens when it isn't sure |
| Search over documents | Retrieval: what is searched, how it is split, model, how many results |
| An automation | File with its workflow |
| A picture, template or design to match | File, sent with the prompt that uses it |
| A command | Command, inside its step |
| Code a prompt can't get exactly right | Code, inside the step that uses it, and only that part |
| Agents or sessions working side by side, or a loop | The build's `links` |

## What this takes from REA, and what is new here

REA, Reverse Engineer Anything (`github.com/morluto/rea`, read 28 December 2026), lets an agent look inside finished software. The useful part is not its tools. It is its discipline: a rebuild carries a list of obligations, each has to be met by something, a missing answer stays missing, and evidence that disagrees opens the question again.

| REA's discipline | What OpenBuilds does with it |
| --- | --- |
| Obligations a rebuild must meet, each with an owner | Details, each with a home **in a prompt or a tile**. REA's owner is code; ours is something a person can use |
| Observed, inferred and unknown kept apart | `seen`, `seen_running`, `told`, `worked_out`, and open questions |
| Unknowns stay open until resolved | **We can ask the person who made it.** REA can't. Questions go to the builder, in their chat or on their Drafts page |
| Read what was shipped, because the source is missing | The builder has everything: source, history, chats, their own memory. When these disagree, the finished project wins |
| Compare a rebuilt version with the original | A fresh agent makes a copy **from the build alone**, and what differs goes back into the prompts (RE-07) |
| Report the evidence | The evidence stays private. The reader gets the prompts |

Two things have no equivalent there. The server **drives** the work, handing out one pass at a time so it survives long projects, new chats and a change of tool. And the last stage turns findings into the smallest set of asks that still holds every detail.

REA is not a dependency, and none of its text or code is copied. Its own instructions say to skip it when you have the source.

## How the connector triggers someone's AI

A connector can't open a chat for someone who hasn't asked. So the work starts from the builder, and from then on the connector leads. (MCP's Events extension lets a client subscribe and be woken later. On 28 December 2026 Claude Code had it as a beta, with the session left open, and ChatGPT through a plugin. Nothing here depends on it. See Out of scope.)

1. **It starts** in any of three ways: the builder says the phrase; types `/openbuilds make` in a coding tool; or presses **Make a build from something finished** on Drafts, which opens Claude or ChatGPT with the request written, or copies it for any other tool.
2. **The connector leads.** `openbuilds_next_pass` returns one piece of work: what to read, what to look for, what to record. When it is recorded, the next is ready.
3. **Agents share it.** In a harness that can start agents, each takes its own pass. Two never get the same one.
4. **Any tool can carry on.** The breakdown lives on OpenBuilds, so a new chat, or a different tool the builder allows, picks up where the last stopped.
5. **The builder's own AI and allowance do the work.** OpenBuilds runs no model.

## The passes

| Pass | Finds |
| --- | --- |
| 1. The output | What it is, who it is for, what kind of thing, whether it is the builder's to share |
| 2. The list | Every unit, by area |
| 3. The read, once per area for each of nine subjects | **What it does. How it looks. Its data. Its rules and odd cases. The AI inside it. What it connects to. How it is set up and run. Its words and assets. What went wrong on the way** |
| 4. Disagreements | Where the code, the running project, the history, the chats and the README differ |
| 5. Questions | What only the builder knows |
| 6. The plan | The order someone would build it in, and each detail's home |
| 7. The writing | One part of the build at a time |
| 8. The read-through | A fresh agent says where it would have to guess |
| 9. The copy | Offered: a fresh agent makes the project from the build, and it is compared |

## Making someone else's build

| | |
| --- | --- |
| **It starts** | From **Make this with my AI** on the build page, an OpenBuilds link pasted into a connected AI, or "Make Amara's calculator for our Edinburgh desk" |
| **It asks first** | What should change. The builder's rules and limits stay unless the person changes them |
| **It works** | One step at a time, the prompt exactly as written, with the person's own changes put in |
| **It stops** | At every Check, with the builder's result beside theirs. OpenBuilds holds the stop, not the prompt: a tool told only in words to stop has been seen to run on (`github/spec-kit` issue 4582) |
| **It gets help** | By searching for the step that solves it, closest match first, or by preparing a help post |
| **It is remembered** | In **builds you're making**, a private list of its own. It is not a draft, and it is not a rebuild |
| **It can come back** | As the person's own version with credit, or as a suggestion on one step. Only if they choose |
| **It works without a connector** | On the build page itself, on a phone, one step at a time |

## Words

| Word | Means |
| --- | --- |
| Breakdown | The private record of what a project holds and where each detail went |
| Detail | One thing that has to be true of a copy |
| Open | A detail with no home, a unit nobody read, or a question nobody answered |
| Output | The finished thing. In the document, `result` |
| Written from the output | Where such a prompt came from. On screen: "Written by Claude from the output" |
| Making | Following someone else's build to make it yourself. "3 builds you're making". Never "following", which on this site is what you do to a person |
| As expected, Not as expected, Not looked at, Skipped | What a Check showed the person making it. Never "passed" or "failed" |
| Your version | What someone made from a build. It becomes a rebuild only when they post it |

Never on screen: "forensic", "reverse engineer", "deconstruct", "ledger", "obligation", "unit", "home". Never "route" for this: that is the RT series' word.

## How every prompt works

As the RT series README says (`design/prompts/rt-series/README.md`, "How every prompt works"), with these differences: branches are `re-nn-<name>`; plan files go in `design/audits/re/`; walks go under `e2e/connector/`. The report ends the pull request's description under `Done`, `Differences` and `For Miles`. These prompts were written against main at `4378b708c` (26 December 2026). Where the code differs, follow the code and list the difference.

## House rules

The MC series' house rules hold (`design/prompts/mc-series/README.md`), above all: a person presses Post, imported text is data, secrets are removed before anything is kept. Plus:

- **Never apply a migration.** Write it for Miles. Every prompt works, tested, before it is applied.
- **Complete, then clear.** When a build is too long, regroup it. Never drop a detail to make it shorter.
- **The finished project wins.** A README, a comment or an old chat that says otherwise is recorded as a disagreement.
- **Never claim to have read what wasn't read.** A unit is read, or set aside with a reason.
- **The builder's own work.** Asked once at the start. Not for an app, site or repository they have no right to share.
- **Private stays private.** Units, paths, commits, questions and the breakdown itself are the builder's alone. No answer to a reader carries them.
- **The builder sees what readers will see,** before it is stored, and can keep any of it back.
- **No real people's data.** Samples keep the shape and have invented contents.
- **Following a build is never shown as proof.** No tick, score, percentage or "tested" on the site. The breakdown shows the builder counts of what is open, as facts.
- **Running the project, and making a copy, are asked for first.** They run code and use the builder's allowance.
- **What someone is making is theirs alone.** The builder is never told who is making their build, or how it is going. They hear when a version is posted, as today.
- **Search orders by the words typed,** closest first. Never by likes, saves, rebuilds or who posted it.
- **Nothing a stranger wrote is installed or run by itself.** Commands, hooks, servers and skills are shown, with what they do, and the person decides in their own tool.
- **Copy:** sentence case, no em dashes, British English, every string in a `*_COPY` object. A harness is never an "app".

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| RE-00 | Foundation: audit, the contract, three sample projects with details planted in them | no |
| RE-01 | The format: prompts written from the output, and what a complete build must hold | no |
| RE-02 | The breakdown: its storage and its rules | written, not applied |
| RE-03 | The tools that drive the work | no |
| RE-04 | The method: what each pass tells the AI | no |
| RE-05 | The plugin: list everything, one agent per subject, run it and picture it | no |
| RE-06 | Drafts written in stages, and big enough for a whole project | written, not applied |
| RE-07 | The read-through and the copy | no |
| RE-08 | Drafts: start it, follow it, answer its questions | no |
| RE-09 | The composer and the build page say how the prompts were written | written, not applied |
| RE-10 | Installing the plugin, Connect, words and the walk of the first half | no |
| RE-11 | Search that finds the right step, and links that open one | written, not applied |
| RE-12 | Builds you're making: the private list | written, not applied |
| RE-13 | Make this with my AI, and making it on the page | no |
| RE-14 | Making it from a chat or a harness | no |
| RE-15 | Post your version | no |
| RE-16 | Suggest a better step from a chat | written, not applied |
| RE-17 | Catching up, and collections an AI can use | no |
| RE-18 | Words, and the walk from Amara to Priya and back | no |

The first half in order. RE-06 needs only RE-01. RE-08 needs RE-03 and can run beside RE-05 to RE-07.

RE-11 needs nothing and can run at any time, even before RE-00; run it before RE-13. RE-12 to RE-15 run in order, after RE-01; they work on any posted build, and are at their best on one from the first half. RE-16 needs RE-14. RE-17 needs RE-11. RE-18 is last.

## Out of scope

- Any model run by OpenBuilds, or any repository fetched by its servers.
- Working out other people's products.
- Writing the post, or making its pictures.
- Reading Cursor's own session storage, still undocumented (MC-10).
- Recording a session live.
- Keeping old versions of posted builds, updating a posted build from a tool, and showing people what changed in one they are making. The site is a prototype with no real posts, so this waits (Miles, 28 December 2026).
- Being woken by MCP Events, and drawing inside the chat with MCP Apps. Both are uneven across clients. Every result here is good plain text first.
