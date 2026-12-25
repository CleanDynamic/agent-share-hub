-- RP-02, file 3 of 5: what a post carries. WRITTEN, NOT APPLIED. After _rp02_posts.
--
--   1. post_attachments gains the kind 'post' (ref_post_id), role, removed and seen_steps.
--        role     original   what is reposted: a build, a session, a step or a post. One a post
--                 earlier    the words it answers, a post. One a post
--                 own        the writer's own work
--                 NULL       every attachment that existed before
--        removed  step | session | build: the work was deleted.  builder: its builder took it out of this post
--      A browser writes only what it could before, and role 'own'. create_repost writes the rest.
--   2. A STEP PASSED ON KEEPS A COPY, AND THE BROWSER NEVER WRITES IT. The copy is the step's method, by forkRules.methodOf: some fifteen rules
--      that would drift if SQL kept its own. So the edge function copy-step makes it with the site's own module and leaves it in step_copies,
--      stamped with what the step held; check_post_attachment takes it from there when the stamp still matches the live step, and otherwise
--      refuses with BGCPY, whose detail is the step's id. Whatever snapshot was sent is ignored.
--   3. Deleting work no longer deletes the attachment, on any post. Posted work: the row stays, `removed` is set and its copy is cleared. A
--      draft's copy: the row and its copy stay, and the ids are cleared. A session has no row of its own to delete; get_repost_cards
--      (_rp02_feed) answers "session removed" when the build no longer has it.
--   4. remove_my_work(post, position): a builder takes their work out of one post.
--   5. hide_work, unhide_work and work_appearances, from their live text: a site admin's hide of a step reaches every repost of it, a space
--      moderator's reaches none, and only a site admin undoes a site admin's. site_hidden on an attachment says which it was.
--   6. saved_items_used_in, from UX-09's text: what is reposted is not a use.
--   7. piece_relations, from CN-00's text: a build in a later post of a thread is not an answer, and removed work is not a link.
--
-- Additive. Correct run twice, and over a database that already holds part of it. Never applied by Claude Code.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, in the SQL editor:
--   1. What passes on one post:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT post_id FROM public.post_attachments WHERE ref_post_id = '<a post>' AND role = 'original';
--      SHOULD SHOW: an Index Scan on idx_post_attachments_ref_post.
--   2. What carries a step that is about to be deleted:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT post_id, position FROM public.post_attachments WHERE node_id = '<a step>';
--      SHOULD SHOW: an Index Scan on idx_post_attachments_node.

-- 1. The columns ----------------------------------------------------------------------------------------------------------------------

ALTER TABLE public.post_attachments ADD COLUMN IF NOT EXISTS ref_post_id uuid;
ALTER TABLE public.post_attachments ADD COLUMN IF NOT EXISTS role text;
ALTER TABLE public.post_attachments ADD COLUMN IF NOT EXISTS removed text;
ALTER TABLE public.post_attachments ADD COLUMN IF NOT EXISTS seen_steps integer;
-- Set only while hidden: true by a site admin, false by a space moderator. NULL on a hidden one is a hide from before this file (section 5).
ALTER TABLE public.post_attachments ADD COLUMN IF NOT EXISTS site_hidden boolean;

ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_ref_post_id_fkey;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_ref_post_id_fkey
  FOREIGN KEY (ref_post_id) REFERENCES public.openbuild_posts(id) ON DELETE SET NULL;

ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_kind_check;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_kind_check
  CHECK (kind IN ('build', 'part', 'session', 'step', 'media', 'post'));
ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_role_check;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_role_check
  CHECK (role IS NULL AND kind <> 'post' OR role = 'own' AND kind <> 'post' OR role = 'earlier' AND kind = 'post'
         OR role = 'original' AND kind IN ('build', 'session', 'step', 'post'));
ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_removed_check;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_removed_check
  CHECK (removed IS NULL OR (removed IN ('step', 'session', 'build', 'builder') AND snapshot IS NULL AND kind NOT IN ('media', 'post')));
ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_seen_steps_check;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_seen_steps_check
  CHECK (seen_steps IS NULL OR (kind = 'session' AND role = 'original' AND seen_steps >= 0));
-- A post it names may be gone (NULL), and its place is kept.
ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_post_columns;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_post_columns
  CHECK (CASE WHEN kind = 'post' THEN num_nonnulls(build_id, node_id, part_key, session_key, media_path, snapshot) = 0 ELSE ref_post_id IS NULL END);

-- The kinds as they were, or gone: no ids at all, and either `removed` or the copy a draft left.
ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_build_columns;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_build_columns
  CHECK (kind <> 'build' OR (num_nonnulls(node_id, session_key, media_path) = 0
         AND (build_id IS NOT NULL OR removed IS NOT NULL OR coalesce(jsonb_typeof(snapshot) = 'object', false))));
ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_part_columns;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_part_columns
  CHECK (kind <> 'part' OR (num_nonnulls(node_id, session_key, media_path) = 0
         AND (num_nonnulls(build_id, part_key) = 2
              OR (num_nonnulls(build_id, part_key) = 0 AND (removed IS NOT NULL OR coalesce(jsonb_typeof(snapshot) = 'object', false))))));
ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_session_columns;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_session_columns
  CHECK (kind <> 'session' OR (num_nonnulls(node_id, media_path) = 0
         AND (num_nonnulls(build_id, session_key) = 2
              OR (num_nonnulls(build_id, session_key) = 0 AND (removed IS NOT NULL OR coalesce(jsonb_typeof(snapshot) = 'object', false))))));
-- A step also keeps its build when only the step went. A step written in a reply (CM-06) is a copy with no ids, as before.
ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_step_columns;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_step_columns
  CHECK (kind <> 'step' OR (num_nonnulls(session_key, media_path) = 0
         AND (num_nonnulls(build_id, node_id) = 2
              OR (build_id IS NOT NULL AND node_id IS NULL AND coalesce(removed = 'step', false))
              OR (num_nonnulls(build_id, node_id, part_key) = 0 AND (removed IS NOT NULL OR coalesce(jsonb_typeof(snapshot) = 'object', false))))));

CREATE UNIQUE INDEX IF NOT EXISTS uq_post_attachments_original ON public.post_attachments (post_id) WHERE role = 'original';
CREATE UNIQUE INDEX IF NOT EXISTS uq_post_attachments_earlier ON public.post_attachments (post_id) WHERE role = 'earlier';
CREATE INDEX IF NOT EXISTS idx_post_attachments_ref_post ON public.post_attachments (ref_post_id) WHERE ref_post_id IS NOT NULL;

DROP POLICY IF EXISTS "RP-02 a browser attaches its own" ON public.post_attachments;
CREATE POLICY "RP-02 a browser attaches its own" ON public.post_attachments AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((role IS NULL OR role = 'own') AND kind <> 'post' AND num_nonnulls(ref_post_id, removed, seen_steps, site_hidden) = 0);
-- When one of two people has blocked the other, neither reads the other's work through someone else's repost, copy and all. Signed-in readers
-- only: nobody is blocked signed out, and anon can't ask build_maker.
DROP POLICY IF EXISTS "RP-02 no original across a block" ON public.post_attachments;
CREATE POLICY "RP-02 no original across a block" ON public.post_attachments AS RESTRICTIVE FOR SELECT TO authenticated
  USING (role IS DISTINCT FROM 'original' OR build_id IS NULL OR NOT public.is_blocked_between((SELECT auth.uid()), public.build_maker(build_id)));

-- 2. A step's copy -------------------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.step_copies (
  node_id  uuid PRIMARY KEY REFERENCES public.build_nodes(id) ON DELETE CASCADE,
  stamp    text NOT NULL,
  snapshot jsonb NOT NULL,
  made_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT step_copies_snapshot CHECK (jsonb_typeof(snapshot) = 'object' AND pg_column_size(snapshot) <= 262144)
);
ALTER TABLE public.step_copies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.step_copies FROM anon, authenticated;
GRANT ALL ON public.step_copies TO service_role;
COMMENT ON TABLE public.step_copies IS
  'RP-02: the last copy the edge function copy-step made of a posted step, for check_post_attachment to take. No policy: nobody reads or writes it but the service role and the functions here.';

-- What a posted step holds now, with the tiles stored inside it, and a stamp of exactly that. NULL for a draft's step, or none.
CREATE OR REPLACE FUNCTION public.step_copy_source(_node uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH RECURSIVE inside AS (
    SELECT n.id, n.build_id, n.parent_id, n.position, n.type, n.title, n.note, n.payload, n.contributor_id, 0 AS depth
      FROM public.build_nodes n WHERE n.id = _node
    UNION ALL
    SELECT n.id, n.build_id, n.parent_id, n.position, n.type, n.title, n.note, n.payload, n.contributor_id, i.depth + 1
      FROM public.build_nodes n JOIN inside i ON n.parent_id = i.id WHERE i.depth < 8
  ),
  held AS (
    SELECT jsonb_build_object(
             'build', (SELECT jsonb_build_object('id', b.id, 'title', b.title, 'slug', b.slug, 'creator_id', b.creator_id)
                         FROM public.builds b JOIN public.build_nodes n ON n.build_id = b.id
                        WHERE n.id = _node AND b.status <> 'draft' AND NOT b.is_hidden),
             'nodes', (SELECT jsonb_agg(jsonb_build_object('id', i.id, 'parent_id', i.parent_id, 'position', i.position, 'type', i.type,
                                'title', i.title, 'note', i.note, 'payload', i.payload, 'contributor_id', i.contributor_id) ORDER BY i.depth, i.position, i.id)
                         FROM inside i)) AS what
  )
  SELECT what || jsonb_build_object('stamp', md5(what::text)) FROM held WHERE jsonb_typeof(what -> 'build') = 'object'
$$;
REVOKE ALL ON FUNCTION public.step_copy_source(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.step_copy_source(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.keep_step_copy(_node uuid, _stamp text, _snapshot jsonb)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO public.step_copies (node_id, stamp, snapshot) VALUES (_node, _stamp, _snapshot)
  ON CONFLICT (node_id) DO UPDATE SET stamp = EXCLUDED.stamp, snapshot = EXCLUDED.snapshot, made_at = now();
$$;
REVOKE ALL ON FUNCTION public.keep_step_copy(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.keep_step_copy(uuid, text, jsonb) TO service_role;

-- CM-06's text, with roles, removed work and the database's own copy.
CREATE OR REPLACE FUNCTION public.check_post_attachment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  _author uuid;
  _parent uuid;
  _place  smallint;
  _repost boolean;
  _gone   timestamptz;
  _reply  boolean;
  _status text;
  _allow  boolean;
  _owner  uuid;
  _suggests boolean := (NEW.kind = 'step' AND jsonb_typeof(NEW.snapshot) = 'object' AND NEW.snapshot ->> 'suggestion' = 'true');
BEGIN
  -- Only the database's own functions change an attachment (nobody has UPDATE). RP-02: a piece that stays the same piece (hidden, shown
  -- again, marked used), what a repost carries, and work that has gone are settled when they are written, and nothing is asked again. A
  -- builder who no longer lets their build start posts must not be able to stop a piece of it being hidden.
  IF TG_OP = 'UPDATE' THEN
    IF NEW.hidden_by IS NOT NULL AND OLD.hidden_by IS NULL AND (NEW.kind = 'post' OR NEW.removed IS NOT NULL) THEN
      RAISE EXCEPTION 'There is no piece there to hide.';
    END IF;
    IF (NEW.post_id, NEW.kind, NEW.build_id, NEW.node_id, NEW.part_key, NEW.session_key, NEW.media_path, NEW.snapshot, NEW.role)
         IS NOT DISTINCT FROM (OLD.post_id, OLD.kind, OLD.build_id, OLD.node_id, OLD.part_key, OLD.session_key, OLD.media_path, OLD.snapshot, OLD.role) THEN
      RETURN NEW;
    END IF;
    IF NEW.role IS NOT NULL OR NEW.removed IS NOT NULL OR NEW.kind = 'post' OR (NEW.kind <> 'media' AND NEW.build_id IS NULL) THEN
      RETURN NEW;
    END IF;
  END IF;

  SELECT p.author_id, p.parent_id, p.thread_position, p.is_repost, p.deleted_at INTO _author, _parent, _place, _repost, _gone
    FROM public.openbuild_posts p WHERE p.id = NEW.post_id;
  IF NOT FOUND THEN
    RETURN NEW; -- the foreign key refuses it
  END IF;
  IF _gone IS NOT NULL THEN
    RAISE EXCEPTION 'That post was deleted.';
  END IF;
  _reply := _parent IS NOT NULL AND _place IS NULL;

  -- RP-02: words passed on. create_repost chose the post; only a repost has one.
  IF NEW.kind = 'post' THEN
    IF NOT _repost OR NEW.ref_post_id IS NULL THEN
      RAISE EXCEPTION 'Only a repost can carry a post.';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.kind = 'media' THEN
    IF split_part(NEW.media_path, '/', 1) <> 'entries' OR split_part(NEW.media_path, '/', 2) <> _author::text THEN
      RAISE EXCEPTION 'Media must sit in your own folder.';
    END IF;
    RETURN NEW;
  END IF;

  -- CM-06: a reply's own step names no build. It is a reply's, a step's, and its snapshot is the step, marked reply_step.
  IF NEW.build_id IS NULL AND NEW.kind = 'step' THEN
    IF NOT _reply THEN
      RAISE EXCEPTION 'Only a reply can carry a step written in it.';
    END IF;
    IF jsonb_typeof(NEW.snapshot) IS DISTINCT FROM 'object' OR NEW.snapshot ->> 'reply_step' IS DISTINCT FROM 'true' OR NEW.snapshot ? 'suggestion' THEN
      RAISE EXCEPTION 'A step written in a reply needs its copy.';
    END IF;
    RETURN NEW;
  END IF;
  -- RP-02: a row may lose its build later, never start without one.
  IF NEW.build_id IS NULL THEN
    RAISE EXCEPTION 'That work names no build.';
  END IF;

  SELECT b.status, b.allow_as_post_source INTO _status, _allow FROM public.builds b WHERE b.id = NEW.build_id;
  IF NOT FOUND THEN
    RETURN NEW; -- the foreign key refuses it
  END IF;

  IF NEW.node_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.build_nodes n WHERE n.id = NEW.node_id AND n.build_id = NEW.build_id) THEN
    RAISE EXCEPTION 'That step is not in that build.';
  END IF;

  -- RP-02: what is reposted. "Others can start posts from this build" is about posts in spaces and is not asked (Decision 10). A step keeps
  -- the copy the database holds of it, whatever was sent; a session and a build are always shown live.
  IF NEW.role = 'original' THEN
    IF NOT _repost THEN
      RAISE EXCEPTION 'Only a repost has an original.';
    END IF;
    IF _status = 'draft' THEN
      RAISE EXCEPTION 'That work is not posted, so it can''t be reposted.';
    END IF;
    NEW.snapshot := NULL;
    IF NEW.kind = 'step' THEN
      SELECT c.snapshot INTO NEW.snapshot FROM public.step_copies c
       WHERE c.node_id = NEW.node_id AND c.stamp = public.step_copy_source(NEW.node_id) ->> 'stamp';
      IF NOT FOUND THEN
        RAISE EXCEPTION 'That step has no copy yet.' USING ERRCODE = 'BGCPY', DETAIL = NEW.node_id::text;
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- A suggestion is an edited copy of one step of a published build, on a reply.
  IF _suggests THEN
    IF NOT _reply THEN
      RAISE EXCEPTION 'Only a reply can suggest an edit.';
    END IF;
    IF _status = 'draft' THEN
      RAISE EXCEPTION 'That work is not published, so it can''t be edited by a suggestion.';
    END IF;
    RETURN NEW;
  END IF;

  _owner := public.post_attachment_owner(NEW.kind, NEW.build_id, NEW.node_id, NEW.session_key);

  IF _owner IS DISTINCT FROM _author THEN
    IF NEW.role = 'own' OR _repost OR _place IS NOT NULL THEN
      RAISE EXCEPTION 'You can attach only your own work.';
    END IF;
    IF _parent IS NOT NULL THEN
      RAISE EXCEPTION 'A reply can attach only your own work.';
    END IF;
    IF _status = 'draft' THEN
      RAISE EXCEPTION 'That work is not published, so it can''t be attached.';
    END IF;
    IF NOT _allow THEN
      RAISE EXCEPTION 'This build''s maker doesn''t allow it to start topics.';
    END IF;
    -- RP-02: what a builder took out of a post isn't put back in it.
    IF EXISTS (SELECT 1 FROM public.post_attachments a WHERE a.post_id = NEW.post_id AND a.removed = 'builder') THEN
      RAISE EXCEPTION 'A builder took their work out of this post.';
    END IF;
  END IF;

  -- Work from a draft travels as the copy taken now; published work is referenced and carries none.
  IF _status = 'draft' THEN
    IF NEW.snapshot IS NULL OR jsonb_typeof(NEW.snapshot) <> 'object' THEN
      RAISE EXCEPTION 'Work from a draft needs a copy taken when it is attached.';
    END IF;
  ELSE
    NEW.snapshot := NULL;
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.check_post_attachment() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_post_attachment() TO service_role;

-- 3. When the work goes ----------------------------------------------------------------------------------------------------------------------

-- Before a step or a build is deleted, and so before the foreign keys would take the attachments with it.
CREATE OR REPLACE FUNCTION public.keep_attachments_of_removed_work()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _draft boolean;
BEGIN
  IF TG_TABLE_NAME = 'builds' THEN
    -- A copy of a draft was shared on purpose: it stays, and stops naming the draft.
    UPDATE public.post_attachments
       SET build_id = NULL, node_id = NULL, part_key = NULL, session_key = NULL
     WHERE build_id = OLD.id AND OLD.status = 'draft' AND jsonb_typeof(snapshot) = 'object';
    UPDATE public.post_attachments
       SET build_id = NULL, node_id = NULL, part_key = NULL, session_key = NULL, snapshot = NULL, removed = 'build', seen_steps = NULL,
           used_at = NULL, used_by = NULL, hidden_by = NULL, hidden_reason = NULL, hidden_at = NULL, review_asked_at = NULL, site_hidden = NULL
     WHERE build_id = OLD.id;
    RETURN OLD;
  END IF;

  SELECT b.status = 'draft' INTO _draft FROM public.builds b WHERE b.id = OLD.build_id;
  UPDATE public.post_attachments
     SET build_id = NULL, node_id = NULL, part_key = NULL
   WHERE node_id = OLD.id AND _draft AND jsonb_typeof(snapshot) = 'object';
  UPDATE public.post_attachments
     SET node_id = NULL, part_key = NULL, snapshot = NULL, removed = 'step',
         used_at = NULL, used_by = NULL, hidden_by = NULL, hidden_reason = NULL, hidden_at = NULL, review_asked_at = NULL, site_hidden = NULL
   WHERE node_id = OLD.id;
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION public.keep_attachments_of_removed_work() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.keep_attachments_of_removed_work() TO service_role;

DROP TRIGGER IF EXISTS trg_keep_attachments_of_removed_step ON public.build_nodes;
CREATE TRIGGER trg_keep_attachments_of_removed_step BEFORE DELETE ON public.build_nodes
  FOR EACH ROW EXECUTE FUNCTION public.keep_attachments_of_removed_work();
DROP TRIGGER IF EXISTS trg_keep_attachments_of_removed_build ON public.builds;
CREATE TRIGGER trg_keep_attachments_of_removed_build BEFORE DELETE ON public.builds
  FOR EACH ROW EXECUTE FUNCTION public.keep_attachments_of_removed_work();

-- 4. A builder takes their work out of one post ------------------------------------------------------------------------------------------------

-- The words stay; the piece, its copy and its ids go, and it can't be put back. A suggestion is its writer's words about the step, so it is
-- not taken out this way.
CREATE OR REPLACE FUNCTION public.remove_my_work(_post uuid, _position smallint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid uuid := (SELECT auth.uid());
  _row public.post_attachments%ROWTYPE;
BEGIN
  PERFORM public.refuse_connector();
  SELECT * INTO _row FROM public.post_attachments a WHERE a.post_id = _post AND a.position = _position FOR UPDATE;
  IF _uid IS NULL OR NOT FOUND OR _row.build_id IS NULL
     OR _uid NOT IN (public.build_maker(_row.build_id), public.post_attachment_owner(_row.kind, _row.build_id, _row.node_id, _row.session_key)) THEN
    RAISE EXCEPTION 'Only its builder takes work out of a post.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _row.snapshot ->> 'suggestion' = 'true' THEN
    RAISE EXCEPTION 'A suggestion is its writer''s, so it stays.';
  END IF;
  UPDATE public.post_attachments
     SET build_id = NULL, node_id = NULL, part_key = NULL, session_key = NULL, snapshot = NULL, removed = 'builder', seen_steps = NULL,
         hidden_by = NULL, hidden_reason = NULL, hidden_at = NULL, review_asked_at = NULL, site_hidden = NULL
   WHERE post_id = _post AND position = _position;
END;
$$;
REVOKE ALL ON FUNCTION public.remove_my_work(uuid, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_my_work(uuid, smallint) TO authenticated, service_role;

-- 5. Hiding work ---------------------------------------------------------------------------------------------------------------------------------
--
-- hide_work (CM-10) hides every attachment with the pressed one's work_key. Who hides it now also decides how far that goes:
--   A space moderator   every attachment with the same key, but never one in a repost: not what it is about, and not work its writer attached.
--                       A repost is in no space, and their decision doesn't take things out of everyone's Following.
--   A site admin        every attachment with the same key and, for a step, that step in every repost with words. Its copy gives each of those a
--                       key of its own, so they are matched on build_id and node_id. site_hidden_steps then keeps it from being reposted.
-- Someone who is both is a site admin. Only a site admin undoes a site admin's hide. The build is never touched.
-- An edit someone suggested to a step is their words, not the step: hiding one hides only that.

-- Every attachment that hiding this one reaches.
CREATE OR REPLACE FUNCTION public.work_hidden_together(_post uuid, _position smallint, _site boolean)
RETURNS TABLE (post_id uuid, "position" smallint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH piece AS (
    SELECT a.* FROM public.post_attachments a WHERE a.post_id = _post AND a.position = _position AND a.kind <> 'post' AND a.removed IS NULL
  )
  SELECT a.post_id, a.position
    FROM piece JOIN public.post_attachments a ON a.work_key = piece.work_key
   WHERE _site OR NOT EXISTS (
     SELECT 1 FROM public.openbuild_posts p JOIN public.openbuild_posts root ON root.id = p.root_id WHERE p.id = a.post_id AND root.is_repost)
  UNION
  SELECT a.post_id, a.position
    FROM piece JOIN public.post_attachments a ON a.node_id = piece.node_id AND a.build_id = piece.build_id
   WHERE _site AND a.role = 'original' AND a.kind = 'step' AND piece.kind = 'step' AND (piece.snapshot ->> 'suggestion') IS DISTINCT FROM 'true'
$$;
REVOKE ALL ON FUNCTION public.work_hidden_together(uuid, smallint, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.work_hidden_together(uuid, smallint, boolean) TO service_role;

-- CM-10's three functions, from their live text.
CREATE OR REPLACE FUNCTION public.work_appearances(_post uuid, _position smallint)
RETURNS TABLE (post_id uuid, root_id uuid, "position" smallint, hidden boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _site boolean := public.is_admin((SELECT auth.uid()));
  _root uuid;
BEGIN
  SELECT p.root_id INTO _root
    FROM public.post_attachments a JOIN public.openbuild_posts p ON p.id = a.post_id
   WHERE a.post_id = _post AND a.position = _position;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF NOT (_site OR public.viewer_moderates_post(_root)) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT a.post_id, p.root_id, a.position, a.hidden_by IS NOT NULL
      FROM public.work_hidden_together(_post, _position, _site) w
      JOIN public.post_attachments a ON a.post_id = w.post_id AND a.position = w.position
      JOIN public.openbuild_posts p ON p.id = a.post_id
     ORDER BY p.created_at
     LIMIT 50;
END;
$$;

CREATE OR REPLACE FUNCTION public.hide_work(_post uuid, _position smallint, _reason text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid   uuid := (SELECT auth.uid());
  _site  boolean := public.is_admin(_uid);
  _piece public.post_attachments%ROWTYPE;
  _n     integer;
BEGIN
  PERFORM public.refuse_connector();
  IF _reason IS NULL OR btrim(_reason) = '' THEN
    RAISE EXCEPTION 'Say why it is hidden.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  SELECT a.* INTO _piece FROM public.post_attachments a WHERE a.post_id = _post AND a.position = _position;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That piece is not there.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF NOT (_site OR public.viewer_moderates_post((SELECT p.root_id FROM public.openbuild_posts p WHERE p.id = _post))) THEN
    RAISE EXCEPTION 'Only a moderator hides work.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _piece.kind = 'post' OR _piece.removed IS NOT NULL THEN
    RAISE EXCEPTION 'There is no piece there to hide.';
  END IF;

  IF _site AND _piece.kind = 'step' AND _piece.node_id IS NOT NULL AND (_piece.snapshot ->> 'suggestion') IS DISTINCT FROM 'true' THEN
    INSERT INTO public.site_hidden_steps (node_id, hidden_by) VALUES (_piece.node_id, _uid) ON CONFLICT (node_id) DO NOTHING;
  END IF;
  -- What a moderator hid already becomes the site's when a site admin hides it too.
  UPDATE public.post_attachments a
     SET hidden_by = _uid, hidden_reason = btrim(_reason), hidden_at = now(), review_asked_at = NULL, site_hidden = _site
    FROM public.work_hidden_together(_post, _position, _site) w
   WHERE a.post_id = w.post_id AND a.position = w.position AND (a.hidden_by IS NULL OR (_site AND a.site_hidden IS NOT TRUE));
  GET DIAGNOSTICS _n = ROW_COUNT;
  UPDATE public.work_reports r SET status = 'hidden'
    FROM public.work_hidden_together(_post, _position, _site) w
   WHERE r.post_id = w.post_id AND r.position = w.position AND r.status = 'open';
  RETURN _n;
END;
$$;

CREATE OR REPLACE FUNCTION public.unhide_work(_post uuid, _position smallint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _site  boolean := public.is_admin((SELECT auth.uid()));
  _piece public.post_attachments%ROWTYPE;
  _step  boolean;
BEGIN
  PERFORM public.refuse_connector();
  SELECT a.* INTO _piece FROM public.post_attachments a WHERE a.post_id = _post AND a.position = _position;
  IF NOT FOUND OR NOT (_site OR public.viewer_moderates_post((SELECT p.root_id FROM public.openbuild_posts p WHERE p.id = _post))) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _piece.site_hidden AND NOT _site THEN
    RAISE EXCEPTION 'A site admin hid this, so only a site admin can show it again.';
  END IF;

  _step := _site AND _piece.kind = 'step' AND _piece.node_id IS NOT NULL AND (_piece.snapshot ->> 'suggestion') IS DISTINCT FROM 'true';
  IF _step THEN
    DELETE FROM public.site_hidden_steps h WHERE h.node_id = _piece.node_id;
  END IF;
  -- From whichever place it is pressed, a site admin's undo reaches everything their hide of that step did.
  UPDATE public.post_attachments a
     SET hidden_by = NULL, hidden_reason = NULL, hidden_at = NULL, review_asked_at = NULL, site_hidden = NULL
   WHERE (a.hidden_by IS NOT NULL OR a.site_hidden IS NOT NULL)
     AND (_site OR a.site_hidden IS NOT TRUE)
     AND ((a.post_id, a.position) IN (SELECT w.post_id, w.position FROM public.work_hidden_together(_post, _position, _site) w)
          OR (_step AND a.site_hidden AND a.kind = 'step' AND a.build_id = _piece.build_id AND a.node_id = _piece.node_id
              AND (a.snapshot ->> 'suggestion') IS DISTINCT FROM 'true'));
END;
$$;
REVOKE ALL ON FUNCTION public.work_appearances(uuid, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.work_appearances(uuid, smallint) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.hide_work(uuid, smallint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hide_work(uuid, smallint, text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.unhide_work(uuid, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.unhide_work(uuid, smallint) TO authenticated, service_role;

-- Who had hidden what before this file: a site admin or not, by what they are now. Only rows it hasn't settled, so running it again changes nothing.
INSERT INTO public.site_hidden_steps (node_id, hidden_by, hidden_at)
SELECT DISTINCT ON (a.node_id) a.node_id, a.hidden_by, coalesce(a.hidden_at, now())
  FROM public.post_attachments a
 WHERE a.hidden_by IS NOT NULL AND a.site_hidden IS NULL AND public.is_admin(a.hidden_by)
   AND a.kind = 'step' AND a.node_id IS NOT NULL AND (a.snapshot ->> 'suggestion') IS DISTINCT FROM 'true'
 ORDER BY a.node_id, a.hidden_at
ON CONFLICT (node_id) DO NOTHING;
UPDATE public.post_attachments a SET site_hidden = public.is_admin(a.hidden_by) WHERE a.hidden_by IS NOT NULL AND a.site_hidden IS NULL;

-- 6. Used in ---------------------------------------------------------------------------------------------------------------------------------------
--
-- UX-09's text, without what is reposted: passing a step on isn't using it, and reposts have their own count. A step someone attaches as their own
-- work still counts, in a repost as in any post.
CREATE OR REPLACE FUNCTION public.saved_items_used_in()
RETURNS TABLE(saved_item_id uuid, builds integer, topics integer)
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT s.id, count(DISTINCT n.build_id)::integer, 0
    FROM public.saved_items s
    JOIN public.build_nodes n
      ON n.source_ref ->> 'node_id' = s.ref
     AND s.kind IN ('part','step')
   WHERE s.user_id = (select auth.uid())
     AND n.build_id IS DISTINCT FROM s.build_id
   GROUP BY s.id
  UNION ALL
  SELECT s.id, count(DISTINCT n.build_id)::integer, 0
    FROM public.saved_items s
    JOIN public.build_nodes n
      ON n.source_ref ->> 'import_session_id' = s.ref
     AND s.kind = 'session'
   WHERE s.user_id = (select auth.uid())
     AND n.build_id IS DISTINCT FROM s.build_id
   GROUP BY s.id
  UNION ALL
  -- A step's ref is its node's id. Only a ref shaped as a uuid is compared, so a malformed one can't fail the cast.
  SELECT s.id, 0, count(DISTINCT p.root_id)::integer
    FROM public.saved_items s
    JOIN public.post_attachments a
      ON a.kind = 'step'
     AND a.role IS DISTINCT FROM 'original'
     AND a.node_id = (CASE WHEN s.ref ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN s.ref::uuid END)
    JOIN public.openbuild_posts p
      ON p.id = a.post_id
     AND p.hidden_by IS NULL
   WHERE s.user_id = (select auth.uid())
     AND s.kind = 'step'
   GROUP BY s.id
  LIMIT 1000
$$;

-- 7. Links ----------------------------------------------------------------------------------------------------------------------------------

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
         WHEN a.kind = 'build' AND p.parent_id IS NOT NULL AND p.thread_position IS NULL THEN 'answers'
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
   AND a.removed IS NULL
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

REVOKE ALL ON public.piece_relations FROM anon, authenticated;
GRANT SELECT ON public.piece_relations TO anon, authenticated;
GRANT ALL ON public.piece_relations TO service_role;
