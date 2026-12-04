# CS-14b plan

## Assumptions (checked on disk before any code)

- CS-14 has merged (PR #562, `7001c1f`). Work is on `claude/drop-proof-bounty-level-money-vp73b3`, the one branch this session may push to.
- The newest migration before this work is CS-14's drop file; the two new files are stamped after it: `20261208120000_cs14b_readers.sql`, then `20261208120100_cs14b_drop.sql`.
- Earlier migrations patched live functions from their `pg_get_functiondef` text (UX-15's block check, CS-09b's light rebuilds). The "latest definition" of each function below is therefore a chain, not one file. It was replayed in order, and the patch is carried into the full text in the readers file.
- `src/integrations/supabase/types.ts` is generated and was already out of date for CS-14's drops. Its removals are made by hand.
- Nothing is applied here. Miles applies the two migrations after a backup.

## What is removed, who still reads it

Tables (all in `20261208120100_cs14b_drop.sql`): `build_reproductions`, `user_progress`, `bounties`, `bounty_responses`, `bounty_response_verifications`, `bounty_me_too`, `bounty_me_too_marks`, `bounty_author_review`, `bounty_comment_last_read`, `bounty_comment_reactions`, `bounty_deadline_extensions`, `bounty_discussion_comments`, `meta_bounty_pledges`, `meta_bounty_sub_definitions`, plus the tables that point at `bounties` by a foreign key and cannot outlive it: `solutions`, `solution_votes`, `solution_comments`, `solution_acceptance_log`, `request_claims`, `request_offers`.

Columns: `builds.reproduction_count`, `last_confirmed_at`, `last_confirmed_model`, `completeness`, `monetisation_type`, `price_gbp`, `donation_enabled`; `profiles.level`; the jsonb key `profiles.profile_settings.level_visible` (and the `profile_settings_ok` check that allowed it).

| Reader (before) | Reads | Last defined in | Handled by |
|---|---|---|---|
| `get_build_feed` | reproduction, bounty and money columns | `20261107170000_ux04_feed.sql` | readers file (drop and create, grants re-applied) |
| `profile_reader_view` | `level_visible` | `20261109120000_ux10_profile_feed.sql` | readers file |
| `get_profile_feed` | reproduction notes | `20261109120000_ux10_profile_feed.sql` | readers file |
| `get_profile_side` | reproductions by others, a level | `20261109120000_ux10_profile_feed.sql` | readers file |
| `profile_pins_guard` | reproduction notes as pins | `20261109120000_ux10_profile_feed.sql` | readers file |
| `has_open_ask` | open bounties | `20261107180000_ux08_still_open_builds.sql` | readers file |
| `search_build_ids` | `reproduction_count` ordering | `20261001140000_rc_search_builds.sql` | readers file |
| `rebuild_tree` | `reproduction_count` | `20261001170000_rc_rebuild_tree.sql` | readers file |
| `builds_count_spread` | the reproductions spread | `20261103130000_sv23_proof_filters.sql` | readers file |
| `gallery_facets_base`, `gallery_facets` | `completeness` bar | `20261021140000_ca13_patterns.sql` | readers file |
| `classification_facets` | `completeness` bar | `20261022120000_ca16_classification.sql` | readers file |
| `handle_new_user` | inserts a `user_progress` row | `20260629162842_d6a32f50-e79a-4551-9296-47f9f181b441.sql` (with later patches) | readers file |

Triggers (dropped by name in the drop file): the bounty, solution, reproduction, progress and request-claim triggers listed at its step 1. No trigger writes `builds.completeness` or a price default, so none is dropped for that.

Client readers and writers: `src/lib/build/gallery.ts` (the builds column list, the completeness bar), `src/lib/feed/getBuildFeed.ts`, `src/lib/build/{builds,convert,postPreview,publish,rebuild,signals,types}.ts`, `src/lib/profile/{getProfileSummary,settings,types,profileSide}.ts`, the compose publish gate (`ComposePage`, `ComposeView`, `composeModel`, `publishChecklist`, `SandboxView`, `PublishControl`, `PublishSheet`, `ComposeTopBar`, `ComposeFrame`), the rebuild readiness view, `export-my-data`, fixtures and `types.ts`.

## Questions

- `content_items.monetisation_type`, `price_gbp` and `donation_enabled` are not dropped. `can_read_item_body` uses `monetisation_type` to keep a paid item's body private; removing it changes who can read a body. Upload, ProjectUploadForm, createRemix and getCanonicalPayload still write them. A separate prompt should decide.
- The solutions, solution votes and comments, acceptance log, `request_claims` and `request_offers` tables are dropped because they hold foreign keys into `bounties`, so `bounties` cannot go without them. Nothing in the site uses any of them under another name.
- Stopped on: nothing. No listed table holds something the site still uses under another name.
- `profiles.bounty_*` and `content_items.bounty_*` columns, `builds.worked_models`, `model_releases` and the `ns_p46..48` map tables are left alone.

## Plan

- Part 0: this file.
- Part 1: `cs14b_readers` and the client stops reading and writing every dropped column -> verified by: the readers migration test (no dropped name in the text it writes), the client-reads test, `tsc`.
- Part 2: the publish check, a title and one step, listed as lines under Post -> verified by: `publishCheck.test.ts`, `composeModel.test.ts`, `ComposeView.test.tsx`, `ca25.p1.test.tsx`, `rebuild.test.ts`.
- Part 3: `export-my-data` loses the reproductions dataset and the profile `level` -> verified by: `ux15Export.test.ts` listing every dataset.
- Part 4: `cs14b_drop` -> verified by: `cs14bMigrations.test.ts` (order, IF EXISTS, no CASCADE, nothing regenerated but the settings check).
- Part 5: `AddCheckDialog` and `RunsFields` stay. `LampDot`, lamp primitives, `PinKind` `repro_note` and the hidden "reproduced" kind go to CS-16.
- Part 6: `npm test`, `npm run lint` (before and after, touched files), `npx tsc -p tsconfig.app.json --noEmit`, `npm run build`, a search of the built bundle for every word in CONNECTIVITY's "Words that are out".
