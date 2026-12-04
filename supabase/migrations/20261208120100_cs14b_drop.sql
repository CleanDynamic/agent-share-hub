-- CS-14b (2 of 2). Drops the proof, bounty, level and money data that nothing reads any more.
--
-- Optional. Drops data. Take a backup first, and export what you want to keep.
-- WRITTEN, NOT APPLIED. Miles applies it, after CS-14's two files, after 20261208120000_cs14b_readers.sql, and after a backup.
-- Apply the readers file first: this file stops, with nothing changed, if a function in `public` still reads what it drops.
--
-- The app reads none of this, so it works whether this file is applied or not.
--
-- Order, so that no function is ever left reading something already gone:
--   1. the triggers that call the functions below (on tables that stay, and on tables that go);
--   2. the functions that only served the dropped data;
--   3. a check that no function left in `public` still names a dropped table or column (stops the whole file if one does);
--   4. the settings key level_visible is taken out of every profile, and the profile settings check stops allowing it;
--   5. the tables, leaves first, without CASCADE;
--   6. the columns.
--
-- Every statement is IF EXISTS or looks the object up, so the file is safe whether CS-14's two files were applied or not, and safe to run twice.
--
-- Drops:
--   tables   build_reproductions; bounties; bounty_author_review, bounty_comment_last_read, bounty_comment_reactions,
--            bounty_deadline_extensions, bounty_discussion_comments, bounty_me_too_marks, meta_bounty_pledges,
--            meta_bounty_sub_definitions (and the older bounty_me_too, bounty_responses, bounty_response_verifications if any is left);
--            user_progress;
--            and the tables that hang off bounties by a foreign key and cannot outlive them: solutions, solution_votes,
--            solution_comments, solution_acceptance_log, request_claims, request_offers.
--   columns  builds.reproduction_count, last_confirmed_at, last_confirmed_model, completeness, monetisation_type, price_gbp,
--            donation_enabled; profiles.level; the key level_visible of profiles.profile_settings.
--   functions and triggers  see step 1 and 2.
--
-- Left alone on purpose (see the pull request): content_items.monetisation_type / price_gbp / donation_enabled (can_read_item_body
-- uses monetisation_type to keep a paid item's body private); builds.worked_models; the profiles.bounty_* columns; the
-- content_items.bounty_* columns; model_releases; the ns_p46..48 migration map tables.

-- 1. Triggers ------------------------------------------------------------------------------------------------------------------
-- On tables that stay:
DROP TRIGGER IF EXISTS validate_bounty_publish_trigger   ON public.content_items;
DROP TRIGGER IF EXISTS trg_assign_bounty_sequential_id   ON public.content_items;
DROP TRIGGER IF EXISTS on_profile_created_progress       ON public.profiles;
DROP TRIGGER IF EXISTS trg_builds_renew_request_claim    ON public.builds;
-- On tables that go (a table's own triggers leave with it, but a function cannot be dropped while one still calls it):
DROP TRIGGER IF EXISTS trg_build_reproduction_signals    ON public.build_reproductions;
DROP TRIGGER IF EXISTS trg_build_reproductions_change    ON public.build_reproductions;
DROP TRIGGER IF EXISTS trg_rc_notify_reproduced          ON public.build_reproductions;
DROP TRIGGER IF EXISTS trg_rc_xp_reproduction            ON public.build_reproductions;
DROP TRIGGER IF EXISTS trg_rc_badge_reproduction         ON public.build_reproductions;
DROP TRIGGER IF EXISTS trg_build_worked_models           ON public.build_reproductions;
DROP TRIGGER IF EXISTS trg_user_progress_updated_at      ON public.user_progress;
DROP TRIGGER IF EXISTS trg_bounties_gap_node_valid       ON public.bounties;
DROP TRIGGER IF EXISTS trg_solutions_legacy_bounty_item  ON public.solutions;
DROP TRIGGER IF EXISTS trg_validate_solution_bounty      ON public.solutions;
DROP TRIGGER IF EXISTS trg_validate_solution_slot        ON public.solutions;
DROP TRIGGER IF EXISTS trg_rc_notify_solution            ON public.solutions;
DROP TRIGGER IF EXISTS trg_solution_vote_ins             ON public.solution_votes;
DROP TRIGGER IF EXISTS trg_solution_vote_del             ON public.solution_votes;
DROP TRIGGER IF EXISTS trg_sal_legacy_bounty_item        ON public.solution_acceptance_log;
DROP TRIGGER IF EXISTS trg_rc_xp_solution_accepted       ON public.solution_acceptance_log;
DROP TRIGGER IF EXISTS trg_rc_badge_solution_accepted    ON public.solution_acceptance_log;
DROP TRIGGER IF EXISTS trg_bdc_legacy_bounty_item        ON public.bounty_discussion_comments;
DROP TRIGGER IF EXISTS trg_bclr_legacy_bounty_item       ON public.bounty_comment_last_read;
DROP TRIGGER IF EXISTS trg_bde_legacy_bounty_item        ON public.bounty_deadline_extensions;
DROP TRIGGER IF EXISTS trg_bar_legacy_bounty_item        ON public.bounty_author_review;
DROP TRIGGER IF EXISTS trg_bounty_me_too_count           ON public.bounty_me_too_marks;
DROP TRIGGER IF EXISTS trg_mbsd_legacy_item_ids          ON public.meta_bounty_sub_definitions;
DROP TRIGGER IF EXISTS trg_mbsd_freeze_to_legacy         ON public.meta_bounty_sub_definitions;
DROP TRIGGER IF EXISTS trg_request_claims_renew_on_fork  ON public.request_claims;

-- 2. Functions that only served the dropped data, under every argument list they have -----------------------------------------
DO $drop$
DECLARE
  _fn record;
BEGIN
  FOR _fn IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN (
         -- bounties and solutions
         'accept_bounty_solution', 'assert_bounty_gap_node', 'assert_meta_sub_definition_is_legacy', 'assign_bounty_sequential_id',
         'handle_solution_vote_change', 'recount_bounty_me_too', 'set_legacy_bounty_item_id', 'set_meta_sub_legacy_item_ids',
         'update_bounty_me_too_count', 'update_bounty_status_on_solution', 'update_bounty_verified_count', 'validate_bounty_publish',
         'validate_solution_bounty', 'validate_solution_slot', 'rc_notify_solution', 'rc_xp_solution_accepted',
         'top_solvers', 'rc_top_solvers',
         -- requests that hung off a bounty
         'request_claims_renew_on_build_change', 'request_claims_renew_on_fork',
         -- reproductions and what was counted from them
         'handle_reproduction_change', 'refresh_build_reproduction_signals', 'refresh_build_worked_models', 'release_check',
         'rc_notify_reproduced', 'rc_xp_reproduction', 'rc_badge_reproduction',
         'maker_build_metrics', 'maker_stats',
         -- levels and progress
         'handle_new_user_progress', 'get_quest_state', 'get_visible_surfaces', 'set_user_track', 'respec_track',
         'mark_welcome_xp_shown', 'profile_level_of', 'calc_level_from_xp'
       )
  LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s', _fn.sig);
  END LOOP;
END;
$drop$;

-- 3. Stop, with nothing changed, if a function that stays still reads what this file drops. The usual cause is that
--    20261208120000_cs14b_readers.sql has not been applied. The runner normally wraps a file in one transaction, so a stop leaves nothing changed; if yours does not, the triggers and functions above are already gone when it stops: apply the readers file and run this one again (it is safe to run twice).
DO $check$
DECLARE
  _left text;
BEGIN
  SELECT string_agg(p.oid::regprocedure::text, ', ' ORDER BY p.proname)
    INTO _left
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.prokind = 'f'
     AND p.prosrc ~* '\m(build_reproductions|bounties|bounty_(author_review|comment_last_read|comment_reactions|deadline_extensions|discussion_comments|me_too_marks|me_too|responses|response_verifications)|meta_bounty_(pledges|sub_definitions)|solutions|solution_(votes|comments|acceptance_log)|request_claims|request_offers|user_progress)\M';
  IF _left IS NOT NULL THEN
    RAISE EXCEPTION 'CS-14b: these functions still read what this file drops: %. Apply 20261208120000_cs14b_readers.sql first. Nothing was changed.', _left;
  END IF;

  SELECT string_agg(p.oid::regprocedure::text, ', ' ORDER BY p.proname)
    INTO _left
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.prokind = 'f'
     AND p.prosrc ~* '\m(reproduction_count|last_confirmed_at|last_confirmed_model|level_visible)\M';
  IF _left IS NOT NULL THEN
    RAISE EXCEPTION 'CS-14b: these functions still read a column this file drops: %. Apply 20261208120000_cs14b_readers.sql first. Nothing was changed.', _left;
  END IF;
END;
$check$;

-- 4. level_visible: taken out of every profile's settings, and no longer allowed by the check on them.
UPDATE public.profiles SET profile_settings = profile_settings - 'level_visible' WHERE profile_settings ? 'level_visible';

CREATE OR REPLACE FUNCTION public.profile_settings_ok(s jsonb)
RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
  SELECT jsonb_typeof(s) = 'object'
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_object_keys(s) AS k(key)
      WHERE key NOT IN ('feed_filter', 'build_display', 'side_sections', 'notes_visible')
    )
    AND (NOT s ? 'feed_filter'   OR s->>'feed_filter'   IN ('all', 'builds', 'topics', 'replies', 'notes'))
    AND (NOT s ? 'build_display' OR s->>'build_display' IN ('first_post', 'map'))
    AND (NOT s ? 'notes_visible' OR s->>'notes_visible' IN ('everyone', 'followers', 'only_me'))
    AND (
      NOT s ? 'side_sections'
      OR (
        jsonb_typeof(s->'side_sections') = 'array'
        AND jsonb_array_length(s->'side_sections') <= 5
        AND NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(s->'side_sections') AS e(v)
          WHERE jsonb_typeof(v) <> 'object'
             OR v->>'key' IS NULL
             OR v->>'key' NOT IN ('about', 'spaces', 'others', 'collections', 'marks')
             OR jsonb_typeof(v->'hidden') IS DISTINCT FROM 'boolean'
             OR EXISTS (SELECT 1 FROM jsonb_object_keys(v) AS k(key) WHERE key NOT IN ('key', 'hidden'))
        )
        AND (SELECT count(DISTINCT v->>'key') FROM jsonb_array_elements(s->'side_sections') AS e(v)) = jsonb_array_length(s->'side_sections')
      )
    )
$$;

-- 5. Tables ----------------------------------------------------------------------------------------------------------------------
-- Foreign keys between the tables that go are removed first (bounties and solutions point at each other). A table that stays and
-- points into one that goes stops the file, with nothing changed: that is a table this file does not know.
DO $fk$
DECLARE
  _set text[] := ARRAY[
    'build_reproductions', 'bounties', 'bounty_author_review', 'bounty_comment_last_read', 'bounty_comment_reactions',
    'bounty_deadline_extensions', 'bounty_discussion_comments', 'bounty_me_too_marks', 'bounty_me_too', 'bounty_responses',
    'bounty_response_verifications', 'meta_bounty_pledges', 'meta_bounty_sub_definitions', 'user_progress',
    'solutions', 'solution_votes', 'solution_comments', 'solution_acceptance_log', 'request_claims', 'request_offers'
  ];
  _c record;
  _outside text;
BEGIN
  SELECT string_agg(DISTINCT c.conrelid::regclass::text, ', ')
    INTO _outside
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.confrelid
    JOIN pg_namespace tn ON tn.oid = t.relnamespace
    JOIN pg_class s ON s.oid = c.conrelid
    JOIN pg_namespace sn ON sn.oid = s.relnamespace
   WHERE c.contype = 'f'
     AND tn.nspname = 'public' AND t.relname = ANY (_set)
     AND NOT (sn.nspname = 'public' AND s.relname = ANY (_set));
  IF _outside IS NOT NULL THEN
    RAISE EXCEPTION 'CS-14b: these tables point at a table this file drops and are not on its list: %. Nothing was changed.', _outside;
  END IF;

  FOR _c IN
    SELECT c.conrelid::regclass AS tbl, c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.confrelid
      JOIN pg_namespace tn ON tn.oid = t.relnamespace
      JOIN pg_class s ON s.oid = c.conrelid
      JOIN pg_namespace sn ON sn.oid = s.relnamespace
     WHERE c.contype = 'f'
       AND tn.nspname = 'public' AND t.relname = ANY (_set)
       AND sn.nspname = 'public' AND s.relname = ANY (_set)
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', _c.tbl, _c.conname);
  END LOOP;
END;
$fk$;

DROP TABLE IF EXISTS public.request_offers;
DROP TABLE IF EXISTS public.request_claims;
DROP TABLE IF EXISTS public.solution_votes;
DROP TABLE IF EXISTS public.solution_comments;
DROP TABLE IF EXISTS public.solution_acceptance_log;
DROP TABLE IF EXISTS public.solutions;
DROP TABLE IF EXISTS public.bounty_author_review;
DROP TABLE IF EXISTS public.bounty_comment_reactions;
DROP TABLE IF EXISTS public.bounty_discussion_comments;
DROP TABLE IF EXISTS public.bounty_comment_last_read;
DROP TABLE IF EXISTS public.bounty_deadline_extensions;
DROP TABLE IF EXISTS public.bounty_me_too_marks;
DROP TABLE IF EXISTS public.bounty_me_too;
DROP TABLE IF EXISTS public.bounty_response_verifications;
DROP TABLE IF EXISTS public.bounty_responses;
DROP TABLE IF EXISTS public.meta_bounty_pledges;
DROP TABLE IF EXISTS public.meta_bounty_sub_definitions;
DROP TABLE IF EXISTS public.bounties;
DROP TABLE IF EXISTS public.build_reproductions;
DROP TABLE IF EXISTS public.user_progress;

-- 6. Columns ---------------------------------------------------------------------------------------------------------------------
-- An index or check that uses only one of these columns goes with it.
ALTER TABLE public.builds DROP COLUMN IF EXISTS reproduction_count;
ALTER TABLE public.builds DROP COLUMN IF EXISTS last_confirmed_at;
ALTER TABLE public.builds DROP COLUMN IF EXISTS last_confirmed_model;
ALTER TABLE public.builds DROP COLUMN IF EXISTS completeness;
ALTER TABLE public.builds DROP COLUMN IF EXISTS monetisation_type;
ALTER TABLE public.builds DROP COLUMN IF EXISTS price_gbp;
ALTER TABLE public.builds DROP COLUMN IF EXISTS donation_enabled;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS level;
