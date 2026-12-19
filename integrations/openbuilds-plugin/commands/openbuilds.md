---
description: Share work on OpenBuilds.ai. share, find or compose, from your past sessions on this computer.
argument-hint: "[share|find|compose] [what the work is]"
---

Use the openbuilds skill for this. The builder typed: $ARGUMENTS

The script is `${CLAUDE_PLUGIN_ROOT}/skills/openbuilds/scripts/openbuilds-local.mjs`.

- `find <work>`: list the sessions that look like this work, with the script's `list`, and stop there. Send nothing.
- `share <work>`: find the sessions, let the builder pick, bundle them, ask, then send them raw.
- `compose <work>`: find the sessions, let the builder pick, bundle them, ask, then compose a draft from them and send the raw sessions with it unless the builder says not to.
- Nothing, or anything else: ask which of the three they want.

Nothing is posted. The builder reads the draft on their Drafts page and presses Post.
