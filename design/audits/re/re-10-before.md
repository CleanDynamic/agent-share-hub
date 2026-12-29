# RE-10 before: installing it, and the whole walk

Read on the session's branch after RE-09, 29 December 2026.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| The repository is public | `gh api repos/CleanDynamic/agent-share-hub` | Yes. About 1 GB with its history |
| Claude Code installs from a `.claude-plugin/marketplace.json` at the root | `claude plugin marketplace add --help`, `validate`, and a real install (2.1.358) | Yes. `claude plugin marketplace add CleanDynamic/agent-share-hub --sparse .claude-plugin integrations/openbuilds-plugin`, then `claude plugin install openbuilds@openbuilds`. 4 MB, 2 seconds |
| Codex has the same | `codex plugin marketplace add --help`, and a real install (0.180.0) | Its own file, `.agents/plugins/marketplace.json`, and `codex plugin add openbuilds@openbuilds`, not `install`. 12 MB |
| Gemini CLI does too | `gemini extensions install --help` | No. The manifest has to be at the root of what is installed, so it needs a repository of its own, or a checkout |
| Cursor's documentation can be read | Its site | Not from here. Search says it is now under the name Grok Build, renamed on 30 November 2026. Nothing about installing there is confirmed, so nothing is shown |
| `claude plugin install openbuilds`, shown on Connect, works | The command | No. It never did: there was no marketplace |
| A sparse install is safe for what changes at the root | What Claude Code keeps | Files at the repository's root come with it (`CLAUDE.md`, `package.json`). The plugin that is installed holds none of them |
| A composed session shows its title, tool and part | The walk's pictures | **Not without a date.** `sessionsMetaOf` left out a session with no day, and a finished project rarely says one |
| `document` is the kind for `brief-writer` | `passes.json` | It skips the AI and what it connects to, and the finished thing is a skill. `agent` finds all of it |

## Plan

- Part 1: both marketplace files -> verified by: installs from this branch into empty folders, `openbuildsPlugin.test.ts`
- Part 2: Connect shows two commands, each two lines copied together, and the first phrase -> verified by: `ConnectView.test.tsx`, `ConnectView.phone.test.tsx`
- Part 3: the privacy page, `ai.txt`, the plugin's README, the contract, `CONNECTIVITY.md`, `CLAUDE.md` -> verified by: a search for the words never shown
- Part 4: `supabase/tests/local/re10-record.ts` plays the tool through the real server and SQL, and `e2e/connector/from-output.spec.ts` replays it in a browser -> verified by: both, on all three projects
- Part 5: by hand, with a real connected AI: no account here, so `For Miles`
