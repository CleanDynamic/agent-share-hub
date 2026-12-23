-- CN-00: one read of every link, events that belong together, read points and watches. WRITTEN, NOT APPLIED.
--
-- Until it is applied the app reads none of it: `listRelations` finds no view and answers no links, `groupEvents` sees no group ids and
-- makes one group per row, and the read points and watches answer "none" (src/lib/relations, src/lib/watch). Nothing on screen changes
-- either way: CN-02 onwards draw from it.
--
--   1. piece_relations (view, security invoker): every link between pieces, from the stores that hold them today, as
--      (kind, from_address, to_address, at, by, from_build_id, to_build_id). The kinds and where each is read from:
--        rebuilt_from   builds.parent_build_id                                 a posted rebuild           -> its source
--        quoted_in      build_comments.work_kind = 'quote'                     the piece                  -> #comment-<id>
--        suggested_in   build_comments.work_kind = 'suggestion';               the piece                  -> #comment-<id>, or the reply
--                       post_attachments kind 'suggestion', or 'step' with snapshot.suggestion
--        used_in        build_nodes.source_ref->>'node_id' (a posted copy);    the source step            -> the copy
--                       build_comments.used_at (a used suggestion)             #comment-<id>              -> the step that took it
--        discussed_in   openbuild_posts.about_build_id / about_node_id;        the build or piece         -> the post, or the reply
--                       post_attachments on a post, or a piece on a reply
--        answers        post_attachments kind 'build' on a reply               the build                  -> the post it answers
--        mentioned_in   a /b2/<slug> address written in a post's or a          the piece                  -> the post, reply or comment
--                       comment's text
--      Addresses are CS-06's: /b2/<slug>, /b2/<slug>#node-<id> | #session-<key> | #part-<key> | #comment-<id>, and a post's
--      /openbuilds/topics/<root> or /openbuilds/topics/<root>#reply-<id>. Keys are written raw: SQL has no encodeURIComponent, so the
--      app reads every address back through parseAddress before it compares two (relationsOf).
--      from_build_id and to_build_id are what a read filters on: a filter on a computed address uses no index, a filter on a build id
--      is pushed into each branch and uses that table's own. A post's end has no build (null).
--      Hidden and deleted comments, hidden posts and hidden attachments are left out. A draft is never the rebuild or the copy end of a link.
--   2. group_id (uuid, null) on builds, openbuild_posts and notifications: acts written together share one id. A post that attaches a
--      build its author posted in the last ten minutes (Post and reply, Post with a build) joins the build's group, and the
--      notifications those two acts wrote take the same id. Home and Activity draw one card or row per group (groupEvents).
--      notifications.group_key (CS-11, repeats of one kind merged within a day) is a different thing and stays.
--   3. thread_reads (user_id, thread_key, read_at): one read point per thread, the reader's own. thread_key is the thread's address
--      (a build's #comments, or a step's, session's or part's address). A post's thread keeps its read point where CM-09 put it,
--      post_follows.last_read_at: a second one would disagree with it.
--   4. watches (user_id, address, level): level is everything, suggestions, mentions or muted, at a build's or a piece's address.
--      Commenting or suggesting on a build watches that comment's thread (the step's, session's or part's, else the build's
--      #comments) at everything, unless the reader already set that thread's level (Decision 4: the thread, not the build).
--      The per-build Mute (build_mutes, CS-11) is copied in as muted at /b2/<slug> and kept in step by a trigger, so Mute keeps
--      working as it does and rc_notify still reads build_mutes.
--
-- Runs after CS-07 (build_comments work columns), CS-11 (build_mutes), CM-09 (post_follows) and CM-10 (post_attachments.hidden_by). Correct whether or not any of it
-- already exists. Never applied by Claude Code.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, in the SQL editor:
--   1. Every link of one build, from both ends:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT kind, from_address, to_address, at, by FROM public.piece_relations
--       WHERE from_build_id = '<a build>' OR to_build_id = '<a build>' LIMIT 500;
--      SHOULD SHOW: Index Scans on idx_builds_parent_build, idx_build_comments_build_created, idx_build_nodes_source_node and the
--      post indexes; a Seq Scan only on openbuild_posts and build_comments rows whose text holds '/b2/' (mentioned_in).
--   2. A reader's watches on one build:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT address, level FROM public.watches WHERE user_id = '<a user>' AND address LIKE '/b2/<slug>%';
--      SHOULD SHOW: an Index Scan on watches_pkey.

-- 1. piece_relations ------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.piece_relations WITH (security_invoker = true) AS
-- rebuilt_from: a posted rebuild to its source.
SELECT 'rebuilt_from'::text                          AS kind,
       '/b2/' || child.slug                          AS from_address,
       '/b2/' || parent.slug                         AS to_address,
       coalesce(child.published_at, child.created_at) AS at,
       child.creator_id                              AS by,
       child.id                                      AS from_build_id,
       parent.id                                     AS to_build_id
  FROM public.builds child
  JOIN public.builds parent ON parent.id = child.parent_build_id
 WHERE child.status <> 'draft'

UNION ALL
-- quoted_in, suggested_in: a comment that quotes or suggests an edit to a piece of its build.
SELECT CASE c.work_kind WHEN 'quote' THEN 'quoted_in' ELSE 'suggested_in' END,
       '/b2/' || b.slug || CASE
         WHEN c.node_id IS NOT NULL THEN '#node-' || c.node_id::text
         WHEN c.session_key IS NOT NULL THEN '#session-' || c.session_key
         WHEN c.part_key IS NOT NULL THEN '#part-' || c.part_key
         ELSE '' END,
       '/b2/' || b.slug || '#comment-' || c.id::text,
       c.created_at,
       c.author_id,
       b.id,
       b.id
  FROM public.build_comments c
  JOIN public.builds b ON b.id = c.build_id
 WHERE c.work_kind IN ('quote', 'suggestion')
   AND NOT c.is_hidden
   AND c.deleted_at IS NULL

UNION ALL
-- used_in: a used suggestion, to the piece that took it.
SELECT 'used_in',
       '/b2/' || b.slug || '#comment-' || c.id::text,
       '/b2/' || b.slug || CASE
         WHEN c.node_id IS NOT NULL THEN '#node-' || c.node_id::text
         WHEN c.session_key IS NOT NULL THEN '#session-' || c.session_key
         WHEN c.part_key IS NOT NULL THEN '#part-' || c.part_key
         ELSE '' END,
       c.used_at,
       c.used_by,
       b.id,
       b.id
  FROM public.build_comments c
  JOIN public.builds b ON b.id = c.build_id
 WHERE c.work_kind = 'suggestion'
   AND c.used_at IS NOT NULL
   AND NOT c.is_hidden
   AND c.deleted_at IS NULL

UNION ALL
-- used_in: a step copied from another build's step (source_ref->>'node_id'), once the copy is posted. A key that is not a uuid is
-- skipped, never cast.
SELECT 'used_in',
       '/b2/' || sb.slug || '#node-' || sn.id::text,
       '/b2/' || b.slug || '#node-' || n.id::text,
       n.created_at,
       b.creator_id,
       sb.id,
       b.id
  FROM public.build_nodes n
  JOIN public.builds b ON b.id = n.build_id
  JOIN public.build_nodes sn
    ON sn.id = CASE WHEN n.source_ref ->> 'node_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                    THEN (n.source_ref ->> 'node_id')::uuid END
  JOIN public.builds sb ON sb.id = sn.build_id
 WHERE n.source_ref ->> 'node_id' IS NOT NULL
   AND b.status <> 'draft'
   AND sb.id <> b.id

UNION ALL
-- discussed_in: a post or a reply about a build or one of its steps.
SELECT 'discussed_in',
       '/b2/' || b.slug || coalesce('#node-' || p.about_node_id::text, ''),
       '/openbuilds/topics/' || p.root_id::text || CASE WHEN p.parent_id IS NULL THEN '' ELSE '#reply-' || p.id::text END,
       p.created_at,
       p.author_id,
       b.id,
       NULL::uuid
  FROM public.openbuild_posts p
  JOIN public.builds b ON b.id = p.about_build_id
 WHERE p.hidden_by IS NULL

UNION ALL
-- discussed_in, answers, suggested_in: what a post or a reply attaches.
SELECT CASE
         WHEN a.kind = 'suggestion' OR (a.kind = 'step' AND coalesce(a.snapshot ->> 'suggestion', 'false') = 'true') THEN 'suggested_in'
         WHEN a.kind = 'build' AND p.parent_id IS NOT NULL THEN 'answers'
         ELSE 'discussed_in' END,
       '/b2/' || b.slug || CASE
         WHEN a.kind IN ('step', 'suggestion') AND a.node_id IS NOT NULL THEN '#node-' || a.node_id::text
         WHEN a.kind = 'session' AND a.session_key IS NOT NULL THEN '#session-' || a.session_key
         WHEN a.kind = 'part' AND a.part_key IS NOT NULL THEN '#part-' || a.part_key
         ELSE '' END,
       '/openbuilds/topics/' || p.root_id::text || CASE
         WHEN p.parent_id IS NULL OR (a.kind = 'build' AND coalesce(a.snapshot ->> 'suggestion', 'false') <> 'true') THEN ''
         ELSE '#reply-' || p.id::text END,
       p.created_at,
       p.author_id,
       b.id,
       NULL::uuid
  FROM public.post_attachments a
  JOIN public.openbuild_posts p ON p.id = a.post_id
  JOIN public.builds b ON b.id = a.build_id
 WHERE a.kind IN ('build', 'part', 'session', 'step', 'suggestion')
   AND a.hidden_by IS NULL
   AND p.hidden_by IS NULL

UNION ALL
-- mentioned_in: a piece's address written in a post's or a reply's text.
SELECT 'mentioned_in',
       '/b2/' || b.slug || coalesce(m.parts[2], ''),
       '/openbuilds/topics/' || p.root_id::text || CASE WHEN p.parent_id IS NULL THEN '' ELSE '#reply-' || p.id::text END,
       p.created_at,
       p.author_id,
       b.id,
       NULL::uuid
  FROM public.openbuild_posts p
  CROSS JOIN LATERAL regexp_matches(p.body, '/b2/([a-z0-9-]+)(#(?:node|session|part)-[A-Za-z0-9%._~-]+)?', 'g') AS m(parts)
  JOIN public.builds b ON b.slug = m.parts[1]
 WHERE p.hidden_by IS NULL
   AND strpos(p.body, '/b2/') > 0

UNION ALL
-- mentioned_in: a piece's address written in a comment's text.
SELECT 'mentioned_in',
       '/b2/' || b.slug || coalesce(m.parts[2], ''),
       '/b2/' || cb.slug || '#comment-' || c.id::text,
       c.created_at,
       c.author_id,
       b.id,
       cb.id
  FROM public.build_comments c
  JOIN public.builds cb ON cb.id = c.build_id
  CROSS JOIN LATERAL regexp_matches(c.body, '/b2/([a-z0-9-]+)(#(?:node|session|part)-[A-Za-z0-9%._~-]+)?', 'g') AS m(parts)
  JOIN public.builds b ON b.slug = m.parts[1]
 WHERE NOT c.is_hidden
   AND c.deleted_at IS NULL
   AND strpos(c.body, '/b2/') > 0;

COMMENT ON VIEW public.piece_relations IS
  'CN-00: every link between pieces (rebuilt_from, quoted_in, suggested_in, used_in, discussed_in, answers, mentioned_in) as CS-06 addresses, read under the reader''s own rights. Filter on from_build_id or to_build_id.';

REVOKE ALL ON public.piece_relations FROM anon, authenticated;
GRANT SELECT ON public.piece_relations TO anon, authenticated;
GRANT ALL ON public.piece_relations TO service_role;

-- Every branch reads through an index that is already there: idx_builds_parent_build, idx_build_comments_build_created (RC-P19),
-- idx_build_nodes_source_node (SV-17), idx_posts_about_build and idx_post_attachments_build (UX-04). None is added.

-- 2. group_id ----------------------------------------------------------------------------------------------------------------------

ALTER TABLE public.builds          ADD COLUMN IF NOT EXISTS group_id uuid NULL;
ALTER TABLE public.openbuild_posts ADD COLUMN IF NOT EXISTS group_id uuid NULL;
ALTER TABLE public.notifications   ADD COLUMN IF NOT EXISTS group_id uuid NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_group ON public.notifications (recipient_id, group_id) WHERE group_id IS NOT NULL;

-- A post that attaches a build its author posted in the last ten minutes is one act with it: Post and reply writes the build, then
-- the reply (create_post writes the post, then its attachments), so this runs on the attachment. The build keeps a group id it
-- already has; the post, and every notification either act wrote, take it.
CREATE OR REPLACE FUNCTION public.cn_group_post_with_build()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _author   uuid;
  _post_at  timestamptz;
  _creator  uuid;
  _posted   timestamptz;
  _status   text;
  _group    uuid;
BEGIN
  IF NEW.kind IS DISTINCT FROM 'build' OR NEW.build_id IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT p.author_id, p.created_at INTO _author, _post_at FROM public.openbuild_posts p WHERE p.id = NEW.post_id;
  SELECT b.creator_id, b.published_at, b.status, b.group_id INTO _creator, _posted, _status, _group FROM public.builds b WHERE b.id = NEW.build_id;
  IF _author IS NULL OR _creator IS DISTINCT FROM _author OR _status = 'draft' OR _posted IS NULL
     OR _post_at - _posted > interval '10 minutes' OR _post_at < _posted THEN
    RETURN NULL;
  END IF;

  IF _group IS NULL THEN
    _group := gen_random_uuid();
    UPDATE public.builds SET group_id = _group WHERE id = NEW.build_id AND group_id IS NULL;
  END IF;
  UPDATE public.openbuild_posts SET group_id = _group WHERE id = NEW.post_id AND group_id IS DISTINCT FROM _group;
  UPDATE public.notifications SET group_id = _group
   WHERE group_id IS NULL
     AND actor_id = _author
     AND created_at >= _posted
     AND ((build_id = NEW.build_id AND notification_type IN ('published', 'rebuilt'))
          OR (target_type = 'post' AND target_id = NEW.post_id));
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_cn_group_post_with_build ON public.post_attachments;
CREATE TRIGGER trg_cn_group_post_with_build
AFTER INSERT ON public.post_attachments
FOR EACH ROW EXECUTE FUNCTION public.cn_group_post_with_build();

REVOKE ALL ON FUNCTION public.cn_group_post_with_build() FROM PUBLIC, anon, authenticated;

-- 3. thread_reads -------------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.thread_reads (
  user_id    uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  thread_key text        NOT NULL,
  read_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, thread_key)
);

ALTER TABLE public.thread_reads DROP CONSTRAINT IF EXISTS thread_reads_key_ok;
ALTER TABLE public.thread_reads ADD CONSTRAINT thread_reads_key_ok CHECK (char_length(thread_key) BETWEEN 5 AND 500 AND thread_key LIKE '/b2/%');

ALTER TABLE public.thread_reads ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.thread_reads FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.thread_reads TO authenticated;
GRANT ALL ON public.thread_reads TO service_role;

DROP POLICY IF EXISTS "Own read points: read" ON public.thread_reads;
CREATE POLICY "Own read points: read" ON public.thread_reads FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own read points: add" ON public.thread_reads;
CREATE POLICY "Own read points: add" ON public.thread_reads FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own read points: change" ON public.thread_reads;
CREATE POLICY "Own read points: change" ON public.thread_reads FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own read points: remove" ON public.thread_reads;
CREATE POLICY "Own read points: remove" ON public.thread_reads FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- 4. watches ------------------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.watches (
  user_id    uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  address    text        NOT NULL,
  level      text        NOT NULL DEFAULT 'everything',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, address)
);

ALTER TABLE public.watches DROP CONSTRAINT IF EXISTS watches_level_check;
ALTER TABLE public.watches ADD CONSTRAINT watches_level_check CHECK (level IN ('everything', 'suggestions', 'mentions', 'muted'));
ALTER TABLE public.watches DROP CONSTRAINT IF EXISTS watches_address_ok;
ALTER TABLE public.watches ADD CONSTRAINT watches_address_ok CHECK (char_length(address) BETWEEN 5 AND 500 AND address LIKE '/b2/%');

ALTER TABLE public.watches ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.watches FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.watches TO authenticated;
GRANT ALL ON public.watches TO service_role;

DROP POLICY IF EXISTS "Own watches: read" ON public.watches;
CREATE POLICY "Own watches: read" ON public.watches FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own watches: add" ON public.watches;
CREATE POLICY "Own watches: add" ON public.watches FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own watches: change" ON public.watches;
CREATE POLICY "Own watches: change" ON public.watches FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own watches: remove" ON public.watches;
CREATE POLICY "Own watches: remove" ON public.watches FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- Commenting or suggesting watches the comment's thread at everything. A level the reader set is kept (ON CONFLICT DO NOTHING).
CREATE OR REPLACE FUNCTION public.cn_watch_on_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _slug text;
BEGIN
  IF NEW.is_hidden THEN
    RETURN NULL;
  END IF;
  SELECT b.slug INTO _slug FROM public.builds b WHERE b.id = NEW.build_id;
  IF _slug IS NULL THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.watches (user_id, address, level)
  VALUES (
    NEW.author_id,
    '/b2/' || _slug || CASE
      WHEN NEW.node_id IS NOT NULL THEN '#node-' || NEW.node_id::text
      WHEN NEW.session_key IS NOT NULL THEN '#session-' || NEW.session_key
      WHEN NEW.part_key IS NOT NULL THEN '#part-' || NEW.part_key
      ELSE '#comments' END,
    'everything'
  )
  ON CONFLICT (user_id, address) DO NOTHING;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_cn_watch_on_comment ON public.build_comments;
CREATE TRIGGER trg_cn_watch_on_comment
AFTER INSERT ON public.build_comments
FOR EACH ROW EXECUTE FUNCTION public.cn_watch_on_comment();

-- The per-build Mute, as muted at the build's address: copied once, then kept in step.
CREATE OR REPLACE FUNCTION public.cn_watch_from_mute()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _slug text;
BEGIN
  SELECT b.slug INTO _slug FROM public.builds b WHERE b.id = coalesce(NEW.build_id, OLD.build_id);
  IF _slug IS NULL THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.watches (user_id, address, level) VALUES (NEW.user_id, '/b2/' || _slug, 'muted')
    ON CONFLICT (user_id, address) DO UPDATE SET level = 'muted', updated_at = now();
  ELSE
    DELETE FROM public.watches WHERE user_id = OLD.user_id AND address = '/b2/' || _slug AND level = 'muted';
  END IF;
  RETURN NULL;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.build_mutes') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_cn_watch_from_mute ON public.build_mutes';
    EXECUTE 'CREATE TRIGGER trg_cn_watch_from_mute AFTER INSERT OR DELETE ON public.build_mutes FOR EACH ROW EXECUTE FUNCTION public.cn_watch_from_mute()';
    EXECUTE $copy$
      INSERT INTO public.watches (user_id, address, level)
      SELECT m.user_id, '/b2/' || b.slug, 'muted'
        FROM public.build_mutes m
        JOIN public.builds b ON b.id = m.build_id
       WHERE b.slug IS NOT NULL
      ON CONFLICT (user_id, address) DO UPDATE SET level = 'muted', updated_at = now()
    $copy$;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.cn_watch_on_comment() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cn_watch_from_mute() FROM PUBLIC, anon, authenticated;
