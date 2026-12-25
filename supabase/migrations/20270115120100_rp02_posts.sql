-- RP-02, file 2 of 5: reposts with words, threads, and the first way to delete a post. WRITTEN, NOT APPLIED. After _rp02_reposts.
--
--   1. openbuild_posts gains is_repost, thread_position, client_id and deleted_at.
--        is_repost        a repost with words: a root, with no title, no kind and no space
--        thread_position  2 to 10, on the later posts of a thread. Each is a child of the first, by the same person
--        client_id        the browser's own id for what it is posting: the same one again never posts twice
--        deleted_at       the post was deleted and its place is kept, because other people replied to it
--      A browser writes none of the four (posts_series_rules): only the functions below do.
--   2. "A reply" is a child with no thread_position. Every function that means a reply is given that condition here, each from its live
--      text: sync_reply_count, rc_notify_post_reply, rc_notify_post_mention, rc_notify_post_like, rc_notify_post_started,
--      post_follow_on_post, get_profile_side and profile_pins_guard. get_build_feed and get_profile_feed are in _rp02_feed;
--      delete_account_rows in _rp02_comment_work; the view piece_relations in _rp02_attachments.
--   3. create_repost(p) writes a whole thread in one transaction, add_to_thread(first, p) one more post, delete_own_post(id) takes one away.
--      p is { client_id, target: { kind, build_id, session_key, node_id, post_id }, seen_steps, posts: [{ body, mention_ids, attachments }] }.
--      What is reposted is worked out HERE from what was pressed: the browser never says what the original or the earlier post is.
--
-- Additive. Correct run twice, and over a database that already holds part of it. Never applied by Claude Code.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, in the SQL editor:
--   1. Whether something was posted already:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM public.openbuild_posts WHERE author_id = '<a user>' AND client_id = '<an id>';
--      SHOULD SHOW: an Index Scan on uq_posts_client.
--   2. The newest replies, without a thread's later posts:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT id FROM public.openbuild_posts
--       WHERE parent_id IS NOT NULL AND thread_position IS NULL AND hidden_by IS NULL AND created_at < now() ORDER BY created_at DESC LIMIT 80;
--      SHOULD SHOW: an Index Scan on idx_posts_true_replies_created, no Sort.

-- 1. The columns ----------------------------------------------------------------------------------------------------------------------

ALTER TABLE public.openbuild_posts ADD COLUMN IF NOT EXISTS is_repost boolean NOT NULL DEFAULT false;
ALTER TABLE public.openbuild_posts ADD COLUMN IF NOT EXISTS thread_position smallint;
ALTER TABLE public.openbuild_posts ADD COLUMN IF NOT EXISTS client_id uuid;
ALTER TABLE public.openbuild_posts ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.openbuild_posts DROP CONSTRAINT IF EXISTS openbuild_posts_repost_root;
ALTER TABLE public.openbuild_posts ADD CONSTRAINT openbuild_posts_repost_root
  CHECK (NOT is_repost OR (parent_id IS NULL AND title IS NULL AND kind IS NULL AND reward_gbp IS NULL));
ALTER TABLE public.openbuild_posts DROP CONSTRAINT IF EXISTS openbuild_posts_thread_position;
ALTER TABLE public.openbuild_posts ADD CONSTRAINT openbuild_posts_thread_position
  CHECK (thread_position IS NULL OR (thread_position BETWEEN 2 AND 10 AND parent_id IS NOT NULL AND parent_id = root_id));
-- Only a repost or a later post of one is ever deleted this way.
ALTER TABLE public.openbuild_posts DROP CONSTRAINT IF EXISTS openbuild_posts_deleted;
ALTER TABLE public.openbuild_posts ADD CONSTRAINT openbuild_posts_deleted
  CHECK (deleted_at IS NULL OR ((is_repost OR thread_position IS NOT NULL) AND body = ''));

CREATE UNIQUE INDEX IF NOT EXISTS uq_posts_client ON public.openbuild_posts (author_id, client_id) WHERE client_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_posts_thread_position ON public.openbuild_posts (root_id, thread_position)
  WHERE thread_position IS NOT NULL AND deleted_at IS NULL;
-- idx_posts_replies_created's partner: what the feed's reply legs read once they leave later posts out.
CREATE INDEX IF NOT EXISTS idx_posts_true_replies_created ON public.openbuild_posts (created_at DESC)
  WHERE parent_id IS NOT NULL AND thread_position IS NULL AND hidden_by IS NULL;

-- Runs as whoever writes the row, so it can tell a browser (anon, authenticated) from the functions below, which run as their owner.
CREATE OR REPLACE FUNCTION public.posts_series_rules()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  _browser boolean := current_user IN ('anon', 'authenticated');
  _first   public.openbuild_posts%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF _browser AND (NEW.is_repost, NEW.thread_position, NEW.client_id, NEW.deleted_at) IS DISTINCT FROM (OLD.is_repost, OLD.thread_position, OLD.client_id, OLD.deleted_at) THEN
      RAISE EXCEPTION 'What a repost is cannot be changed.' USING ERRCODE = 'check_violation';
    END IF;
    IF _browser AND OLD.deleted_at IS NOT NULL AND (NEW.body, NEW.tags, NEW.about_build_id, NEW.about_node_id) IS DISTINCT FROM (OLD.body, OLD.tags, OLD.about_build_id, OLD.about_node_id) THEN
      RAISE EXCEPTION 'That post was deleted.' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;

  IF _browser AND (NEW.is_repost OR num_nonnulls(NEW.thread_position, NEW.client_id, NEW.deleted_at) > 0) THEN
    RAISE EXCEPTION 'A repost is posted by create_repost.' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.thread_position IS NOT NULL THEN
    SELECT * INTO _first FROM public.openbuild_posts p WHERE p.id = NEW.parent_id;
    IF NOT FOUND OR _first.parent_id IS NOT NULL OR NOT _first.is_repost OR _first.author_id IS DISTINCT FROM NEW.author_id THEN
      RAISE EXCEPTION 'A thread is one person''s posts, under a repost of theirs.' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.posts_series_rules() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.posts_series_rules() TO service_role;

DROP TRIGGER IF EXISTS trg_posts_series_rules ON public.openbuild_posts;
CREATE TRIGGER trg_posts_series_rules BEFORE INSERT OR UPDATE ON public.openbuild_posts
  FOR EACH ROW EXECUTE FUNCTION public.posts_series_rules();

-- A repost is in no space, whoever puts it there: its writer, or a moderator moving a post.
CREATE OR REPLACE FUNCTION public.post_spaces_no_repost()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = NEW.post_id AND p.is_repost) THEN
    RAISE EXCEPTION 'A repost is not in a space.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.post_spaces_no_repost() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.post_spaces_no_repost() TO service_role;

DROP TRIGGER IF EXISTS trg_post_spaces_no_repost ON public.post_spaces;
CREATE TRIGGER trg_post_spaces_no_repost BEFORE INSERT ON public.post_spaces
  FOR EACH ROW EXECUTE FUNCTION public.post_spaces_no_repost();

-- Words or an attachment (CM-03's text), and a deleted post may be empty.
CREATE OR REPLACE FUNCTION public.posts_need_body_or_attachment()
RETURNS trigger
LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF NEW.deleted_at IS NULL AND btrim(NEW.body) = '' AND btrim(coalesce(NEW.title, '')) = '' AND NOT EXISTS (SELECT 1 FROM public.post_attachments a WHERE a.post_id = NEW.id) THEN
    RAISE EXCEPTION 'A topic or reply needs words or something attached.';
  END IF;
  RETURN NULL;
END;
$$;

-- 2. A reply is a child with no thread_position -------------------------------------------------------------------------------------------

-- UX-09's text. A thread's later posts are its writer's own words, not replies to them.
CREATE OR REPLACE FUNCTION public.sync_reply_count()
RETURNS trigger
LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  _was boolean;
  _now boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.parent_id IS NOT NULL AND NEW.thread_position IS NULL AND NEW.hidden_by IS NULL AND NEW.site_hidden_by IS NULL THEN
      UPDATE public.openbuild_posts SET reply_count = reply_count + 1 WHERE id = NEW.root_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.parent_id IS NOT NULL AND OLD.thread_position IS NULL AND OLD.hidden_by IS NULL AND OLD.site_hidden_by IS NULL THEN
      UPDATE public.openbuild_posts SET reply_count = GREATEST(reply_count - 1, 0) WHERE id = OLD.root_id;
    END IF;
  ELSIF NEW.parent_id IS NOT NULL AND NEW.thread_position IS NULL THEN
    _was := OLD.hidden_by IS NULL AND OLD.site_hidden_by IS NULL;
    _now := NEW.hidden_by IS NULL AND NEW.site_hidden_by IS NULL;
    IF _was AND NOT _now THEN
      UPDATE public.openbuild_posts SET reply_count = GREATEST(reply_count - 1, 0) WHERE id = NEW.root_id;
    ELSIF _now AND NOT _was THEN
      UPDATE public.openbuild_posts SET reply_count = reply_count + 1 WHERE id = NEW.root_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

-- CM-09's text. A later post tells nobody; a reply to one is a reply to the thread, not to a reply.
CREATE OR REPLACE FUNCTION public.rc_notify_post_reply()
RETURNS trigger
LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  _parent_author uuid;
  _root_author   uuid;
  _told          uuid[] := ARRAY[NEW.author_id];
  _parent_place  smallint;
  _follower      record;
BEGIN
  IF NEW.parent_id IS NULL OR NEW.thread_position IS NOT NULL THEN
    RETURN NULL;
  END IF;

  SELECT p.author_id, p.thread_position INTO _parent_author, _parent_place FROM public.openbuild_posts p WHERE p.id = NEW.parent_id;
  SELECT p.author_id INTO _root_author FROM public.openbuild_posts p WHERE p.id = NEW.root_id;

  IF _parent_author IS NOT NULL AND NOT (_parent_author = ANY (_told)) AND public.post_follow_level(_parent_author, NEW.root_id) IS DISTINCT FROM 'muted' THEN
    PERFORM public.rc_notify(
      _parent_author, NEW.author_id, 'post_reply', NULL, 'post', NEW.id,
      CASE WHEN NEW.parent_id = NEW.root_id OR _parent_place IS NOT NULL THEN 'replied to your topic' ELSE 'replied to your reply' END,
      jsonb_build_object('why', CASE WHEN _parent_author = _root_author THEN 'started' ELSE 'replied' END, 'root_id', NEW.root_id)
    );
    _told := _told || _parent_author;
  END IF;

  IF _root_author IS NOT NULL AND NOT (_root_author = ANY (_told)) AND public.post_follow_level(_root_author, NEW.root_id) IS DISTINCT FROM 'muted' THEN
    PERFORM public.rc_notify(_root_author, NEW.author_id, 'post_thread', NULL, 'post', NEW.id, 'replied in your topic', jsonb_build_object('why', 'started', 'root_id', NEW.root_id));
    _told := _told || _root_author;
  END IF;

  FOR _follower IN
    SELECT f.user_id, f.reason FROM public.post_follows f WHERE f.post_id = NEW.root_id AND f.level = 'all' AND NOT (f.user_id = ANY (_told))
  LOOP
    PERFORM public.rc_notify(_follower.user_id, NEW.author_id, 'post_thread', NULL, 'post', NEW.id, 'replied in a post you follow', jsonb_build_object('why', _follower.reason, 'root_id', NEW.root_id));
    _told := _told || _follower.user_id;
  END LOOP;

  RETURN NULL;
END;
$$;

-- CM-09's text. Someone named in a later post was not told by a reply, so they are told here.
CREATE OR REPLACE FUNCTION public.rc_notify_post_mention()
RETURNS trigger
LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  _author        uuid;
  _parent        uuid;
  _root          uuid;
  _parent_author uuid;
  _root_author   uuid;
  _place         smallint;
  _level         text;
BEGIN
  SELECT p.author_id, p.parent_id, p.root_id, p.thread_position INTO _author, _parent, _root, _place FROM public.openbuild_posts p WHERE p.id = NEW.post_id;
  _level := public.post_follow_level(NEW.user_id, _root);
  IF _level = 'muted' THEN
    RETURN NULL;
  END IF;

  IF _parent IS NOT NULL AND _place IS NULL THEN
    SELECT p.author_id INTO _parent_author FROM public.openbuild_posts p WHERE p.id = _parent;
    SELECT p.author_id INTO _root_author FROM public.openbuild_posts p WHERE p.id = _root;
    -- The reply told its parent's author, its starter and everyone on All replies.
    IF NEW.user_id IN (_parent_author, _root_author) OR _level = 'all' THEN
      RETURN NULL;
    END IF;
  END IF;

  PERFORM public.rc_notify(NEW.user_id, _author, 'post_mention', NULL, 'post', NEW.post_id, 'mentioned you', jsonb_build_object('why', 'mentioned', 'root_id', _root));
  RETURN NULL;
END;
$$;

-- UX-04's text. A later post is a post.
CREATE OR REPLACE FUNCTION public.rc_notify_post_like()
RETURNS trigger
LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  _author uuid;
BEGIN
  SELECT p.author_id INTO _author FROM public.openbuild_posts p WHERE p.id = NEW.post_id;
  PERFORM public.rc_notify(_author, NEW.user_id, 'post_like', NULL, 'post', NEW.post_id, CASE WHEN EXISTS (SELECT 1 FROM public.openbuild_posts q WHERE q.id = NEW.post_id AND (q.parent_id IS NULL OR q.thread_position IS NOT NULL)) THEN 'liked your topic' ELSE 'liked your reply' END);
  RETURN NULL;
END;
$$;

-- UX-04's text. A repost of someone's work with words says so. Reposting words tells nobody: Activity rows for reposts are not in this series.
CREATE OR REPLACE FUNCTION public.rc_notify_post_started()
RETURNS trigger
LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  _author uuid;
  _parent uuid;
  _owner  uuid;
  _repost boolean;
BEGIN
  IF NEW.kind IN ('media', 'post') THEN
    RETURN NULL;
  END IF;

  SELECT p.author_id, p.parent_id, p.is_repost INTO _author, _parent, _repost FROM public.openbuild_posts p WHERE p.id = NEW.post_id;
  IF _parent IS NOT NULL THEN
    RETURN NULL;
  END IF;

  _owner := public.post_attachment_owner(NEW.kind, NEW.build_id, NEW.node_id, NEW.session_key);
  PERFORM public.rc_notify(_owner, _author, 'post_started', NEW.build_id, 'post', NEW.post_id, CASE WHEN _repost THEN 'reposted your ' ELSE 'started a topic from your ' END || NEW.kind);
  RETURN NULL;
END;
$$;

-- CM-09's text. Starting the thread followed it already.
CREATE OR REPLACE FUNCTION public.post_follow_on_post()
RETURNS trigger
LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF NEW.parent_id IS NULL THEN
    INSERT INTO public.post_follows (user_id, post_id, level, reason) VALUES (NEW.author_id, NEW.id, 'all', 'started')
    ON CONFLICT (user_id, post_id) DO NOTHING;
  ELSIF NEW.thread_position IS NULL THEN
    INSERT INTO public.post_follows (user_id, post_id, level, reason) VALUES (NEW.author_id, NEW.root_id, 'direct', 'replied')
    ON CONFLICT (user_id, post_id) DO NOTHING;
  END IF;
  RETURN NULL;
END;
$$;

-- UX-10's text. A later post is not a reply, and a repost is not a topic started from their work.
CREATE OR REPLACE FUNCTION public.get_profile_side(p_username text)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO ''
AS $$
  WITH who AS (SELECT * FROM public.profile_reader_view(p_username)),
  mine AS (
    SELECT b.id, b.made_with FROM who, public.builds b
     WHERE b.creator_id = who.user_id AND b.status IN ('published', 'gallery') AND b.published_at IS NOT NULL
     LIMIT 1000
  )
  SELECT jsonb_build_object(
    'builds',   (SELECT count(*) FROM mine),
    'topics',   (SELECT count(*) FROM who, public.openbuild_posts p WHERE p.author_id = who.user_id AND p.parent_id IS NULL AND p.hidden_by IS NULL),
    'replies',  (SELECT count(*) FROM who, public.openbuild_posts p WHERE p.author_id = who.user_id AND p.parent_id IS NOT NULL AND p.thread_position IS NULL AND p.hidden_by IS NULL),
    'notes',    (SELECT count(*) FROM who, public.build_reproductions r
                  WHERE public.profile_notes_shown(who.own, who.follows, who.notes_visible)
                    AND r.user_id = who.user_id AND r.note IS NOT NULL AND btrim(r.note) <> ''
                    AND EXISTS (SELECT 1 FROM public.builds b WHERE b.id = r.build_id AND b.status IN ('published', 'gallery') AND b.creator_id <> r.user_id)),
    'reproduced_by_others', (SELECT count(*) FROM who, mine JOIN public.build_reproductions r ON r.build_id = mine.id
                              WHERE r.user_id <> who.user_id AND r.worked),
    'rebuilt_from', (SELECT count(*) FROM who, mine JOIN public.builds c ON c.parent_build_id = mine.id
                      WHERE c.creator_id <> who.user_id AND c.status IN ('published', 'gallery')),
    'first_rebuild_slug', (SELECT c.slug FROM who, mine JOIN public.builds c ON c.parent_build_id = mine.id
                            WHERE c.creator_id <> who.user_id AND c.status IN ('published', 'gallery') AND c.published_at IS NOT NULL
                            ORDER BY c.published_at ASC LIMIT 1),
    'steps_added', (SELECT count(DISTINCT n.build_id) FROM who, public.build_nodes n JOIN public.builds b ON b.id = n.build_id
                     WHERE n.contributor_id = who.user_id AND b.creator_id <> who.user_id),
    'topics_started', (SELECT count(DISTINCT a.post_id) FROM who, mine JOIN public.post_attachments a ON a.build_id = mine.id
                        JOIN public.openbuild_posts p ON p.id = a.post_id
                        WHERE p.parent_id IS NULL AND NOT p.is_repost AND p.hidden_by IS NULL AND p.author_id <> who.user_id),
    'level', (SELECT public.profile_level_of(who.user_id) FROM who),
    'works_in', coalesce((SELECT jsonb_agg(t.tool ORDER BY t.uses DESC, t.tool) FROM (
                  SELECT tool, count(*) AS uses FROM mine, unnest(coalesce(mine.made_with, '{}')) AS u(tool)
                   WHERE btrim(tool) <> '' GROUP BY tool ORDER BY count(*) DESC, tool LIMIT 5) t), '[]'::jsonb),
    'spaces', coalesce((SELECT jsonb_agg(jsonb_build_object('slug', s.slug, 'name', s.name,
                  'standing', CASE WHEN m.role = 'runner' THEN 'runner' WHEN s.creator_id = who.user_id THEN 'created' WHEN m.role = 'moderator' THEN 'moderator' ELSE 'member' END)
                  ORDER BY (m.role = 'runner') DESC, (s.creator_id = who.user_id) DESC, (m.role = 'moderator') DESC, m.created_at DESC)
                FROM who, public.space_members m JOIN public.spaces s ON s.id = m.space_id
               WHERE m.user_id = who.user_id AND NOT m.invited), '[]'::jsonb)
  )
  FROM who
$$;

-- UX-10's text. A later post is pinned with its thread, never on its own.
CREATE OR REPLACE FUNCTION public.profile_pins_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
DECLARE
  made boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF (SELECT count(*) FROM public.profile_pins WHERE user_id = NEW.user_id) >= 3 THEN
      RAISE EXCEPTION 'A profile holds 3 pins. Unpin one first.' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.position IS NULL THEN
      SELECT min(n) INTO NEW.position FROM generate_series(1, 3) AS g(n)
       WHERE NOT EXISTS (SELECT 1 FROM public.profile_pins p WHERE p.user_id = NEW.user_id AND p.position = g.n);
    END IF;
  END IF;

  made := CASE NEW.item_kind
    WHEN 'build' THEN EXISTS (SELECT 1 FROM public.builds b WHERE b.id = NEW.item_id AND b.creator_id = NEW.user_id
                                AND b.status IN ('published', 'gallery'))
    WHEN 'topic' THEN EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = NEW.item_id AND p.author_id = NEW.user_id
                                AND p.parent_id IS NULL)
    WHEN 'reply' THEN EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = NEW.item_id AND p.author_id = NEW.user_id
                                AND p.parent_id IS NOT NULL AND p.thread_position IS NULL)
    WHEN 'repro_note' THEN EXISTS (SELECT 1 FROM public.build_reproductions r WHERE r.id = NEW.item_id AND r.user_id = NEW.user_id)
    ELSE false
  END;
  IF NOT made THEN
    RAISE EXCEPTION 'You can only pin something you made.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- 3. Writing and deleting ------------------------------------------------------------------------------------------------------------------

-- A post's own pieces and the people it names, for create_repost and add_to_thread. Every piece is its writer's own (role 'own'), and
-- check_post_attachment holds it to that. Someone who has blocked the writer, or whom the writer blocked, is not named.
CREATE OR REPLACE FUNCTION public.repost_add_pieces(_post uuid, _from integer, p jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.post_attachments (post_id, position, kind, build_id, node_id, part_key, session_key, media_path, media_kind, snapshot, role)
  SELECT _post, (_from + a.ord - 1)::smallint, a.v ->> 'kind',
         nullif(a.v ->> 'build_id', '')::uuid, nullif(a.v ->> 'node_id', '')::uuid,
         nullif(a.v ->> 'part_key', ''), nullif(a.v ->> 'session_key', ''),
         nullif(a.v ->> 'media_path', ''), nullif(a.v ->> 'media_kind', ''),
         nullif(a.v -> 'snapshot', 'null'::jsonb), 'own'
    FROM jsonb_array_elements(coalesce(nullif(p -> 'attachments', 'null'::jsonb), '[]'::jsonb)) WITH ORDINALITY AS a(v, ord);

  INSERT INTO public.post_mentions (post_id, user_id)
  SELECT DISTINCT _post, m::uuid
    FROM jsonb_array_elements_text(coalesce(nullif(p -> 'mention_ids', 'null'::jsonb), '[]'::jsonb)) m
   WHERE NOT public.is_blocked_between((SELECT auth.uid()), m::uuid);
END;
$$;
REVOKE ALL ON FUNCTION public.repost_add_pieces(uuid, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.repost_add_pieces(uuid, integer, jsonb) TO service_role;

-- A repost with words, work or a second post: the whole thread, or nothing. Answers the first post's id. The same client_id again answers
-- the same id and writes nothing, so a retry after a dropped connection never posts twice.
CREATE OR REPLACE FUNCTION public.create_repost(p jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid     uuid := (SELECT auth.uid());
  _client  uuid := nullif(p ->> 'client_id', '')::uuid;
  _kind    text := p -> 'target' ->> 'kind';
  _build   uuid := nullif(p -> 'target' ->> 'build_id', '')::uuid;
  _session text := nullif(p -> 'target' ->> 'session_key', '');
  _node    uuid := nullif(p -> 'target' ->> 'node_id', '')::uuid;
  _words   uuid := nullif(p -> 'target' ->> 'post_id', '')::uuid;
  _posts   jsonb := coalesce(nullif(p -> 'posts', 'null'::jsonb), '[]'::jsonb);
  _many    integer;
  _first   uuid;
  _later   uuid;
  _earlier uuid;
  _own     record;
  _problem text;
  _at      integer := 0;
  _i       integer;
  _one     jsonb;
BEGIN
  PERFORM public.refuse_connector();
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to repost.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _client IS NULL THEN
    RAISE EXCEPTION 'A repost needs a client_id.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  SELECT x.id INTO _first FROM public.openbuild_posts x WHERE x.author_id = _uid AND x.client_id = _client;
  IF FOUND THEN
    RETURN _first;
  END IF;

  _many := CASE WHEN jsonb_typeof(_posts) = 'array' THEN jsonb_array_length(_posts) ELSE 0 END;
  IF _many > 10 THEN
    RAISE EXCEPTION 'A thread holds 10 posts.' USING ERRCODE = 'check_violation';
  END IF;
  FOR _i IN 0 .. _many - 1 LOOP
    _one := _posts -> _i;
    IF btrim(coalesce(_one ->> 'body', '')) = '' AND coalesce(jsonb_array_length(nullif(_one -> 'attachments', 'null'::jsonb)), 0) = 0
       AND (_i > 0 OR _many = 1) THEN
      RAISE EXCEPTION 'A repost needs words or work in each post. With neither, repost it as it is.' USING ERRCODE = 'check_violation';
    END IF;
  END LOOP;
  IF _many = 0 THEN
    RAISE EXCEPTION 'A repost needs words or work in each post. With neither, repost it as it is.' USING ERRCODE = 'check_violation';
  END IF;

  _problem := public.repost_target_problem(_kind, _build, _session, _node, _words);
  IF _problem IS NOT NULL THEN
    RAISE EXCEPTION '%', _problem USING ERRCODE = 'check_violation';
  END IF;

  -- Words over words: that post is the earlier one, and what it reposted is the original. A post that reposts nothing that still stands is
  -- itself the original, as a later post of a thread is: the thread's original stays with its first post.
  IF _kind = 'post' THEN
    SELECT a.kind, a.build_id, a.session_key, a.node_id, a.ref_post_id INTO _own
      FROM public.post_attachments a
     WHERE a.post_id = _words AND a.role = 'original' AND a.removed IS NULL AND a.hidden_by IS NULL
       AND num_nonnulls(a.build_id, a.ref_post_id) = 1
     LIMIT 1;
    IF FOUND THEN
      _problem := public.repost_target_problem(_own.kind, _own.build_id, _own.session_key, _own.node_id, _own.ref_post_id);
      IF _problem IS NULL THEN
        _earlier := _words;
        _kind := _own.kind; _build := _own.build_id; _session := _own.session_key; _node := _own.node_id; _words := _own.ref_post_id;
      ELSIF public.is_blocked_between(_uid, public.build_maker(_own.build_id)) OR public.is_blocked_between(_uid, public.post_author(_own.ref_post_id)) THEN
        -- Never around a block: words over a blocker's work can't be passed on by the person blocked.
        RAISE EXCEPTION '%', _problem USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  END IF;

  BEGIN
    INSERT INTO public.openbuild_posts (author_id, body, is_repost, client_id)
    VALUES (_uid, coalesce(_posts -> 0 ->> 'body', ''), true, _client)
    RETURNING id INTO _first;
  EXCEPTION WHEN unique_violation THEN
    -- The same request, sent twice at once: the other one wrote it.
    SELECT x.id INTO _first FROM public.openbuild_posts x WHERE x.author_id = _uid AND x.client_id = _client;
    IF FOUND THEN
      RETURN _first;
    END IF;
    RAISE;
  END;

  IF _earlier IS NOT NULL THEN
    INSERT INTO public.post_attachments (post_id, position, kind, ref_post_id, role) VALUES (_first, 0, 'post', _earlier, 'earlier');
    _at := 1;
  END IF;
  INSERT INTO public.post_attachments (post_id, position, kind, build_id, node_id, session_key, ref_post_id, role, seen_steps)
  VALUES (_first, _at::smallint, _kind, _build, _node, _session, _words, 'original',
          CASE WHEN _kind = 'session' AND (p ->> 'seen_steps') ~ '^[0-9]{1,5}$' THEN (p ->> 'seen_steps')::integer END);
  PERFORM public.repost_add_pieces(_first, _at + 1, _posts -> 0);

  FOR _i IN 1 .. _many - 1 LOOP
    INSERT INTO public.openbuild_posts (author_id, parent_id, body, thread_position)
    VALUES (_uid, _first, coalesce(_posts -> _i ->> 'body', ''), (_i + 1)::smallint)
    RETURNING id INTO _later;
    PERFORM public.repost_add_pieces(_later, 0, _posts -> _i);
  END LOOP;
  RETURN _first;
END;
$$;
REVOKE ALL ON FUNCTION public.create_repost(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_repost(jsonb) TO authenticated, service_role;

-- One more post on your own thread: { client_id, body, mention_ids, attachments }. The thread's time, and so its place in any feed, stays.
CREATE OR REPLACE FUNCTION public.add_to_thread(_first uuid, p jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client uuid := nullif(p ->> 'client_id', '')::uuid;
  _root   public.openbuild_posts%ROWTYPE;
  _last   smallint;
  _id     uuid;
BEGIN
  PERFORM public.refuse_connector();
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to add to a thread.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- Held until the end, so two additions at once take two places.
  SELECT * INTO _root FROM public.openbuild_posts x WHERE x.id = _first FOR UPDATE;
  IF NOT FOUND OR NOT _root.is_repost OR _root.author_id IS DISTINCT FROM _uid OR _root.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'You can add only to a thread of your own.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _root.hidden_by IS NOT NULL OR _root.site_hidden_by IS NOT NULL THEN
    RAISE EXCEPTION 'That post is hidden, so it can''t be added to.' USING ERRCODE = 'check_violation';
  END IF;
  IF _client IS NOT NULL THEN
    SELECT x.id INTO _id FROM public.openbuild_posts x WHERE x.author_id = _uid AND x.client_id = _client;
    IF FOUND THEN
      RETURN _id;
    END IF;
  END IF;
  IF btrim(coalesce(p ->> 'body', '')) = '' AND coalesce(jsonb_array_length(nullif(p -> 'attachments', 'null'::jsonb)), 0) = 0 THEN
    RAISE EXCEPTION 'A post needs words or work.' USING ERRCODE = 'check_violation';
  END IF;
  SELECT coalesce(max(x.thread_position), 1) INTO _last FROM public.openbuild_posts x WHERE x.root_id = _first AND x.thread_position IS NOT NULL;
  IF _last >= 10 THEN
    RAISE EXCEPTION 'A thread holds 10 posts.' USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.openbuild_posts (author_id, parent_id, body, thread_position, client_id)
  VALUES (_uid, _first, coalesce(p ->> 'body', ''), (_last + 1)::smallint, _client)
  RETURNING id INTO _id;
  PERFORM public.repost_add_pieces(_id, 0, p);
  RETURN _id;
END;
$$;
REVOKE ALL ON FUNCTION public.add_to_thread(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_to_thread(uuid, jsonb) TO authenticated, service_role;

-- A post's words, work and names go, and its place stays for the replies under it. Its plain reposts have nothing left to show, so they go.
CREATE OR REPLACE FUNCTION public.repost_empty(_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.openbuild_posts SET body = '', tags = '{}', about_build_id = NULL, about_node_id = NULL, deleted_at = now() WHERE id = _id;
  DELETE FROM public.post_attachments WHERE post_id = _id;
  DELETE FROM public.post_mentions WHERE post_id = _id;
  DELETE FROM public.reposts WHERE post_id = _id;
$$;
REVOKE ALL ON FUNCTION public.repost_empty(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.repost_empty(uuid) TO service_role;

-- Delete a repost with words, or one later post of its thread. Answers 'deleted' when the row went, 'kept' when its place stays because
-- someone else replied. Deleting the first deletes every post of the thread; other people's replies are never deleted. An ordinary post or
-- reply is refused: this series changes nothing about those.
CREATE OR REPLACE FUNCTION public.delete_own_post(_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid   uuid := (SELECT auth.uid());
  _row   public.openbuild_posts%ROWTYPE;
  _each  record;
  _place record;
BEGIN
  PERFORM public.refuse_connector();
  SELECT * INTO _row FROM public.openbuild_posts x WHERE x.id = _id;
  IF _uid IS NULL OR NOT FOUND OR _row.author_id IS DISTINCT FROM _uid THEN
    RAISE EXCEPTION 'You can delete only your own post.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT _row.is_repost AND _row.thread_position IS NULL THEN
    RAISE EXCEPTION 'Only a repost, or a post of its thread, can be deleted.' USING ERRCODE = 'check_violation';
  END IF;
  -- One change to a thread at a time: the first post is held whichever post is deleted.
  PERFORM 1 FROM public.openbuild_posts x WHERE x.id = _row.root_id FOR UPDATE;

  IF _row.is_repost AND NOT EXISTS (SELECT 1 FROM public.openbuild_posts x WHERE x.root_id = _id AND x.author_id IS DISTINCT FROM _uid) THEN
    DELETE FROM public.openbuild_posts WHERE id = _id;
    RETURN 'deleted';
  END IF;

  -- The last first, so closing the numbers up never touches one still to be read.
  FOR _each IN
    SELECT x.id, x.thread_position, x.deleted_at FROM public.openbuild_posts x
     WHERE x.root_id = _row.root_id AND x.thread_position IS NOT NULL AND (_row.is_repost OR x.id = _id)
     ORDER BY x.thread_position DESC
  LOOP
    IF EXISTS (
      WITH RECURSIVE under AS (
        SELECT x.id, x.author_id FROM public.openbuild_posts x WHERE x.parent_id = _each.id
        UNION ALL
        SELECT x.id, x.author_id FROM public.openbuild_posts x JOIN under ON x.parent_id = under.id
      )
      SELECT 1 FROM under WHERE under.author_id IS DISTINCT FROM _uid
    ) THEN
      IF _each.deleted_at IS NULL THEN
        PERFORM public.repost_empty(_each.id);
      END IF;
      CONTINUE;
    END IF;
    DELETE FROM public.openbuild_posts WHERE id = _each.id;
    -- The numbers close up, one at a time and in order: a place is unique while its post stands.
    FOR _place IN
      SELECT x.id FROM public.openbuild_posts x WHERE x.root_id = _row.root_id AND x.thread_position > _each.thread_position ORDER BY x.thread_position
    LOOP
      UPDATE public.openbuild_posts SET thread_position = thread_position - 1 WHERE id = _place.id;
    END LOOP;
  END LOOP;

  IF _row.is_repost AND _row.deleted_at IS NULL THEN
    PERFORM public.repost_empty(_id);
  END IF;
  RETURN CASE WHEN EXISTS (SELECT 1 FROM public.openbuild_posts x WHERE x.id = _id) THEN 'kept' ELSE 'deleted' END;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_own_post(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_own_post(uuid) TO authenticated, service_role;
