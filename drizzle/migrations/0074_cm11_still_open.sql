-- CM-11: retire openbuild_posts.still_open. A request for help is its kind (CM-03, CM-04), and "not answered" is answered_at (CS-10).
--
-- WRITTEN, NOT APPLIED. Miles chooses when to apply it, and only after CM-03's migration (20261210120000_cm03_kind_title.sql)
-- and CM-01's (20261209120000_cm01_drop_rewards.sql). This file refuses to run without CM-03's kind column and CS-10's answered_at.
--
-- The app works whether this file is applied or not: once the kinds are read it neither selects nor writes still_open (it reads a
-- request by its kind); before CM-03 is applied it still reads the old column, which is still there.
--
-- In order, in one transaction:
--   1. Refuse unless openbuild_posts.kind and answered_at exist.
--   2. Give every root post still without a kind its kind from still_open (CM-03's own mapping), so nothing is lost.
--   3. Patch every function in public that names the column, from its live text: create_post (stops inserting it),
--      posts_guard_update (stops comparing it), delete_account_rows (stops clearing it), get_build_feed (answers post_still_open
--      from the kind). Each patch must change the text; if it does not, nothing is changed and the file stops with a message.
--   4. Redefine still_open_topic_count(builds) (and so has_open_ask) to count requests for help that are not answered.
--   5. Refuse if any function in public still names the column (whole word; post_still_open, an output name, is not the column).
--   6. Drop the partial index on the column. The column itself stays, unread and unwritten (it defaults to false), so this file
--      applies where the project refuses changes that remove columns. 20261222120000_cm11_drop_retired.sql removes it later.

-- 1.
DO $check$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'openbuild_posts' AND column_name = 'kind') THEN
    RAISE EXCEPTION 'CM-11: openbuild_posts.kind is missing. Apply CM-03 (20261210120000_cm03_kind_title.sql) first; nothing was changed';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'openbuild_posts' AND column_name = 'answered_at') THEN
    RAISE EXCEPTION 'CM-11: openbuild_posts.answered_at is missing. Apply CS-10 first; nothing was changed';
  END IF;
END;
$check$;

-- 2. CM-03's mapping, for any root post written without a kind since CM-03 was applied.
UPDATE public.openbuild_posts
   SET kind = CASE WHEN still_open THEN 'ask_for_help' ELSE 'discuss' END
 WHERE parent_id IS NULL AND kind IS NULL AND EXISTS (
   SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'openbuild_posts' AND column_name = 'still_open'
 );

-- 3. Every function that names the column, patched from its live text.
DO $patch$
DECLARE
  _fn   record;
  _def  text;
  _new  text;
BEGIN
  FOR _fn IN
    SELECT p.oid::regprocedure AS sig, p.proname AS name
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.prosrc ~ '\mstill_open\M' AND p.proname <> 'still_open_topic_count'
  LOOP
    _def := pg_get_functiondef(_fn.sig);
    _new := _def;
    IF _fn.name = 'posts_guard_update' THEN
      IF position('reward_gbp' in _new) > 0 THEN
        RAISE EXCEPTION 'CM-11: posts_guard_update still names reward_gbp. Apply CM-01 (20261209120000_cm01_drop_rewards.sql) first; nothing was changed';
      END IF;
      _new := regexp_replace(_new, ',\s*NEW\.still_open\M', '', 'g');
      _new := regexp_replace(_new, ',\s*OLD\.still_open\M', '', 'g');
    ELSIF _fn.name = 'create_post' THEN
      _new := regexp_replace(_new, ',\s*still_open\s*,', ',', 'g');
      _new := regexp_replace(_new, '\s*coalesce\(\(p ->> ''still_open''\)::boolean, false\),', '', 'g');
    ELSIF _fn.name = 'delete_account_rows' THEN
      _new := regexp_replace(_new, ',\s*still_open\s*=\s*false', '', 'g');
    ELSIF _fn.name = 'get_build_feed' THEN
      _new := regexp_replace(_new, 'pr\.still_open(\s+)AS post_still_open',
        'coalesce(pr.kind IN (''ask_for_help'', ''request_a_build'', ''ask_for_feedback''), false)\1AS post_still_open', 'g');
    ELSE
      RAISE EXCEPTION 'CM-11: %() names still_open and this file does not know it; nothing was changed', _fn.name;
    END IF;
    IF _new = _def THEN
      RAISE EXCEPTION 'CM-11: % no longer has the text this file patches; nothing was changed', _fn.sig;
    END IF;
    EXECUTE _new;
  END LOOP;
END;
$patch$;

-- 4. A build's open requests: posts of the three answerable kinds about it, not answered and not hidden. Same signature, so
-- has_open_ask and every reader of still_open_topic_count keep working.
CREATE OR REPLACE FUNCTION public.still_open_topic_count(b public.builds)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT count(*)::integer
    FROM public.openbuild_posts p
   WHERE p.kind IN ('ask_for_help', 'request_a_build', 'ask_for_feedback')
     AND p.answered_at IS NULL
     AND p.parent_id IS NULL
     AND p.hidden_by IS NULL
     AND (
       p.about_build_id = b.id
       OR EXISTS (SELECT 1 FROM public.post_attachments a WHERE a.post_id = p.id AND a.build_id = b.id)
     );
$$;

CREATE INDEX IF NOT EXISTS idx_posts_open_requests_root ON public.openbuild_posts (id)
  WHERE kind IN ('ask_for_help', 'request_a_build', 'ask_for_feedback') AND answered_at IS NULL AND parent_id IS NULL AND hidden_by IS NULL;

-- 5.
DO $left$
DECLARE
  _names text;
BEGIN
  SELECT string_agg(p.oid::regprocedure::text, ', ') INTO _names
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.prosrc ~ '\mstill_open\M';
  IF _names IS NOT NULL THEN
    RAISE EXCEPTION 'CM-11: these still name still_open: %; nothing was changed', _names;
  END IF;
END;
$left$;

-- 6.
DROP INDEX IF EXISTS public.idx_posts_still_open_root;
