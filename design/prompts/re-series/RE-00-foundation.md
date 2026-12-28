# RE-00: foundation

Branch `re-00-foundation`. Pull request title: **RE-00 audit, contract and three planted projects**.

Nothing a user sees changes.

## Part 0: audit

Write `design/audits/re/re-00-before.md`. Check each on main, with file and line:

- `COMPOSE_RULES` in `mcp/format.ts` tells an AI to compose only from its sources, never add knowledge and never fill a gap. Nothing asks it to start from a finished project.
- A written prompt can only be `rebuilt`: "from memory", with no `source_ref` allowed, and a Keep or Remove card each in `ComposedPanel.tsx`.
- `sessions[].pieces` lets a project with no sessions pass as loose code; a missing result is a gap, not an error.
- The build page says "prompts quoted from their sessions" whenever none are `rebuilt` (`BuildView.tsx`).
- `update_composed_draft` replaces and removes, and can't add. A draft holds 20 files; one document, 400,000 characters.
- Nothing on the server remembers work in progress between calls or chats.

Then, from the sites themselves, with the date read:

- what the MCP revision the server speaks, and its Events extension, say about a server starting work in a client, so the README's "How the connector triggers someone's AI" is right on the day you read it. Record which clients have Events and on what terms. Don't build it;
- what Anthropic's and OpenAI's connector rules say about tool results that tell the model what to do next. `openbuilds_next_pass` does exactly that, in work the builder asked for. If a rule forbids its form, say so and propose the nearest that is allowed.

## Part 1: the contract

In `.claude/skills/buildgallery-extractor/SKILL.md`:

- **Decisions:** two ways to compose. *As it happened* records what the builder did and quotes it; it doesn't change. *From the output* takes a finished project apart and writes the build that makes it again. Only in the second may an AI write a prompt no source holds as the prompt to use.
- **Decisions:** the server keeps a breakdown and leads the work. What it says to do is fixed text written by OpenBuilds, with ids and counts filled in. It still never writes prose about anyone's project.
- **Words:** the README's table.
- **Permissions:** a breakdown is made and read by the tool that started it under Compose drafts. Another of the builder's tools needs Read your Sources too. Every read by another tool is logged.
- **Prohibitions:** work the builder has no right to share; real people's data; showing a reader the breakdown or anything about a copy.

Add the words to `CONNECTIVITY.md`, "The connector".

## Part 2: three planted projects

Under `e2e/connector/fixtures/from-output/`. Small, invented and complete enough to run or open. Each hides a fake secret, one real-looking personal detail, one piece of dead code or unused text, one place where the README is wrong, and one thing nobody could know without asking.

| Project | Is | Sessions |
| --- | --- | --- |
| `invoice-tool` | About 30 TypeScript files with a small web page: a reading agent with its own instructions and settings, column rules, odd cases, retries, exact colours and spacing, empty and error states, a commit history as text | none |
| `inbox-workflow` | An n8n export of about 15 nodes with a model step, branches, a schedule, a failure path, and a note | none |
| `brief-writer` | A finished document, its template, a style guide and a skill. No code | one Claude Code session of 30 prompts, most of them small corrections |

Each project also has `result.json`: what its builder saw at the end and at three points on the way, for the Checks in RE-01 and RE-14.

## Part 3: the answer key

Beside each, `planted.json`: every planted detail, 40 or more for `invoice-tool` and 20 or more for the others. Each has its subject, a plain sentence, whether it is exact and its value, where it is hidden, and the kinds of home that would be right. It also lists what must **not** appear. The keys are for tests and for judging a try. Nothing a connected AI reads may point to them.

## Part 4: a way to judge a draft

`scripts/judge-breakdown.ts <planted.json> <document>`: no model. For exact details, says whether the value is in the document and in which step. For the rest, prints the sentence beside the steps most likely to hold it, for a person to judge. Reports anything that must not appear.

`design/audits/re/how-to-try.md`: running a sample through a real connected AI and judging what comes back.

## Part 5: tests

Fixtures load; each secret is caught by `_shared/redact`; every planted value is really in its project; the judge finds all of them in a hand-made document that holds them and none in an empty one.
