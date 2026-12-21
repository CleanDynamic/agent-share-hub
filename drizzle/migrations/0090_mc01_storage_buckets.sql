-- MC-01 follow-up: the connector's storage rule reads a list of buckets, so no later migration rewrites MC-01's policies.
--
-- MC-01 (live) made a connector token write only in the imports bucket, through three restrictive policies on
-- storage.objects named "MC-01 connector tokens ...". MC-06 needed draft-files too and rewrote those three policies
-- under the same names, so running MC-01 again would have taken draft-files away, and running MC-06 again would have
-- rewritten MC-01's rule. This file puts on the live database what MC-01's file now says: the three policies read
-- public.connector_write_buckets, which MC-01 fills with imports. A later migration adds its own row (MC-06 adds
-- draft-files) and drops only policies it named itself.
--
-- Runs after MC-01 and before MC-06. Written for Miles to apply. Safe to run twice. A browser session is as before:
-- each policy passes when the token is not a connector's.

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
