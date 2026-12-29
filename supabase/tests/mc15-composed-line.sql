-- =============================================================================
-- MC-15 — the build page's composed line
-- =============================================================================
-- Proves, in Postgres, what 20270103120000_mc15_composed_line.sql claims:
--
--   1. A reader of a posted build, signed in or not, gets the line's facts: the tool's name, sessions, tools, rebuilt
--      RE-09: how the build was made, and its prompts written from the output and quoted, less those the builder changed
--   2. The facts and nothing else: no sources, values, gaps, secrets or client id
--   3. A removed rebuilt prompt is not counted; kept and undecided ones are
--   4. A draft or a hidden build is read by its builder and by admins (for moderation), and by no one else;
--      an admin gets the same four facts as anyone, nothing from the sources
--   5. A build nobody composed answers NULL
--   6. A revoked connector token is refused
--   7. composed_drafts itself stays the builder's alone
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh mc15
--   psql -X -v ON_ERROR_STOP=1 -d mc15 -f supabase/tests/mc15-composed-line.sql
--
-- Everything runs in one transaction and is rolled back.
-- =============================================================================
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
BEGIN;

CREATE FUNCTION pg_temp.become(_sub uuid, _client text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  _claims jsonb;
BEGIN
  IF _sub IS NULL THEN
    PERFORM set_config('request.jwt.claims', jsonb_build_object('role', 'anon')::text, true);
    RETURN;
  END IF;
  _claims := jsonb_build_object(
    'iss', 'https://zybdotagjwektucfdkri.supabase.co/auth/v1', 'aud', 'authenticated', 'sub', _sub,
    'role', 'authenticated', 'iat', extract(epoch FROM now())::bigint - 60,
    'exp', extract(epoch FROM now())::bigint + 3600);
  IF _client IS NOT NULL THEN _claims := _claims || jsonb_build_object('client_id', _client); END IF;
  PERFORM set_config('request.jwt.claims', _claims::text, true);
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.become(uuid, text) TO anon, authenticated;

CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'MC-15 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.check(boolean, text) TO anon, authenticated;

DO $$ BEGIN EXECUTE format('GRANT USAGE ON SCHEMA %I TO anon, authenticated', pg_my_temp_schema()::regnamespace); END $$;

CREATE TEMP TABLE ids AS SELECT
  'a0000000-0000-4000-8000-0000000015aa'::uuid AS a,   -- the builder
  'b0000000-0000-4000-8000-0000000015bb'::uuid AS b,   -- another member
  'f0000000-0000-4000-8000-0000000015ff'::uuid AS admin, -- an admin
  'c0000000-0000-4000-8000-0000000015cc'::uuid AS posted,
  'c0000000-0000-4000-8000-0000000015cd'::uuid AS draft,
  'c0000000-0000-4000-8000-0000000015ce'::uuid AS hidden,
  'c0000000-0000-4000-8000-0000000015cf'::uuid AS plain;
GRANT SELECT ON ids TO anon, authenticated;

INSERT INTO auth.users (id, email, invited_at) SELECT a, 'mc15a@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT b, 'mc15b@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT a, 'mc15_a' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT b, 'mc15_b' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT admin, 'mc15admin@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT admin, 'mc15_admin' FROM ids ON CONFLICT (id) DO NOTHING;
UPDATE public.profiles SET is_admin = true WHERE id = (SELECT admin FROM ids);

INSERT INTO public.builds (id, creator_id, slug, title, status, is_hidden, published_at)
SELECT posted, a, 'mc15-posted', 'Inheritance tax desk calculator', 'published', false, now() FROM ids
UNION ALL SELECT draft, a, 'mc15-draft', 'A draft', 'draft', false, NULL FROM ids
UNION ALL SELECT hidden, a, 'mc15-hidden', 'A hidden build', 'published', true, now() FROM ids
UNION ALL SELECT plain, a, 'mc15-plain', 'Made by hand', 'published', false, now() FROM ids;

INSERT INTO public.composed_drafts (build_id, user_id, client_id, composed_by, source_ids, tools, counts, "values", gaps, rebuilt, secrets)
SELECT id, (SELECT a FROM ids), 'claude-client', 'Claude', ARRAY['d0000000-0000-4000-8000-000000000001'::uuid],
       ARRAY['Claude Code', 'Claude', 'Cursor', 'Codex', 'ChatGPT', 'Gemini'],
       '{"sessions": 6, "values": 48, "by_source": {"quoted": 31, "rebuilt": 1}}'::jsonb,
       '{"title": {"source": "quoted"}}'::jsonb,
       '[{"text": "The cost of session 3 is not recorded", "node_id": null}]'::jsonb,
       CASE WHEN id = (SELECT posted FROM ids)
            THEN '[{"key": "s1", "node_id": null, "settled": null}, {"key": "s2", "node_id": null, "settled": "kept"}, {"key": "s3", "node_id": null, "settled": "removed"}]'::jsonb
            ELSE '[]'::jsonb END,
       '[{"kind": "openai_key", "count": 1}]'::jsonb
  FROM public.builds WHERE id IN ((SELECT posted FROM ids), (SELECT draft FROM ids), (SELECT hidden FROM ids));

-- RE-09: two written from the output, one the builder changed, two quoted, one typed, one copied from another build.
INSERT INTO public.build_nodes (build_id, parent_id, position, type, payload, source_ref)
SELECT (SELECT posted FROM ids), NULL, n, 'prompt', jsonb_build_object('text', 'Step ' || n), ref::jsonb
  FROM (VALUES
    (1, '{"composed": {"key": "s1", "values": {"text": {"source": "written_from_output"}}, "sha": "x"}}'),
    (2, '{"composed": {"key": "s2", "values": {"text": {"source": "written_from_output"}}, "sha": "x"}}'),
    (3, '{"composed": {"key": "s3", "values": {"text": {"source": "written_from_output"}}, "sha": "x", "edited": true}}'),
    (4, '{"composed": {"key": "s4", "values": {"text": {"source": "quoted"}}, "sha": "x"}}'),
    (5, '{"composed": {"key": "s5", "values": {"text": {"source": "quoted"}}, "sha": "x"}}'),
    (6, NULL),
    (7, '{"node_id": "e0000000-0000-4000-8000-000000000001", "composed": {"key": "s6", "values": {"text": {"source": "written_from_output"}}}}')) v(n, ref);
UPDATE public.composed_drafts SET "values" = "values" || '{"approach": "from_output"}' WHERE build_id = (SELECT posted FROM ids);

-- ---------------------------------------------------------------------------
-- 1, 2, 3. A posted build, read by anyone
-- ---------------------------------------------------------------------------
SET ROLE anon;
SELECT pg_temp.become(NULL);
SELECT pg_temp.check(
  public.composed_line((SELECT posted FROM ids)) = '{"composed_by": "Claude", "sessions": 6, "tools": 6, "rebuilt": 2, "approach": "from_output", "written_prompts": 2, "quoted_prompts": 2}'::jsonb,
  '1 signed out: the tool, 6 sessions, 6 tools, 2 rebuilt (the removed one not counted), 2 written, 2 quoted');
SELECT pg_temp.check(
  (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(public.composed_line((SELECT posted FROM ids))) k)
    = ARRAY['approach', 'composed_by', 'quoted_prompts', 'rebuilt', 'sessions', 'tools', 'written_prompts'],
  '2 seven facts and nothing else');
RESET ROLE;

SET ROLE authenticated;
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check((public.composed_line((SELECT posted FROM ids)) ->> 'rebuilt')::int = 2, '1 another member reads the posted build''s line');

-- ---------------------------------------------------------------------------
-- 4. Drafts and hidden builds
-- ---------------------------------------------------------------------------
SELECT pg_temp.check(public.composed_line((SELECT draft FROM ids)) IS NULL, '4 another member cannot read a draft''s line');
SELECT pg_temp.check(public.composed_line((SELECT hidden FROM ids)) IS NULL, '4 another member cannot read a hidden build''s line');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check((public.composed_line((SELECT draft FROM ids)) ->> 'composed_by') = 'Claude', '4 the builder reads their draft''s line');
SELECT pg_temp.check((public.composed_line((SELECT hidden FROM ids)) ->> 'rebuilt')::int = 0, '4 the builder reads their hidden build''s line');
SELECT pg_temp.become((SELECT admin FROM ids));
SELECT pg_temp.check(public.composed_line((SELECT draft FROM ids)) = '{"composed_by": "Claude", "sessions": 6, "tools": 6, "rebuilt": 0, "approach": null, "written_prompts": 0, "quoted_prompts": 0}'::jsonb,
  '4 an admin reads a draft''s line: those facts and nothing else');
SELECT pg_temp.check(public.composed_line((SELECT hidden FROM ids)) = '{"composed_by": "Claude", "sessions": 6, "tools": 6, "rebuilt": 0, "approach": null, "written_prompts": 0, "quoted_prompts": 0}'::jsonb,
  '4 an admin reads a hidden build''s line: those facts and nothing else');
RESET ROLE;
SET ROLE anon;
SELECT pg_temp.become(NULL);
SELECT pg_temp.check(public.composed_line((SELECT draft FROM ids)) IS NULL, '4 signed out: no draft''s line');
SELECT pg_temp.check(public.composed_line((SELECT hidden FROM ids)) IS NULL, '4 signed out: no hidden build''s line');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- 5. Not composed
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(public.composed_line((SELECT plain FROM ids)) IS NULL, '5 a build made by hand has no line');
SELECT pg_temp.check(public.composed_line('e0000000-0000-4000-8000-000000000000') IS NULL, '5 no such build: NULL, the same answer');

-- ---------------------------------------------------------------------------
-- 6. A revoked connector token
-- ---------------------------------------------------------------------------
RESET ROLE;
INSERT INTO public.blocked_grants (user_id, client_id) SELECT a, 'revoked-client' FROM ids;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'revoked-client');
SELECT pg_temp.check(public.composed_line((SELECT posted FROM ids)) IS NULL, '6 a revoked connector token reads nothing');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check(public.composed_line((SELECT posted FROM ids)) IS NOT NULL, '6 a connected tool still reads a posted build''s line');

-- ---------------------------------------------------------------------------
-- 7. The table itself
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check((SELECT count(*) FROM public.composed_drafts) = 0, '7 another member reads no composed_drafts row');
RESET ROLE;

ROLLBACK;
