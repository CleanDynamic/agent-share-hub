-- =============================================================================
-- RT-11 follow-up: a build is found by its custom names
-- =============================================================================
-- Proves, in Postgres, what 20270107120000_rt11b_custom_name_search.sql claims:
--
--   1. every posted build behind a name in the admin list is found by the name the list links to, whatever spelling
--      that build used, by the Builds page's column and by search_build_ids
--   2. a draft is not found until it is posted, nor once it is a draft again
--   3. a link is never indexed; nor is a name in the tray, under a tray piece or on a hidden event
--   4. nested names (built on, ran in), a session's harness and a name kept as a plain string are found; an
--      ordinary string is not a name
--   5. a changed name replaces the old one, and none of it moves builds.updated_at
--   6. nobody but the triggers writes the table
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh rt11 supabase/migrations/20270107120000_rt11b_custom_name_search.sql
--   psql -X -v ON_ERROR_STOP=1 -d rt11 -f supabase/tests/rt11-custom-name-search.sql
--
-- Everything runs in one transaction and is rolled back.
-- =============================================================================
\set ON_ERROR_STOP on
BEGIN;

CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'RT-11 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;
CREATE FUNCTION pg_temp.become(_sub uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', jsonb_build_object('sub', _sub, 'role', 'authenticated', 'aud', 'authenticated')::text, true);
$$;
CREATE FUNCTION pg_temp.build(_n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('11000000-0000-4000-8000-0000000000b' || to_hex(_n))::uuid; $$;
CREATE FUNCTION pg_temp.person(_n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('11000000-0000-4000-8000-0000000000a' || _n)::uuid; $$;
/** The Builds page's own filter: the key gallery.ts makes, on the computed column. */
CREATE FUNCTION pg_temp.on_page(_q text, _build uuid) RETURNS boolean LANGUAGE sql AS $$
  SELECT EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _build AND b.status IN ('published', 'gallery')
                    AND b.custom_names ILIKE '%' || public.custom_name_key(_q) || '%');
$$;
CREATE FUNCTION pg_temp.in_search(_q text, _build uuid) RETURNS boolean LANGUAGE sql AS $$
  SELECT EXISTS (SELECT 1 FROM public.search_build_ids(_q) s WHERE s.build_id = _build);
$$;

INSERT INTO auth.users (id, email, invited_at) SELECT pg_temp.person(n), 'rt11' || n || '@example.com', now() FROM generate_series(1, 4) n ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT pg_temp.person(n), 'rt11_' || n FROM generate_series(1, 4) n ON CONFLICT (id) DO NOTHING;

-- Four people, four spellings of one server and of one model: the admin list has each once.
INSERT INTO public.custom_entries (user_id, kind, name, normalised_name, fields)
SELECT pg_temp.person(n), 'server', (ARRAY['Night Ledger', 'night-ledger', 'Night Ledger', 'night_ledger'])[n], 'nightledger', '{"link":"https://ledger.example.com/secret-path"}'::jsonb FROM generate_series(1, 4) n
UNION ALL
SELECT pg_temp.person(n), 'model', (ARRAY['Tallow (7B) v1.5', 'tallow (7b) v1.5', 'Tallow (7B) v1.5', 'Tallow (7B) v1-5'])[n], 'tallow(7b)v15', '{}'::jsonb FROM generate_series(1, 4) n;

-- One build each: 1 and 2 posted, 3 in the gallery, 4 a draft. Each names the server as its own person spelt it.
INSERT INTO public.builds (id, creator_id, title, outcome, slug, status, published_at, making)
SELECT pg_temp.build(n), pg_temp.person(n), 'Stock list ' || n, 'Counts the stock', 'rt11-' || n, (ARRAY['published', 'published', 'gallery', 'draft'])[n],
       CASE WHEN n < 4 THEN now() END, '{}'::jsonb FROM generate_series(1, 4) n;
INSERT INTO public.build_nodes (id, build_id, position, type, title, payload)
SELECT ('11000000-0000-4000-8000-0000000000c' || n)::uuid, pg_temp.build(n), 1, 'prompt', 'Make the list',
       jsonb_build_object('text', 'Make a stock list',
         'route', jsonb_build_array(jsonb_build_object('role', 'tool', 'ref', jsonb_build_object('custom', true, 'kind', 'server', 'name', own.name, 'link', 'https://ledger.example.com/secret-path'))),
         'settings', jsonb_build_object('model', model.name))
  FROM generate_series(1, 4) n
  JOIN public.custom_entries own ON own.user_id = pg_temp.person(n) AND own.kind = 'server'
  JOIN public.custom_entries model ON model.user_id = pg_temp.person(n) AND model.kind = 'model';

-- ---------------------------------------------------------------------------
-- 1 and 2. The admin list, as an admin reads it, and each name's link
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT _user_id = '11000000-0000-4000-8000-0000000000a1'::uuid $$;
SELECT pg_temp.become(pg_temp.person(1));
CREATE TEMP TABLE listed AS SELECT kind, normalised_name, name, makers FROM public.custom_entry_names WHERE normalised_name IN ('nightledger', 'tallow(7b)v15');
SELECT pg_temp.check((SELECT count(*) = 2 AND bool_and(makers = 4) FROM listed), '1 the admin list has both names, four people each');
SELECT pg_temp.check(pg_temp.on_page(l.name, own_build.id) = (own_build.status <> 'draft') AND pg_temp.in_search(l.name, own_build.id) = (own_build.status <> 'draft'),
                     format('1 "%s" and the %s build that says "%s"', l.name, own_build.status, own.name))
  FROM listed l
  JOIN public.custom_entries own USING (kind, normalised_name)
  JOIN public.builds own_build ON own_build.creator_id = own.user_id
 ORDER BY l.name, own_build.slug;

UPDATE public.builds SET status = 'published', published_at = now() WHERE id = pg_temp.build(4);
SELECT pg_temp.check(pg_temp.on_page('Night Ledger', pg_temp.build(4)) AND pg_temp.in_search('Night Ledger', pg_temp.build(4)), '2 posted, the draft is found');
UPDATE public.builds SET status = 'draft' WHERE id = pg_temp.build(4);
SELECT pg_temp.check(NOT EXISTS (SELECT 1 FROM public.build_custom_names WHERE build_id = pg_temp.build(4)), '2 a draft again, it keeps no names');

-- ---------------------------------------------------------------------------
-- 3. What is never indexed
-- ---------------------------------------------------------------------------
SELECT pg_temp.check(NOT EXISTS (SELECT 1 FROM public.build_custom_names WHERE names ~ 'https|example|secret'), '3 no link is held');
SELECT pg_temp.check(NOT pg_temp.on_page('secret-path', pg_temp.build(1)) AND NOT pg_temp.in_search('ledger.example.com', pg_temp.build(1)), '3 and none is found by one');

INSERT INTO public.build_events (id, build_id, ordinal, kind, payload, visibility) VALUES ('11000000-0000-4000-8000-0000000000e1', pg_temp.build(1), 1, 'prompt', '{}', 'hidden');
INSERT INTO public.build_nodes (id, build_id, parent_id, position, type, title, payload, event_id)
SELECT v.id::uuid, pg_temp.build(1), v.parent::uuid, v.position, 'prompt', 'Aside', jsonb_build_object('service', jsonb_build_object('custom', true, 'kind', 'tool', 'name', v.name)), v.event::uuid
  FROM (VALUES
    ('11000000-0000-4000-8000-0000000000d1', NULL, NULL::int, 'Tray Kettle', NULL),
    ('11000000-0000-4000-8000-0000000000d2', '11000000-0000-4000-8000-0000000000d1', 1, 'Under Kettle', NULL),
    ('11000000-0000-4000-8000-0000000000d3', NULL, 4, 'Hidden Kettle', '11000000-0000-4000-8000-0000000000e1')) v(id, parent, position, name, event);
SELECT pg_temp.check(NOT pg_temp.on_page('Kettle', pg_temp.build(1)), '3 nor a name in the tray, under it, or on a hidden event');
UPDATE public.build_nodes SET position = 3 WHERE id = '11000000-0000-4000-8000-0000000000d1';
SELECT pg_temp.check(pg_temp.on_page('Tray Kettle', pg_temp.build(1)) AND pg_temp.on_page('Under Kettle', pg_temp.build(1)), '3 placed, it is found, and so is what it holds');
UPDATE public.build_events SET visibility = 'kept' WHERE id = '11000000-0000-4000-8000-0000000000e1';
SELECT pg_temp.check(pg_temp.on_page('Hidden Kettle', pg_temp.build(1)), '3 shown, the event''s name is found');

-- ---------------------------------------------------------------------------
-- 4. Where a name can be
-- ---------------------------------------------------------------------------
UPDATE public.build_nodes SET payload = payload || '{"settings":{"model":{"custom":true,"kind":"model","name":"Marzipan LoRA","built_on":{"custom":true,"kind":"model","name":"Base Nougat"},"ran_in":"Pixel Kiln"}}}'
 WHERE id = '11000000-0000-4000-8000-0000000000c2';
SELECT pg_temp.check(pg_temp.on_page('marzipan', pg_temp.build(2)) AND pg_temp.on_page('base nougat', pg_temp.build(2)), '4 a model and what it was built on');
SELECT pg_temp.check(NOT pg_temp.on_page('Pixel Kiln', pg_temp.build(2)) AND NOT pg_temp.on_page('Make a stock list', pg_temp.build(2)), '4 an ordinary string is not a name');
INSERT INTO public.custom_entries (user_id, kind, name, normalised_name) VALUES (pg_temp.person(2), 'harness', 'Pixel Kiln', 'pixelkiln');
SELECT pg_temp.check(pg_temp.on_page('Pixel Kiln', pg_temp.build(2)), '4 it is once its builder has saved an entry by that name');
UPDATE public.builds SET making = '{"sessions_meta":{"s1":{"tool":"pixel-kiln","date":"2026-12-02"}}}' WHERE id = pg_temp.build(2);
UPDATE public.build_nodes SET payload = '{"text":"Make a stock list"}' WHERE id = '11000000-0000-4000-8000-0000000000c2';
SELECT pg_temp.check((SELECT names = '|pixelkiln|' FROM public.build_custom_names WHERE build_id = pg_temp.build(2)), '4 a session''s harness; 5 and the names taken off are gone');

-- ---------------------------------------------------------------------------
-- 5. Nothing moves the build's own date
-- ---------------------------------------------------------------------------
ALTER TABLE public.builds DISABLE TRIGGER trg_builds_updated_at;
UPDATE public.builds SET updated_at = '2026-01-01' WHERE id = pg_temp.build(3);
ALTER TABLE public.builds ENABLE TRIGGER trg_builds_updated_at;
UPDATE public.build_nodes SET payload = payload || '{"service":{"custom":true,"kind":"tool","name":"Q"}}' WHERE id = '11000000-0000-4000-8000-0000000000c3';
SELECT pg_temp.check((SELECT names LIKE '%|q|%' FROM public.build_custom_names WHERE build_id = pg_temp.build(3)) AND (SELECT updated_at = '2026-01-01' FROM public.builds WHERE id = pg_temp.build(3)), '5 a new name is held, and the build is not marked as updated');
SELECT pg_temp.check(pg_temp.in_search('Q.', pg_temp.build(3)) AND NOT pg_temp.in_search('N.', pg_temp.build(3)), '5 a name of one character is matched whole');

-- ---------------------------------------------------------------------------
-- 6. Who can do what
-- ---------------------------------------------------------------------------
SELECT pg_temp.check(NOT has_table_privilege('authenticated', 'public.build_custom_names', 'INSERT, UPDATE, DELETE') AND NOT has_table_privilege('anon', 'public.build_custom_names', 'INSERT, UPDATE, DELETE'), '6 no reader writes the table');
SELECT pg_temp.check(NOT has_function_privilege('authenticated', 'public.refresh_build_custom_names(uuid)', 'EXECUTE'), '6 nor runs the refresh');
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT pg_temp.check((SELECT count(*) FROM public.build_custom_names WHERE names LIKE '%nightledger%') = 2, '6 a signed-out reader reads posted builds'' names');
SELECT pg_temp.check(pg_temp.on_page('Night Ledger', pg_temp.build(1)) AND pg_temp.in_search('Night Ledger', pg_temp.build(1)), '6 and finds them');
RESET ROLE;

ROLLBACK;
\echo 'ALL CHECKS PASSED'
