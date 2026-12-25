-- RP-02, file 4 of 5: the writer's own work on a build's comment. WRITTEN, NOT APPLIED. After _rp02_attachments.
--
--   1. build_comment_work: up to 20 pieces to a comment, each a build, a session or a step of the writer's own. Reading follows the comment.
--      A piece of a draft travels as the copy taken when it was attached; posted work is shown live and carries none.
--   2. A comment with a piece may have no words. The one-piece columns from CS-07 stay for quotes, suggestions, outputs and rebuilds.
--      build_comments_have_something, checked when the transaction ends, still refuses a comment with neither.
--   3. add_build_comment(p): a comment and its pieces in one transaction, under the writer's own rights. p is
--      { build_id, parent_id, node_id, session_key, part_key, body, pieces: [{ kind, build_id, node_id, session_key, snapshot }] }.
--   4. Work that goes is treated as it is on a post (_rp02_attachments): posted work leaves `removed`, a draft leaves its copy.
--   5. delete_build_comment (CS-07's text) clears the pieces of a comment kept for its replies. delete_account_rows takes a person's reposts
--      and their comments' pieces with them.
--
-- Additive. Correct run twice, and over a database that already holds part of it. Never applied by Claude Code.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, in the SQL editor:
--   1. The pieces of a page of comments:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM public.build_comment_work WHERE comment_id = ANY (ARRAY['<a comment>']::uuid[]);
--      SHOULD SHOW: an Index Scan on build_comment_work_pkey.
--   2. What carries a step that is about to be deleted:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT comment_id, position FROM public.build_comment_work WHERE node_id = '<a step>';
--      SHOULD SHOW: an Index Scan on idx_build_comment_work_node.

CREATE TABLE IF NOT EXISTS public.build_comment_work (
  comment_id  uuid NOT NULL REFERENCES public.build_comments(id) ON DELETE CASCADE,
  position    smallint NOT NULL,
  kind        text NOT NULL,
  build_id    uuid REFERENCES public.builds(id) ON DELETE CASCADE,
  session_key text,
  node_id     uuid REFERENCES public.build_nodes(id) ON DELETE CASCADE,
  snapshot    jsonb,
  removed     text,
  PRIMARY KEY (comment_id, position)
);
ALTER TABLE public.build_comment_work DROP CONSTRAINT IF EXISTS build_comment_work_position_check;
ALTER TABLE public.build_comment_work ADD CONSTRAINT build_comment_work_position_check CHECK (position BETWEEN 0 AND 19);
ALTER TABLE public.build_comment_work DROP CONSTRAINT IF EXISTS build_comment_work_kind_check;
ALTER TABLE public.build_comment_work ADD CONSTRAINT build_comment_work_kind_check CHECK (kind IN ('build', 'session', 'step'));
ALTER TABLE public.build_comment_work DROP CONSTRAINT IF EXISTS build_comment_work_removed_check;
ALTER TABLE public.build_comment_work ADD CONSTRAINT build_comment_work_removed_check
  CHECK (removed IS NULL OR (removed IN ('step', 'session', 'build') AND snapshot IS NULL));
ALTER TABLE public.build_comment_work DROP CONSTRAINT IF EXISTS build_comment_work_snapshot_check;
ALTER TABLE public.build_comment_work ADD CONSTRAINT build_comment_work_snapshot_check
  CHECK (snapshot IS NULL OR (jsonb_typeof(snapshot) = 'object' AND pg_column_size(snapshot) <= 262144));
-- The ids its kind needs, or none at all when the work has gone: then `removed`, or the copy a draft left. A step's build stays when only
-- the step went.
ALTER TABLE public.build_comment_work DROP CONSTRAINT IF EXISTS build_comment_work_columns;
ALTER TABLE public.build_comment_work ADD CONSTRAINT build_comment_work_columns
  CHECK (CASE kind
    WHEN 'build'   THEN build_id IS NOT NULL AND num_nonnulls(session_key, node_id) = 0
    WHEN 'session' THEN num_nonnulls(build_id, session_key) = 2 AND node_id IS NULL
    WHEN 'step'    THEN num_nonnulls(build_id, node_id) = 2 AND session_key IS NULL
  END
  OR (num_nonnulls(build_id, session_key, node_id) = 0 AND num_nonnulls(removed, snapshot) = 1)
  OR (kind = 'step' AND build_id IS NOT NULL AND num_nonnulls(session_key, node_id) = 0 AND coalesce(removed = 'step', false)));

CREATE INDEX IF NOT EXISTS idx_build_comment_work_build ON public.build_comment_work (build_id) WHERE build_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_build_comment_work_node  ON public.build_comment_work (node_id)  WHERE node_id IS NOT NULL;

COMMENT ON TABLE public.build_comment_work IS
  'RP-02: the writer''s own builds, sessions and steps on a build''s comment. Written with the comment by add_build_comment; gone with it.';

ALTER TABLE public.build_comment_work ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "A comment's work follows the comment" ON public.build_comment_work;
CREATE POLICY "A comment's work follows the comment" ON public.build_comment_work
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.build_comments c WHERE c.id = build_comment_work.comment_id));
DROP POLICY IF EXISTS "Writers attach work to their own comment" ON public.build_comment_work;
CREATE POLICY "Writers attach work to their own comment" ON public.build_comment_work
  FOR INSERT TO authenticated
  WITH CHECK (removed IS NULL AND EXISTS (
    SELECT 1 FROM public.build_comments c WHERE c.id = build_comment_work.comment_id AND c.author_id = (SELECT auth.uid()) AND c.deleted_at IS NULL));
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.build_comment_work;
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.build_comment_work AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));
DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.build_comment_work;
CREATE POLICY "MC-01 connector tokens do not insert" ON public.build_comment_work AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT (SELECT public.is_connector()));
DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.build_comment_work;
CREATE POLICY "MC-01 connector tokens do not update" ON public.build_comment_work AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()));
DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.build_comment_work;
CREATE POLICY "MC-01 connector tokens do not delete" ON public.build_comment_work AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT (SELECT public.is_connector()));

REVOKE ALL ON public.build_comment_work FROM anon, authenticated;
GRANT SELECT ON public.build_comment_work TO anon;
GRANT SELECT, INSERT ON public.build_comment_work TO authenticated;
GRANT ALL ON public.build_comment_work TO service_role;

-- The writer's own work, and a copy for a draft's piece. check_post_attachment's rules, for a comment.
CREATE OR REPLACE FUNCTION public.check_comment_work()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _author uuid;
  _work   text;
  _status text;
BEGIN
  SELECT c.author_id, c.work_kind INTO _author, _work FROM public.build_comments c WHERE c.id = NEW.comment_id;
  IF NOT FOUND THEN
    RETURN NEW; -- the foreign key refuses it
  END IF;
  IF _work IS NOT NULL THEN
    RAISE EXCEPTION 'A quote, a suggestion or an output carries its own piece.' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.build_id IS NULL OR NEW.removed IS NOT NULL THEN
    RAISE EXCEPTION 'That work names no build.' USING ERRCODE = 'check_violation';
  END IF;
  SELECT b.status INTO _status FROM public.builds b WHERE b.id = NEW.build_id;
  IF NOT FOUND THEN
    RETURN NEW; -- the foreign key refuses it
  END IF;
  IF NEW.node_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.build_nodes n WHERE n.id = NEW.node_id AND n.build_id = NEW.build_id) THEN
    RAISE EXCEPTION 'That step is not in that build.' USING ERRCODE = 'check_violation';
  END IF;
  IF public.post_attachment_owner(NEW.kind, NEW.build_id, NEW.node_id, NEW.session_key) IS DISTINCT FROM _author THEN
    RAISE EXCEPTION 'You can attach only your own work.' USING ERRCODE = 'check_violation';
  END IF;
  IF _status <> 'draft' THEN
    NEW.snapshot := NULL;
  ELSIF NEW.snapshot IS NULL OR jsonb_typeof(NEW.snapshot) <> 'object' THEN
    RAISE EXCEPTION 'Work from a draft needs a copy taken when it is attached.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.check_comment_work() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_comment_work() TO service_role;

DROP TRIGGER IF EXISTS trg_check_comment_work ON public.build_comment_work;
CREATE TRIGGER trg_check_comment_work BEFORE INSERT ON public.build_comment_work
  FOR EACH ROW EXECUTE FUNCTION public.check_comment_work();

-- 2. Words or a piece -------------------------------------------------------------------------------------------------------------------

-- Length stays the row's own rule. Whether an empty comment has a piece needs the other table, so it is asked when the transaction ends.
ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_body_rule;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_body_rule
  CHECK (char_length(CASE WHEN work_kind IS NULL THEN btrim(body) ELSE body END) <= 4000);

CREATE OR REPLACE FUNCTION public.build_comment_has_something()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- As it is now: a later statement of the same transaction may have given it words, or deleted it.
  IF EXISTS (
    SELECT 1 FROM public.build_comments c
     WHERE c.id = NEW.id AND c.deleted_at IS NULL AND c.work_kind IS NULL AND btrim(c.body) = ''
       AND NOT EXISTS (SELECT 1 FROM public.build_comment_work w WHERE w.comment_id = c.id)
  ) THEN
    RAISE EXCEPTION 'A comment needs words or work.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.build_comment_has_something() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.build_comment_has_something() TO service_role;

DROP TRIGGER IF EXISTS build_comments_have_something ON public.build_comments;
CREATE CONSTRAINT TRIGGER build_comments_have_something AFTER INSERT OR UPDATE OF body ON public.build_comments
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.build_comment_has_something();

-- 3. A comment and its pieces together ----------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.add_build_comment(p jsonb)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  _uid uuid := (SELECT auth.uid());
  _id  uuid;
BEGIN
  PERFORM public.refuse_connector();
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to comment.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  INSERT INTO public.build_comments (build_id, author_id, body, node_id, parent_id, session_key, part_key)
  VALUES (nullif(p ->> 'build_id', '')::uuid, _uid, btrim(coalesce(p ->> 'body', '')), nullif(p ->> 'node_id', '')::uuid,
          nullif(p ->> 'parent_id', '')::uuid, nullif(p ->> 'session_key', ''), nullif(p ->> 'part_key', ''))
  RETURNING id INTO _id;
  INSERT INTO public.build_comment_work (comment_id, position, kind, build_id, session_key, node_id, snapshot)
  SELECT _id, (w.ord - 1)::smallint, w.v ->> 'kind', nullif(w.v ->> 'build_id', '')::uuid, nullif(w.v ->> 'session_key', ''),
         nullif(w.v ->> 'node_id', '')::uuid, nullif(w.v -> 'snapshot', 'null'::jsonb)
    FROM jsonb_array_elements(coalesce(nullif(p -> 'pieces', 'null'::jsonb), '[]'::jsonb)) WITH ORDINALITY AS w(v, ord);
  RETURN _id;
END;
$$;
REVOKE ALL ON FUNCTION public.add_build_comment(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_build_comment(jsonb) TO authenticated, service_role;

-- 4. When the work goes ----------------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.keep_comment_work_of_removed_work()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _draft boolean;
BEGIN
  IF TG_TABLE_NAME = 'builds' THEN
    UPDATE public.build_comment_work SET build_id = NULL, node_id = NULL, session_key = NULL
     WHERE build_id = OLD.id AND OLD.status = 'draft' AND snapshot IS NOT NULL;
    UPDATE public.build_comment_work SET build_id = NULL, node_id = NULL, session_key = NULL, snapshot = NULL, removed = 'build'
     WHERE build_id = OLD.id;
    RETURN OLD;
  END IF;
  SELECT b.status = 'draft' INTO _draft FROM public.builds b WHERE b.id = OLD.build_id;
  UPDATE public.build_comment_work SET build_id = NULL, node_id = NULL WHERE node_id = OLD.id AND _draft AND snapshot IS NOT NULL;
  UPDATE public.build_comment_work SET node_id = NULL, snapshot = NULL, removed = 'step' WHERE node_id = OLD.id;
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION public.keep_comment_work_of_removed_work() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.keep_comment_work_of_removed_work() TO service_role;

DROP TRIGGER IF EXISTS trg_keep_comment_work_of_removed_step ON public.build_nodes;
CREATE TRIGGER trg_keep_comment_work_of_removed_step BEFORE DELETE ON public.build_nodes
  FOR EACH ROW EXECUTE FUNCTION public.keep_comment_work_of_removed_work();
DROP TRIGGER IF EXISTS trg_keep_comment_work_of_removed_build ON public.builds;
CREATE TRIGGER trg_keep_comment_work_of_removed_build BEFORE DELETE ON public.builds
  FOR EACH ROW EXECUTE FUNCTION public.keep_comment_work_of_removed_work();

-- 5. Deleting a comment, and an account -----------------------------------------------------------------------------------------------------

-- CS-07's text. A comment kept for its replies keeps nothing that was attached to it.
CREATE OR REPLACE FUNCTION public.delete_build_comment(_comment_id uuid)
RETURNS text
LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  _caller  uuid := (select auth.uid());
  _row     public.build_comments%ROWTYPE;
BEGIN
  PERFORM public.refuse_connector();
  IF _caller IS NULL THEN
    RAISE EXCEPTION 'delete_build_comment: not signed in' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO _row FROM public.build_comments WHERE id = _comment_id FOR UPDATE;
  IF NOT FOUND OR NOT (_row.author_id = _caller OR public.is_admin(_caller)) THEN
    RAISE EXCEPTION 'delete_build_comment: comment % is not yours to delete', _comment_id USING ERRCODE = '42501';
  END IF;
  IF _row.deleted_at IS NOT NULL THEN
    RETURN 'kept';
  END IF;
  IF EXISTS (SELECT 1 FROM public.build_comments r WHERE r.parent_id = _comment_id) THEN
    UPDATE public.build_comments
       SET deleted_at = now(), body = '', node_id = NULL, session_key = NULL, part_key = NULL,
           work_kind = NULL, snapshot = NULL, media_path = NULL, media_kind = NULL, used_at = NULL, used_by = NULL
     WHERE id = _comment_id;
    DELETE FROM public.build_comment_work WHERE comment_id = _comment_id;
    RETURN 'kept';
  END IF;
  DELETE FROM public.build_comments WHERE id = _comment_id;
  RETURN 'deleted';
END;
$$;

-- UX-15's text. Their reposts and their comments' pieces would go with their profile; they go here with everything else they said.
CREATE OR REPLACE FUNCTION public.delete_account_rows(_uid uuid)
RETURNS void
LANGUAGE plpgsql
 SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  _fk     record;
  _pass   int;
  _failed boolean;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'delete_account_rows needs a user';
  END IF;

  -- Their topics go, and their replies in those topics with them (parent_id and root_id cascade).
  DELETE FROM public.openbuild_posts WHERE author_id = _uid AND parent_id IS NULL;

  -- Their replies in other people's topics stay, as a sentence. Nothing they attached or said stays with them.
  DELETE FROM public.post_attachments a USING public.openbuild_posts p WHERE a.post_id = p.id AND p.author_id = _uid;
  DELETE FROM public.post_mentions m USING public.openbuild_posts p WHERE m.post_id = p.id AND p.author_id = _uid;
  UPDATE public.openbuild_posts
     SET body = 'This reply was removed', removed_at = now(), tags = '{}', about_build_id = NULL, about_node_id = NULL
   WHERE author_id = _uid;

  -- RP-02: what they reposted, and the work on their comments.
  DELETE FROM public.reposts WHERE user_id = _uid;
  DELETE FROM public.build_comment_work w USING public.build_comments c WHERE w.comment_id = c.id AND c.author_id = _uid;

  -- Every other foreign key to a person that would refuse the delete (NO ACTION or RESTRICT), found in the catalogue: a row
  -- whose column cannot be null is deleted, any other has the column cleared. Up to four passes, because deleting one table's
  -- rows can free another's.
  FOR _pass IN 1 .. 4 LOOP
    _failed := false;
    FOR _fk IN
      SELECT c.conrelid::regclass AS tbl, a.attname AS col, a.attnotnull AS notnull
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
       WHERE c.contype = 'f'
         AND c.confdeltype IN ('a', 'r')
         AND c.confrelid IN ('public.profiles'::regclass, 'auth.users'::regclass)
         AND array_length(c.conkey, 1) = 1
         AND c.conrelid <> 'public.openbuild_posts'::regclass
         AND c.conrelid <> 'public.account_deletions'::regclass
         AND (SELECT n.nspname FROM pg_class k JOIN pg_namespace n ON n.oid = k.relnamespace WHERE k.oid = c.conrelid) = 'public'
    LOOP
      BEGIN
        IF _fk.notnull THEN
          EXECUTE format('DELETE FROM %s WHERE %I = $1', _fk.tbl, _fk.col) USING _uid;
        ELSE
          EXECUTE format('UPDATE %s SET %I = NULL WHERE %I = $1', _fk.tbl, _fk.col, _fk.col) USING _uid;
        END IF;
      EXCEPTION WHEN foreign_key_violation THEN
        _failed := true;
      END;
    END LOOP;
    EXIT WHEN NOT _failed;
  END LOOP;
END;
$$;
