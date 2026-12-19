-- MC-01 Part 1: a connector token cannot publish, post, answer, use a suggestion, moderate or change an owner.
--
-- A token the OAuth server issues to a connected tool (Claude, ChatGPT, Cursor ...) is the builder's own browser session
-- plus one claim, `client_id` (Supabase "Token security and RLS"; design/audits/mc/mc-01-before.md). Without a rule that
-- reads that claim it can do through the Data API everything the builder can do in the browser, so "the connector has no
-- publish tool" stopped nothing. This file makes the database tell the two apart and refuse the connector:
--
--   1. public.is_connector(): true when the verified token carries a client_id. The site's browser sessions carry none
--      (supabase-js password and provider sign-in), so there is no site client id to configure. If that ever changes,
--      every write from the browser is refused and the fix is here, not in the app.
--   2. On every table in public with row level security, except import_sessions (the connector's own imports),
--      restrictive INSERT, UPDATE and DELETE policies that refuse a connector token. Reads are unchanged. A restrictive
--      policy is ANDed with the permissive ones, so a browser session is exactly as before. builds.status,
--      published_at and creator_id, and openbuild_posts.author_id, is_hidden and answered, are covered by this: a
--      connector token cannot update builds or posts at all. MC-06's composed drafts write through constrained
--      SECURITY DEFINER functions, which this does not touch.
--   3. On storage.objects, the same three, except in the private buckets listed in connector_write_buckets: imports,
--      where append_chunk and finish_import write the builder's own chunks, and any bucket a later migration lists.
--   4. public.refuse_connector(), put first in the body of every SECURITY DEFINER function that a signed-in caller can
--      run and that writes. Those functions bypass row level security, so the policies above do not reach them:
--      set_post_answered, use_post_suggestion, use_build_suggestion, hide_work, move_post, resolve_report,
--      hand_over_space and the rest listed in the before audit. Each body is read from the live catalogue and changed in
--      place, rather than pasted from an older file here, so whatever version is live is the version that is kept.
--
-- Tables created after this file get none of this. A later migration that adds a table a connector must not write
-- adds the same three policies (the loop below can be run again, and changes nothing it has already done).
--
-- Written for Miles to apply. Safe to run twice. Nothing is dropped. With it unapplied, nothing changes.

-- 1. Is this request a connected tool?
CREATE OR REPLACE FUNCTION public.is_connector()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT coalesce((SELECT auth.jwt()) ->> 'client_id', '') <> '';
$$;

COMMENT ON FUNCTION public.is_connector() IS
  'MC-01. True when the verified token carries an OAuth client_id: a connected tool, not the browser. Read from auth.jwt(), never from a header or editable metadata.';

REVOKE ALL ON FUNCTION public.is_connector() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_connector() TO anon, authenticated, service_role;

-- The one refusal every privileged function below calls first.
CREATE OR REPLACE FUNCTION public.refuse_connector()
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF public.is_connector() THEN
    RAISE EXCEPTION 'A connected tool cannot do this. Open OpenBuilds in your browser to do it.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
END;
$$;

COMMENT ON FUNCTION public.refuse_connector() IS
  'MC-01. Raises insufficient_privilege when the caller is a connected tool. Called first by every SECURITY DEFINER function that writes.';

REVOKE ALL ON FUNCTION public.refuse_connector() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.refuse_connector() TO anon, authenticated, service_role;

-- 2. Every table with row level security: a connector token does not insert, update or delete.
DO $$
DECLARE
  _t record;
BEGIN
  FOR _t IN
    SELECT c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind IN ('r', 'p')
       AND c.relrowsecurity
       AND c.relname <> 'import_sessions'
     ORDER BY c.relname
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.%I', _t.relname);
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.%I', _t.relname);
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.%I', _t.relname);
    EXECUTE format(
      'CREATE POLICY "MC-01 connector tokens do not insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated '
      'WITH CHECK (NOT (SELECT public.is_connector()))', _t.relname);
    EXECUTE format(
      'CREATE POLICY "MC-01 connector tokens do not update" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated '
      'USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()))', _t.relname);
    EXECUTE format(
      'CREATE POLICY "MC-01 connector tokens do not delete" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated '
      'USING (NOT (SELECT public.is_connector()))', _t.relname);
  END LOOP;
END;
$$;

-- 3. Storage: a connector token writes only in the private buckets listed in connector_write_buckets, where the owner
-- policies still apply. MC-01 lists imports; a later migration that needs another bucket adds its own row and never
-- touches these three policies, so running this file again cannot take that bucket away, and running the later one
-- again cannot change these. Only the policies named "MC-01 ..." are dropped here.
CREATE TABLE IF NOT EXISTS public.connector_write_buckets (
  bucket_id  text PRIMARY KEY,
  added_by   text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.connector_write_buckets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.connector_write_buckets FROM anon, authenticated;

INSERT INTO public.connector_write_buckets (bucket_id, added_by) VALUES ('imports', 'MC-01')
ON CONFLICT (bucket_id) DO NOTHING;

-- Read by the policies below. Definer, so the list needs no grant; it only reads.
CREATE OR REPLACE FUNCTION public.connector_may_write_bucket(_bucket text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.connector_write_buckets b WHERE b.bucket_id = _bucket);
$$;
REVOKE ALL ON FUNCTION public.connector_may_write_bucket(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.connector_may_write_bucket(text) TO authenticated, service_role;

DROP POLICY IF EXISTS "MC-01 connector tokens write only imports" ON storage.objects;
DROP POLICY IF EXISTS "MC-01 connector tokens update only imports" ON storage.objects;
DROP POLICY IF EXISTS "MC-01 connector tokens delete only imports" ON storage.objects;

CREATE POLICY "MC-01 connector tokens write only imports" ON storage.objects
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT (SELECT public.is_connector()) OR public.connector_may_write_bucket(bucket_id));

CREATE POLICY "MC-01 connector tokens update only imports" ON storage.objects
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.is_connector()) OR public.connector_may_write_bucket(bucket_id))
  WITH CHECK (NOT (SELECT public.is_connector()) OR public.connector_may_write_bucket(bucket_id));

CREATE POLICY "MC-01 connector tokens delete only imports" ON storage.objects
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT (SELECT public.is_connector()) OR public.connector_may_write_bucket(bucket_id));

-- 4. Every SECURITY DEFINER function a signed-in caller can run that writes: refuse_connector() first.
--
-- Chosen from the catalogue: plpgsql, SECURITY DEFINER, not a trigger, executable by authenticated, and a body that
-- inserts, updates or deletes. A false positive (a function whose comment says "update") only refuses a connected tool
-- something it never needed. The call goes on the line after the body's first line that is only BEGIN, which is where
-- every one of them starts its statements; a body without such a line stops the whole file, so no function is left
-- unguarded quietly. A body that already calls refuse_connector() is left alone, which is what makes this safe to run
-- twice and lets a later migration rewrite a function with the call already in it.
DO $$
DECLARE
  _f record;
  _def text;
  _src text;
  _missed text[] := '{}';
  _begin constant text := '(^|\n)([ \t]*)BEGIN([ \t]*)(\n)';
BEGIN
  -- A function whose body names a table that has since gone (accept_bounty_solution reads public.bounties, which
  -- CS-14 dropped) cannot be created again while bodies are checked. It is changed as it is; only this block skips
  -- the check.
  PERFORM set_config('check_function_bodies', 'off', true);

  FOR _f IN
    SELECT p.oid, p.oid::regprocedure::text AS sig, p.prosrc
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      JOIN pg_language l ON l.oid = p.prolang
     WHERE n.nspname = 'public'
       AND p.prosecdef
       AND l.lanname = 'plpgsql'
       AND p.prorettype <> 'trigger'::regtype
       AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
       AND p.prosrc ~* '\m(insert|update|delete)\M'
       AND p.proname NOT IN ('refuse_connector', 'connector_blocked')
     ORDER BY 2
  LOOP
    CONTINUE WHEN position('refuse_connector' IN _f.prosrc) > 0;
    IF _f.prosrc !~* _begin THEN
      _missed := _missed || _f.sig;
      CONTINUE;
    END IF;
    _src := regexp_replace(_f.prosrc, _begin, E'\\1\\2BEGIN\\3\\4\\2  PERFORM public.refuse_connector();\n', 'i');
    _def := pg_get_functiondef(_f.oid);
    IF position(_f.prosrc IN _def) = 0 THEN
      _missed := _missed || _f.sig;
      CONTINUE;
    END IF;
    EXECUTE replace(_def, _f.prosrc, _src);
  END LOOP;

  IF cardinality(_missed) > 0 THEN
    RAISE EXCEPTION 'MC-01: these functions have no BEGIN line to guard, so nothing was changed: %. Add PERFORM public.refuse_connector(); to each by hand and run this file again.', array_to_string(_missed, ', ');
  END IF;
END;
$$;
