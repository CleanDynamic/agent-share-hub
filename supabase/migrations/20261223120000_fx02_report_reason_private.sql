-- FX-02: a report can say "Shows a key or personal details", stored as 'private'.
--
-- content_reports.reason (RC-P17b, 20261001190000) took 'spam', 'broken', 'harmful', 'stolen' and 'other'. "Doesn't work" ('broken')
-- is no longer offered: the site makes no claim that a build works. It stays allowed, so the reports already filed under it stay
-- valid and the admin queue still names them. 'private' is added for a leaked key or someone's personal details.
--
-- The check was written inline and unnamed, so it is found in the catalogue by what it checks, as UX-09 found the target_type check
-- (20261108140000). Correct whether or not it has already run. No SQL function names the reasons: resolve_report checks only the
-- action. The app offers 'private' once REPORT_PRIVATE_READY (src/lib/moderation/reports.ts) is set to true after this is applied.

-- 1. The reason check, found in the catalogue whatever it was named.
DO $$
DECLARE
  _name text;
BEGIN
  FOR _name IN
    SELECT c.conname
      FROM pg_constraint c
     WHERE c.conrelid = 'public.content_reports'::regclass
       AND c.contype = 'c'
       AND pg_get_constraintdef(c.oid) ILIKE '%reason%'
  LOOP
    EXECUTE format('ALTER TABLE public.content_reports DROP CONSTRAINT %I', _name);
  END LOOP;
END;
$$;

-- 2. The same list, with 'private'.
ALTER TABLE public.content_reports
  ADD CONSTRAINT content_reports_reason_check CHECK (reason IN ('spam', 'broken', 'harmful', 'stolen', 'private', 'other'));
