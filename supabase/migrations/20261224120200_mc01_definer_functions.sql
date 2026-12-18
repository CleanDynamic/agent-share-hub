-- MC-01 Part 4: every SECURITY DEFINER function in public, tightened where it can be without rewriting its body.
--
-- design/audits/mc/mc-01-before.md lists all 124 of them with their search_path, their callers and who can run them.
-- This file does three things to all of them, read from the live catalogue, so whatever version of each is live is
-- the version that is changed:
--
--   1. search_path: pg_temp goes last. Every one already has a fixed path (SV-01), but a path of `public` still
--      searches the session's temporary schema FIRST for tables, so a caller's temporary table named like a public one
--      would be read with the owner's rights. Naming pg_temp last closes that (PostgreSQL, "Writing SECURITY DEFINER
--      Functions Safely"). The 23 already on '' are left alone. The prompt asks for '' everywhere, with every name
--      qualified; that means rewriting each body against its live definition, one tested function at a time, and is
--      listed as a question in the report rather than done blind here, where it would break every unqualified name.
--   2. PUBLIC loses EXECUTE. A function anyone could run through PUBLIC keeps exactly the callers it has today by
--      being granted to anon, authenticated and service_role by name; nothing a page calls stops working.
--   3. Trigger functions lose EXECUTE for anon and authenticated too. A trigger function cannot be called directly,
--      and a trigger fires whatever its caller's privileges, so nothing needs the grant.
--
-- The caller checks: every definer function a signed-in caller can run that writes already checks its caller (the
-- three view and download counters have no owner to check), and Part 1 put refuse_connector() first in each. No
-- function is turned into SECURITY INVOKER here: each reads rows its caller's policies would hide (that is why it is
-- a definer), and changing one is a policy change of its own.
--
-- Written for Miles to apply, after the other two MC-01 files. Safe to run twice. Nothing is dropped.

DO $$
DECLARE
  _f record;
  _path text;
BEGIN
  FOR _f IN
    SELECT p.oid::regprocedure AS fn,
           p.prorettype = 'trigger'::regtype AS is_trigger,
           (SELECT substr(c, length('search_path=') + 1)
              FROM unnest(coalesce(p.proconfig, '{}')) AS c
             WHERE c LIKE 'search_path=%') AS search_path,
           EXISTS (SELECT 1
                     FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                    WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE') AS public_can_run
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.prosecdef
     ORDER BY 1
  LOOP
    -- 1. pg_temp last, unless the path is already '' or names pg_temp.
    _path := _f.search_path;
    IF _path IS NULL THEN
      EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', _f.fn);
    ELSIF _path NOT IN ('""', '''''') AND _path !~ '\mpg_temp\M' THEN
      EXECUTE format('ALTER FUNCTION %s SET search_path = %s, pg_temp', _f.fn, _path);
    END IF;

    -- 2 and 3. Who may run it.
    IF _f.is_trigger THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', _f.fn);
    ELSIF _f.public_can_run THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO anon, authenticated, service_role', _f.fn);
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', _f.fn);
    END IF;
  END LOOP;
END;
$$;
