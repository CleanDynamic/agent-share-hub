# RE-05: the plugin

Branch `re-05-plugin`. Pull request title: **RE-05 /openbuilds make: every file listed, an agent for each subject**.

A coding tool can read the whole project, run it and start agents. This is where a breakdown is at its best.

## Part 0: plan

Read `integrations/openbuilds-plugin/` whole. Its script promises no subprocess, no network and no reading outside named folders: keep all three. From each harness's own documentation (Claude Code, Codex, Gemini CLI, Cursor), with the date read, record how a plugin ships agents, how they are started, how many at once, and what tools each may be given. Never guess a field.

## Part 1: the list, made by a script

```
node openbuilds-local.mjs units --repo <folder> [--json]
```

- Every file that `.gitignore` doesn't name, less dependencies and build output, as units: path within the folder, kind, size, SHA-256, and a suggested area. Those left out are counted by reason.
- Units inside files where they can be read without running anything: n8n and ComfyUI nodes, notebook cells, agents, skills, commands, hooks, MCP servers by name, prompt files.
- Past sessions belonging to the folder, from what `list` reads. Used only if the builder picks them.
- `.env` files and keys: counted, never opened.
- Links leading out are refused. Bounds are written down, and said when reached.
- Run again, it marks what changed since.

The harness adds what a script can't: commits from `git log`, with its own permission prompts, and screens once the project runs.

Because the list comes from the script, a file the AI never opened stays open in the breakdown.

## Part 2: an agent for each subject

Ship agent definitions where the harness has them, one for each of the nine subjects, or fewer that take several. Each gets: ask `openbuilds_next_pass`, read those units whole, record, repeat until none are left for you. Read-only tools and the connector's, nothing that writes or runs.

The main agent starts them, keeps to the harness's own limit, and does passes 4 to 7 itself: agreeing disagreements, asking the builder, planning and writing need one head. Where a harness has no agents, the same passes run one after another with the same result.

Say how big it is before starting: "312 files in 6 areas. This reads all of them with your own Claude, and may take more than one session. You can stop and carry on later." Never a time or a price.

## Part 3: run it and picture it

Offered, once: "Can I run it here to see every screen?" On a yes, the harness runs it the way the project's README says, with its own prompts and no live accounts, and records what it sees as `seen_running`. Pictures of each screen and state are units. The builder chooses which go in the build, where a reader can send them with the prompt that makes that screen. `openbuilds_upload_files` takes them, with invented data showing.

If it can't be run, looks come from the styles and the code, and say so.

## Part 4: the skill and the command

- `SKILL.md`: **Make a build from something finished**, first. The method itself stays on the server, in one copy.
- `/openbuilds make <what>`, offered first when nothing follows the command. `share`, `find` and `compose` don't change.
- The project's files are never sent as a source. What leaves the computer is units, details, and the pieces the builder agreed to show, with secrets removed here first.

## Part 5: tests

`units` on the samples: every file accounted for, secrets by kind only, `.env` unopened, a link out refused, a changed file noticed. Agent definitions hold only fields from Part 0. The script still has no subprocess and no network.
