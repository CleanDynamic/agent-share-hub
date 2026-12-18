-- CM-11: remove what CM-01 and CM-11 retired. Optional, and only once the project allows changes that remove columns and tables.
--
-- WRITTEN, NOT APPLIED. CM-01 (20261209120000_cm01_drop_rewards.sql) and CM-11 (20261220120000_cm11_still_open.sql) stop
-- everything from reading or writing these, without removing them, so they apply where removals are refused. This file removes:
--   * openbuild_posts.still_open, reward_gbp and closes_at;
--   * spaces.rewards_allowed;
--   * post_reactions (dislikes and ratings), with its trigger function check_post_reaction().
-- The app reads none of them, so it works whether this file is applied or not. Leaving it unapplied costs nothing but the columns.
--
-- It refuses unless CM-01 and CM-11 have been applied: it checks that no function in public still names a column it removes.
-- reward_gbp and closes_at are checked only as get_build_feed's pr.reward_gbp, because bounties has columns with the same names
-- (top_solvers and get_build_feed read bounties.reward_gbp), and nothing here touches bounties.
-- No CASCADE: if a policy, view or anything else still depends on one of them, the statement fails and the whole file rolls back.

DO $check$
DECLARE
  _names text;
BEGIN
  SELECT string_agg(p.oid::regprocedure::text, ', ') INTO _names
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname NOT IN ('check_post_reaction', 'still_open_topic_count')
     AND (p.prosrc ~ '\mstill_open\M' OR p.prosrc ~ '\mpr\.reward_gbp\M' OR p.prosrc ~ '\mrewards_allowed\M'
          OR p.prosrc ~ '\mpost_reactions\M');
  IF _names IS NOT NULL THEN
    RAISE EXCEPTION 'CM-11: these still name a column or table this file removes: %. Apply CM-01 and CM-11 first; nothing was changed', _names;
  END IF;
END;
$check$;

DROP INDEX IF EXISTS public.idx_posts_still_open_root;
ALTER TABLE public.openbuild_posts DROP COLUMN IF EXISTS still_open;
ALTER TABLE public.openbuild_posts DROP COLUMN IF EXISTS reward_gbp;
ALTER TABLE public.openbuild_posts DROP COLUMN IF EXISTS closes_at;
ALTER TABLE public.spaces          DROP COLUMN IF EXISTS rewards_allowed;

DROP TABLE IF EXISTS public.post_reactions;
DROP FUNCTION IF EXISTS public.check_post_reaction();
