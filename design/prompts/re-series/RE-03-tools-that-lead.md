# RE-03: the tools that drive the work

Branch `re-03-tools-that-lead`. Pull request title: **RE-03 the connector leads a breakdown, one pass at a time**.

## Part 0: plan

List the server's tools today, how `guard` checks switches, how descriptions are kept short, and what RE-00 found about results that say what to do next.

**Decided, 28 December 2026** (`design/audits/re/re-00-before.md` has why). A pass is work, not behaviour. `next_pass` returns which units, which subject, what to record and what done looks like. Where the list below says "what to look for", it names the section of the published method (RE-04) and never carries new guidance of its own. It names only this server's tools, for work the builder asked for in that chat, and nothing read from the project is part of it. Its description says what it returns.

## Part 1: five tools

All prefixed `openbuilds_`, each with its four annotations, `outputSchema` and a short description in the contract's style.

**`start_breakdown`**: starts one, or picks one up. Takes what the thing is, its kind, and that the builder says it is theirs to share; or a `breakdown_id`. With none given and one in progress, returns those in progress, so the AI asks which. Returns the id, where it stands and the first pass.

**`next_pass`**: returns one pass to do now:

- what to read: the units, by key and name;
- what to look for, from RE-04, for this subject and kind of output;
- what to record, and what done looks like;
- how many passes are left, and whether others can run beside it;
- for `limit` above 1, several, for a harness that starts agents.

It chooses by the README's order and by what is open. A pass is lent to its caller for 30 minutes and then offered again, so an agent that stops loses nothing. When nothing is open, it says so and names the last steps.

**`record_findings`**: units, details, questions, answers, homes and `pass_done`, any of them, up to 200 in a call. Idempotent by key. Returns counts, what was refused and why, and what this pass still leaves open. `pass_done` with units unread is refused, naming them.

**`check_breakdown`**: `openItems` against the draft, or against a document passed in. Returns keys and kinds, by page, never the text.

**`get_breakdown`**: the builder's own, by page and filter (subject, area, open), wrapped as data. The tool that started it needs Compose drafts. Any other needs Read your Sources, and is logged.

## Part 2: joined to the draft

`create_draft` and `update_draft` take `breakdown_id`. A `from_output` document sent with one is checked against it.

**Open items don't block the builder, and never pass in silence.** With any open, the first call stores nothing, lists them, and returns the next pass. The AI finishes them, or the builder says to stop there: then `leave_open: true` stores the draft and each open item becomes one of its gaps, in plain words, with no path. An AI may not set it without asking the builder; say so in its description.

`kept_back` details become one gap for each step they belong to: "The builder kept part of this step private". Not what it was.

## Part 3: a new chat, another tool, many agents

Nothing depends on the conversation. Test: one client records half, the token changes, another with the right switches finishes; four callers ask at once and get four different passes; a lent pass runs out and is offered again; a pass done twice changes nothing.

## Part 4: chat apps

In Claude and ChatGPT, a turn is shorter and there are no agents. Passes are sized to fit: at most 24,000 characters of instruction and units together, one at a time. After each, the result gives the AI one line to tell the builder: what was found and what is next. It never needs the builder to say "carry on" more often than their app does.

## Part 5: tests

Each tool's happy path, refusals and annotations; nothing from a project in any error or log; results within bounds; an instruction hidden in a unit's name or a detail is returned as data and changes no pass.
