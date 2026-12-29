-- =============================================================================
-- RE-16 — a suggested edit of a step, prepared by a connected tool and sent by a person
-- =============================================================================
-- NOT APPLIED. Written for Miles; never applied from a session. Safe to run twice. Additive: the only constraints and
-- triggers dropped are this file's own and two checks of post_proposals (its kind and its target), to be made again wider.
-- Apply after 20270120120000_re12_makings.sql. It holds no BEGIN or COMMIT: the migration tool manages the transaction.
--
-- A connected tool prepares one suggestion for one step. The person reads it on /drafts/prepared/:id and sends it. What is
-- sent is the comment Suggest an edit already makes: work_kind suggestion, its snapshot, open until the builder uses it.
--
--   1. post_proposals takes a third kind, suggestion: a build, a step of it, the snapshot the comment will carry, and the
--      reason (body, up to 400 characters). One open for each person and step. It never holds a post.
--   2. builds.suggestions_from: anyone, following or paused. The builder's own, in Build details.
--   3. The rule on the comment (check_suggestion): a paused build takes no suggestion, nor one from someone its builder
--      doesn't follow when it says so, and the same edit of a step isn't there twice. It holds for the site's own box too.
--   4. public.prepare_suggestion: what openbuilds_prepare_suggestion calls, with Prepare posts and replies on. The step as it
--      was is read here, from the build or from the person's own making, never taken from the caller.
--   5. public.suggestions_on: what a step has already been suggested, so it can be shown before another is sent.
--   6. public.send_suggestion: the browser's Send suggestion, one transaction, under the person's own rights.
--
-- A connector token cannot send one: build_comments refuses its insert (MC-01), and send_suggestion, claim_post_proposal
-- and finish_suggestion call refuse_connector() first.
--
-- Errors raise with a five-letter code and numbers in DETAIL, never content:
--   BGBLK revoked · BGAUT not signed in · BGSWT the switch is off · BGARG malformed · BGNOF no such step on a posted build, or
--   no such making · BGOWN their own build · BGSAM the step says that already · BGDUP that edit was suggested already
--   BGPAU paused, or only from people the builder follows ({ "from": … }) · BGDAY ten today · BGOPN five open
--   BGREV, BGGON as claim_post_proposal
--
-- Until this is applied the tool answers with the words to paste into Suggest an edit, and Build details has no Suggestions row.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. The kind
-- ---------------------------------------------------------------------------
ALTER TABLE public.post_proposals
  ADD COLUMN IF NOT EXISTS build_id          UUID  NULL REFERENCES public.builds(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS node_id           UUID  NULL REFERENCES public.build_nodes(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS snapshot          JSONB NULL,
  ADD COLUMN IF NOT EXISTS posted_comment_id UUID  NULL REFERENCES public.build_comments(id) ON DELETE SET NULL;

ALTER TABLE public.post_proposals DROP CONSTRAINT IF EXISTS post_proposals_kind_check;
ALTER TABLE public.post_proposals ADD CONSTRAINT post_proposals_kind_check CHECK (kind IN ('help_post', 'reply', 'suggestion'));
ALTER TABLE public.post_proposals DROP CONSTRAINT IF EXISTS post_proposals_target;
ALTER TABLE public.post_proposals ADD CONSTRAINT post_proposals_target CHECK (
  (kind = 'help_post' AND space_id IS NOT NULL AND thread_id IS NULL AND reply_to_id IS NULL AND title IS NOT NULL)
  OR (kind = 'reply' AND thread_id IS NOT NULL AND space_id IS NULL AND title IS NULL)
  OR (kind = 'suggestion' AND space_id IS NULL AND thread_id IS NULL AND reply_to_id IS NULL AND title IS NULL));
ALTER TABLE public.post_proposals DROP CONSTRAINT IF EXISTS post_proposals_suggestion;
ALTER TABLE public.post_proposals ADD CONSTRAINT post_proposals_suggestion CHECK (
  CASE WHEN kind = 'suggestion'
    -- posted_post_id: post_from_proposal can never make a post of one.
    THEN num_nonnulls(build_id, node_id, snapshot) = 3 AND char_length(body) <= 400 AND posted_post_id IS NULL
         AND jsonb_typeof(snapshot) = 'object' AND pg_column_size(snapshot) <= 262144
         AND piece_refs = '[]'::jsonb AND cardinality(attachment_ids) = 0
    ELSE num_nonnulls(build_id, node_id, snapshot, posted_comment_id) = 0
  END);

COMMENT ON COLUMN public.post_proposals.node_id IS 'RE-16. A suggestion: the step it is for.';
COMMENT ON COLUMN public.post_proposals.snapshot IS
  'RE-16. A suggestion: what the comment will carry (build_comments.snapshot). The step with the edit, and `was`, the step it was made from. Written by prepare_suggestion from the build, never by the caller.';
COMMENT ON COLUMN public.post_proposals.posted_comment_id IS 'RE-16. A suggestion that was sent: the comment it became. NULL again if that was deleted.';

CREATE UNIQUE INDEX IF NOT EXISTS post_proposals_open_suggestion
  ON public.post_proposals (user_id, node_id) WHERE kind = 'suggestion' AND status = 'needs_review';
CREATE INDEX IF NOT EXISTS idx_post_proposals_build ON public.post_proposals (build_id) WHERE build_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_post_proposals_node ON public.post_proposals (node_id) WHERE node_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_post_proposals_comment ON public.post_proposals (posted_comment_id) WHERE posted_comment_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. The builder's setting
-- ---------------------------------------------------------------------------
ALTER TABLE public.builds ADD COLUMN IF NOT EXISTS suggestions_from TEXT NOT NULL DEFAULT 'anyone';
ALTER TABLE public.builds DROP CONSTRAINT IF EXISTS builds_suggestions_from_check;
ALTER TABLE public.builds ADD CONSTRAINT builds_suggestions_from_check CHECK (suggestions_from IN ('anyone', 'following', 'paused'));
COMMENT ON COLUMN public.builds.suggestions_from IS
  'RE-16. Who may suggest an edit of a step: anyone, people the builder follows (following), or nobody (paused). Held by check_suggestion.';

-- ---------------------------------------------------------------------------
-- 3. The rule on the comment
-- ---------------------------------------------------------------------------
-- What an edit says: its title, words, model and tool, whatever the spacing. PieceSnapshot's facts in src/lib/social/work.ts.
CREATE OR REPLACE FUNCTION public.suggestion_facts(_piece jsonb)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_array(f.title, f.words, f.model, f.tool)::text
    FROM (SELECT btrim(regexp_replace(coalesce(_piece ->> 'title', ''), '\s+', ' ', 'g')) AS title,
                 btrim(regexp_replace(coalesce(_piece -> 'payload' ->> 'text', ''), '\s+', ' ', 'g')) AS words,
                 btrim(regexp_replace(coalesce(_piece -> 'payload' ->> 'model', ''), '\s+', ' ', 'g')) AS model,
                 btrim(regexp_replace(coalesce(_piece -> 'payload' ->> 'tool', ''), '\s+', ' ', 'g')) AS tool) f;
$$;

-- Whether that step has the same edit already, one that touches its other tiles aside.
CREATE OR REPLACE FUNCTION public.suggestion_is_there(_build_id uuid, _node_id uuid, _snapshot jsonb)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.build_comments c
     WHERE c.build_id = _build_id AND c.node_id = _node_id AND c.work_kind = 'suggestion' AND c.deleted_at IS NULL AND NOT coalesce(c.is_hidden, false)
       AND NOT coalesce(c.snapshot -> 'was' ? 'children', false) AND NOT coalesce(_snapshot -> 'was' ? 'children', false)
       AND public.suggestion_facts(c.snapshot) = public.suggestion_facts(_snapshot));
$$;

-- 'yes', or what the build's setting is when it leaves this person out. The builder is never left out of their own.
CREATE OR REPLACE FUNCTION public.suggestions_open(_build_id uuid, _uid uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN b.creator_id = _uid OR b.suggestions_from = 'anyone' THEN 'yes'
    WHEN b.suggestions_from = 'following' AND EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = b.creator_id AND f.following_id = _uid) THEN 'yes'
    ELSE b.suggestions_from END
    FROM public.builds b WHERE b.id = _build_id;
$$;

CREATE OR REPLACE FUNCTION public.check_suggestion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _open text;
BEGIN
  -- Not refuse_connector(): a trigger, and MC-01's own policy refuses a connected tool's comment.
  _open := public.suggestions_open(NEW.build_id, NEW.author_id);
  IF _open <> 'yes' THEN
    RAISE EXCEPTION 'suggestions are not open' USING ERRCODE = 'BGPAU', DETAIL = jsonb_build_object('from', _open)::text;
  END IF;
  -- Two people can't send the same edit of a step at once.
  PERFORM pg_advisory_xact_lock(hashtextextended('suggestion:' || coalesce(NEW.node_id::text, NEW.build_id::text), 0));
  IF NEW.node_id IS NOT NULL AND public.suggestion_is_there(NEW.build_id, NEW.node_id, NEW.snapshot) THEN
    RAISE EXCEPTION 'suggested already' USING ERRCODE = 'BGDUP';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS re16_check_suggestion ON public.build_comments;
CREATE TRIGGER re16_check_suggestion BEFORE INSERT ON public.build_comments
  FOR EACH ROW WHEN (NEW.work_kind = 'suggestion') EXECUTE FUNCTION public.check_suggestion();

-- ---------------------------------------------------------------------------
-- 4. Preparing
-- ---------------------------------------------------------------------------
-- What a step says that a suggestion can edit, as a comment's snapshot keeps it (snapshotOfNode in src/lib/build/useThis.ts).
CREATE OR REPLACE FUNCTION public.suggestible_piece(_type text, _title text, _payload jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object('type', _type, 'title', _title, 'payload', jsonb_strip_nulls(jsonb_build_object(
    'text', CASE WHEN jsonb_typeof(_payload -> 'text') = 'string' THEN _payload ->> 'text' ELSE '' END,
    'model', CASE WHEN jsonb_typeof(_payload -> 'model') = 'string' THEN _payload ->> 'model' END,
    'tool', CASE WHEN jsonb_typeof(_payload -> 'tool') = 'string' THEN _payload ->> 'tool' END)));
$$;

-- _edit is { text?, model?, tool? }: what the step would say instead. _making is the caller's own making of the build, when that is
-- where it comes from: then the step it is held against is the one they started from.
CREATE OR REPLACE FUNCTION public.prepare_suggestion(
  _build_id uuid,
  _node_id uuid,
  _edit jsonb,
  _reason text,
  _fields jsonb,
  _content_origin text,
  _idempotency_key text,
  _making uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _name   text := public.connector_tool_name(nullif((SELECT auth.jwt()) ->> 'client_id', ''));
  _row    public.post_proposals%ROWTYPE;
  _node   public.build_nodes%ROWTYPE;
  _now    jsonb;
  _was    jsonb;
  _copy   jsonb;
  _snap   jsonb;
  _open   text;
  _said   jsonb;
  _count  int;
BEGIN
  -- Not refuse_connector(): this is how a connected tool prepares a suggestion, and only prepares it. A revoked tool is refused first.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF NOT public.connector_may('proposals:write') THEN
    RAISE EXCEPTION 'This switch is off for this tool.' USING ERRCODE = 'BGSWT', DETAIL = jsonb_build_object('scope', 'proposals:write')::text;
  END IF;
  IF jsonb_typeof(_edit) IS DISTINCT FROM 'object'
     OR EXISTS (SELECT 1 FROM jsonb_each(_edit) e WHERE e.key NOT IN ('text', 'model', 'tool') OR jsonb_typeof(e.value) <> 'string')
     OR octet_length(_edit::text) > 130000
     OR char_length(btrim(coalesce(_reason, ''))) NOT BETWEEN 1 AND 400
     OR jsonb_typeof(coalesce(_fields, '{}'::jsonb)) <> 'object' OR octet_length(coalesce(_fields, '{}'::jsonb)::text) > 64000
     OR _content_origin IS NULL OR _content_origin NOT IN ('model_drafted', 'human_supplied', 'mixed')
     OR char_length(coalesce(_idempotency_key, '')) NOT BETWEEN 8 AND 200 THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;

  -- The step: a posted build's, and there now. A copy in a making can't be sent for a step that has gone.
  SELECT n.* INTO _node FROM public.build_nodes n WHERE n.id = _node_id AND n.build_id = _build_id;
  IF NOT FOUND OR NOT coalesce(public.build_is_served(_build_id), false)
     OR NOT EXISTS (SELECT 1 FROM public.served_node_ids(_build_id) s WHERE s.id = _node_id) THEN
    RAISE EXCEPTION 'no such step' USING ERRCODE = 'BGNOF';
  END IF;
  IF EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _build_id AND b.creator_id = _uid) THEN
    RAISE EXCEPTION 'their own build' USING ERRCODE = 'BGOWN';
  END IF;
  _now := public.suggestible_piece(_node.type, _node.title, _node.payload);
  _was := _now;
  IF _making IS NOT NULL THEN
    PERFORM public.making_gate(_making, false);  -- theirs, and this tool may read it
    SELECT s.step INTO _copy FROM public.making_steps s
     WHERE s.making_id = _making AND s.user_id = _uid AND s.step_id = _node_id AND s.reached_at IS NOT NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'no such step' USING ERRCODE = 'BGNOF'; END IF;
    _was := public.suggestible_piece(_node.type, _copy ->> 'title', _copy -> 'payload');
  END IF;
  _snap := jsonb_set(_was, '{payload}', (_was -> 'payload') || _edit) || jsonb_build_object('was', _was - 'type');
  _said := jsonb_build_object('was', _was, 'now', _now, 'suggested', _snap - 'was');

  -- The same send again is the same proposal, as it now stands.
  SELECT * INTO _row FROM public.post_proposals WHERE user_id = _uid AND idempotency_key = _idempotency_key;
  IF FOUND THEN
    IF _row.kind <> 'suggestion' THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG'; END IF;
    RETURN jsonb_build_object('id', _row.id, 'revision', _row.revision, 'status', _row.status, 'expires_at', _row.expires_at,
                              'kind', _row.kind, 'reused', true, 'revised', false)
        || jsonb_build_object('was', jsonb_build_object('type', _row.snapshot -> 'type') || (_row.snapshot -> 'was'), 'now', _now, 'suggested', _row.snapshot - 'was');
  END IF;

  IF public.suggestion_facts(_snap) IN (public.suggestion_facts(_was), public.suggestion_facts(_now)) THEN
    RAISE EXCEPTION 'the step says that' USING ERRCODE = 'BGSAM';
  END IF;
  _open := public.suggestions_open(_build_id, _uid);
  IF _open <> 'yes' THEN
    RAISE EXCEPTION 'suggestions are not open' USING ERRCODE = 'BGPAU', DETAIL = jsonb_build_object('from', _open)::text;
  END IF;
  IF public.suggestion_is_there(_build_id, _node_id, _snap) THEN
    RAISE EXCEPTION 'suggested already' USING ERRCODE = 'BGDUP';
  END IF;

  -- prepare_post_proposal's lock and counts, shared with help posts and replies.
  PERFORM pg_advisory_xact_lock(hashtextextended('post_proposals:' || _uid::text, 0));
  UPDATE public.post_proposals SET status = 'expired', updated_at = now()
   WHERE user_id = _uid AND status = 'needs_review' AND expires_at <= now();
  UPDATE public.post_proposals
     SET body = btrim(_reason), fields = coalesce(_fields, '{}'::jsonb), snapshot = _snap, content_origin = _content_origin,
         revision = revision + 1, idempotency_key = _idempotency_key, client_id = _client, prepared_by = _name,
         expires_at = now() + interval '7 days', updated_at = now()
   WHERE user_id = _uid AND kind = 'suggestion' AND status = 'needs_review' AND node_id = _node_id
  RETURNING * INTO _row;
  IF FOUND THEN
    RETURN jsonb_build_object('id', _row.id, 'revision', _row.revision, 'status', _row.status, 'expires_at', _row.expires_at,
                              'kind', _row.kind, 'reused', false, 'revised', true) || _said;
  END IF;
  SELECT count(*) INTO _count FROM public.post_proposals
   WHERE user_id = _uid AND created_at >= (date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC');
  IF _count >= 10 THEN
    RAISE EXCEPTION 'ten today' USING ERRCODE = 'BGDAY', DETAIL = json_build_object('limit', 10)::text;  -- MAX_PROPOSALS_PER_DAY
  END IF;
  SELECT count(*) INTO _count FROM public.post_proposals WHERE user_id = _uid AND status = 'needs_review';
  IF _count >= 5 THEN
    RAISE EXCEPTION 'five open' USING ERRCODE = 'BGOPN', DETAIL = json_build_object('limit', 5)::text;  -- MAX_OPEN_PROPOSALS
  END IF;
  INSERT INTO public.post_proposals (user_id, client_id, prepared_by, kind, build_id, node_id, snapshot, body, fields, content_origin, idempotency_key)
  VALUES (_uid, _client, _name, 'suggestion', _build_id, _node_id, _snap, btrim(_reason), coalesce(_fields, '{}'::jsonb), _content_origin, _idempotency_key)
  RETURNING * INTO _row;
  RETURN jsonb_build_object('id', _row.id, 'revision', _row.revision, 'status', _row.status, 'expires_at', _row.expires_at,
                            'kind', _row.kind, 'reused', false, 'revised', false) || _said;
END;
$$;
COMMENT ON FUNCTION public.prepare_suggestion(uuid, uuid, jsonb, text, jsonb, text, text, uuid) IS
  'RE-16. A connected tool prepares a suggested edit of one step for its person to read and send. Needs Prepare posts and replies (proposals:write). Never sends.';

-- ---------------------------------------------------------------------------
-- 5. What a step has been suggested already
-- ---------------------------------------------------------------------------
-- Under the caller's own rights: what they may read of the build's comments. Newest first, at most ten.
CREATE OR REPLACE FUNCTION public.suggestions_on(_build_id uuid, _node_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.created_at DESC), '[]'::jsonb)
    FROM (SELECT c.id, p.username AS who, c.body, c.snapshot, c.used_at, c.created_at
            FROM public.build_comments c LEFT JOIN public.profiles p ON p.id = c.author_id
           WHERE c.build_id = _build_id AND c.node_id = _node_id AND c.work_kind = 'suggestion' AND c.deleted_at IS NULL AND NOT coalesce(c.is_hidden, false)
           ORDER BY c.created_at DESC LIMIT 10) s;
$$;

-- ---------------------------------------------------------------------------
-- 6. Sending
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.finish_suggestion(_id uuid, _revision integer, _comment_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid uuid := (SELECT auth.uid());
BEGIN
  PERFORM public.refuse_connector();
  -- now() is the transaction's start: only a comment made in this transaction matches.
  UPDATE public.post_proposals p
     SET status = 'posted', posted_comment_id = _comment_id, posted_revision = _revision, posted_at = now(), updated_at = now()
   WHERE p.id = _id AND p.user_id = _uid AND p.kind = 'suggestion' AND p.status = 'needs_review' AND p.revision = _revision
     AND EXISTS (SELECT 1 FROM public.build_comments c
                  WHERE c.id = _comment_id AND c.author_id = _uid AND c.created_at = now() AND c.node_id = p.node_id AND c.snapshot = p.snapshot);
  IF NOT FOUND THEN RAISE EXCEPTION 'stale' USING ERRCODE = 'BGREV'; END IF;
END;
$$;

-- The comment, as the site's own box writes it, from the revision the person read. A second call answers the same comment.
CREATE OR REPLACE FUNCTION public.send_suggestion(_id uuid, _revision integer)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _row     jsonb;
  _comment uuid;
BEGIN
  PERFORM public.refuse_connector();
  _row := public.claim_post_proposal(_id, _revision);
  IF (_row ->> 'posted')::boolean THEN
    SELECT p.posted_comment_id INTO _comment FROM public.post_proposals p WHERE p.id = _id;
    RETURN _comment;
  END IF;
  IF _row ->> 'kind' <> 'suggestion' THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG'; END IF;
  INSERT INTO public.build_comments (build_id, author_id, body, node_id, work_kind, snapshot)
  VALUES ((_row ->> 'build_id')::uuid, (SELECT auth.uid()), _row ->> 'body', (_row ->> 'node_id')::uuid, 'suggestion', _row -> 'snapshot')
  RETURNING id INTO _comment;
  PERFORM public.finish_suggestion(_id, _revision, _comment);
  RETURN _comment;
END;
$$;
COMMENT ON FUNCTION public.send_suggestion(uuid, integer) IS
  'RE-16. The browser sends a prepared suggestion: the comment Suggest an edit makes, once, under the person''s own rights. A connected tool is refused.';

DO $$
DECLARE
  _fn text;
BEGIN
  FOREACH _fn IN ARRAY ARRAY['suggestion_facts(jsonb)', 'suggestion_is_there(uuid, uuid, jsonb)', 'suggestions_open(uuid, uuid)', 'check_suggestion()',
    'suggestible_piece(text, text, jsonb)', 'prepare_suggestion(uuid, uuid, jsonb, text, jsonb, text, text, uuid)', 'suggestions_on(uuid, uuid)',
    'finish_suggestion(uuid, integer, uuid)', 'send_suggestion(uuid, integer)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', _fn);
  END LOOP;
  FOREACH _fn IN ARRAY ARRAY['prepare_suggestion(uuid, uuid, jsonb, text, jsonb, text, text, uuid)', 'suggestions_on(uuid, uuid)',
    'finish_suggestion(uuid, integer, uuid)', 'send_suggestion(uuid, integer)'] LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', _fn);
  END LOOP;
END
$$;
