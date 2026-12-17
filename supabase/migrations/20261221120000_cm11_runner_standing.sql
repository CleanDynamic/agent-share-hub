-- CM-11 (Miles' answer 4): a profile's spaces say when the person runs one. The people who run a space appoint its moderators, so
-- they have at least a moderator's powers; get_profile_side looked only for 'moderator', so a runner read as a plain member.
--
-- WRITTEN, NOT APPLIED. Miles applies it after CM-10 (20261219120000_cm10_spaces.sql), which adds the runner role. It refuses to run
-- before that. It does not depend on CM-11's still_open file.
--
-- In one transaction:
--   1. Refuse unless space_members takes the 'runner' role.
--   2. Patch get_profile_side from its live text (as CM-01 and CM-11's still_open file do): a space the person runs answers
--      standing 'runner' (ahead of 'created': running is what they can do now), and runs come first in the list. The patch must
--      change the text; if it does not, nothing is changed and the file stops with a message.

-- 1.
DO $check$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
     WHERE c.conrelid = 'public.space_members'::regclass AND c.contype = 'c' AND pg_get_constraintdef(c.oid) ~ '''runner'''
  ) THEN
    RAISE EXCEPTION 'CM-11: space_members has no runner role. Apply CM-10 (20261219120000_cm10_spaces.sql) first; nothing was changed';
  END IF;
END;
$check$;

-- 2.
DO $patch$
DECLARE
  _def text;
  _new text;
BEGIN
  _def := pg_get_functiondef('public.get_profile_side(text)'::regprocedure);
  IF position('''runner''' in _def) > 0 THEN
    RAISE NOTICE 'CM-11: get_profile_side already reads runners; nothing to do';
    RETURN;
  END IF;
  _new := regexp_replace(_def, '''standing'',\s*CASE WHEN', '''standing'', CASE WHEN m.role = ''runner'' THEN ''runner'' WHEN');
  _new := regexp_replace(_new, 'ORDER BY \(s\.creator_id = who\.user_id\) DESC', 'ORDER BY (m.role = ''runner'') DESC, (s.creator_id = who.user_id) DESC');
  IF _new = _def OR position('ORDER BY (m.role = ''runner'') DESC' in _new) = 0 THEN
    RAISE EXCEPTION 'CM-11: get_profile_side no longer has the text this file patches; nothing was changed';
  END IF;
  EXECUTE _new;
END;
$patch$;
