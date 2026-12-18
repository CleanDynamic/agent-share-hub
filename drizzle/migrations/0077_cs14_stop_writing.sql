-- CS-14 (1 of 2). Stop writing XP, badges, streaks and reproductions.
--
-- WRITTEN, NOT APPLIED. Miles chooses whether to apply it. The app no longer calls any function below and no longer reads what
-- they write, so it works whether this file is applied or not.
--
-- What it does: drops the triggers and functions that award XP, award badges, touch a streak or count reproductions, so that
-- nothing writes those rows. It drops no table and no column, and deletes no row. 20261207120100_cs14_drop_data.sql is the
-- optional second file that drops the data.
--
-- What it leaves alone, on purpose:
--   * public.calc_level_from_xp and public.profile_level_of, which get_profile_feed still calls (profiles still show a level
--     column until Miles decides about it);
--   * public.rc_notify_reproduced, which only fires on an insert into build_reproductions, and nothing inserts there now;
--   * public.accept_bounty_solution and the bounty tables, which the feed functions still read;
--   * public.user_progress.
--
-- Safe to run twice: every statement is IF EXISTS, and a function is dropped under every argument list it has.

-- 1. Triggers. A trigger on a table that is not there is skipped, not an error.
DROP TRIGGER IF EXISTS trg_rc_xp_build_visible        ON public.builds;
DROP TRIGGER IF EXISTS trg_rc_xp_build_reconfirmed    ON public.builds;
DROP TRIGGER IF EXISTS trg_rc_badge_build_visible     ON public.builds;
DROP TRIGGER IF EXISTS trg_rc_badge_build_reconfirmed ON public.builds;

DROP TRIGGER IF EXISTS trg_build_reproduction_signals ON public.build_reproductions;
DROP TRIGGER IF EXISTS trg_rc_xp_reproduction         ON public.build_reproductions;
DROP TRIGGER IF EXISTS trg_rc_badge_reproduction      ON public.build_reproductions;

DROP TRIGGER IF EXISTS trg_rc_xp_solution_accepted    ON public.solution_acceptance_log;
DROP TRIGGER IF EXISTS trg_rc_badge_solution_accepted ON public.solution_acceptance_log;

DROP TRIGGER IF EXISTS trg_update_curator_badge       ON public.curator_recommendations;

-- 2. Functions, under every argument list they have.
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
         -- XP
         'award_xp', 'rc_grant_xp',
         'rc_xp_build_visible', 'rc_xp_build_reconfirmed', 'rc_xp_reproduction', 'rc_xp_solution_accepted',
         -- badges and the daily challenge that paid XP
         'rc_award_badge',
         'rc_badge_build_visible', 'rc_badge_build_reconfirmed', 'rc_badge_reproduction', 'rc_badge_solution_accepted',
         'update_curator_badge', 'claim_challenge', 'mark_depth_revealed',
         -- streaks
         'record_daily_activity',
         -- reproduction counts on builds
         'refresh_build_reproduction_signals'
       )
  LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s', _fn.sig);
  END LOOP;
END;
$drop$;
