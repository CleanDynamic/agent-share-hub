# CL-06: actions and review from the steps

Branch `cl-06-actions-and-review`. Pull request title: **CL-06 actions without approval and review, per action**.

Run after AG-09 has merged. Match the Using it section of `01-proposed-editor.jpg`, and the Actions row on the cards in `03-proposed-cards.jpg`.

## Part 0

Plan file. Record what AG left:
- **The Manual step for a person approving**, and how it names what it approves.
- **The Check for a model reviewing.**
- **Tool calls** (`tools_used`) and their plain categories: Read files, Write files, Shell, Web search, Web fetch, Delegate, Browser and the rest.
- **The harness's own approval modes** and how they are stored.
- **Whether an agent's version** records its tools and access.

If AG stored any of these differently from what this prompt assumes, follow the code and list the difference.

## Part 1: actions

An action is a step in the result (scope `result`) that acts outside the build. Actions are grouped by what they do:

| Group | Includes |
| --- | --- |
| Sends messages | email, chat, posts |
| Changes files or records | write files, update a sheet, a CRM or a database |
| Spends money | payments, purchases, trades |
| Controls devices | |
| Reads the web | |
| Other | |

Each group comes from the tool categories AG records. "Reads the web" is never counted as a consequential action.

For each action, find the paths that reach it through the result's steps. A path is covered when a Manual step that approves blocks it. A path is not covered when:
- the approval is a Check (a model);
- the approval is in another branch;
- the approval can be skipped.

The Actions without approval list then reads:

| Value | When |
| --- | --- |
| You direct each step | a person starts and continues every step |
| Approval before each action | every consequential action is covered on every path |
| Approval for selected actions | some are covered, none of the uncovered ones is consequential |
| No routine approval required | the builder said so, or the result's configuration shows no approval on a consequential path |
| Mixed controls | some consequential actions are covered and some aren't |

- **A static result** (a report, a picture) is Not applicable.
- **Missing facts** give Not recorded, never "No routine approval required".
- **Each uncovered consequential action** is stored as a line: "Can send messages without approval". It is shown in the builder's window and, as the card's notice, to readers (Decision 13). This is what the steps show, not a verdict.
- **Agents that made the build** (scope `made_with`) are never actions of the result.

## Part 2: review

The Review list reads from Manual steps that review an output:

| Value | When |
| --- | --- |
| Every final output reviewed | a Manual step reviews every final output |
| Sampled output review | a Manual step says it samples |
| Human approval before continuing | a blocking Manual step |
| Review after completion | a Manual step after the result |
| Human monitoring with intervention | a Manual step that can stop a run |
| Exceptions reviewed | a Manual step on an exception branch |

- A Check never makes a human review. It gives the technique AI-graded evaluation.
- "No human review reported" is only the builder's answer.

## Part 3: the old values

The four old autonomy ids keep their ids with new labels (CL-03). On read, an old build's autonomy value is recomputed by Part 1 when its steps allow. Otherwise it shows "Choose again" in the builder's window, never the old guess.

Turn on the `autonomy` and `oversight` rows of `ruleTests.test.ts`.

## Checks

- **Unit tests,** from `rule-tests.csv`:
  - a read-only helper with no approvals, behind a blocking send approval, gives Approval for selected actions, not No routine approval required;
  - a parallel branch that pays without approval gives Mixed controls and the line "Can spend money without approval";
  - a Check is never a human review;
  - a static report is Not applicable;
  - a manually started agent that runs for hours with no approvals and writes records gives No routine approval required only when the configuration shows it.
- `npm test`, lint, typecheck.
