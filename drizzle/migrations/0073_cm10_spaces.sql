-- CM-10: spaces that say who runs them and what they're for. WRITTEN, NOT APPLIED: Miles applies it.
--
-- WHAT IS HERE
--   1. space_members.role takes 'runner' beside 'member' and 'moderator'. A space keeps at least one runner (a trigger); its creator is
--      the first (the creator trigger now writes a runner), and every space that exists is backfilled: its creator runs it.
--   2. spaces gains purpose_examples (text[]), not_for (text) and space_info (jsonb: up to three lines, each with an optional link),
--      the Space information a space shows above its posts. Moderators' pinned posts stay as they are.
--   3. Who changes what. Runners update the space (purpose, examples, not for, rules, who can post) and appoint moderators; moderators
--      and runners write Space information through set_space_info; a runner hands over through hand_over_space, recorded in
--      space_handovers. viewer_moderates_post reads both roles, so every moderation check on posts lets a runner through.
--   4. Moving a post: move_post(post, to space, reason), by a moderator or runner of a space the post is in. The post keeps its address
--      (/openbuilds/topics/<id>); the space it left keeps a redirect, a post_moves row its page reads as "Moved to <space>".
--   5. Proposing a space: space_proposals (name, purpose, two example posts, the proposed runners, the closest spaces, the proposer),
--      status open | opened | declined with a reason. Its proposer and site admins read it. open_space_proposal makes the space with
--      the proposer and the named runners as its runners; decline_space_proposal says why. Instant creation goes: nobody inserts a
--      space directly, and no space becomes invite only (private spaces are out of scope, Decision 11). Spaces already invite only keep
--      it, so their members keep their way in.
--   6. Report this work: work_reports names the piece (post and position) and its snapshot (work_key), with a reason from five.
--      post_attachments.work_key is the piece and its copy as one value, the way sharedKey names a card (CM-07), so hide_work hides
--      every attachment that shows the same snapshot, and work_appearances lists where else it appears before a moderator hides it.
--      A hidden attachment is read only by its author, the moderators and runners of its post's spaces, and site admins; the author can
--      ask_work_review, which site admins read. Hiding never touches a build.
--   7. The starting spaces, with their purposes and examples, run by the account named by its id in section 7 (Decision 7: each space
--      has a named person running it). Left empty, or naming no profile, nothing is seeded (Decision 8: seed fewer if there aren't
--      people to run them).
--
-- Correct whether or not any of it already exists. Every function that writes for someone checks the caller first; SECURITY DEFINER
-- functions set search_path and are granted to authenticated only.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied:
--   1. Where a snapshot appears:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT post_id, position FROM public.post_attachments WHERE work_key = '<a key>' LIMIT 50;
--      SHOULD SHOW: an Index Scan on idx_post_attachments_work_key, no Seq Scan on post_attachments.
--   2. A space's redirects:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT post_id, to_space_id FROM public.post_moves WHERE from_space_id = '<a space>' ORDER BY moved_at DESC LIMIT 20;
--      SHOULD SHOW: an Index Scan on idx_post_moves_from, no Sort.

-- 1. Runners ------------------------------------------------------------------------------------------------------------------------

ALTER TABLE public.space_members DROP CONSTRAINT IF EXISTS space_members_role_check;
ALTER TABLE public.space_members
  ADD CONSTRAINT space_members_role_check CHECK (role IN ('member', 'moderator', 'runner'));

-- The creator becomes the space's first runner.
CREATE OR REPLACE FUNCTION public.spaces_add_creator_as_moderator()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.space_members (space_id, user_id, role, invited)
  VALUES (NEW.id, NEW.creator_id, 'runner', false)
  ON CONFLICT (space_id, user_id) DO UPDATE SET role = 'runner';
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.spaces_add_creator_as_moderator() FROM PUBLIC, anon, authenticated;

-- Backfill: a space with no runner is run by its creator.
INSERT INTO public.space_members (space_id, user_id, role, invited)
SELECT s.id, s.creator_id, 'runner', false
  FROM public.spaces s
 WHERE NOT EXISTS (SELECT 1 FROM public.space_members m WHERE m.space_id = s.id AND m.role = 'runner')
ON CONFLICT (space_id, user_id) DO UPDATE SET role = 'runner';

-- At least one runner per space: the last runner cannot leave or step down. A space's own deletion cascades past this (the space
-- row is gone by then).
CREATE OR REPLACE FUNCTION public.space_members_keep_a_runner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.role <> 'runner' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.role = 'runner' THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.spaces s WHERE s.id = OLD.space_id) THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.space_members m
     WHERE m.space_id = OLD.space_id AND m.role = 'runner' AND m.user_id <> OLD.user_id
  ) THEN
    RAISE EXCEPTION 'A space keeps at least one runner. Hand it over first.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION public.space_members_keep_a_runner() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_space_members_keep_a_runner ON public.space_members;
CREATE TRIGGER trg_space_members_keep_a_runner
BEFORE UPDATE OF role OR DELETE ON public.space_members
FOR EACH ROW EXECUTE FUNCTION public.space_members_keep_a_runner();

-- Helpers that answer only about the caller.
CREATE OR REPLACE FUNCTION public.viewer_runs_space(_space uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.space_members m WHERE m.space_id = _space AND m.user_id = (select auth.uid()) AND m.role = 'runner');
$$;

CREATE OR REPLACE FUNCTION public.viewer_moderates_space(_space uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.space_members m WHERE m.space_id = _space AND m.user_id = (select auth.uid()) AND m.role IN ('moderator', 'runner'));
$$;

-- Runners can do everything moderators can: every check on posts reads this.
CREATE OR REPLACE FUNCTION public.viewer_moderates_post(_root uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.post_spaces ps
      JOIN public.space_members m ON m.space_id = ps.space_id
     WHERE ps.post_id = _root
       AND m.user_id = (select auth.uid())
       AND m.role IN ('moderator', 'runner')
  );
$$;

REVOKE ALL ON FUNCTION public.viewer_runs_space(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.viewer_moderates_space(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.viewer_runs_space(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.viewer_moderates_space(uuid) TO anon, authenticated, service_role;

-- 2. What a space is for ------------------------------------------------------------------------------------------------------------

ALTER TABLE public.spaces ADD COLUMN IF NOT EXISTS purpose_examples text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.spaces ADD COLUMN IF NOT EXISTS not_for text NOT NULL DEFAULT '';
ALTER TABLE public.spaces ADD COLUMN IF NOT EXISTS space_info jsonb NOT NULL DEFAULT '[]'::jsonb;

-- space_info: an array of at most three {"text": "...", "href": "..." | null}, each line at most 200 characters, each link a site path
-- or an https address.
CREATE OR REPLACE FUNCTION public.space_info_ok(info jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT jsonb_typeof(info) = 'array'
     AND jsonb_array_length(info) <= 3
     AND NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(info) line
        WHERE jsonb_typeof(line) <> 'object'
           OR jsonb_typeof(line -> 'text') <> 'string'
           OR char_length(btrim(line ->> 'text')) NOT BETWEEN 1 AND 200
           OR (line ? 'href' AND jsonb_typeof(line -> 'href') NOT IN ('string', 'null'))
           OR (jsonb_typeof(line -> 'href') = 'string' AND (line ->> 'href') !~ '^(/[^/]|https://)' )
     );
$$;

ALTER TABLE public.spaces DROP CONSTRAINT IF EXISTS spaces_space_info_check;
ALTER TABLE public.spaces ADD CONSTRAINT spaces_space_info_check CHECK (public.space_info_ok(space_info));
ALTER TABLE public.spaces DROP CONSTRAINT IF EXISTS spaces_not_for_length;
ALTER TABLE public.spaces ADD CONSTRAINT spaces_not_for_length CHECK (char_length(not_for) <= 280);
ALTER TABLE public.spaces DROP CONSTRAINT IF EXISTS spaces_purpose_examples_check;
-- A CHECK can't hold a subquery, so each list is read by an immutable function, as space_info is.
CREATE OR REPLACE FUNCTION public.purpose_examples_ok(examples text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT cardinality(examples) <= 8
     AND NOT EXISTS (SELECT 1 FROM unnest(examples) e WHERE e IS NULL OR char_length(e) NOT BETWEEN 1 AND 40);
$$;

ALTER TABLE public.spaces ADD CONSTRAINT spaces_purpose_examples_check CHECK (public.purpose_examples_ok(purpose_examples));

-- 3. Who changes what ---------------------------------------------------------------------------------------------------------------

-- Runners update the space; nobody changes its creator. Moderators write Space information through set_space_info.
DROP POLICY IF EXISTS "Creators update their spaces" ON public.spaces;
DROP POLICY IF EXISTS "Runners update their spaces" ON public.spaces;
CREATE POLICY "Runners update their spaces"
  ON public.spaces FOR UPDATE
  TO authenticated
  USING (public.viewer_runs_space(id))
  WITH CHECK (public.viewer_runs_space(id));

CREATE OR REPLACE FUNCTION public.spaces_guard_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.creator_id IS DISTINCT FROM OLD.creator_id OR NEW.slug IS DISTINCT FROM OLD.slug OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'A space''s creator, address and date do not change.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- Private spaces are out of scope: a space can stop being invite only, never become it.
  IF NEW.who_can_post = 'invite' AND OLD.who_can_post IS DISTINCT FROM 'invite' THEN
    RAISE EXCEPTION 'Spaces can''t be made invite only.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_spaces_guard_update ON public.spaces;
CREATE TRIGGER trg_spaces_guard_update
BEFORE UPDATE ON public.spaces
FOR EACH ROW EXECUTE FUNCTION public.spaces_guard_update();

-- Instant creation goes (Decision 7): a space is proposed, and open_space_proposal makes it. With no INSERT policy, nobody inserts a
-- space directly.
DROP POLICY IF EXISTS "Readers create spaces as themselves" ON public.spaces;

CREATE OR REPLACE FUNCTION public.set_space_info(_space uuid, _info jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.viewer_moderates_space(_space) THEN
    RAISE EXCEPTION 'Only the people who moderate or run a space change its information.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.spaces SET space_info = COALESCE(_info, '[]'::jsonb) WHERE id = _space;
END;
$$;

-- Roles change only through these. Runners appoint and remove moderators.
DROP POLICY IF EXISTS "Creators change roles" ON public.space_members;

CREATE OR REPLACE FUNCTION public.set_space_moderator(_space uuid, _user uuid, _on boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.viewer_runs_space(_space) THEN
    RAISE EXCEPTION 'Only the people who run a space appoint its moderators.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _on THEN
    INSERT INTO public.space_members (space_id, user_id, role, invited)
    VALUES (_space, _user, 'moderator', true)
    ON CONFLICT (space_id, user_id) DO UPDATE SET role = 'moderator' WHERE public.space_members.role = 'member';
  ELSE
    UPDATE public.space_members SET role = 'member' WHERE space_id = _space AND user_id = _user AND role = 'moderator';
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.space_handovers (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id    uuid        NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
  from_user   uuid        NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  to_user     uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  handed_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_space_handovers_space ON public.space_handovers (space_id, handed_at DESC);
CREATE INDEX IF NOT EXISTS idx_space_handovers_to ON public.space_handovers (to_user);
CREATE INDEX IF NOT EXISTS idx_space_handovers_from ON public.space_handovers (from_user);

REVOKE ALL ON public.space_handovers FROM anon, authenticated, service_role;
GRANT SELECT ON public.space_handovers TO anon, authenticated;
GRANT ALL ON public.space_handovers TO service_role;
ALTER TABLE public.space_handovers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone reads handovers" ON public.space_handovers;
CREATE POLICY "Anyone reads handovers" ON public.space_handovers FOR SELECT TO anon, authenticated USING (true);

-- A runner hands the space to another member: they become a runner, the runner who handed over stays on as a moderator, and the
-- handover is recorded. Both happen in one call, so the space is never without a runner.
CREATE OR REPLACE FUNCTION public.hand_over_space(_space uuid, _to uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _me uuid := (select auth.uid());
BEGIN
  IF NOT public.viewer_runs_space(_space) THEN
    RAISE EXCEPTION 'Only a runner hands a space over.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _to IS NULL OR _to = _me THEN
    RAISE EXCEPTION 'Hand it to someone else.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.space_members m WHERE m.space_id = _space AND m.user_id = _to) THEN
    RAISE EXCEPTION 'They need to be a member first.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  UPDATE public.space_members SET role = 'runner' WHERE space_id = _space AND user_id = _to;
  UPDATE public.space_members SET role = 'moderator' WHERE space_id = _space AND user_id = _me;
  INSERT INTO public.space_handovers (space_id, from_user, to_user) VALUES (_space, _me, _to);
END;
$$;

-- Site admins: the spaces nobody runs, and putting a runner on one (recorded as a handover with no one handing over).
CREATE OR REPLACE FUNCTION public.admin_set_runner(_space uuid, _to uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin((select auth.uid())) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  INSERT INTO public.space_members (space_id, user_id, role, invited)
  VALUES (_space, _to, 'runner', true)
  ON CONFLICT (space_id, user_id) DO UPDATE SET role = 'runner';
  INSERT INTO public.space_handovers (space_id, from_user, to_user) VALUES (_space, NULL, _to);
END;
$$;

-- A space with no runner can only come from a runner's account being deleted (the cascade). Admins see them here.
CREATE OR REPLACE FUNCTION public.admin_spaces_without_runner()
RETURNS TABLE (id uuid, slug text, name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin((select auth.uid())) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT s.id, s.slug, s.name FROM public.spaces s
     WHERE NOT EXISTS (SELECT 1 FROM public.space_members m WHERE m.space_id = s.id AND m.role = 'runner')
     ORDER BY s.name
     LIMIT 100;
END;
$$;

-- Moderators invite, as before; runners too.
DROP POLICY IF EXISTS "Moderators invite" ON public.space_members;
CREATE POLICY "Moderators invite"
  ON public.space_members FOR INSERT
  TO authenticated
  WITH CHECK (role = 'member' AND invited = true AND public.viewer_moderates_space(space_id));

-- 4. Moving a post ------------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.post_moves (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id        uuid        NOT NULL REFERENCES public.openbuild_posts(id) ON DELETE CASCADE,
  from_space_id  uuid        NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
  to_space_id    uuid        NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
  moved_by       uuid        NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason         text        NOT NULL,
  moved_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT post_moves_reason_length CHECK (char_length(btrim(reason)) BETWEEN 1 AND 280),
  CONSTRAINT post_moves_two_spaces CHECK (from_space_id <> to_space_id)
);

CREATE INDEX IF NOT EXISTS idx_post_moves_from ON public.post_moves (from_space_id, moved_at DESC);
CREATE INDEX IF NOT EXISTS idx_post_moves_post ON public.post_moves (post_id);
CREATE INDEX IF NOT EXISTS idx_post_moves_to ON public.post_moves (to_space_id);
CREATE INDEX IF NOT EXISTS idx_post_moves_by ON public.post_moves (moved_by);

REVOKE ALL ON public.post_moves FROM anon, authenticated, service_role;
GRANT SELECT ON public.post_moves TO anon, authenticated;
GRANT ALL ON public.post_moves TO service_role;
ALTER TABLE public.post_moves ENABLE ROW LEVEL SECURITY;
-- A redirect is read where its post is.
DROP POLICY IF EXISTS "Moves follow their post" ON public.post_moves;
CREATE POLICY "Moves follow their post" ON public.post_moves FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = post_moves.post_id));

CREATE OR REPLACE FUNCTION public.move_post(_post uuid, _to uuid, _reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _from uuid;
  _created timestamptz;
BEGIN
  IF _reason IS NULL OR btrim(_reason) = '' THEN
    RAISE EXCEPTION 'Say why it is moving.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  SELECT ps.space_id INTO _from
    FROM public.post_spaces ps
    JOIN public.space_members m ON m.space_id = ps.space_id
   WHERE ps.post_id = _post AND m.user_id = (select auth.uid()) AND m.role IN ('moderator', 'runner')
   LIMIT 1;
  IF _from IS NULL THEN
    RAISE EXCEPTION 'Only a moderator of the post''s space moves it.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _to = _from OR NOT EXISTS (SELECT 1 FROM public.spaces s WHERE s.id = _to) THEN
    RAISE EXCEPTION 'Choose another space.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  SELECT p.created_at INTO _created FROM public.openbuild_posts p WHERE p.id = _post AND p.parent_id IS NULL;
  IF _created IS NULL THEN
    RAISE EXCEPTION 'Only a post moves; its replies go with it.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  DELETE FROM public.post_spaces WHERE post_id = _post AND space_id = _from;
  INSERT INTO public.post_spaces (post_id, space_id, created_at) VALUES (_post, _to, _created) ON CONFLICT (post_id, space_id) DO NOTHING;
  INSERT INTO public.post_moves (post_id, from_space_id, to_space_id, moved_by, reason) VALUES (_post, _from, _to, (select auth.uid()), btrim(_reason));
END;
$$;

-- 5. Proposing a space --------------------------------------------------------------------------------------------------------------

-- Two example posts, each 1 to 200 characters once trimmed. A function, because a CHECK can't hold a subquery.
CREATE OR REPLACE FUNCTION public.proposal_examples_ok(examples text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT cardinality(examples) = 2
     AND NOT EXISTS (SELECT 1 FROM unnest(examples) e WHERE e IS NULL OR char_length(btrim(e)) NOT BETWEEN 1 AND 200);
$$;

CREATE TABLE IF NOT EXISTS public.space_proposals (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  proposer_id      uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name             text        NOT NULL,
  purpose          text        NOT NULL,
  example_posts    text[]      NOT NULL,
  runner_ids       uuid[]      NOT NULL DEFAULT '{}',
  closest_space_ids uuid[]     NOT NULL DEFAULT '{}',
  status           text        NOT NULL DEFAULT 'open',
  decline_reason   text        NULL,
  space_id         uuid        NULL REFERENCES public.spaces(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  decided_at       timestamptz NULL,
  CONSTRAINT space_proposals_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  CONSTRAINT space_proposals_purpose_length CHECK (char_length(btrim(purpose)) BETWEEN 1 AND 280),
  CONSTRAINT space_proposals_two_examples CHECK (public.proposal_examples_ok(example_posts)),
  CONSTRAINT space_proposals_runners CHECK (cardinality(runner_ids) <= 5),
  CONSTRAINT space_proposals_closest CHECK (cardinality(closest_space_ids) <= 5),
  CONSTRAINT space_proposals_status_check CHECK (status IN ('open', 'opened', 'declined')),
  CONSTRAINT space_proposals_declined_reason CHECK (status <> 'declined' OR char_length(btrim(coalesce(decline_reason, ''))) BETWEEN 1 AND 500)
);

CREATE INDEX IF NOT EXISTS idx_space_proposals_proposer ON public.space_proposals (proposer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_space_proposals_open ON public.space_proposals (created_at) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_space_proposals_space ON public.space_proposals (space_id);

REVOKE ALL ON public.space_proposals FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.space_proposals TO authenticated;
GRANT ALL ON public.space_proposals TO service_role;
ALTER TABLE public.space_proposals ENABLE ROW LEVEL SECURITY;

-- Until it is reviewed a proposal is visible only to its proposer, and to site admins who review it.
DROP POLICY IF EXISTS "Proposers and admins read proposals" ON public.space_proposals;
CREATE POLICY "Proposers and admins read proposals" ON public.space_proposals FOR SELECT TO authenticated
  USING (proposer_id = (select auth.uid()) OR public.is_admin((select auth.uid())));

DROP POLICY IF EXISTS "Readers propose as themselves" ON public.space_proposals;
CREATE POLICY "Readers propose as themselves" ON public.space_proposals FOR INSERT TO authenticated
  WITH CHECK (proposer_id = (select auth.uid()) AND status = 'open' AND space_id IS NULL AND decline_reason IS NULL AND decided_at IS NULL);

-- Opened: the space is made with the proposer as its creator; the proposer and the named runners run it.
CREATE OR REPLACE FUNCTION public.open_space_proposal(_proposal uuid, _slug text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _p public.space_proposals%ROWTYPE;
  _space uuid;
  _runner uuid;
BEGIN
  IF NOT public.is_admin((select auth.uid())) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO _p FROM public.space_proposals WHERE id = _proposal FOR UPDATE;
  IF NOT FOUND OR _p.status <> 'open' THEN
    RAISE EXCEPTION 'That proposal is not open.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  INSERT INTO public.spaces (slug, name, description, creator_id, who_can_post)
  VALUES (_slug, btrim(_p.name), btrim(_p.purpose), _p.proposer_id, 'anyone')
  RETURNING id INTO _space;
  FOREACH _runner IN ARRAY _p.runner_ids LOOP
    INSERT INTO public.space_members (space_id, user_id, role, invited)
    VALUES (_space, _runner, 'runner', true)
    ON CONFLICT (space_id, user_id) DO UPDATE SET role = 'runner';
  END LOOP;
  UPDATE public.space_proposals SET status = 'opened', space_id = _space, decided_at = now() WHERE id = _proposal;
  RETURN _space;
END;
$$;

CREATE OR REPLACE FUNCTION public.decline_space_proposal(_proposal uuid, _reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin((select auth.uid())) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.space_proposals SET status = 'declined', decline_reason = btrim(_reason), decided_at = now()
   WHERE id = _proposal AND status = 'open';
END;
$$;

-- 6. Report this work ---------------------------------------------------------------------------------------------------------------

-- The piece and its copy as one value: its kind and ids, and its snapshot's words when it is a copy. md5 and || are immutable.
ALTER TABLE public.post_attachments
  ADD COLUMN IF NOT EXISTS work_key text GENERATED ALWAYS AS (
    md5(kind || ':' || coalesce(build_id::text, '') || ':' || coalesce(node_id::text, '') || ':' || coalesce(part_key, '') || ':' ||
        coalesce(session_key, '') || ':' || coalesce(media_path, '') || '|' || coalesce(snapshot::text, ''))
  ) STORED;
ALTER TABLE public.post_attachments ADD COLUMN IF NOT EXISTS hidden_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.post_attachments ADD COLUMN IF NOT EXISTS hidden_reason text NULL;
ALTER TABLE public.post_attachments ADD COLUMN IF NOT EXISTS hidden_at timestamptz NULL;
ALTER TABLE public.post_attachments ADD COLUMN IF NOT EXISTS review_asked_at timestamptz NULL;
ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_hidden_reason;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_hidden_reason CHECK (hidden_by IS NULL OR char_length(btrim(coalesce(hidden_reason, ''))) BETWEEN 1 AND 500);

CREATE INDEX IF NOT EXISTS idx_post_attachments_work_key ON public.post_attachments (work_key);
CREATE INDEX IF NOT EXISTS idx_post_attachments_hidden_by ON public.post_attachments (hidden_by) WHERE hidden_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_post_attachments_review ON public.post_attachments (review_asked_at) WHERE review_asked_at IS NOT NULL AND hidden_by IS NOT NULL;

-- Whether the caller may see a hidden attachment of this post: its author, a moderator or runner of its root's spaces, a site admin.
CREATE OR REPLACE FUNCTION public.viewer_sees_hidden_work(_post uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.openbuild_posts p
     WHERE p.id = _post
       AND (p.author_id = (select auth.uid()) OR public.viewer_moderates_post(p.root_id) OR public.is_admin((select auth.uid())))
  );
$$;

REVOKE ALL ON FUNCTION public.viewer_sees_hidden_work(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.viewer_sees_hidden_work(uuid) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Attachments follow their post" ON public.post_attachments;
CREATE POLICY "Attachments follow their post"
  ON public.post_attachments FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = post_attachments.post_id)
    AND (hidden_by IS NULL OR public.viewer_sees_hidden_work(post_id))
  );

CREATE TABLE IF NOT EXISTS public.work_reports (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id      uuid        NOT NULL,
  position     smallint    NOT NULL,
  work_key     text        NOT NULL,
  kind         text        NOT NULL,
  reporter_id  uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason       text        NOT NULL,
  note         text        NULL,
  status       text        NOT NULL DEFAULT 'open',
  created_at   timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (post_id, position) REFERENCES public.post_attachments(post_id, position) ON DELETE CASCADE,
  UNIQUE (post_id, position, reporter_id),
  CONSTRAINT work_reports_reason_check CHECK (reason IN ('private_data', 'key', 'ownership', 'abuse', 'dangerous')),
  CONSTRAINT work_reports_kind_check CHECK (kind IN ('build', 'part', 'session', 'step', 'media')),
  CONSTRAINT work_reports_note_length CHECK (note IS NULL OR char_length(note) <= 500),
  CONSTRAINT work_reports_status_check CHECK (status IN ('open', 'hidden', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS idx_work_reports_open ON public.work_reports (created_at DESC) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_work_reports_key ON public.work_reports (work_key);
CREATE INDEX IF NOT EXISTS idx_work_reports_reporter ON public.work_reports (reporter_id);

REVOKE ALL ON public.work_reports FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.work_reports TO authenticated;
GRANT ALL ON public.work_reports TO service_role;
ALTER TABLE public.work_reports ENABLE ROW LEVEL SECURITY;

-- The reporter reads their own; the moderators and runners of the post's spaces, and site admins, read every one.
DROP POLICY IF EXISTS "Reporters, moderators and admins read work reports" ON public.work_reports;
CREATE POLICY "Reporters, moderators and admins read work reports" ON public.work_reports FOR SELECT TO authenticated
  USING (
    reporter_id = (select auth.uid())
    OR public.is_admin((select auth.uid()))
    OR EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = work_reports.post_id AND public.viewer_moderates_post(p.root_id))
  );

-- The work_key is copied from the attachment, so a report always names the snapshot it saw.
DROP POLICY IF EXISTS "Readers report as themselves" ON public.work_reports;
CREATE POLICY "Readers report as themselves" ON public.work_reports FOR INSERT TO authenticated
  WITH CHECK (
    reporter_id = (select auth.uid()) AND status = 'open'
    AND EXISTS (SELECT 1 FROM public.post_attachments a WHERE a.post_id = work_reports.post_id AND a.position = work_reports.position AND a.work_key = work_reports.work_key AND a.kind = work_reports.kind)
  );

-- Where else the same snapshot appears: every post or reply that carries it, for a moderator of this post or an admin.
CREATE OR REPLACE FUNCTION public.work_appearances(_post uuid, _position smallint)
RETURNS TABLE (post_id uuid, root_id uuid, "position" smallint, hidden boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _key text;
  _root uuid;
BEGIN
  SELECT a.work_key, p.root_id INTO _key, _root
    FROM public.post_attachments a JOIN public.openbuild_posts p ON p.id = a.post_id
   WHERE a.post_id = _post AND a.position = _position;
  IF _key IS NULL THEN
    RETURN;
  END IF;
  IF NOT (public.viewer_moderates_post(_root) OR public.is_admin((select auth.uid()))) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT a.post_id, p.root_id, a.position, a.hidden_by IS NOT NULL
      FROM public.post_attachments a JOIN public.openbuild_posts p ON p.id = a.post_id
     WHERE a.work_key = _key
     ORDER BY p.created_at
     LIMIT 50;
END;
$$;

-- Hiding a piece hides every attachment that shows the same snapshot, and closes its open reports. It never touches a build.
CREATE OR REPLACE FUNCTION public.hide_work(_post uuid, _position smallint, _reason text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _key text;
  _root uuid;
  _n integer;
BEGIN
  IF _reason IS NULL OR btrim(_reason) = '' THEN
    RAISE EXCEPTION 'Say why it is hidden.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  SELECT a.work_key, p.root_id INTO _key, _root
    FROM public.post_attachments a JOIN public.openbuild_posts p ON p.id = a.post_id
   WHERE a.post_id = _post AND a.position = _position;
  IF _key IS NULL THEN
    RAISE EXCEPTION 'That piece is not there.' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF NOT (public.viewer_moderates_post(_root) OR public.is_admin((select auth.uid()))) THEN
    RAISE EXCEPTION 'Only a moderator hides work.' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.post_attachments
     SET hidden_by = (select auth.uid()), hidden_reason = btrim(_reason), hidden_at = now(), review_asked_at = NULL
   WHERE work_key = _key AND hidden_by IS NULL;
  GET DIAGNOSTICS _n = ROW_COUNT;
  UPDATE public.work_reports SET status = 'hidden' WHERE work_key = _key AND status = 'open';
  RETURN _n;
END;
$$;

CREATE OR REPLACE FUNCTION public.unhide_work(_post uuid, _position smallint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _key text;
  _root uuid;
BEGIN
  SELECT a.work_key, p.root_id INTO _key, _root
    FROM public.post_attachments a JOIN public.openbuild_posts p ON p.id = a.post_id
   WHERE a.post_id = _post AND a.position = _position;
  IF _key IS NULL OR NOT (public.viewer_moderates_post(_root) OR public.is_admin((select auth.uid()))) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.post_attachments SET hidden_by = NULL, hidden_reason = NULL, hidden_at = NULL, review_asked_at = NULL WHERE work_key = _key;
END;
$$;

-- The author of a hidden piece asks for a review; site admins read the asks (idx_post_attachments_review) and handle the appeal.
CREATE OR REPLACE FUNCTION public.ask_work_review(_post uuid, _position smallint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.post_attachments a SET review_asked_at = now()
    FROM public.openbuild_posts p
   WHERE a.post_id = _post AND a.position = _position AND p.id = a.post_id
     AND p.author_id = (select auth.uid()) AND a.hidden_by IS NOT NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only the person who shared a hidden piece asks for a review.' USING ERRCODE = 'insufficient_privilege';
  END IF;
END;
$$;

-- Grants for the functions people call. Trigger functions are revoked above.
DO $$
DECLARE
  _sig text;
BEGIN
  FOREACH _sig IN ARRAY ARRAY[
    'set_space_info(uuid, jsonb)', 'set_space_moderator(uuid, uuid, boolean)', 'hand_over_space(uuid, uuid)',
    'admin_set_runner(uuid, uuid)', 'admin_spaces_without_runner()', 'move_post(uuid, uuid, text)',
    'open_space_proposal(uuid, text)', 'decline_space_proposal(uuid, text)', 'work_appearances(uuid, smallint)',
    'hide_work(uuid, smallint, text)', 'unhide_work(uuid, smallint)', 'ask_work_review(uuid, smallint)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', _sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', _sig);
  END LOOP;
END;
$$;

-- 7. The starting spaces ------------------------------------------------------------------------------------------------------------
-- Decision 7: each space has a named person running it. MILES: before applying, put your profile id (public.profiles.id, the same as
-- your auth.users id) between the quotes below. Left empty, or naming no profile, nothing is seeded and the rest of the migration still
-- applies (Decision 8: seed fewer if there aren't people to run them). To seed fewer, delete their rows from the VALUES list. Whoever
-- runs them can hand each one over later (hand_over_space), or a site admin can set its runner (admin_set_runner). A space already at
-- the address keeps its name; its purpose and examples are filled where they are empty.

DO $$
DECLARE
  _runner_id constant text := 'a1d32f43-b788-4505-9251-17d94037cfb0';  -- your profile id
  _runner uuid;
BEGIN
  IF btrim(_runner_id) = '' THEN
    RAISE NOTICE 'CM-10: no runner id given, so no starting space is seeded.';
    RETURN;
  END IF;
  IF btrim(_runner_id) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE NOTICE 'CM-10: % is not a profile id, so no starting space is seeded.', _runner_id;
    RETURN;
  END IF;
  SELECT p.id INTO _runner FROM public.profiles p WHERE p.id = btrim(_runner_id)::uuid;
  IF _runner IS NULL THEN
    RAISE NOTICE 'CM-10: no profile has the id %, so no starting space is seeded.', _runner_id;
    RETURN;
  END IF;
  INSERT INTO public.spaces (slug, name, description, purpose_examples, creator_id, who_can_post)
  VALUES
    ('agents-and-automation', 'Agents and automation', 'Connect models, tools, data and workflows.', ARRAY['RAG', 'MCP', 'n8n', 'Make', 'multi-agent setups', 'rate limits'], _runner, 'anyone'),
    ('apps-and-coding', 'Apps and coding', 'Build, debug and improve apps with AI.', ARRAY['Deploys', 'sign-in', 'databases', 'UI prompts', 'coding agents'], _runner, 'anyone'),
    ('creative-and-everyday-work', 'Creative and everyday work', 'Useful workflows that aren''t apps.', ARRAY['Images', 'video', 'audio', 'teaching', 'research', 'writing'], _runner, 'anyone'),
    ('models-and-machine-learning', 'Models and machine learning', 'Run, adapt and test models.', ARRAY['Local inference', 'quantisation', 'LoRAs', 'datasets', 'evaluations'], _runner, 'anyone')
  ON CONFLICT (slug) DO UPDATE
    SET description = CASE WHEN public.spaces.description = '' THEN EXCLUDED.description ELSE public.spaces.description END,
        purpose_examples = CASE WHEN cardinality(public.spaces.purpose_examples) = 0 THEN EXCLUDED.purpose_examples ELSE public.spaces.purpose_examples END;
END;
$$;

COMMENT ON COLUMN public.spaces.space_info IS 'CM-10. Space information: up to three lines, each {"text", "href"}, shown above the posts. Moderators and runners write it (set_space_info).';
COMMENT ON TABLE public.space_proposals IS 'CM-10. A proposed space, visible to its proposer and site admins until reviewed. Opened: its proposer and named runners run it.';
COMMENT ON TABLE public.space_handovers IS 'CM-10. Every time a space changed hands: who handed over (null when a site admin set the runner), to whom, when.';
COMMENT ON TABLE public.post_moves IS 'CM-10. A post a moderator moved, with why. The space it left shows the redirect.';
COMMENT ON TABLE public.work_reports IS 'CM-10. Report this work: a piece in a post, its snapshot (work_key) and a reason from five. Read by its reporter, the space''s moderators and site admins.';
