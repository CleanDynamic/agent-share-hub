-- =============================================================================
-- RT-11 Part 3: names many makers typed, for review
-- =============================================================================
-- custom_entries (RT-03) holds what each maker typed when the registry didn't
-- list it. A name three or more makers typed is one the registry may be
-- missing. This view counts the distinct makers of each name and kind, and the
-- admin page's Reports tab lists it.
--
-- WHO CAN READ IT. Admins only, by the same public.is_admin the reports use.
-- The view runs as its owner (security_invoker is off), because the table's own
-- policies give each maker their own rows and nobody else's; the WHERE clause
-- is what lets a reader in, so a signed-in member who is not an admin reads no
-- rows. It names no maker and holds none of an entry's fields: a kind, a name
-- and a count. Fewer than three makers is not shown to anyone.
--
-- name is the spelling most of them typed, then the first in the alphabet.
--
-- NOT APPLIED. Written for Miles to apply, after RT-03's
-- 20270104120000_rt03_custom_entries.sql. Until it is, the admin page leaves
-- the section out. In the SQL editor there is no signed-in user, so the view
-- answers no rows there.
-- =============================================================================

DO $$
BEGIN
  IF to_regclass('public.custom_entries') IS NULL THEN
    RAISE EXCEPTION 'RT-11: custom_entries is missing. Apply 20270104120000_rt03_custom_entries.sql first.';
  END IF;
END $$;

CREATE OR REPLACE VIEW public.custom_entry_names WITH (security_invoker = false, security_barrier = true) AS
  SELECT
    spelt.kind,
    spelt.normalised_name,
    (array_agg(spelt.name ORDER BY spelt.makers DESC, spelt.name))[1] AS name,
    sum(spelt.makers)::int AS makers
  FROM (
    -- One row per maker, kind and normalised name (RT-03's unique index), so counting makers of each spelling counts each once.
    SELECT kind, normalised_name, name, count(DISTINCT user_id) AS makers
    FROM public.custom_entries
    GROUP BY kind, normalised_name, name
  ) spelt
  WHERE public.is_admin((SELECT auth.uid()))
  GROUP BY spelt.kind, spelt.normalised_name
  HAVING sum(spelt.makers) >= 3;

REVOKE ALL ON public.custom_entry_names FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.custom_entry_names TO authenticated;

COMMENT ON VIEW public.custom_entry_names IS
  'Custom entry names typed by three or more makers, with how many typed each (RT-11). Admins only, through is_admin; it names no maker.';
