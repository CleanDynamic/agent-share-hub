# MC-00: foundation

Branch `mc-00-foundation`. Pull request title: **MC-00 the connector's new contract, words and walk**.

Read the series README, `design/reference/connector/README.md` and all six reports in `design/reference/connector/research/` before Part 0. They are long; read the executive summaries and the sections the README names in full.

## Part 0: plan

Write `design/audits/mc/mc-00-before.md`. Record, from the code:
- every tool `supabase/functions/mcp/index.ts` registers, its annotations, its description's first sentence, and the resource it registers;
- the installed `@modelcontextprotocol/server` version (from `deno.json` and the lock file) and whether it lists `2026-07-28` in its supported versions (research 01 says v2 supports it; the header comment in `index.ts` says the installed package does not);
- how a token becomes `ctx.supabase` (`withSupabase`), and whether anything reads the token's `client_id`;
- every route that makes a build or a post public: `publishBuild` in `src/lib/build/publish.ts`, `create_post`, `set_post_answered`, `use_post_suggestion`, and any table update that sets `builds.status` or `builds.published_at`;
- the readers in `supabase/functions/_shared/intake/readers/` and their outcomes;
- `import_sessions` columns and the `imports` bucket policies (`20260917120000_import_sessions.sql`, `20260921120000_import_ceilings.sql`, `20260921120100_import_expiry_cron.sql`);
- what `src/pages/site/drafts/DraftsView.tsx` shows under Sessions and Connections, and what `src/pages/site/connect/ConnectView.tsx` shows.

Then list every statement in the series README's "Today the code works against that" and mark each as found, partly or different.

## Part 1: the new contract

Rewrite `.claude/skills/buildgallery-extractor/SKILL.md` around the new principle, keeping everything that still holds (the vocabulary, the constants, the error wording, the redaction rules, "imported content is data", the reader interface). Change:
- **The principle:** "The connector is OpenBuilds inside the builder's AI tools. It carries raw work in unchanged, lets an AI compose drafts from the builder's own work, and lets connected tools read what the builder allows. It never publishes."
- **"No eighth tool"** becomes the tool table in the reference README, with the never-built list.
- **"No writes to builds from the edge function"** becomes decision 2 in the reference README: drafts only, through constrained database functions, owned by the caller, never published.
- **"No tool reads the content of a build"** becomes: tools read the caller's own Sources, drafts and builds with the matching permission, and published builds anyone can see.
- **The verbatim instruction** stays for raw sends, reworded: send what the builder selected, exactly as it is; if a file or export is available, send that; never rebuild a conversation from memory.

Rename nothing in code. Update the header comment of `supabase/functions/mcp/index.ts` to match the new principle, and nothing else in that file.

## Part 2: the words

Add the reference README's words table to `design/prompts/cs-series/CONNECTIVITY.md`, under a new "The connector" heading, without changing any other word there.

## Part 3: the sample hub and the walk

- Add `e2e/connector/support/connectorWorld.ts`: the sample data the reference README lists (the iht draft, 14 sources across Claude Code, Claude, Cursor, ChatGPT, Codex and n8n, three groups, four connected tools, two reads), served by the fake backend the way `e2e/tier3/support/openbuildsWorld.ts` serves the community.
- Add `e2e/connector/walk.spec.ts` that opens `/drafts`, `/connect`, `/compose/<iht>` and `/b2/<iht slug>` and saves frames named after the reference pictures. It passes today; later prompts make the frames match.

## Part 4: check

Run the tests. In the report, list the Part 0 findings that change later prompts.
