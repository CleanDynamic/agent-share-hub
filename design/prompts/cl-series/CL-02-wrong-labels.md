# CL-02: stop the wrong labels

Branch `cl-02-wrong-labels`. Pull request title: **CL-02 rules that stop guessing**.

Decisions 8, 9 and 14. This prompt uses only the facts tiles record today. Later prompts add facts (CL-05 results, CL-06 actions) and the rules read them then.

## Part 0

Plan file. Record:
- each rule below at its line today;
- the tests in `derive.test.ts` and `deriveSv29.test.ts` that assert the old answers.

Those tests change with the rule, and each change is listed in the report.

## Part 1: the rules

Each rule changes as the table says. "No value" means the list gets nothing from this rule, and the answer reads Not recorded.

| Rule today | Becomes |
| --- | --- |
| A live link or deployed result makes it a Web app | No value from a link alone. A result whose `payload.kind` is `deployed` and whose link opens a page suggests Web app (a suggestion, not a value) until CL-05 lets the builder mark it |
| One agent makes an Autonomous agent | No value. Agents that made the build are Made with, not the result |
| Two top-level agents, or a team, make a Multi-agent system | No value. CL-05 and CL-06 decide this from results the builder marks |
| Any Decision makes an AI feature in a product | No value |
| An MCP tool plus a created repository makes an MCP server | No value from the pair. An MCP server is a result the builder marks (CL-05). A repository is never required |
| Deployed with an agent or decision means Runs on AI | No value for AI when used. "AI to make it" may say Used when a step made the result with a model |
| The least guarded agent makes the build Fully autonomous | No value until CL-06 works per action |
| Fully autonomous means No review | Never. Review is Not recorded unless the builder answers |
| A repository link means Writing code | Never. Code changes is Not recorded unless the builder answers |
| No code evidence means No coding | Never |
| Paid plan named means Needs a paid plan | No value. The plan named may be the one the builder used, not one a reader needs |
| Monthly band from a day or hour rate | Never multiply a rate into a month |

Keep every rule that already reads a fact correctly. Examples: a result of kind `table` suggests Spreadsheet; a prompt holding examples gives Examples in the prompt.

## Part 2: the 74 cases

Turn `design/reference/classification/register/rule-tests.csv` into tests in `src/lib/classify/ruleTests.test.ts`:
- **For each row whose `facet` is a list this prompt changed:** build a small fixture for its `false_positive_example` and assert the old wrong value is not given.
- **For each row whose rule needs facts CL-05, CL-06 or CL-10 add:** write the test now as `it.todo`, with the row's `replacement_predicate` as its name. The later prompt turns it on.

List in the report which rows are live and which wait.

## Part 3: Regulated area goes

- Remove `regulatedArea`, `REGULATED_TAG` and `REGULATED_NOTICE`, and every place that draws them:
  - `ClassificationBits.tsx`'s `RegulatedTag`;
  - the notice in `ClassificationSection.tsx`;
  - `classificationModel.ts`'s card subtitle;
  - the vision fixture.
- Nothing replaces them yet. Sensitive use arrives in CL-04, chosen by the builder.
- Remove their tests (`facets.test.ts`'s `regulatedArea` block) and say so in the report.

## Part 4: the gap questions

Replace the four questions in `derive.ts` with the ones in `rule-tests.csv`'s `gap` rows:

| Today | Asks instead |
| --- | --- |
| Deployed but no code, tool or repository | How can a reader open or rebuild this result? |
| Scheduled agent, nothing shows it worked | Is this a plan, a set-up workflow, or an example that ran? |
| Paid plan named, no cost | Does a reader need this plan, or is it the one you used? |
| Python named, no Code tile | Only when a step asks for code to be made or run, and no file is linked: Add the code? |

- Keep `questions_dismissed`.
- A dismissed question never returns for the same tile.
- Each question's words go in a `*_COPY` object.

## Checks

- **Unit tests:** as above.
- `npm test`, lint, typecheck.
- **Playwright:** take `e2e/classification/frames.spec.ts`'s editor frame. The preview line no longer says "Runs on AI" for the inheritance tax build.
