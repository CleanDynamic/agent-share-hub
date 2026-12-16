# AG-08: teams as layouts and sentences

Branch `ag-08-teams`. Pull request title: **AG-08 team layouts that write sentences**.

Decisions 4, 5 and 8. Match `06-proposed-team.jpg`.

## Part 0

Plan file. Record:
- `AGENT_PATTERNS`, their labels and lines;
- how a team stores its agents, lead, workspace and merge;
- how the Map draws a team today.

## Part 1: links

A team stores `links`, an ordered list. Each link has:
- `kind`, one of:
  - `sends` (from, what, to);
  - `returns` (from, what, to);
  - `takes_over` (from, to);
  - `parallel` (who);
  - `repeats` (what, until);
  - `waits` (who, for what);
  - `reads` / `writes` (who, shared store);
  - `combines` (what, how, by whom);
  - `custom` (text, source link);
- its parts, each an agent in the team, a person, code, or a custom entry;
- an optional limit.

A team also stores:
- `decides`: who chooses what happens next (person, code, model, service, or a named agent);
- `lead`: optional;
- `output`: whose output, or how outputs are put together.

## Part 2: layouts

The six patterns become starting layouts with plain names:

| Layout | Writes |
| --- | --- |
| One after another | sends between each agent in turn |
| Work in parallel, then combine | parallel, then combines |
| A coordinator assigns the work | sends from the coordinator to each, and returns back |
| Delegate a task and return | sends and returns |
| Review and improve | sends to the reviewer, returns rejected work, repeats until accepted, with a typed limit |
| Discuss in one conversation | a shared conversation, with who speaks next |

- Picking a layout writes its links as sentences, which the builder edits.
- Old payloads with `pattern` read as that layout's links, written once on first edit.

## Part 3: the screen

"How did they work together?" shows:
- the six layouts in a two-column grid;
- "Describe it instead" (SW-09's Describe it, aimed at links);
- "What happens": the sentences, each with its agents, counts and limits as chips you can change;
- "+ Add a sentence", which offers the link kinds as plain sentence starts.

## Part 4: the rest of the team

- "The first is the lead." goes. Lead is an optional answer.
- "A team has two agents or more." becomes a note that shows only when the builder calls it multi-agent with one agent.
- The counts follow Decision 5. "How many at once" becomes:
  - the limit;
  - how many ran at once.

  Each allows "Chosen during the run" and "Not recorded". The 2 to 20 range goes; any whole number from 1 is accepted.
- "What happens when it finishes?" becomes "How is the output put together?", with these answers:
  - one agent's output;
  - combined by code;
  - a person chose;
  - voted or scored;
  - kept separate;
  - passed to another workflow.

  Merging Git branches stays as a detail under "combined by code".

## Part 5: the List and the Map

- In the List, a team's sentences show under its tile, each one editable.
- On the Map, each link draws as a labelled connection ("sends", "returns", "takes over", "waits for", "combines") between the agents' boxes.
- Draw only what the links say. Never show a connection that wasn't recorded.

## Checks

- **Unit tests:**
  - each layout writes its links;
  - old patterns read as links;
  - sentences edit their links;
  - lead is optional;
  - counts accept "Chosen during the run" and numbers above 20.
- **Playwright:** take `06` beside the reference, and the Map with a review-and-improve team.
