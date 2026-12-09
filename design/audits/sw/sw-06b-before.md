# SW-06b before: access names and three unreliable tests

Branch: `claude/tender-franklin-gmm54n` (the branch this environment requires, not `sw-06b-access-names-tests`).

## Stopped at Part 0

SW-06b runs after the SW-06a pull request (#581) has merged. On 2026-12-09, #581 is open and not merged. So this file holds the audit and the plan, with Miles's decisions on it marked as settled. Parts 1 to 3 start once #581 merges. The measurements below were taken on a clean copy of main (4d592fa).

## Answers to SW-06a's questions (from the prompt)

1. Access names are shown in sentence case: "Code (write) · Production logs (read)". The stored keys stay lowercase, and no data is written.
2. SW-06's 390×520 keyboard picture stands and is not retaken.

## Assumptions (what Part 0 found)

### Where an access entry's name is drawn

Access entries are not names the builder types. Each one is one of eleven fixed systems (`ACCESS_SYSTEMS` in `src/lib/build/sessionAccess.ts`). Each system has a display label in `ACCESS_LABEL` in the same file, all lowercase today: "code", "production logs" and so on. Every place a name is drawn reads `ACCESS_LABEL`:

| Where | How |
|---|---|
| The progression's grid, question 4 and under More detail on the review (`SessionExtrasFields.tsx` `AccessControl`) | `ACCESS_LABEL[system]` as the row's name, and in each checkbox's accessible name ("code: write") |
| The review's summary line (`accessHeld`, `SessionExtrasFields.tsx:547`) | `accessLine` without its "Access: " prefix |
| The build page's session window (`sessionReader.ts`, SW-06a) | `accessLine`, with its first letter capitalised by hand |
| The composer's list (session heads) and the reader's session lines (`sessionDetailLines`, `sessionFacts.ts:286`, drawn by `BuildList.tsx:1143`) | `accessLine` ("Access: code (write)") |
| Copy for AI (`stepsMarkdown`) | not drawn: the session's detail lines don't reach the Markdown |
| The export, JSON and Markdown (`portable.ts`) | not drawn: a session exports its harness, model, effort and approvals only |
| Builds filters | not drawn: there is no access facet |

### The three unreliable tests

The measurements: each test run 20 times alone, and the full suite run 3 times, all on main.

| Test | Alone, 20 runs | Full suite, 3 runs | What it waits on | Failure message |
|---|---|---|---|---|
| `src/lib/routing/retiredAddresses.test.tsx` | **16 failed** | 0 failed | `waitFor` until `location.pathname` is the new address, then counts the history replaces | `expected [ '/drafts', …(1) ] to deeply equal [ '/drafts' ]`: the extra replace is `/login?redirect=%2Fdrafts` (on another run, `/creator` → `/profile`) |
| `src/pages/site/compose/ca21.p7.test.tsx` | **4 failed**, always "reduced motion" | **2 failed**, "reduced motion" | `waitFor` (15 s) until the live line reads "Added Session 1 with 1 prompt." | `expected '' to be 'Added Session 1 with 1 prompt.'` alone; `expected 'Added Session 2 with 1 prompt.' to be 'Added Session 1 …'` in the full suite. On the SW-06a branch's full run, "scrolls to the place first" also failed (`expected false to be true`, the scroll never seen within 10 s) |
| `src/pages/site/compose/ca26.p3.test.tsx` | 0 failed | 0 failed (it failed once in SW-06a's full run) | renders the whole ca22 build page, then works out the accessible name of every button, three times in the failing test | `Test timed out in 5000ms` in "holds with two things selected (the selection bar), and when a session is folded" |

Causes:

- **`retiredAddresses`:** the test races the sign-in guard, not the redirect table. Every destination of a retired address is a guarded page. With no session, `ProtectedRoute` waits for the sign-in check, then replaces the address with `/login?redirect=<new address>`. Whether that second replace lands before the hop count is checked depends on when the check settles. Alone it usually settles in time to be counted, which is why the test fails 16 times in 20 alone but never under the full suite's load.
- **`ca21.p7`:** "scrolls to the place first" starts adding a session and never waits for it to finish. The file's own comment on `finished()` warns about exactly this, and the other tests guard against it. The add still in progress reaches "reduced motion", the next test. That test either never sees its own line, or sees "Added Session 2" because two sessions were added. The scroll test's own failure on the SW-06a run is the same test cut short.
- **`ca26.p3`:** the test does a lot of work in one test: it renders the full build page and works out every button's accessible name with `computeAccessibleName` three times, over the whole document. Under the full suite's load that passes the default 5 s limit. The time alone against the time in the full run is measured first, in Part 2.

## Decisions (Miles, 2026-12-09), settled

- **Access names:** there is no `accessName` function, because the names are a fixed list. The eleven display labels in `ACCESS_LABEL` themselves become sentence case ("Code", "Production logs"). The stored keys (`ACCESS_SYSTEMS`) stay as they are. The "GitHub" and empty-name cases don't apply, and have no tests.
- **Copy for AI and the export:** access isn't added to either. That is beyond this prompt, and the report says so.
- **`retiredAddresses`:** the test is fixed, not the guard, since a signed-out visitor ending on `/login` is correct.
  - The redirect table runs with a fixed signed-in session, so each retired address is exactly one hop to its new address.
  - One added test checks that a signed-out visitor ends on `/login?redirect=<new address>`, by the final address only, not the number of hops.
  - The check: 50 runs alone with no failure.
- **`ca21.p7`:**
  - Confirm the cause, then make "scrolls to the place first" wait with `finished()`.
  - If more than one test can leave an add in progress, a shared `afterEach` waits for any add in progress, in place of patching each test.
  - The check: 50 runs alone and 5 full runs.
- **`ca26.p3`:**
  - Compare its time alone with its time in the full run.
  - Make the check cheaper first: look up the buttons once, and narrow the search to the area under test, in place of working out every button's name several times.
  - Raise the limit only if it is still slow after that, with a comment saying what it waits on.

## Plan

### Part 1: access names in sentence case

- `ACCESS_LABEL`: "Code", "Tests", "Run the app", "Production logs", "Metrics", "Deploy", "Release", "Feature flags", "Issues", "Email users", "Database".
- `sessionReader.ts` drops its hand-made capital. Every place in the table above then reads the sentence-case label.
- Tests and copy that name a label in lowercase are updated: the grid's checkbox names ("Code: write"), `accessLine`'s tests, and SW-06a's access tests.
- Tests:
  - every label starts with a capital;
  - the build page, the review and the composer's list say the same string;
  - the payload saved from the grid is unchanged (`{ system: "prod_logs", scope: "read" }`).

### Part 2: three unreliable tests

- `retiredAddresses`: as decided above. Then 50 runs alone and 5 full runs.
- `ca21.p7`: as decided above. Then 50 runs alone and 5 full runs.
- `ca26.p3`: measured first, then as decided above. Then 50 runs alone and 5 full runs.

### Part 3: check

- Run `npm test`, `npx tsc -p tsconfig.app.json --noEmit`, and `npm run lint` on the changed files. List what already fails on main as "also fails on main", and add no new failures. The failing count drops by these three.
- Pictures: the build page's session window and the review with access filled, at 1440 and 390 in both themes, into `design/audits/sw/sw-06b/`, each exactly the window's width.
