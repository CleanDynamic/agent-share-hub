# RE-10: install, Connect, words and the first half's walk

Branch `re-10-install-and-walk`. Pull request title: **RE-10 an installable plugin, and the whole of it walked**.

## Part 0: plan

Read each harness's current documentation on plugin marketplaces, with the date, the file each wants and its exact install commands. This repository was public on 28 December 2026; confirm it still is, because a builder can't install from one they can't read.

## Part 1: a marketplace

`.claude-plugin/marketplace.json` at the repository's root, listing `integrations/openbuilds-plugin`, and Codex's equivalent if it documents one. Merging it lets anyone install the plugin, so say that first in the pull request: **merging is Miles's decision to publish.** Check what an install downloads. If it is this whole repository, say how big, and whether a small separate one would be better. If the repository is private, write the files and commands in `PUBLISH.md` instead.

A test builds the plugin's folder on its own and finds it needs nothing outside it.

## Part 2: Connect

`PLUGIN_INSTALL_COMMAND` shows only what works. Claude Code adds the marketplace before the install, so show both lines, copied together, and run them on a clean machine or folder first. If they can't be made to work, take the step off the page: a command that fails is worse.

Under Ask your AI, the first phrase is **"Put this on OpenBuilds so someone else can make it"**, in place of "Put this on OpenBuilds". The coding tools' step names `/openbuilds make`. Check what each client calls itself today: Cursor's own documentation was under the name Grok Build on 24 December 2026, with `cursor://` links unchanged.

## Part 3: words

Search the site, connector, plugin, `public/ai.txt` and the privacy page for the README's words that never show, and for any sentence still saying every prompt is quoted. The privacy page says what a breakdown holds, who sees it and when it goes. The contract, `CONNECTIVITY.md` and `CLAUDE.md` say what was built.

## Part 4: the walk

`e2e/connector/from-output.spec.ts`, with the tool's part played by recorded calls:

1. The builder starts from Drafts. A tool starts the breakdown and lists `invoice-tool`.
2. Four agents take four passes. One stops; its pass is offered again.
3. Questions show on Drafts. The builder answers two from a phone and keeps one agent back.
4. A second tool carries on, and writes the build in stages.
5. One exact value is missing from its step. The draft isn't stored until it is there.
6. A read-through finds one more thing. It gets a home.
7. The draft opens: its output, parts, prompts, agents, data and Checks. The builder edits one step, writes a post and presses Post.
8. Someone signed out reads it. No path, detail, question, secret or real name, and nothing about a copy. They copy a prompt and an agent, and get all of each.
9. `inbox-workflow` and `brief-writer` do the same. The second has no code at all.

`judge-breakdown.ts` finds every exact planted detail in all three.

## Part 5: by hand

With a real connected AI on all three samples, and on one real project of Miles's choosing: how-to-try, judge, read. If the session has no account to use, say so under `For Miles`, with what to say and what to look for.

Under `For Miles`: the migrations, in order; the marketplace decision; how many planted details each sample's build held, and which were missed; which clients were really tried.
