-- RE-01: 20270115120500_re01_private_source_paths.sql, on a local database only (from the repository root):
--   supabase/tests/local/replay.sh re01
--   psql -X -v ON_ERROR_STOP=1 -d re01 -f supabase/tests/re01-private-source-paths.sql
-- Everything runs in one transaction and is rolled back.
\set ON_ERROR_STOP on
BEGIN;
CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'RE-01 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;
INSERT INTO auth.users (id, email, invited_at) VALUES ('a0000000-0000-4000-8000-0000000001aa', 're01@example.com', now()) ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) VALUES ('a0000000-0000-4000-8000-0000000001aa', 're01_a') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.builds (id, creator_id, title, slug, status) VALUES
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-0000000001aa', 'Ordinary', 're01-ordinary', 'draft'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-0000000001aa', 'Full record', 're01-full', 'draft');
INSERT INTO public.composed_drafts (build_id, user_id, client_id, composed_by, idempotency_key, revision, counts, "values") VALUES
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-0000000001aa', 'c', 'Claude', 're01-key-ordinary', 1, '{}',
   '{"title":{"source":"ai_written"},"by_key":{"s1":{"details":["d1"]}}}'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-0000000001aa', 'c', 'Claude', 're01-key-full-one', 1, '{}',
   -- Full, whatever the record's limit is now (RE-06 raised it).
   jsonb_build_object('pad', repeat('x', (SELECT substring(pg_get_constraintdef(oid) FROM '<= ([0-9]+)')::int - 100 FROM pg_constraint WHERE conname = 'composed_drafts_record_size'))));
INSERT INTO public.build_nodes (id, build_id, position, type, title, payload, source_ref, updated_at) VALUES
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 0, 'prompt', 'One', '{"text":"Ask"}',
   '{"composed":{"key":"s1","sha":"abc","values":{"text":{"source":"quoted","ref":{"source_id":"s","entry":"src/secret-path.ts"}},"reply":{"source":"ai_written"}}}}', '2026-01-01'),
  ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 0, 'prompt', 'Two', '{"text":"Ask"}',
   jsonb_build_object('composed', jsonb_build_object('key', 's1', 'sha', 'abc', 'values', jsonb_build_object('text', jsonb_build_object('source', 'quoted', 'ref', jsonb_build_object('entry', repeat('p', 400)))))), '2026-01-01'),
  ('c0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 1, 'prompt', 'Imported', '{"text":"Ask"}',
   '{"import_session_id":"x","index":3}', '2026-01-01');
CREATE TEMP TABLE was AS SELECT * FROM public.build_nodes WHERE build_id::text LIKE 'b0000000-0000-4000-8000-00000000000%';

\i supabase/migrations/20270115120500_re01_private_source_paths.sql

SELECT pg_temp.check((SELECT count(*) FROM public.build_nodes WHERE jsonb_path_exists(source_ref, '$.composed.values.*.ref')) = 0, 'no node names a source');
SELECT pg_temp.check((SELECT source_ref FROM public.build_nodes WHERE id = 'c0000000-0000-4000-8000-000000000001')
  = '{"composed":{"key":"s1","sha":"abc","values":{"text":{"source":"quoted"},"reply":{"source":"ai_written"}}}}'::jsonb, 'how each value is known, the key and the sha stay');
SELECT pg_temp.check((SELECT "values" FROM public.composed_drafts WHERE build_id = 'b0000000-0000-4000-8000-000000000001')
  = '{"title":{"source":"ai_written"},"by_key":{"s1":{"details":["d1"],"refs":{"text":{"source_id":"s","entry":"src/secret-path.ts"}}}}}'::jsonb, 'the ref is on the record, beside what was there');
SELECT pg_temp.check((SELECT NOT "values" ? 'by_key' FROM public.composed_drafts WHERE build_id = 'b0000000-0000-4000-8000-000000000002'), 'a full record is left as it was');
SELECT pg_temp.check((SELECT bool_and((n.payload, n.title, n.updated_at) IS NOT DISTINCT FROM (w.payload, w.title, w.updated_at)) FROM public.build_nodes n JOIN was w USING (id)), 'no step reads as edited');
SELECT pg_temp.check((SELECT n.source_ref = w.source_ref FROM public.build_nodes n JOIN was w USING (id) WHERE n.id = 'c0000000-0000-4000-8000-000000000003'), 'an imported node is untouched');
CREATE TEMP TABLE once AS SELECT d."values" v FROM public.composed_drafts d WHERE build_id = 'b0000000-0000-4000-8000-000000000001';
\i supabase/migrations/20270115120500_re01_private_source_paths.sql
SELECT pg_temp.check((SELECT d."values" = once.v FROM public.composed_drafts d, once WHERE d.build_id = 'b0000000-0000-4000-8000-000000000001'), 'run again, it changes nothing');
ROLLBACK;
