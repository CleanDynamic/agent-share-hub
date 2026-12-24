# LP-08 plan

Checked on `claude/gifted-hawking-ezjdqn` after LP-07. What a log says of parentage places the work; a time only does where the log names a parent and no call. No migration.

## Assumptions

- A subagent belongs to the step its call was made in, even when its own log runs on into a later step.
- "Where the log gives no order for one" means the log names the step and not the call. Then the subagent has no `order`, and the step's pieces keep the order they had before LP-08.
- A hook or a schedule that is set up and started nothing is no loop. A loop is what went round.
- A `/loop` has no file. The step it was typed in holds its design.

## Plan

- Part 1: parent links and one sequence in both readers (`claude-code.ts`, `codex.ts`, `pieces.ts`) -> verified by: `loopReaders.test.ts`, `sessionReaders.test.ts`.
- Part 2: `ownRecords` in `codex.ts` -> verified by: the Codex tests in `loopReaders.test.ts`.
- Part 3: worktree lists, hooks and schedules in `beside.ts`; the file that defines a loop lands with it (`importRun.ts`) -> verified by: the same tests, and the walk.
- Part 4: fixtures in `readers/fixtures/lp-08/`; the walk's LP-08 step drops both on /compose/start.

## Differences from the prompt

| The prompt | What was built |
|---|---|
| Both readers record `order` on a step's subagents. | At the call, not at the result: two agents started together are 2 and 3, then what they did. An edit is placed at its call too. |
| Assert a plan before the subagents is numbered before them. | Held by the readers. In the composer a session import still leaves plans and commands in the file, as before LP-08, so there the subagents are first. |
| Place by parent links before timestamps. | Claude Code: a result, a progress record or a hook's fields that name the agent. Never a time: an agent nothing names stays on the session. Codex: the spawn call, then the child's own `parent_thread_id`. With that and no call, the child goes in the last step begun before it, with no place in it. |
| A teammate stays its own session linked from the step. | The step holds a card with what the teammate was asked. It links to the teammate's session when the build has it, whichever of the two is added first. |
| Remove repeated parent history. | By comparing with the parent's log when it is there, else by the times of the child's own records. When neither can tell, nothing is removed and the review says some steps may be repeated. |
| Hook configuration becomes a `repeats` proposal. | When the log shows the hook starting a turn. The settings file lands beside the session, or as what the step that wrote it brought back, with its versions. |
| `git worktree list` output fills `ownCopy`. | From a file sent with the log or a command in it. A session in a harness's own worktree folder gets it too, since the folder says so. |
| Not in the prompt. | A zip kept only logs, so it lost all of this. It now keeps settings, hooks, schedules, scripts and worktree lists, and a zip of one Codex thread and those it started opens on the first. |

## Done

- **Part 1:** both readers place each subagent in the step that started it, in the log's one sequence. Subagents of subagents nest. Agents started by a stream are read by the call each message names.
- **Part 2:** a Codex child keeps only its own turns. The review says how many records were left out, never what they said.
- **Part 3:** the branch and "Git worktree" are filled in. A loop the import proposes names the file or step that set it up. The same settings file sent with two sessions lands once. A log sent by a hook claims no end time, and the review says its last messages may be missing.
- **Part 4:** two fixtures, `loopReaders.test.ts` (16) and the walk's two LP-08 steps at 1440. Nothing in a hook file is run, and a test checks that.

### Checks

Results for LP-07 to LP-09 together are at the end of `lp-09-before.md`.

## For Miles

- `parse-transcript` and `mcp` hold their own copy of the readers. An upload or a connector send is read the new way only after both are deployed.
- The OpenBuilds plugin sends a Claude Code session with its subagents, but not its settings file, and a Codex thread without the ones it started. Sending those is a change to the plugin, not made here. A zip of the files works now.
