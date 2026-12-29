---
description: Share work on OpenBuilds.ai. make a build from something finished, make someone else's build, or share, find or compose from your past sessions.
argument-hint: "[make|use|share|find|compose] [what the work is, or a build's address]"
---

Use the openbuilds skill for this. The builder typed: $ARGUMENTS

The script is `${CLAUDE_PLUGIN_ROOT}/skills/openbuilds/scripts/openbuilds-local.mjs`.

- `make <what>`: make a build from something finished, so someone else can make it. Follow the skill's "Make a build from something finished". With nothing after it, use the project in this folder, and say which that is.
- `use <address>`: make someone else's posted build with them, or carry on with one. Follow the skill's "Make someone else's build". With nothing after it, list what they are making.
- `find <work>`: list the sessions that look like this work, with the script's `list`, and stop there. Send nothing.
- `share <work>`: find the sessions, let the builder pick, bundle them, ask, then send them raw.
- `compose <work>`: find the sessions, let the builder pick, bundle them, ask, then compose a draft from them and send the raw sessions with it unless the builder says not to.
- Nothing, or anything else: ask which of the five they want, with make first.

Nothing is posted. The builder reads the draft on their Drafts page and presses Post.
