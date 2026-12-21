-- =============================================================================
-- MC-14 — preparing help posts and replies
-- =============================================================================
-- Written for Miles to apply; never applied from a session. Safe to run twice. Additive: the only policies, triggers and
-- indexes dropped are this file's own, to be made again. Apply after 20261230120000_mc09_connect.sql (connector_may with
-- the switch, refuse_switched_off) and 20261227120000_mc06_composed_drafts.sql (draft_files), which come after MC-01.
--
-- A connected tool can now prepare a help post or a reply, and only prepare it. A person posts it, in the browser.
--
--   1. public.post_proposals: one row per prepared post. Owner-only; never visible to anyone else, never in a feed, and
--      nothing here notifies anyone. kind (help_post or reply), the target (a space, or a thread and the post it answers),
--      the public text (title and body) and the fields the tool sent, piece references, attachments (the builder's own
--      checked draft_files), content_origin as the tool declared it, revision, status, expiry. Written only by the
--      functions here.
--   2. public.post_disclosures: the label "Mostly written with AI. Reviewed and posted by @name" as a fact beside a post,
--      not words in it (research 03, 10.2). Readable wherever the post is; written only by finish_post_proposal.
--   3. public.prepare_post_proposal: what openbuilds_prepare_help_post and openbuilds_prepare_reply call. The caller's
--      switch Prepare posts and replies (proposals:write) must be on. The same idempotency key is the same proposal. A
--      second reply prepared for the same post while one is open makes a new revision of it, so its pending Post is
--      refused (research 03, 11.2: one open reply per target). Ten a day, five open at once, seven days to expiry.
--   4. public.revise_post_proposal and public.discard_post_proposal: the builder's edit (a new revision) and Discard.
--      Browser only.
--   5. public.post_from_proposal: Post. One transaction, browser only: claim the proposal (locked), check the payload is
--      exactly that revision's target, title, body and work, call create_post (SECURITY INVOKER: every space and reply rule
--      the site has still applies), mark the proposal posted and write the label. A second call for a posted proposal
--      answers the same post and makes nothing new. claim_post_proposal and finish_post_proposal are its two halves.
--   6. public.release_draft_file: the browser's Post moves a checked draft file into the build's own media
--      (src/lib/build/draftFiles.ts), then removes the private row with this. Browser only.
--   7. The inbox's reads in the read log: public.source_reads takes two more kinds, list_notifications and
--      get_notification_context, and public.log_source_read (MC-08) writes them for a tool with Prepare posts and
--      replies on. The notifications hold other people's words, so a connected tool reads them only with that switch,
--      and every read is written down where the builder sees it.
--
-- A connector token cannot post by any route: create_post inserts into openbuild_posts, which MC-01's restrictive insert
-- policy refuses it; post_from_proposal, claim_post_proposal, finish_post_proposal, revise_post_proposal,
-- discard_post_proposal and release_draft_file call refuse_connector() first.
--
-- MC-01's loop (20261224120000_mc01_connector_writes.sql, part 4) puts refuse_connector() first in every SECURITY DEFINER
-- function that writes, and may be run again. prepare_post_proposal exists so a connected tool can prepare, so its body
-- names refuse_connector in a comment and the loop leaves it alone; it calls connector_blocked() first instead.
--
-- Errors raise with a five-letter code the edge function and the browser read, and numbers in DETAIL, never content:
--   BGBLK revoked · BGAUT not signed in · BGSWT the switch is off · BGARG malformed · BGDAY ten today · BGOPN five open
--   BGTGT no such space or thread the builder can post in · BGREF a piece reference · BGATT an attachment
--   BGNOF no such proposal of the caller's · BGREV a stale revision · BGGON discarded or expired · BGBND the payload is
--   not the revision
--
-- Until this is applied, the prepare tools and the inbox answer that they are not available yet, the review page says so,
-- and Post on a build stops for files still private to it, as before.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Prepared posts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.post_proposals (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id       TEXT        NULL CHECK (client_id IS NULL OR char_length(client_id) <= 200),
  prepared_by     TEXT        NULL CHECK (prepared_by IS NULL OR char_length(prepared_by) <= 64),
  kind            TEXT        NOT NULL CHECK (kind IN ('help_post', 'reply')),
  space_id        UUID        NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
  thread_id       UUID        NULL REFERENCES public.openbuild_posts(id) ON DELETE CASCADE,
  reply_to_id     UUID        NULL REFERENCES public.openbuild_posts(id) ON DELETE CASCADE,
  title           TEXT        NULL CHECK (title IS NULL OR char_length(title) BETWEEN 1 AND 140),   -- HEADING_MAX
  body            TEXT        NOT NULL CHECK (char_length(body) BETWEEN 1 AND 12000),              -- MAX_PROPOSAL_BODY_CHARS
  fields          JSONB       NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(fields) = 'object' AND octet_length(fields::text) <= 64000),
  piece_refs      JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(piece_refs) = 'array' AND jsonb_array_length(piece_refs) <= 10),
  attachment_ids  UUID[]      NOT NULL DEFAULT '{}' CHECK (cardinality(attachment_ids) <= 5),
  content_origin  TEXT        NOT NULL CHECK (content_origin IN ('model_drafted', 'human_supplied', 'mixed')),
  revision        INTEGER     NOT NULL DEFAULT 1 CHECK (revision >= 1),
  status          TEXT        NOT NULL DEFAULT 'needs_review' CHECK (status IN ('needs_review', 'posted', 'discarded', 'expired')),
  idempotency_key TEXT        NULL CHECK (idempotency_key IS NULL OR char_length(idempotency_key) BETWEEN 8 AND 200),
  expires_at      TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  posted_post_id  UUID        NULL REFERENCES public.openbuild_posts(id) ON DELETE SET NULL,
  posted_revision INTEGER     NULL,
  posted_label    TEXT        NULL CHECK (posted_label IS NULL OR posted_label = 'mostly_ai'),
  posted_at       TIMESTAMPTZ NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT post_proposals_target CHECK (
    (kind = 'help_post' AND space_id IS NOT NULL AND thread_id IS NULL AND reply_to_id IS NULL AND title IS NOT NULL)
    OR (kind = 'reply' AND thread_id IS NOT NULL AND space_id IS NULL AND title IS NULL))
);

COMMENT ON TABLE public.post_proposals IS
  'MC-14. A help post or reply a connected tool prepared, waiting for its builder to review and post it in the browser. Owner-only, never in a feed, never notifies. Written only by prepare_post_proposal, revise_post_proposal, discard_post_proposal and post_from_proposal.';
COMMENT ON COLUMN public.post_proposals.fields IS 'What the tool sent, by name (problem, expected, observed, attempted for a help post). body is the public text they make.';
COMMENT ON COLUMN public.post_proposals.piece_refs IS '[{ build_id, node_id? | session_key? | part_key? }]: the work it attaches, as a post attaches work. A draft''s work is copied at Post, never made readable.';
COMMENT ON COLUMN public.post_proposals.attachment_ids IS 'The builder''s own draft_files, checked, copied into post media at Post.';
COMMENT ON COLUMN public.post_proposals.prepared_by IS 'The connected tool''s registered name (connector_tool_name), never a name the request gave.';
COMMENT ON COLUMN public.post_proposals.content_origin IS 'As the tool declared it: a declaration, not a verified fact. model_drafted ticks the label on review; it is offered on every one.';
COMMENT ON COLUMN public.post_proposals.revision IS 'Every edit is a new revision. Post is bound to one.';

CREATE UNIQUE INDEX IF NOT EXISTS post_proposals_user_key
  ON public.post_proposals (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
-- One open reply per builder and post it answers.
CREATE UNIQUE INDEX IF NOT EXISTS post_proposals_open_reply
  ON public.post_proposals (user_id, thread_id, coalesce(reply_to_id, thread_id))
  WHERE kind = 'reply' AND status = 'needs_review';
CREATE INDEX IF NOT EXISTS idx_post_proposals_user_created
  ON public.post_proposals (user_id, created_at DESC);

ALTER TABLE public.post_proposals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.post_proposals FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.post_proposals TO authenticated;
GRANT ALL ON public.post_proposals TO service_role;

DROP POLICY IF EXISTS "Prepared posts are their owner's" ON public.post_proposals;
DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.post_proposals;
DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.post_proposals;
DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.post_proposals;
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.post_proposals;

CREATE POLICY "Prepared posts are their owner's" ON public.post_proposals
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
-- MC-01's three and the block list, by hand, as on every table since MC-01.
CREATE POLICY "MC-01 connector tokens do not insert" ON public.post_proposals
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not update" ON public.post_proposals
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not delete" ON public.post_proposals
  AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.post_proposals
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));

-- Underneath the server and the function: a connected tool whose switch is off writes no proposal (MC-09's trigger).
DROP TRIGGER IF EXISTS mc14_proposals_switch ON public.post_proposals;
CREATE TRIGGER mc14_proposals_switch BEFORE INSERT OR UPDATE ON public.post_proposals
  FOR EACH ROW EXECUTE FUNCTION public.refuse_switched_off('proposals:write');

-- ---------------------------------------------------------------------------
-- 2. The label beside a post
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.post_disclosures (
  post_id    UUID        PRIMARY KEY REFERENCES public.openbuild_posts(id) ON DELETE CASCADE,
  label      TEXT        NOT NULL CHECK (label = 'mostly_ai'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.post_disclosures IS
  'MC-14. A post its author labelled "Mostly written with AI. Reviewed and posted by @name" when they posted it from a prepared post. Readable wherever the post is; written only by finish_post_proposal.';

ALTER TABLE public.post_disclosures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.post_disclosures FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.post_disclosures TO anon, authenticated;
GRANT ALL ON public.post_disclosures TO service_role;

DROP POLICY IF EXISTS "A post's label is read where the post is" ON public.post_disclosures;
DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.post_disclosures;
DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.post_disclosures;
DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.post_disclosures;

-- The subquery reads openbuild_posts under the reader's own policies, so a hidden post's label is as hidden as the post.
CREATE POLICY "A post's label is read where the post is" ON public.post_disclosures
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = post_disclosures.post_id));
CREATE POLICY "MC-01 connector tokens do not insert" ON public.post_disclosures
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not update" ON public.post_disclosures
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not delete" ON public.post_disclosures
  AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT (SELECT public.is_connector()));

-- ---------------------------------------------------------------------------
-- Checks the functions share
-- ---------------------------------------------------------------------------
-- A thread a builder may prepare a reply for, and post one in: a root post that is not hidden, removed or taken down by the
-- site, in which the caller may reply. reply_to, when given, is a post of that thread, shown the same way.
CREATE OR REPLACE FUNCTION public.proposal_target_open(_thread uuid, _reply_to uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
           SELECT 1 FROM public.openbuild_posts t
            WHERE t.id = _thread AND t.parent_id IS NULL
              AND t.hidden_by IS NULL AND t.removed_at IS NULL AND t.site_hidden_at IS NULL)
     AND (_reply_to IS NULL OR EXISTS (
           SELECT 1 FROM public.openbuild_posts r
            WHERE r.id = _reply_to AND r.root_id = _thread
              AND r.hidden_by IS NULL AND r.removed_at IS NULL AND r.site_hidden_at IS NULL))
     AND public.viewer_can_reply_in(_thread);
$$;
REVOKE ALL ON FUNCTION public.proposal_target_open(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.proposal_target_open(uuid, uuid) TO authenticated, service_role;

-- A piece reference: { build_id, node_id? | session_key? | part_key? }. The build is the caller's own, or posted and not
-- hidden; a node belongs to it. Returns the reference as stored (keys in a fixed order), or NULL when it is not one.
CREATE OR REPLACE FUNCTION public.proposal_piece_ref(_ref jsonb, _uid uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _build uuid;
  _node  uuid;
  _named int;
BEGIN
  IF jsonb_typeof(_ref) IS DISTINCT FROM 'object' OR jsonb_typeof(_ref -> 'build_id') IS DISTINCT FROM 'string'
     OR (SELECT count(*) FROM jsonb_object_keys(_ref) k WHERE k NOT IN ('build_id', 'node_id', 'session_key', 'part_key')) > 0 THEN
    RETURN NULL;
  END IF;
  _named := (CASE WHEN _ref ? 'node_id' THEN 1 ELSE 0 END) + (CASE WHEN _ref ? 'session_key' THEN 1 ELSE 0 END)
          + (CASE WHEN _ref ? 'part_key' THEN 1 ELSE 0 END);
  IF _named > 1 THEN RETURN NULL; END IF;
  BEGIN
    _build := (_ref ->> 'build_id')::uuid;
    _node := nullif(_ref ->> 'node_id', '')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RETURN NULL;
  END;
  IF NOT EXISTS (
    SELECT 1 FROM public.builds b
     WHERE b.id = _build
       AND (b.creator_id = _uid OR (b.status IN ('published', 'gallery') AND NOT coalesce(b.is_hidden, false)))) THEN
    RETURN NULL;
  END IF;
  IF _ref ? 'node_id' THEN
    IF NOT EXISTS (SELECT 1 FROM public.build_nodes n WHERE n.id = _node AND n.build_id = _build) THEN RETURN NULL; END IF;
    RETURN jsonb_build_object('build_id', _build, 'node_id', _node);
  END IF;
  IF _ref ? 'session_key' THEN
    IF coalesce(_ref ->> 'session_key', '') !~ '^[A-Za-z0-9_:.-]{1,80}$' THEN RETURN NULL; END IF;
    RETURN jsonb_build_object('build_id', _build, 'session_key', _ref ->> 'session_key');
  END IF;
  IF _ref ? 'part_key' THEN
    IF coalesce(_ref ->> 'part_key', '') !~ '^[A-Za-z0-9_:.-]{1,80}$' THEN RETURN NULL; END IF;
    RETURN jsonb_build_object('build_id', _build, 'part_key', _ref ->> 'part_key');
  END IF;
  RETURN jsonb_build_object('build_id', _build);
END;
$$;
REVOKE ALL ON FUNCTION public.proposal_piece_ref(jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.proposal_piece_ref(jsonb, uuid) TO service_role;

-- ---------------------------------------------------------------------------
-- 3. Preparing
-- ---------------------------------------------------------------------------
-- _target is { space_id } for a help post and { thread_id, reply_to_id? } for a reply.
CREATE OR REPLACE FUNCTION public.prepare_post_proposal(
  _kind text,
  _target jsonb,
  _title text,
  _body text,
  _fields jsonb,
  _piece_refs jsonb,
  _attachment_ids uuid[],
  _content_origin text,
  _idempotency_key text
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
  _name   text := public.connector_tool_name(nullif((SELECT auth.jwt()) ->> 'client_id', ''));  -- registered, never from the request
  _row    public.post_proposals%ROWTYPE;
  _space  uuid;
  _thread uuid;
  _reply  uuid;
  _refs   jsonb := '[]'::jsonb;
  _ref    jsonb;
  _one    jsonb;
  _i      int := 0;
  _att    uuid[] := coalesce(_attachment_ids, '{}');
  _today  int;
  _open   int;
BEGIN
  -- Not refuse_connector(): this function is how a connected tool prepares a post, and only prepares it (MC-14). MC-01's
  -- loop leaves a body that names it alone. A revoked tool is refused here, first.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF NOT public.connector_may('proposals:write') THEN
    RAISE EXCEPTION 'This switch is off for this tool.' USING ERRCODE = 'BGSWT', DETAIL = jsonb_build_object('scope', 'proposals:write')::text;
  END IF;

  IF _kind NOT IN ('help_post', 'reply') OR jsonb_typeof(_target) IS DISTINCT FROM 'object'
     OR _content_origin NOT IN ('model_drafted', 'human_supplied', 'mixed')
     OR char_length(coalesce(_idempotency_key, '')) NOT BETWEEN 8 AND 200
     OR char_length(coalesce(_body, '')) NOT BETWEEN 1 AND 12000
     OR (_kind = 'help_post' AND char_length(coalesce(btrim(_title), '')) NOT BETWEEN 1 AND 140)
     OR (_kind = 'reply' AND _title IS NOT NULL)
     OR jsonb_typeof(coalesce(_fields, '{}'::jsonb)) <> 'object' OR octet_length(coalesce(_fields, '{}'::jsonb)::text) > 64000
     OR jsonb_typeof(coalesce(_piece_refs, '[]'::jsonb)) <> 'array' OR jsonb_array_length(coalesce(_piece_refs, '[]'::jsonb)) > 10
     OR cardinality(_att) > 5 THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;

  -- The same send again is the same proposal, as it now stands.
  SELECT * INTO _row FROM public.post_proposals WHERE user_id = _uid AND idempotency_key = _idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('id', _row.id, 'revision', _row.revision, 'status', _row.status, 'expires_at', _row.expires_at,
                              'kind', _row.kind, 'reused', true, 'revised', false);
  END IF;

  -- The target.
  BEGIN
    IF _kind = 'help_post' THEN
      _space := (_target ->> 'space_id')::uuid;
    ELSE
      _thread := (_target ->> 'thread_id')::uuid;
      _reply := nullif(_target ->> 'reply_to_id', '')::uuid;
    END IF;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END;
  IF _kind = 'help_post' AND (_space IS NULL OR NOT EXISTS (SELECT 1 FROM public.spaces s WHERE s.id = _space)) THEN
    RAISE EXCEPTION 'no such space' USING ERRCODE = 'BGTGT';
  END IF;
  IF _kind = 'reply' AND (_thread IS NULL OR NOT public.proposal_target_open(_thread, _reply)) THEN
    RAISE EXCEPTION 'no such thread' USING ERRCODE = 'BGTGT';
  END IF;

  -- The work and the files: the caller's own, or posted work anyone can see.
  FOR _ref IN SELECT value FROM jsonb_array_elements(coalesce(_piece_refs, '[]'::jsonb)) LOOP
    _one := public.proposal_piece_ref(_ref, _uid);
    IF _one IS NULL THEN
      RAISE EXCEPTION 'bad reference' USING ERRCODE = 'BGREF', DETAIL = jsonb_build_object('index', _i)::text;
    END IF;
    _refs := _refs || jsonb_build_array(_one);
    _i := _i + 1;
  END LOOP;
  FOR _i IN 1 .. cardinality(_att) LOOP
    IF NOT EXISTS (SELECT 1 FROM public.draft_files f WHERE f.id = _att[_i] AND f.user_id = _uid AND f.state = 'checked') THEN
      RAISE EXCEPTION 'bad attachment' USING ERRCODE = 'BGATT', DETAIL = jsonb_build_object('index', _i - 1)::text;
    END IF;
  END LOOP;

  -- One builder's prepares queue on this lock, so the counts below hold.
  PERFORM pg_advisory_xact_lock(hashtextextended('post_proposals:' || _uid::text, 0));
  UPDATE public.post_proposals SET status = 'expired', updated_at = now()
   WHERE user_id = _uid AND status = 'needs_review' AND expires_at <= now();

  -- A reply for a post that already has one open: a new revision of it (its pending Post is refused).
  IF _kind = 'reply' THEN
    SELECT * INTO _row FROM public.post_proposals
     WHERE user_id = _uid AND kind = 'reply' AND status = 'needs_review'
       AND thread_id = _thread AND coalesce(reply_to_id, thread_id) = coalesce(_reply, _thread)
     FOR UPDATE;
    IF FOUND THEN
      UPDATE public.post_proposals
         SET body = _body, fields = coalesce(_fields, '{}'::jsonb), piece_refs = _refs, attachment_ids = _att,
             content_origin = _content_origin, revision = revision + 1, idempotency_key = _idempotency_key,
             client_id = _client, prepared_by = _name,
             expires_at = now() + interval '7 days', updated_at = now()
       WHERE id = _row.id
      RETURNING * INTO _row;
      RETURN jsonb_build_object('id', _row.id, 'revision', _row.revision, 'status', _row.status, 'expires_at', _row.expires_at,
                                'kind', _row.kind, 'reused', false, 'revised', true);
    END IF;
  END IF;

  -- Ten a day (MAX_PROPOSALS_PER_DAY), reset at midnight UTC; five open at once (MAX_OPEN_PROPOSALS).
  SELECT count(*) INTO _today FROM public.post_proposals
   WHERE user_id = _uid AND created_at >= (date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC');
  IF _today >= 10 THEN
    RAISE EXCEPTION 'ten today' USING ERRCODE = 'BGDAY', DETAIL = json_build_object('limit', 10)::text;
  END IF;
  SELECT count(*) INTO _open FROM public.post_proposals WHERE user_id = _uid AND status = 'needs_review';
  IF _open >= 5 THEN
    RAISE EXCEPTION 'five open' USING ERRCODE = 'BGOPN', DETAIL = json_build_object('limit', 5)::text;
  END IF;

  INSERT INTO public.post_proposals (user_id, client_id, prepared_by, kind, space_id, thread_id, reply_to_id, title, body,
                                     fields, piece_refs, attachment_ids, content_origin, idempotency_key)
  VALUES (_uid, _client, _name, _kind, _space, _thread, _reply,
          CASE WHEN _kind = 'help_post' THEN btrim(_title) END, _body, coalesce(_fields, '{}'::jsonb), _refs, _att,
          _content_origin, _idempotency_key)
  RETURNING * INTO _row;
  RETURN jsonb_build_object('id', _row.id, 'revision', _row.revision, 'status', _row.status, 'expires_at', _row.expires_at,
                            'kind', _row.kind, 'reused', false, 'revised', false);
END;
$$;

COMMENT ON FUNCTION public.prepare_post_proposal(text, jsonb, text, text, jsonb, jsonb, uuid[], text, text) IS
  'MC-14. A connected tool prepares a help post or a reply for its builder to review and post. Needs Prepare posts and replies (proposals:write). Never posts.';
REVOKE ALL ON FUNCTION public.prepare_post_proposal(text, jsonb, text, text, jsonb, jsonb, uuid[], text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prepare_post_proposal(text, jsonb, text, text, jsonb, jsonb, uuid[], text, text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. The builder's edit and Discard
-- ---------------------------------------------------------------------------
-- A new revision. _title only for a help post. _piece_refs and _attachment_ids, when given, may only drop work and files
-- the proposal already has: the browser takes things out, it never adds a reference the tool did not send.
CREATE OR REPLACE FUNCTION public.revise_post_proposal(
  _id uuid,
  _revision integer,
  _title text,
  _body text,
  _piece_refs jsonb DEFAULT NULL,
  _attachment_ids uuid[] DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid uuid := (SELECT auth.uid());
  _row public.post_proposals%ROWTYPE;
BEGIN
  PERFORM public.refuse_connector();
  SELECT * INTO _row FROM public.post_proposals WHERE id = _id AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such proposal' USING ERRCODE = 'BGNOF'; END IF;
  IF _row.status <> 'needs_review' OR _row.expires_at <= now() THEN
    RAISE EXCEPTION 'gone' USING ERRCODE = 'BGGON', DETAIL = jsonb_build_object('status', _row.status)::text;
  END IF;
  IF _row.revision <> _revision THEN
    RAISE EXCEPTION 'stale' USING ERRCODE = 'BGREV', DETAIL = jsonb_build_object('revision', _row.revision)::text;
  END IF;
  IF char_length(coalesce(_body, '')) NOT BETWEEN 1 AND 12000
     OR (_row.kind = 'help_post' AND char_length(coalesce(btrim(_title), '')) NOT BETWEEN 1 AND 140)
     OR (_piece_refs IS NOT NULL AND (jsonb_typeof(_piece_refs) <> 'array'
         OR EXISTS (SELECT 1 FROM jsonb_array_elements(_piece_refs) r WHERE NOT (_row.piece_refs @> jsonb_build_array(r.value)))))
     OR (_attachment_ids IS NOT NULL AND NOT (_attachment_ids <@ _row.attachment_ids)) THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;
  UPDATE public.post_proposals
     SET title = CASE WHEN kind = 'help_post' THEN btrim(_title) END,
         body = _body,
         piece_refs = coalesce(_piece_refs, piece_refs),
         attachment_ids = coalesce(_attachment_ids, attachment_ids),
         revision = revision + 1,
         updated_at = now()
   WHERE id = _id
  RETURNING * INTO _row;
  RETURN jsonb_build_object('id', _row.id, 'revision', _row.revision, 'status', _row.status);
END;
$$;

REVOKE ALL ON FUNCTION public.revise_post_proposal(uuid, integer, text, text, jsonb, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revise_post_proposal(uuid, integer, text, text, jsonb, uuid[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.discard_post_proposal(_id uuid)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid uuid := (SELECT auth.uid());
  _status text;
BEGIN
  PERFORM public.refuse_connector();
  UPDATE public.post_proposals SET status = 'discarded', updated_at = now()
   WHERE id = _id AND user_id = _uid AND status = 'needs_review'
  RETURNING status INTO _status;
  IF FOUND THEN RETURN _status; END IF;
  SELECT status INTO _status FROM public.post_proposals WHERE id = _id AND user_id = _uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such proposal' USING ERRCODE = 'BGNOF'; END IF;
  RETURN _status;
END;
$$;

REVOKE ALL ON FUNCTION public.discard_post_proposal(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.discard_post_proposal(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Post
-- ---------------------------------------------------------------------------
-- The first half: the proposal, locked until the transaction ends. A proposal already posted answers its post.
CREATE OR REPLACE FUNCTION public.claim_post_proposal(_id uuid, _revision integer)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid uuid := (SELECT auth.uid());
  _row public.post_proposals%ROWTYPE;
BEGIN
  PERFORM public.refuse_connector();
  SELECT * INTO _row FROM public.post_proposals WHERE id = _id AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such proposal' USING ERRCODE = 'BGNOF'; END IF;
  IF _row.status = 'posted' THEN
    RETURN jsonb_build_object('posted', true, 'post_id', _row.posted_post_id, 'revision', _row.posted_revision);
  END IF;
  IF _row.status <> 'needs_review' OR _row.expires_at <= now() THEN
    RAISE EXCEPTION 'gone' USING ERRCODE = 'BGGON',
      DETAIL = jsonb_build_object('status', CASE WHEN _row.status = 'needs_review' THEN 'expired' ELSE _row.status END)::text;
  END IF;
  IF _row.revision <> _revision THEN
    RAISE EXCEPTION 'stale' USING ERRCODE = 'BGREV', DETAIL = jsonb_build_object('revision', _row.revision)::text;
  END IF;
  RETURN to_jsonb(_row) || jsonb_build_object('posted', false);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_post_proposal(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_post_proposal(uuid, integer) TO authenticated, service_role;

-- The second half: the proposal is posted, once, by a post its owner made in this same transaction.
CREATE OR REPLACE FUNCTION public.finish_post_proposal(_id uuid, _revision integer, _post_id uuid, _label text)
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
  IF _label IS NOT NULL AND _label <> 'mostly_ai' THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG'; END IF;
  -- now() is the transaction's start: only a post created in this transaction matches.
  IF NOT EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = _post_id AND p.author_id = _uid AND p.created_at = now()) THEN
    RAISE EXCEPTION 'not this post' USING ERRCODE = 'BGBND';
  END IF;
  UPDATE public.post_proposals
     SET status = 'posted', posted_post_id = _post_id, posted_revision = _revision, posted_label = _label,
         posted_at = now(), updated_at = now()
   WHERE id = _id AND user_id = _uid AND status = 'needs_review' AND revision = _revision;
  IF NOT FOUND THEN RAISE EXCEPTION 'stale' USING ERRCODE = 'BGREV'; END IF;
  IF _label IS NOT NULL THEN
    INSERT INTO public.post_disclosures (post_id, label) VALUES (_post_id, _label) ON CONFLICT (post_id) DO NOTHING;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.finish_post_proposal(uuid, integer, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finish_post_proposal(uuid, integer, uuid, text) TO authenticated, service_role;

-- The browser's Post. p is what create_post takes (src/lib/openbuilds/posts.ts builds it, its check run). Its title, body,
-- parent, space and work must be exactly this revision's; anything else is a different post, refused.
CREATE OR REPLACE FUNCTION public.post_from_proposal(_id uuid, _revision integer, _label text, p jsonb)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _row     jsonb;
  _post    uuid;
  _title   text;
  _body    text;
  _work    jsonb;
  _media   int;
  _wanted  jsonb;
BEGIN
  PERFORM public.refuse_connector();
  _row := public.claim_post_proposal(_id, _revision);
  IF (_row ->> 'posted')::boolean THEN
    RETURN (_row ->> 'post_id')::uuid;
  END IF;
  IF _label IS NOT NULL AND _label <> 'mostly_ai' THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG'; END IF;
  IF jsonb_typeof(p) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG'; END IF;

  -- Nothing the proposal does not hold: no mentions, tags, about-work or rewards.
  IF jsonb_array_length(coalesce(p -> 'mention_ids', '[]'::jsonb)) > 0 OR jsonb_array_length(coalesce(p -> 'tags', '[]'::jsonb)) > 0
     OR nullif(p ->> 'about_build_id', '') IS NOT NULL OR nullif(p ->> 'about_node_id', '') IS NOT NULL THEN
    RAISE EXCEPTION 'not this revision' USING ERRCODE = 'BGBND';
  END IF;

  -- The words. Before CM-03's columns are live the browser sends the title as the body's first line.
  _title := nullif(btrim(p ->> 'title'), '');
  _body := coalesce(p ->> 'body', '');
  IF _row ->> 'kind' = 'help_post' THEN
    IF nullif(p ->> 'parent_id', '') IS NOT NULL
       OR coalesce(p -> 'space_ids', '[]'::jsonb) <> jsonb_build_array(_row ->> 'space_id')
       OR coalesce(nullif(p ->> 'kind', ''), 'ask_for_help') <> 'ask_for_help'
       OR NOT ((_title = _row ->> 'title' AND _body = _row ->> 'body')
               OR (_title IS NULL AND _body = (_row ->> 'title') || E'\n' || (_row ->> 'body'))) THEN
      RAISE EXCEPTION 'not this revision' USING ERRCODE = 'BGBND';
    END IF;
  ELSE
    IF nullif(p ->> 'parent_id', '') IS DISTINCT FROM coalesce(_row ->> 'reply_to_id', _row ->> 'thread_id')
       OR _title IS NOT NULL OR _body <> _row ->> 'body'
       OR jsonb_array_length(coalesce(p -> 'space_ids', '[]'::jsonb)) > 0 THEN
      RAISE EXCEPTION 'not this revision' USING ERRCODE = 'BGBND';
    END IF;
  END IF;

  -- The work, in order, as references; then one media attachment per file.
  IF jsonb_typeof(coalesce(p -> 'attachments', '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;
  SELECT count(*) INTO _media
    FROM jsonb_array_elements(coalesce(p -> 'attachments', '[]'::jsonb)) AS a(v)
   WHERE a.v ->> 'kind' = 'media';
  SELECT coalesce(jsonb_agg(
           jsonb_strip_nulls(jsonb_build_object(
             'kind', a.v ->> 'kind', 'build_id', a.v ->> 'build_id', 'node_id', a.v ->> 'node_id',
             'session_key', a.v ->> 'session_key', 'part_key', a.v ->> 'part_key')) ORDER BY a.ord), '[]'::jsonb)
    INTO _work
    FROM jsonb_array_elements(coalesce(p -> 'attachments', '[]'::jsonb)) WITH ORDINALITY AS a(v, ord)
   WHERE a.v ->> 'kind' IS DISTINCT FROM 'media';
  SELECT coalesce(jsonb_agg(
           jsonb_strip_nulls(jsonb_build_object(
             'kind', CASE WHEN r.v ? 'node_id' THEN 'step' WHEN r.v ? 'session_key' THEN 'session'
                          WHEN r.v ? 'part_key' THEN 'part' ELSE 'build' END,
             'build_id', r.v ->> 'build_id', 'node_id', r.v ->> 'node_id',
             'session_key', r.v ->> 'session_key', 'part_key', r.v ->> 'part_key')) ORDER BY r.ord), '[]'::jsonb)
    INTO _wanted
    FROM jsonb_array_elements(_row -> 'piece_refs') WITH ORDINALITY AS r(v, ord);
  IF _work <> _wanted OR _media <> jsonb_array_length(_row -> 'attachment_ids') THEN
    RAISE EXCEPTION 'not this revision' USING ERRCODE = 'BGBND';
  END IF;

  _post := public.create_post(p);
  PERFORM public.finish_post_proposal(_id, _revision, _post, _label);
  RETURN _post;
END;
$$;

COMMENT ON FUNCTION public.post_from_proposal(uuid, integer, text, jsonb) IS
  'MC-14. The browser posts a prepared post: bound to the caller, the proposal, its revision, its target, its work and files and the label, used once. A second call answers the same post. A connected tool is refused.';
REVOKE ALL ON FUNCTION public.post_from_proposal(uuid, integer, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_from_proposal(uuid, integer, text, jsonb) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. A draft file, moved
-- ---------------------------------------------------------------------------
-- The browser has copied the file into the build's media; the private row goes, and the path comes back so the browser
-- removes the object with the owner's own storage policy. NULL when there is no such file of the caller's.
CREATE OR REPLACE FUNCTION public.release_draft_file(_file_id uuid)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid  uuid := (SELECT auth.uid());
  _path text;
BEGIN
  PERFORM public.refuse_connector();
  DELETE FROM public.draft_files WHERE id = _file_id AND user_id = _uid AND state = 'checked' RETURNING path INTO _path;
  RETURN _path;
END;
$$;

REVOKE ALL ON FUNCTION public.release_draft_file(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_draft_file(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. The inbox's reads, in the read log
-- ---------------------------------------------------------------------------
ALTER TABLE public.source_reads DROP CONSTRAINT IF EXISTS source_reads_kind_check;
ALTER TABLE public.source_reads ADD CONSTRAINT source_reads_kind_check
  CHECK (kind IN ('list_my_work', 'list_sources', 'get_source', 'list_notifications', 'get_notification_context'));
COMMENT ON COLUMN public.source_reads.kind IS
  'Which read: list_my_work, list_sources or get_source (MC-08); list_notifications or get_notification_context (MC-14).';

-- MC-08's function, with the two inbox kinds: allowed with Prepare posts and replies (proposals:write), counted in the
-- same sixty an hour, with no source ids and no group. Everything else is as MC-08 wrote it.
CREATE OR REPLACE FUNCTION public.log_source_read(_kind text, _source_ids uuid[] DEFAULT '{}', _group_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := coalesce((SELECT auth.jwt()) ->> 'client_id', '');
  _limit  constant int := 60;          -- MAX_SOURCE_READS_PER_HOUR
  _keep   constant interval := '90 days';  -- READ_LOG_DAYS
  _inbox  boolean := _kind IN ('list_notifications', 'get_notification_context');
  _count  int;
  _oldest timestamptz;
  _ids    uuid[];
  _group  uuid;
  _id     uuid;
BEGIN
  -- Not refuse_connector(): connected tools are who this function is for. MC-01's loop leaves a body that names it
  -- alone. A revoked tool is refused here, first.
  IF public.connector_blocked() THEN
    RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK';
  END IF;
  IF _uid IS NULL OR _client = '' THEN
    RAISE EXCEPTION 'only a connected tool logs a read' USING ERRCODE = 'BGAUT';
  END IF;
  IF _kind IS NULL OR _kind NOT IN ('list_my_work', 'list_sources', 'get_source', 'list_notifications', 'get_notification_context') THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  IF cardinality(coalesce(_source_ids, '{}')) > 200 OR (_inbox AND (cardinality(coalesce(_source_ids, '{}')) > 0 OR _group_id IS NOT NULL)) THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  IF _inbox THEN
    IF NOT public.connector_may('proposals:write') THEN
      RAISE EXCEPTION 'Prepare posts and replies is off for this tool.' USING ERRCODE = 'BGSCP';
    END IF;
  ELSIF NOT (public.connector_may('sources:read')
          OR (_kind = 'list_my_work' AND cardinality(coalesce(_source_ids, '{}')) = 0 AND _group_id IS NULL
              AND public.connector_may('drafts:write'))) THEN
    RAISE EXCEPTION 'Read your Sources is off for this tool.' USING ERRCODE = 'BGSCP';
  END IF;

  -- One tool's reads are counted one at a time, so parallel reads cannot all pass the count.
  PERFORM pg_advisory_xact_lock(hashtextextended('source_reads:' || _uid::text || ':' || _client, 0));

  DELETE FROM public.source_reads WHERE user_id = _uid AND at < now() - _keep;

  SELECT count(*), min(at) INTO _count, _oldest
    FROM public.source_reads
   WHERE user_id = _uid AND client_id = _client AND at > now() - interval '1 hour';
  IF _count >= _limit THEN
    RAISE EXCEPTION 'too many reads this hour' USING ERRCODE = 'BGCAP',
      DETAIL = jsonb_build_object('limit', _limit,
        'retry_after_seconds', greatest(1, ceil(extract(epoch FROM (_oldest + interval '1 hour' - now())))::int))::text;
  END IF;

  -- Only the caller's own sources and group are written down, whatever was passed.
  SELECT coalesce(array_agg(s.id ORDER BY s.id), '{}') INTO _ids
    FROM public.import_sources s
   WHERE s.id = ANY (coalesce(_source_ids, '{}')) AND s.user_id = _uid;
  SELECT g.id INTO _group FROM public.source_groups g WHERE g.id = _group_id AND g.user_id = _uid;

  INSERT INTO public.source_reads (user_id, client_id, tool, kind, source_ids, group_id)
  VALUES (_uid, left(_client, 200), public.connector_tool_name(_client), _kind, _ids, _group)
  RETURNING id INTO _id;

  RETURN jsonb_build_object('id', _id, 'reads_this_hour', _count + 1, 'limit', _limit);
END;
$$;

COMMENT ON FUNCTION public.log_source_read(text, uuid[], uuid) IS
  'MC-08, MC-14. Writes one row of the read log for the calling connected tool, after checking Read your Sources (or Compose drafts, for a list of drafts; or Prepare posts and replies, for the inbox) and counting its reads in the last hour (60). Removes the caller''s rows older than 90 days. Definer.';

REVOKE ALL ON FUNCTION public.log_source_read(text, uuid[], uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_source_read(text, uuid[], uuid) TO authenticated, service_role;
