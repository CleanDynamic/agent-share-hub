# MC-13: reading published work

Branch `mc-13-reading`. Pull request title: **MC-13 search, read and export published builds with credit**.

Research 04, sections 3 to 9, is the specification.

## Part 1: one gate

`public.piece_is_served(build_id, piece_id)`: true only when the build is posted, not hidden, not under report quarantine and not redacted, and the piece belongs to it. Used by every read below and by file downloads. A public parent never makes a private child readable.

## Part 2: the tools

- `openbuilds_search(query, kinds?, filters?, limit≤10, cursor?)`: Postgres full-text over published titles, descriptions and piece text, with registry filters (harness, model while building, model the app calls, tools, language). Returns short matches with stable references and which fields matched. No score.
- `openbuilds_get_build(build, section, cursor?)`: overview and an outline of up to 50 nodes a page.
- `openbuilds_get_piece(piece, view, start_offset?, max_chars≤24000)`: exact content, never summarised, never prefixed; inputs, outputs and missing states.
- `openbuilds_get_setup(session, target_harness?)`: setup items with state; comparison statuses from a versioned registry; credential names only.
- `openbuilds_export_reuse(selection, format)`: content, original and rendered prompt, substitutions, dependencies, and a `openbuilds-reuse` v1 manifest with build, piece, creator, link, licence status and content hash. Never inside the prompt text.

All read-only, `openWorldHint: false`. Community text is returned as quoted data and never feeds descriptions or prompts. Hooks, scripts and server launchers are returned as text and never offered for install.

## Part 3: credit until revisions exist

Builds are edited in place, so credit records the content hash and time of export. When a copied piece comes back through an import, the reader recognises the manifest and the review asks the builder to confirm what changed.

## Part 4: tests

Hidden, reported and draft content never appears in search, outline, piece, setup, export or download. A malicious title or prompt comes back as data. Pages cover long code exactly.

Migration: written, not applied (search index and the gate function).
