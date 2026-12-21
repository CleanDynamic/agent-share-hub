-- =============================================================================
-- MC-14 — preparing help posts and replies
-- =============================================================================
-- Proves, in Postgres, what 20270102120000_mc14_post_proposals.sql claims:
--
--   1. The switch: a connected tool prepares only with Prepare posts and replies on
--   2. Owner-only: a proposal is read by its builder alone; nobody else, signed in or not, sees one
--   3. A connector token cannot post by any route: not create_post, not a direct insert, not post_from_proposal, and
--      cannot claim, finish, revise, discard or release
--   4. Targets and work: a hidden thread, someone else's draft, someone else's file or an unchecked one are refused
--   5. Replays: the same idempotency key is the same proposal; a second reply for the same post is a new revision of it
--   6. Post: bound to the revision; an edit makes the pending Post stale; a payload that is not the revision is refused;
--      a second Post answers the same post and makes nothing new; the label is written beside the post
--   7. Discarded and expired proposals cannot be posted
--   8. Limits: five open, ten a day
--   9. release_draft_file: only the owner's checked file
--  10. A notification creates no proposal
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh mc14 supabase/migrations/20270102120000_mc14_post_proposals.sql
--   psql -X -v ON_ERROR_STOP=1 -d mc14 -f supabase/tests/mc14-proposals.sql
--
-- Everything runs in one transaction and is rolled back. So finish_post_proposal's "a post made in this transaction"
-- holds for every post here; that guard is read, not exercised.
-- =============================================================================
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
BEGIN;

CREATE FUNCTION pg_temp.become(_sub uuid, _client text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  _claims jsonb := jsonb_build_object(
    'iss', 'https://zybdotagjwektucfdkri.supabase.co/auth/v1', 'aud', 'authenticated', 'sub', _sub,
    'role', 'authenticated', 'iat', extract(epoch FROM now())::bigint - 60,
    'exp', extract(epoch FROM now())::bigint + 3600);
BEGIN
  IF _client IS NOT NULL THEN _claims := _claims || jsonb_build_object('client_id', _client); END IF;
  PERFORM set_config('request.jwt.claims', _claims::text, true);
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.become(uuid, text) TO anon, authenticated;

CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'MC-14 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.check(boolean, text) TO anon, authenticated;

-- Runs _sql and passes when it raises _code (a SQLSTATE), fails otherwise.
CREATE FUNCTION pg_temp.raises(_sql text, _code text, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE _sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = _code THEN RAISE NOTICE 'ok  %', _label; RETURN; END IF;
    RAISE EXCEPTION 'MC-14 FAILED: % (raised % %)', _label, SQLSTATE, SQLERRM;
  END;
  RAISE EXCEPTION 'MC-14 FAILED: % (nothing was raised)', _label;
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.raises(text, text, text) TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- Seed, as the owner of the tables
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE ids AS SELECT
  '14000000-0000-4000-8000-00000000000a'::uuid AS a,        -- the builder
  '14000000-0000-4000-8000-00000000000b'::uuid AS b,        -- someone else
  '14000000-0000-4000-8000-0000000000b1'::uuid AS draft,    -- a's draft
  '14000000-0000-4000-8000-0000000000b2'::uuid AS b_draft,  -- b's draft
  '14000000-0000-4000-8000-0000000000c1'::uuid AS step,     -- a step of a's draft
  '14000000-0000-4000-8000-0000000000c2'::uuid AS b_step,   -- a step of b's draft
  '14000000-0000-4000-8000-0000000000d1'::uuid AS file_ok,  -- a's checked file
  '14000000-0000-4000-8000-0000000000d2'::uuid AS file_new, -- a's file, declared only
  '14000000-0000-4000-8000-0000000000d3'::uuid AS file_b;   -- b's checked file
GRANT SELECT ON ids TO anon, authenticated;

-- draft-files is made with Lovable's bucket tool on the live project, not by a migration (supabase/BUCKETS.md).
INSERT INTO storage.buckets (id, name, public, file_size_limit) VALUES ('draft-files', 'draft-files', false, 20971520)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 20971520;

INSERT INTO auth.users (id, email, invited_at) SELECT a, 'mc14a@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT b, 'mc14b@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT a, 'mc14_a' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT b, 'mc14_b' FROM ids ON CONFLICT (id) DO NOTHING;
UPDATE public.profiles SET username = 'mc14_a' WHERE id = (SELECT a FROM ids);
UPDATE public.profiles SET username = 'mc14_b' WHERE id = (SELECT b FROM ids);

INSERT INTO public.builds (id, creator_id, title, slug, status)
SELECT draft, a, 'Inheritance tax desk calculator', 'mc14-draft', 'draft' FROM ids
UNION ALL SELECT b_draft, b, 'Someone else''s draft', 'mc14-b-draft', 'draft' FROM ids;
INSERT INTO public.build_nodes (id, build_id, parent_id, position, type, title, payload)
SELECT step, draft, NULL::uuid, 1, 'prompt', 'Build the taper engine', jsonb_build_object('text', 'the taper') FROM ids
UNION ALL SELECT b_step, b_draft, NULL, 1, 'prompt', 'Theirs', jsonb_build_object('text', 'theirs') FROM ids;

INSERT INTO public.draft_files (id, user_id, build_id, name, media_type, size, sha256, path, state)
SELECT file_ok, a, draft, 'gift-timeline.png', 'image/png', 1000, repeat('a', 64), a::text || '/' || draft::text || '/' || repeat('a', 64), 'checked' FROM ids
UNION ALL SELECT file_new, a, draft, 'later.png', 'image/png', 1000, repeat('b', 64), a::text || '/' || draft::text || '/' || repeat('b', 64), 'declared' FROM ids
UNION ALL SELECT file_b, b, b_draft, 'theirs.png', 'image/png', 1000, repeat('c', 64), b::text || '/' || b_draft::text || '/' || repeat('c', 64), 'checked' FROM ids;

INSERT INTO public.spaces (slug, name, creator_id, who_can_post)
SELECT 'mc14-open', 'Open', b, 'anyone' FROM ids;
SELECT id AS space FROM public.spaces WHERE slug = 'mc14-open' \gset

-- b starts a thread, and a hidden one.
SET ROLE authenticated;
SELECT pg_temp.become((SELECT b FROM ids));
SELECT public.create_post(jsonb_build_object('title', 'Taper is off by a pound', 'body', 'Where is the rounding?', 'kind', 'ask_for_help',
                                             'space_ids', jsonb_build_array(:'space'))) AS thread \gset
SELECT public.create_post(jsonb_build_object('body', 'A reply in the thread', 'parent_id', :'thread')) AS reply_in \gset
SELECT public.create_post(jsonb_build_object('title', 'Hidden one', 'body', 'gone', 'space_ids', jsonb_build_array(:'space'))) AS hidden_thread \gset
RESET ROLE;
UPDATE public.openbuild_posts SET hidden_by = (SELECT b FROM ids) WHERE id = :'hidden_thread';

-- ---------------------------------------------------------------------------
-- 1. The switch
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.raises(format($q$SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', %L), 'Title', 'Body',
  '{}', '[]', '{}', 'model_drafted', 'key-switch-off')$q$, :'space'), 'BGSWT', 'a tool with Prepare posts and replies off prepares nothing');
RESET ROLE;
INSERT INTO public.connector_permissions (user_id, client_id, proposals_write) SELECT a, 'claude-client', true FROM ids;

-- ---------------------------------------------------------------------------
-- 2. Preparing, and replays
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', :'space'), 'The taper rounds the wrong way',
  E'The band tapers by one pound too many.', jsonb_build_object('problem', 'The band tapers by one pound too many.'),
  jsonb_build_array(jsonb_build_object('build_id', (SELECT draft FROM ids), 'node_id', (SELECT step FROM ids))),
  ARRAY[(SELECT file_ok FROM ids)], 'model_drafted', 'key-help-1') ->> 'id' AS help \gset
SELECT pg_temp.check((public.prepare_post_proposal('help_post', jsonb_build_object('space_id', :'space'), 'Anything else', 'Other',
  '{}', '[]', '{}', 'human_supplied', 'key-help-1') ->> 'id') = :'help', 'the same idempotency key is the same proposal');
SELECT pg_temp.check((SELECT body FROM public.post_proposals WHERE id = :'help') = 'The band tapers by one pound too many.',
  'a replay changes nothing it holds');
SELECT pg_temp.check((SELECT client_id FROM public.post_proposals WHERE id = :'help') = 'claude-client', 'the tool is the verified client_id');

SELECT public.prepare_post_proposal('reply', jsonb_build_object('thread_id', :'thread', 'reply_to_id', :'reply_in'), NULL,
  'Round after the taper, not before.', '{}', '[]', '{}', 'model_drafted', 'key-reply-1') ->> 'id' AS reply \gset
SELECT public.prepare_post_proposal('reply', jsonb_build_object('thread_id', :'thread', 'reply_to_id', :'reply_in'), NULL,
  'Round after the taper, and say so in the step.', '{}', '[]', '{}', 'mixed', 'key-reply-2') AS revised \gset
SELECT pg_temp.check((:'revised'::jsonb ->> 'id') = :'reply' AND (:'revised'::jsonb ->> 'revision') = '2' AND (:'revised'::jsonb ->> 'revised') = 'true',
  'a second reply for the same post is a new revision of the open one');

-- ---------------------------------------------------------------------------
-- 3. Targets and work
-- ---------------------------------------------------------------------------
SELECT pg_temp.raises(format($q$SELECT public.prepare_post_proposal('reply', jsonb_build_object('thread_id', %L), NULL, 'x', '{}', '[]', '{}', 'model_drafted', 'key-hidden')$q$,
  :'hidden_thread'), 'BGTGT', 'a hidden thread is refused');
SELECT pg_temp.raises(format($q$SELECT public.prepare_post_proposal('reply', jsonb_build_object('thread_id', %L), NULL, 'x', '{}', '[]', '{}', 'model_drafted', 'key-notroot')$q$,
  :'reply_in'), 'BGTGT', 'a reply is not a thread');
SELECT pg_temp.raises($q$SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', gen_random_uuid()), 'T', 'B', '{}', '[]', '{}', 'model_drafted', 'key-nospace')$q$,
  'BGTGT', 'a space that does not exist is refused');
SELECT pg_temp.raises(format($q$SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', %L), 'T', 'B', '{}',
  jsonb_build_array(jsonb_build_object('build_id', %L, 'node_id', %L)), '{}', 'model_drafted', 'key-bref')$q$, :'space',
  (SELECT b_draft FROM ids), (SELECT b_step FROM ids)), 'BGREF', 'someone else''s draft is refused');
SELECT pg_temp.raises(format($q$SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', %L), 'T', 'B', '{}',
  jsonb_build_array(jsonb_build_object('build_id', %L, 'node_id', %L)), '{}', 'model_drafted', 'key-bnode')$q$, :'space',
  (SELECT draft FROM ids), (SELECT b_step FROM ids)), 'BGREF', 'a node of another build is refused');
SELECT pg_temp.raises(format($q$SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', %L), 'T', 'B', '{}', '[]',
  ARRAY[%L::uuid], 'model_drafted', 'key-bfile')$q$, :'space', (SELECT file_b FROM ids)), 'BGATT', 'someone else''s file is refused');
SELECT pg_temp.raises(format($q$SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', %L), 'T', 'B', '{}', '[]',
  ARRAY[%L::uuid], 'model_drafted', 'key-newfile')$q$, :'space', (SELECT file_new FROM ids)), 'BGATT', 'a file not yet checked is refused');
SELECT pg_temp.raises(format($q$SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', %L), 'T', 'B', '{}', '[]', '{}', 'certified_human', 'key-origin')$q$,
  :'space'), 'BGARG', 'content_origin is one of three');

-- ---------------------------------------------------------------------------
-- 4. A connector token cannot post by any route, or finish what the browser does
-- ---------------------------------------------------------------------------
SELECT pg_temp.raises(format($q$SELECT public.create_post(jsonb_build_object('body', 'posted by a tool', 'parent_id', %L))$q$, :'thread'),
  '42501', 'create_post refuses a connector token');
SELECT pg_temp.raises(format($q$INSERT INTO public.openbuild_posts (author_id, parent_id, body) VALUES (auth.uid(), %L, 'direct')$q$, :'thread'),
  '42501', 'a direct insert into posts refuses a connector token');
SELECT pg_temp.raises(format($q$SELECT public.post_from_proposal(%L, 2, NULL, jsonb_build_object('body', 'x', 'parent_id', %L))$q$, :'reply', :'reply_in'),
  '42501', 'post_from_proposal refuses a connector token');
SELECT pg_temp.raises(format($q$SELECT public.claim_post_proposal(%L, 2)$q$, :'reply'), '42501', 'claim refuses a connector token');
SELECT pg_temp.raises(format($q$SELECT public.finish_post_proposal(%L, 2, %L, NULL)$q$, :'reply', :'reply_in'), '42501', 'finish refuses a connector token');
SELECT pg_temp.raises(format($q$SELECT public.revise_post_proposal(%L, 1, 'T', 'B')$q$, :'help'), '42501', 'revise refuses a connector token');
SELECT pg_temp.raises(format($q$SELECT public.discard_post_proposal(%L)$q$, :'help'), '42501', 'discard refuses a connector token');
SELECT pg_temp.raises(format($q$SELECT public.release_draft_file(%L)$q$, (SELECT file_ok FROM ids)), '42501', 'release refuses a connector token');
SELECT pg_temp.raises($q$INSERT INTO public.post_proposals (user_id, kind, thread_id, body, content_origin) VALUES (auth.uid(), 'reply', gen_random_uuid(), 'x', 'model_drafted')$q$,
  '42501', 'no direct insert into proposals');
SELECT pg_temp.raises(format($q$UPDATE public.post_proposals SET status = 'posted' WHERE id = %L$q$, :'help'), '42501', 'no direct update of a proposal');
SELECT pg_temp.raises(format($q$INSERT INTO public.post_disclosures (post_id, label) VALUES (%L, 'mostly_ai')$q$, :'thread'), '42501', 'no direct label');

-- ---------------------------------------------------------------------------
-- 5. Owner-only
-- ---------------------------------------------------------------------------
SELECT pg_temp.check((SELECT count(*) FROM public.post_proposals) = 2, 'the builder''s tool reads the builder''s two');
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check((SELECT count(*) FROM public.post_proposals) = 0, 'someone else reads none');
RESET ROLE;
SET ROLE anon;
SELECT pg_temp.raises($q$SELECT count(*) FROM public.post_proposals$q$, '42501', 'signed out reads none');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- 6. Post, in the browser
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids));

-- The reply is at revision 2: a Post bound to revision 1 is stale.
SELECT pg_temp.raises(format($q$SELECT public.post_from_proposal(%L, 1, 'mostly_ai', jsonb_build_object('body', 'Round after the taper, not before.', 'parent_id', %L))$q$,
  :'reply', :'reply_in'), 'BGREV', 'a Post bound to an older revision is refused');
SELECT pg_temp.raises(format($q$SELECT public.post_from_proposal(%L, 2, 'mostly_ai', jsonb_build_object('body', 'Something else', 'parent_id', %L))$q$,
  :'reply', :'reply_in'), 'BGBND', 'a body that is not the revision is refused');
SELECT pg_temp.raises(format($q$SELECT public.post_from_proposal(%L, 2, 'mostly_ai', jsonb_build_object('body', 'Round after the taper, and say so in the step.', 'parent_id', %L))$q$,
  :'reply', :'thread'), 'BGBND', 'another parent is refused');
SELECT pg_temp.raises(format($q$SELECT public.post_from_proposal(%L, 2, 'mostly_ai', jsonb_build_object('body', 'Round after the taper, and say so in the step.', 'parent_id', %L,
  'mention_ids', jsonb_build_array(%L)))$q$, :'reply', :'reply_in', (SELECT b FROM ids)), 'BGBND', 'a mention the proposal does not hold is refused');

SELECT count(*) AS posts_before FROM public.openbuild_posts \gset
SELECT public.post_from_proposal(:'reply', 2, 'mostly_ai',
  jsonb_build_object('body', 'Round after the taper, and say so in the step.', 'parent_id', :'reply_in')) AS posted \gset
SELECT pg_temp.check((SELECT count(*) FROM public.openbuild_posts) = :posts_before + 1, 'Post makes one reply');
SELECT pg_temp.check(public.post_from_proposal(:'reply', 2, 'mostly_ai',
  jsonb_build_object('body', 'Round after the taper, and say so in the step.', 'parent_id', :'reply_in')) = :'posted'::uuid,
  'a second Post answers the same reply');
SELECT pg_temp.check((SELECT count(*) FROM public.openbuild_posts) = :posts_before + 1, 'a replay makes nothing new');
SELECT pg_temp.check((SELECT status || ':' || posted_revision || ':' || posted_label FROM public.post_proposals WHERE id = :'reply') = 'posted:2:mostly_ai',
  'the proposal is posted, bound to its revision and label');
RESET ROLE;
SET ROLE anon;
SELECT pg_temp.check((SELECT label FROM public.post_disclosures WHERE post_id = :'posted') = 'mostly_ai', 'anyone reads the label beside the post');
RESET ROLE;

-- The help post: an edit makes the pending Post stale.
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check((public.revise_post_proposal(:'help', 1, 'The taper rounds the wrong way', 'The band tapers by one pound too many. Edited.') ->> 'revision') = '2',
  'an edit is a new revision');
SELECT pg_temp.raises(format($q$SELECT public.revise_post_proposal(%L, 1, 'T', 'B')$q$, :'help'), 'BGREV', 'an edit of an older revision is refused');
SELECT pg_temp.raises(format($q$SELECT public.revise_post_proposal(%L, 2, 'T', 'B', NULL, ARRAY[%L::uuid])$q$, :'help', (SELECT file_b FROM ids)),
  'BGARG', 'an edit cannot add a file');
SELECT pg_temp.raises(format($q$SELECT public.post_from_proposal(%L, 1, NULL, jsonb_build_object('title', 'The taper rounds the wrong way',
  'body', 'The band tapers by one pound too many.', 'kind', 'ask_for_help', 'space_ids', jsonb_build_array(%L)))$q$, :'help', :'space'),
  'BGREV', 'the edit invalidates the pending Post');
SELECT pg_temp.raises(format($q$SELECT public.post_from_proposal(%L, 2, NULL, jsonb_build_object('title', 'The taper rounds the wrong way',
  'body', 'The band tapers by one pound too many. Edited.', 'kind', 'ask_for_help', 'space_ids', jsonb_build_array(%L)))$q$, :'help', :'space'),
  'BGBND', 'a Post without the work and the file is refused');
SELECT public.post_from_proposal(:'help', 2, NULL, jsonb_build_object(
  'title', 'The taper rounds the wrong way', 'body', 'The band tapers by one pound too many. Edited.', 'kind', 'ask_for_help',
  'space_ids', jsonb_build_array(:'space'),
  'attachments', jsonb_build_array(
    jsonb_build_object('kind', 'step', 'build_id', (SELECT draft FROM ids), 'node_id', (SELECT step FROM ids),
                       'snapshot', jsonb_build_object('type', 'prompt', 'title', 'Build the taper engine', 'payload', jsonb_build_object('text', 'the taper'))),
    jsonb_build_object('kind', 'media', 'media_path', 'entries/' || (SELECT a FROM ids) || '/gift.png', 'media_kind', 'image')))) AS help_post \gset
SELECT pg_temp.check((SELECT kind FROM public.openbuild_posts WHERE id = :'help_post') = 'ask_for_help', 'the help post is a request for help');
SELECT pg_temp.check((SELECT count(*) FROM public.post_disclosures WHERE post_id = :'help_post') = 0, 'no label when the builder unticked it');

-- ---------------------------------------------------------------------------
-- 7. Discarded and expired
-- ---------------------------------------------------------------------------
SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', :'space'), 'Another', 'Another body', '{}', '[]', '{}',
  'human_supplied', 'key-help-2') ->> 'id' AS help2 \gset
SELECT pg_temp.check(public.discard_post_proposal(:'help2') = 'discarded', 'Discard');
SELECT pg_temp.raises(format($q$SELECT public.post_from_proposal(%L, 1, NULL, jsonb_build_object('title', 'Another', 'body', 'Another body',
  'space_ids', jsonb_build_array(%L)))$q$, :'help2', :'space'), 'BGGON', 'a discarded proposal cannot be posted');
SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', :'space'), 'Old', 'Old body', '{}', '[]', '{}',
  'human_supplied', 'key-help-3') ->> 'id' AS help3 \gset
RESET ROLE;
UPDATE public.post_proposals SET expires_at = now() - interval '1 minute' WHERE id = :'help3';
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.raises(format($q$SELECT public.post_from_proposal(%L, 1, NULL, jsonb_build_object('title', 'Old', 'body', 'Old body',
  'space_ids', jsonb_build_array(%L)))$q$, :'help3', :'space'), 'BGGON', 'an expired proposal cannot be posted');

-- ---------------------------------------------------------------------------
-- 8. Limits: five open, ten a day
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', :'space'), 'Open ' || g, 'Body', '{}', '[]', '{}', 'model_drafted', 'key-open-' || g)
  FROM generate_series(1, 5) g \g /dev/null
SELECT pg_temp.raises(format($q$SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', %L), 'Sixth', 'Body', '{}', '[]', '{}', 'model_drafted', 'key-open-6')$q$,
  :'space'), 'BGOPN', 'a sixth open proposal is refused');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT public.discard_post_proposal(id) FROM public.post_proposals WHERE status = 'needs_review' \g /dev/null
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
-- Nine made today so far (help, reply, help2, help3, five open): the tenth is allowed, the eleventh is not.
SELECT pg_temp.check((public.prepare_post_proposal('help_post', jsonb_build_object('space_id', :'space'), 'Tenth', 'Body', '{}', '[]', '{}',
  'model_drafted', 'key-day-10') ->> 'id') IS NOT NULL, 'the tenth proposal in a day is made');
SELECT pg_temp.raises(format($q$SELECT public.prepare_post_proposal('help_post', jsonb_build_object('space_id', %L), 'Eleventh', 'Body', '{}', '[]', '{}', 'model_drafted', 'key-day-11')$q$,
  :'space'), 'BGDAY', 'an eleventh proposal in a day is refused');

-- ---------------------------------------------------------------------------
-- 9. A draft file, released by its owner only
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check(public.release_draft_file((SELECT file_ok FROM ids)) IS NULL, 'someone else releases nothing');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(public.release_draft_file((SELECT file_new FROM ids)) IS NULL, 'a file not yet checked is not released');
SELECT pg_temp.check(public.release_draft_file((SELECT file_ok FROM ids)) = (SELECT a::text || '/' || draft::text || '/' || repeat('a', 64) FROM ids),
  'the owner releases a checked file and gets its path');
SELECT pg_temp.check(NOT EXISTS (SELECT 1 FROM public.draft_files WHERE id = (SELECT file_ok FROM ids)), 'the private row is gone');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- 10. A notification creates no proposal
-- ---------------------------------------------------------------------------
SELECT count(*) AS proposals_before FROM public.post_proposals \gset
INSERT INTO public.notifications (recipient_id, actor_id, notification_type, target_type, target_id, metadata)
SELECT a, b, 'post_reply', 'post', :'reply_in'::uuid, jsonb_build_object('root_id', :'thread') FROM ids;
SELECT pg_temp.check((SELECT count(*) FROM public.post_proposals) = :proposals_before, 'a notification creates no proposal');
SELECT pg_temp.check(NOT EXISTS (
  SELECT 1 FROM pg_trigger t WHERE t.tgrelid = 'public.notifications'::regclass AND NOT t.tgisinternal
     AND pg_get_functiondef(t.tgfoid) ILIKE '%post_proposals%'), 'no trigger on notifications writes a proposal');


-- ---------------------------------------------------------------------------
-- 11. The inbox's reads, in the read log
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'inbox-off-client');
SELECT pg_temp.raises($q$SELECT public.log_source_read('list_notifications', '{}', NULL)$q$, 'BGSCP',
  'a tool with Prepare posts and replies off reads no notifications');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check((public.log_source_read('list_notifications', '{}', NULL) ->> 'limit')::int = 60,
  'a tool with Prepare posts and replies on logs a read of the notifications');
SELECT pg_temp.check((public.log_source_read('get_notification_context') ->> 'reads_this_hour')::int = 2,
  'reading a thread is counted in the same hour');
SELECT pg_temp.raises(format($q$SELECT public.log_source_read('list_notifications', ARRAY[%L]::uuid[], NULL)$q$,
  (SELECT draft FROM ids)), 'BGARG', 'an inbox read names no sources');
SELECT pg_temp.raises($q$SELECT public.log_source_read('get_source', '{}', NULL)$q$, 'BGSCP',
  'Prepare posts and replies does not open Read your Sources');
RESET ROLE;
SELECT pg_temp.check((SELECT count(*) FROM public.source_reads WHERE user_id = (SELECT a FROM ids) AND client_id = 'claude-client'
  AND kind IN ('list_notifications', 'get_notification_context') AND source_ids = '{}' AND group_id IS NULL) = 2,
  'the two inbox reads are in the read log, with no sources');


-- ---------------------------------------------------------------------------
-- 12. A draft's files are readable by its builder alone
-- ---------------------------------------------------------------------------
-- MC-13 asked whether the browser can read a draft's files. It cannot: build-media is private, and its SELECT policy
-- (20260825140200) reads a draft's objects for its builder (and an admin, as the draft's own rows); draft-files is the
-- owner's (MC-06). These checks hold both, for a builder's draft, against someone else and against anyone signed out.
INSERT INTO storage.objects (bucket_id, name, owner)
SELECT 'build-media', draft::text || '/unplaced/' || repeat('e', 32) || '.png', a FROM ids
UNION ALL SELECT 'draft-files', a::text || '/' || draft::text || '/' || repeat('a', 64), a FROM ids;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check((SELECT count(*) FROM storage.objects WHERE name LIKE (SELECT draft FROM ids)::text || '/%'
  OR name LIKE '%/' || (SELECT draft FROM ids)::text || '/%') = 0, 'someone else reads none of a draft''s files, in build-media or draft-files');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check((SELECT count(*) FROM storage.objects WHERE name LIKE (SELECT draft FROM ids)::text || '/%'
  OR name LIKE '%/' || (SELECT draft FROM ids)::text || '/%') = 2, 'the builder reads both of their draft''s files');
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SET ROLE anon;
SELECT pg_temp.check((SELECT count(*) FROM storage.objects WHERE name LIKE '%' || (SELECT draft FROM ids)::text || '%') = 0,
  'nobody signed out reads a draft''s files');
RESET ROLE;
SELECT pg_temp.check(NOT (SELECT public FROM storage.buckets WHERE id = 'build-media') AND NOT (SELECT public FROM storage.buckets WHERE id = 'draft-files'),
  'both buckets are private, so no public address reads round the policies');

ROLLBACK;
