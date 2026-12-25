-- RP-02, file 1 of 5: plain reposts. WRITTEN, NOT APPLIED.
--
-- Apply the five in order: _rp02_reposts, _rp02_posts, _rp02_attachments, _rp02_comment_work, _rp02_feed. Until the last one is there the
-- app answers "not live" and draws nothing new (src/lib/reposts/live.ts asks for get_repost_state, which file 5 makes).
--
--   1. reposts: one row per person per thing (a build, a session, a step or a post), undone and brought back in place. target_key names the
--      thing: build:<id>, session:<build>:<key>, step:<node>, post:<id>.
--        created_at   the last time it was reposted
--        first_at     the time it stands at in a feed. Undone and reposted within a day, it keeps its first; after a day it starts again.
--        undone_at    set while it is taken back
--   2. Reading: a repost that stands, whose target the reader can read, by someone whose profile the reader can read
--      (profile_reader_view, which also answers for blocks and private profiles). Your own, always.
--   3. Writing: toggle_repost and nothing else. Nobody has INSERT, UPDATE or DELETE on the table.
--   4. repost_target_problem: why a thing can't be reposted, or NULL. toggle_repost and create_repost (file 2) both ask it, so a draft, a
--      hidden post or a blocker's work is refused the same way whichever is used; repost_target_shown asks it for reading.
--
--   5. site_hidden_steps: the steps a site admin has hidden (hide_work, file 3). Such a step can't be reposted by anyone, and plain reposts of
--      it stop showing, until a site admin shows it again. It says nothing about the build, which is not touched.
--
-- A refusal in these files is a plain raised exception (P0001) in the words the person is shown: src/lib/openbuilds/types.ts passes those on as
-- they are. "Not yours" and "signed out" are 42501, as a policy's refusal is.
--
-- Additive. Correct run twice, and over a database that already holds part of it. Never applied by Claude Code.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied and the table holds rows, in the SQL editor:
--   1. One person's reposts, newest first (the feed and the profile):
--      EXPLAIN (ANALYZE, BUFFERS) SELECT id, target_key, first_at FROM public.reposts
--       WHERE user_id = '<a user>' AND undone_at IS NULL AND first_at < now() ORDER BY first_at DESC LIMIT 20;
--      SHOULD SHOW: an Index Scan on idx_reposts_person, no Sort.
--   2. Who reposted one thing:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT user_id, first_at FROM public.reposts
--       WHERE target_key = 'build:<a build>' AND undone_at IS NULL ORDER BY first_at DESC LIMIT 3;
--      SHOULD SHOW: an Index Scan on idx_reposts_thing.

CREATE TABLE IF NOT EXISTS public.reposts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_kind text NOT NULL,
  build_id    uuid REFERENCES public.builds(id) ON DELETE CASCADE,
  session_key text,
  node_id     uuid REFERENCES public.build_nodes(id) ON DELETE CASCADE,
  post_id     uuid REFERENCES public.openbuild_posts(id) ON DELETE CASCADE,
  target_key  text NOT NULL GENERATED ALWAYS AS (
    CASE target_kind
      WHEN 'build'   THEN 'build:' || build_id::text
      WHEN 'session' THEN 'session:' || build_id::text || ':' || session_key
      WHEN 'step'    THEN 'step:' || node_id::text
      WHEN 'post'    THEN 'post:' || post_id::text
    END
  ) STORED,
  created_at  timestamptz NOT NULL DEFAULT now(),
  first_at    timestamptz NOT NULL DEFAULT now(),
  undone_at   timestamptz
);

ALTER TABLE public.reposts DROP CONSTRAINT IF EXISTS reposts_one_per_thing;
ALTER TABLE public.reposts ADD CONSTRAINT reposts_one_per_thing UNIQUE (user_id, target_key);
ALTER TABLE public.reposts DROP CONSTRAINT IF EXISTS reposts_kind_check;
ALTER TABLE public.reposts ADD CONSTRAINT reposts_kind_check CHECK (target_kind IN ('build', 'session', 'step', 'post'));
ALTER TABLE public.reposts DROP CONSTRAINT IF EXISTS reposts_build_columns;
ALTER TABLE public.reposts ADD CONSTRAINT reposts_build_columns
  CHECK (target_kind <> 'build' OR (build_id IS NOT NULL AND session_key IS NULL AND node_id IS NULL AND post_id IS NULL));
ALTER TABLE public.reposts DROP CONSTRAINT IF EXISTS reposts_session_columns;
ALTER TABLE public.reposts ADD CONSTRAINT reposts_session_columns
  CHECK (target_kind <> 'session' OR (build_id IS NOT NULL AND btrim(session_key) <> '' AND session_key IS NOT NULL AND node_id IS NULL AND post_id IS NULL));
ALTER TABLE public.reposts DROP CONSTRAINT IF EXISTS reposts_step_columns;
ALTER TABLE public.reposts ADD CONSTRAINT reposts_step_columns
  CHECK (target_kind <> 'step' OR (build_id IS NOT NULL AND node_id IS NOT NULL AND session_key IS NULL AND post_id IS NULL));
ALTER TABLE public.reposts DROP CONSTRAINT IF EXISTS reposts_post_columns;
ALTER TABLE public.reposts ADD CONSTRAINT reposts_post_columns
  CHECK (target_kind <> 'post' OR (post_id IS NOT NULL AND build_id IS NULL AND session_key IS NULL AND node_id IS NULL));

CREATE INDEX IF NOT EXISTS idx_reposts_person ON public.reposts (user_id, first_at DESC) WHERE undone_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_reposts_thing  ON public.reposts (target_key, first_at DESC) WHERE undone_at IS NULL;
-- What each foreign key needs when a build, a step or a post is deleted.
CREATE INDEX IF NOT EXISTS idx_reposts_build ON public.reposts (build_id) WHERE build_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reposts_node  ON public.reposts (node_id)  WHERE node_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reposts_post  ON public.reposts (post_id)  WHERE post_id IS NOT NULL;

COMMENT ON TABLE public.reposts IS
  'RP-02: plain reposts, one row per person per thing. Written only by toggle_repost. A repost with words is an openbuild_posts row with is_repost.';

-- Whether the caller can read this person's profile, by the profile's own rule (UX-10): blocks and private profiles are answered there.
CREATE OR REPLACE FUNCTION public.viewer_reads_profile(_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.profiles p
     CROSS JOIN LATERAL public.profile_reader_view(p.username) v
     WHERE p.id = _user AND v.user_id = _user
  )
$$;
REVOKE ALL ON FUNCTION public.viewer_reads_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.viewer_reads_profile(uuid) TO anon, authenticated, service_role;

-- Whether a build has this session: named in its making, or by one of its steps (as src/lib/library/savedItems.ts reads one).
CREATE OR REPLACE FUNCTION public.build_has_session(_build uuid, _session text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _build AND (b.making -> 'sessions_meta') ? _session)
      OR EXISTS (SELECT 1 FROM public.build_nodes n
                  WHERE n.build_id = _build AND (n.payload ->> 'session' = _session OR n.source_ref ->> 'import_session_id' = _session))
$$;
REVOKE ALL ON FUNCTION public.build_has_session(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.build_has_session(uuid, text) TO service_role;

-- A step a site admin has hidden. Kept apart from the posts it was hidden in, so deleting one of those posts never shows it again.
CREATE TABLE IF NOT EXISTS public.site_hidden_steps (
  node_id   uuid PRIMARY KEY REFERENCES public.build_nodes(id) ON DELETE CASCADE,
  hidden_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  hidden_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_site_hidden_steps_by ON public.site_hidden_steps (hidden_by) WHERE hidden_by IS NOT NULL;
ALTER TABLE public.site_hidden_steps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_hidden_steps FROM anon, authenticated;
GRANT ALL ON public.site_hidden_steps TO service_role;
COMMENT ON TABLE public.site_hidden_steps IS
  'RP-02: steps a site admin has hidden (hide_work). No policy: only the database''s own functions read or write it.';

-- Why the caller can't repost this, in the words they are shown; NULL when they can. It reads past row security, so it says no more about a
-- draft than about something that isn't there, and no more about a block than that it can't be done.
CREATE OR REPLACE FUNCTION public.repost_target_problem(_kind text, _build uuid, _session text, _node uuid, _post uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid     uuid := (SELECT auth.uid());
  _creator uuid;
  _author  uuid;
  _post_at public.openbuild_posts%ROWTYPE;
BEGIN
  IF _kind = 'post' THEN
    IF _post IS NULL OR num_nonnulls(_build, _session, _node) > 0 THEN
      RETURN 'That can''t be reposted.';
    END IF;
    SELECT * INTO _post_at FROM public.openbuild_posts p WHERE p.id = _post;
    -- `deleted_at` is file 2's column: read through jsonb, so this function is right before and after it is there.
    IF NOT FOUND OR to_jsonb(_post_at) ->> 'deleted_at' IS NOT NULL OR _post_at.removed_at IS NOT NULL THEN
      RETURN 'That post is gone.';
    END IF;
    IF _post_at.hidden_by IS NOT NULL OR _post_at.site_hidden_by IS NOT NULL
       OR EXISTS (SELECT 1 FROM public.openbuild_posts r WHERE r.id = _post_at.root_id AND (r.hidden_by IS NOT NULL OR r.site_hidden_by IS NOT NULL)) THEN
      RETURN 'That post is hidden, so it can''t be reposted.';
    END IF;
    IF public.is_blocked_between(_uid, _post_at.author_id) THEN
      RETURN 'That can''t be reposted.';
    END IF;
    RETURN NULL;
  END IF;

  IF _kind NOT IN ('build', 'session', 'step') OR _kind IS NULL OR _build IS NULL OR _post IS NOT NULL
     OR (_kind = 'build' AND num_nonnulls(_session, _node) > 0)
     OR (_kind = 'session' AND (_node IS NOT NULL OR coalesce(btrim(_session), '') = ''))
     OR (_kind = 'step' AND (_node IS NULL OR _session IS NOT NULL)) THEN
    RETURN 'That can''t be reposted.';
  END IF;

  SELECT b.creator_id INTO _creator FROM public.builds b WHERE b.id = _build AND b.status <> 'draft' AND NOT b.is_hidden;
  IF NOT FOUND THEN
    RETURN 'That work is not posted, so it can''t be reposted.';
  END IF;
  IF _kind = 'step' AND NOT EXISTS (SELECT 1 FROM public.build_nodes n WHERE n.id = _node AND n.build_id = _build) THEN
    RETURN 'That step is not in that build.';
  END IF;
  IF _kind = 'step' AND EXISTS (SELECT 1 FROM public.site_hidden_steps h WHERE h.node_id = _node) THEN
    RETURN 'That step is hidden, so it can''t be reposted.';
  END IF;
  IF _kind = 'session' AND NOT public.build_has_session(_build, _session) THEN
    RETURN 'That session is not in that build.';
  END IF;

  _author := public.post_attachment_owner(_kind, _build, _node, _session);
  IF public.is_blocked_between(_uid, _creator) OR public.is_blocked_between(_uid, _author) THEN
    RETURN 'That can''t be reposted.';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.repost_target_problem(text, uuid, text, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.repost_target_problem(text, uuid, text, uuid, uuid) TO service_role;

-- The same question, for reading: whether the reader is shown this as a repost. What can't be reposted (a build taken back to a draft, a
-- hidden post, a step the site hid, a session no longer there, someone across a block) isn't shown as one, and comes back if that changes.
CREATE OR REPLACE FUNCTION public.repost_target_shown(_kind text, _build uuid, _session text, _node uuid, _post uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.repost_target_problem(_kind, _build, _session, _node, _post) IS NULL
$$;
REVOKE ALL ON FUNCTION public.repost_target_shown(text, uuid, text, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.repost_target_shown(text, uuid, text, uuid, uuid) TO anon, authenticated, service_role;

ALTER TABLE public.reposts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Reposts that stand follow their target and their person" ON public.reposts;
CREATE POLICY "Reposts that stand follow their target and their person" ON public.reposts
  FOR SELECT TO anon, authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (
      undone_at IS NULL
      AND public.repost_target_shown(target_kind, build_id, session_key, node_id, post_id)
      AND public.viewer_reads_profile(user_id)
    )
  );

-- MC-01: what every table a person writes carries. No permissive write policy exists, so these are the second lock.
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.reposts;
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.reposts AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));
DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.reposts;
CREATE POLICY "MC-01 connector tokens do not insert" ON public.reposts AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT (SELECT public.is_connector()));
DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.reposts;
CREATE POLICY "MC-01 connector tokens do not update" ON public.reposts AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()));
DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.reposts;
CREATE POLICY "MC-01 connector tokens do not delete" ON public.reposts AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT (SELECT public.is_connector()));

REVOKE ALL ON public.reposts FROM anon, authenticated;
GRANT SELECT ON public.reposts TO anon, authenticated;
GRANT ALL ON public.reposts TO service_role;

-- Repost it, or take it back. `_on` says which, so the same request sent twice does it once; without it the row is turned over. Answers
-- whether it stands now. Taking back is always allowed, whatever has happened to the thing since.
CREATE OR REPLACE FUNCTION public.toggle_repost(
  _kind text, _build uuid DEFAULT NULL, _session text DEFAULT NULL, _node uuid DEFAULT NULL, _post uuid DEFAULT NULL, _on boolean DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid     uuid := (SELECT auth.uid());
  _row     public.reposts%ROWTYPE;
  _want    boolean;
  _problem text;
BEGIN
  PERFORM public.refuse_connector();
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to repost.' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT * INTO _row FROM public.reposts r
   WHERE r.user_id = _uid AND r.target_kind = _kind
     AND r.build_id IS NOT DISTINCT FROM _build AND r.session_key IS NOT DISTINCT FROM _session
     AND r.node_id IS NOT DISTINCT FROM _node AND r.post_id IS NOT DISTINCT FROM _post
   FOR UPDATE;
  _want := coalesce(_on, NOT (FOUND AND _row.undone_at IS NULL));

  IF NOT _want THEN
    UPDATE public.reposts SET undone_at = now() WHERE id = _row.id AND undone_at IS NULL;
    RETURN false;
  END IF;
  IF _row.id IS NOT NULL AND _row.undone_at IS NULL THEN
    RETURN true;
  END IF;

  _problem := public.repost_target_problem(_kind, _build, _session, _node, _post);
  IF _problem IS NOT NULL THEN
    RAISE EXCEPTION '%', _problem;
  END IF;

  INSERT INTO public.reposts AS r (user_id, target_kind, build_id, session_key, node_id, post_id)
  VALUES (_uid, _kind, _build, _session, _node, _post)
  ON CONFLICT (user_id, target_key) DO UPDATE
     SET undone_at  = NULL,
         created_at = now(),
         first_at   = CASE WHEN r.undone_at IS NULL OR r.undone_at > now() - interval '1 day' THEN r.first_at ELSE now() END;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.toggle_repost(text, uuid, text, uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_repost(text, uuid, text, uuid, uuid, boolean) TO authenticated, service_role;
