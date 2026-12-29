-- =============================================================================
-- RE-06 — a draft written part by part, and big enough for a whole project
-- =============================================================================
-- NOT APPLIED. Written for Miles; never applied from a session. Safe to run twice. Additive: no stored row is changed, and
-- the only constraints dropped are composed_drafts_record_size (made wider) and source_reads_kind_check (one kind more),
-- to be made again. Apply after 20270116120000_re02_breakdowns.sql. It holds no BEGIN or COMMIT: the migration tool
-- manages the transaction.
--
--   1. public.draft_limits(): how big a draft can grow, in one place. The functions below read it.
--   2. composed_drafts.writing_since and .taken_over_at: a tool is still writing the draft, or the builder took it over.
--      A draft still being written can't be posted: a trigger on builds holds it, whatever sent the update.
--   3. The read log's seventh kind, draft, and the draft it was.
--   4. public.composed_draft_state: one of the caller's drafts as one value, with what the builder has changed. For a
--      read (Read your Sources, logged) or before a change (Compose drafts).
--   5. public.set_draft_writing: the tool says it is writing, or done; the builder takes the draft over, in one press.
--   6. public.update_composed_draft: TR-09's, with the same signature, grants and codes, and these changes beside its
--      four: add_part, add_session, add_nodes (a step with its pieces, or a piece), add_use and propose_link (a link), set_result,
--      move_step, set_gaps, set_classification, record and writing. All or none, as before.
--   7. public.declare_draft_file: MC-06's, reading the limits, with a limit on the files' size together.
--
-- Until this is applied, openbuilds_update_draft makes today's four changes and says that adding isn't available yet,
-- openbuilds_get_draft says it isn't available yet, and the composer shows what it shows today.
--
-- THE MIGRATIONS' RULE FOR THESE FUNCTIONS (MC-06): each is how a connected tool writes a draft, so its body names
-- refuse_connector in a comment, which MC-01's loop leaves alone, and calls connector_blocked() first.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. How big a draft can grow
-- ---------------------------------------------------------------------------
-- Measured in design/audits/re/re-06-before.md. MAX_DRAFT_CHARS, MAX_DRAFT_NODES, MAX_SESSIONS, MAX_FILES_PER_DRAFT and
-- MAX_DRAFT_FILES_BYTES say the same in supabase/functions/_shared/format/limits.ts, and a test holds the two together.
-- One send keeps create_composed_draft's own limits.
CREATE OR REPLACE FUNCTION public.draft_limits()
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT '{"chars": 800000, "nodes": 600, "sessions": 100, "files": 100, "files_bytes": 419430400}'::jsonb
$$;
COMMENT ON FUNCTION public.draft_limits() IS
  'RE-06. What a composed draft can grow to: characters its steps and pieces hold, steps and pieces, sessions, files, and the files'' bytes together.';
REVOKE ALL ON FUNCTION public.draft_limits() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.draft_limits() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. A draft being written
-- ---------------------------------------------------------------------------
ALTER TABLE public.composed_drafts ADD COLUMN IF NOT EXISTS writing_since TIMESTAMPTZ NULL;
ALTER TABLE public.composed_drafts ADD COLUMN IF NOT EXISTS taken_over_at TIMESTAMPTZ NULL;
COMMENT ON COLUMN public.composed_drafts.writing_since IS
  'RE-06. A connected tool is still writing this draft, since then: it can''t be posted. NULL once the tool says it is done or the builder takes it over.';
COMMENT ON COLUMN public.composed_drafts.taken_over_at IS
  'RE-06. When the builder took the draft over while a tool was writing it. A tool can''t mark it as being written again.';

-- A bigger draft has a bigger record: details, gaps and where each value came from.
ALTER TABLE public.composed_drafts DROP CONSTRAINT IF EXISTS composed_drafts_record_size;
ALTER TABLE public.composed_drafts ADD CONSTRAINT composed_drafts_record_size CHECK (
  octet_length(counts::text) + octet_length("values"::text) + octet_length(gaps::text) + octet_length(rebuilt::text)
  + octet_length(ai_written::text) + octet_length(skipped::text) + octet_length(classification::text) <= 1000000);

CREATE OR REPLACE FUNCTION public.refuse_posting_while_written()
RETURNS trigger
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.composed_drafts c WHERE c.build_id = NEW.id AND c.writing_since IS NOT NULL) THEN
    RAISE EXCEPTION 'This draft is still being written. Take it over before you post it.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.refuse_posting_while_written() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_builds_not_while_written ON public.builds;
CREATE TRIGGER trg_builds_not_while_written BEFORE UPDATE OF status ON public.builds
  FOR EACH ROW WHEN (OLD.status = 'draft' AND NEW.status IS DISTINCT FROM 'draft')
  EXECUTE FUNCTION public.refuse_posting_while_written();

-- ---------------------------------------------------------------------------
-- 3. The read log's seventh kind
-- ---------------------------------------------------------------------------
ALTER TABLE public.source_reads DROP CONSTRAINT IF EXISTS source_reads_kind_check;
ALTER TABLE public.source_reads ADD CONSTRAINT source_reads_kind_check
  CHECK (kind IN ('list_my_work', 'list_sources', 'get_source', 'list_notifications', 'get_notification_context', 'breakdown', 'draft'));
ALTER TABLE public.source_reads ADD COLUMN IF NOT EXISTS build_id UUID NULL REFERENCES public.builds(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_source_reads_build ON public.source_reads (build_id) WHERE build_id IS NOT NULL;
COMMENT ON COLUMN public.source_reads.kind IS
  'Which read: list_my_work, list_sources or get_source (MC-08); list_notifications or get_notification_context (MC-14); breakdown (RE-02), by a tool that didn''t start it; draft (RE-06).';
COMMENT ON COLUMN public.source_reads.build_id IS 'RE-06. For a read of a draft: which. NULL once it is deleted.';

-- ---------------------------------------------------------------------------
-- 4. One draft, as one value
-- ---------------------------------------------------------------------------
-- BGBLK blocked · BGAUT not signed in · BGSCP Read your Sources is off · BGSWT Compose drafts is off · BGNOF no such draft
-- of the caller's (or, before a change, none a tool composed) · BGPUB it is posted · BGARG a word it doesn't know.
CREATE OR REPLACE FUNCTION public.composed_draft_state(_draft_id uuid, _for text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _build  public.builds%ROWTYPE;
  _rec    public.composed_drafts%ROWTYPE;
  _found  boolean;
BEGIN
  -- Not refuse_connector(): connected tools are who this is for. A revoked one is refused here, first.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF _for IS NULL OR _for NOT IN ('read', 'change') THEN RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG'; END IF;
  IF _for = 'read' AND NOT public.connector_may('sources:read') THEN
    RAISE EXCEPTION 'Read your Sources is off for this tool.' USING ERRCODE = 'BGSCP';
  END IF;
  IF _for = 'change' AND NOT public.connector_may('drafts:write') THEN
    RAISE EXCEPTION 'Compose drafts is off for this tool.' USING ERRCODE = 'BGSWT';
  END IF;

  SELECT * INTO _build FROM public.builds b WHERE b.id = _draft_id AND b.creator_id = _uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGNOF'; END IF;
  IF _build.status <> 'draft' THEN RAISE EXCEPTION 'not a draft' USING ERRCODE = 'BGPUB'; END IF;
  SELECT * INTO _rec FROM public.composed_drafts c WHERE c.build_id = _draft_id AND c.user_id = _uid;
  _found := FOUND;
  IF _for = 'change' AND NOT _found THEN RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGNOF'; END IF;

  -- One row an hour for one tool and one draft, so reading a long draft page by page is one read.
  IF _for = 'read' AND _client IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('source_reads:' || _uid::text || ':' || _client, 0));
    DELETE FROM public.source_reads WHERE user_id = _uid AND at < now() - interval '90 days';  -- READ_LOG_DAYS
    IF NOT EXISTS (SELECT 1 FROM public.source_reads r WHERE r.user_id = _uid AND r.client_id = left(_client, 200)
                      AND r.kind = 'draft' AND r.build_id = _draft_id AND r.at > now() - interval '1 hour') THEN
      INSERT INTO public.source_reads (user_id, client_id, tool, kind, build_id)
      VALUES (_uid, left(_client, 200), public.connector_tool_name(_client), 'draft', _draft_id);
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'build', jsonb_build_object('title', _build.title, 'outcome', _build.outcome, 'made_for', to_jsonb(_build.made_for),
      'live_url', _build.live_url, 'making', coalesce(_build.making, '{}'::jsonb)),
    'record', CASE WHEN _found THEN jsonb_build_object('revision', _rec.revision, 'composed_by', _rec.composed_by, 'counts', _rec.counts, 'values', _rec."values",
      'gaps', _rec.gaps, 'classification', _rec.classification, 'skipped', _rec.skipped,
      'writing', _rec.writing_since IS NOT NULL, 'taken_over', _rec.taken_over_at IS NOT NULL) END,
    'breakdown_id', (SELECT d.id FROM public.breakdowns d WHERE d.build_id = _draft_id AND d.user_id = _uid ORDER BY d.worked_at DESC LIMIT 1),
    'nodes', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'parent_id', n.parent_id, 'position', n.position, 'type', n.type,
                'title', n.title, 'payload', n.payload, 'key', n.source_ref -> 'composed' ->> 'key',
                'values', coalesce(n.source_ref -> 'composed' -> 'values', '{}'::jsonb),
                'changed', n.source_ref -> 'composed' ->> 'sha' IS NOT NULL AND md5(n.payload::text) <> (n.source_ref -> 'composed' ->> 'sha'))
                ORDER BY n.parent_id IS NOT NULL, n.position, n.id), '[]'::jsonb)
              FROM public.build_nodes n WHERE n.build_id = _draft_id),
    'events', (SELECT coalesce(jsonb_agg(jsonb_build_object('kind', e.kind, 'text', e.payload ->> 'text', 'node_id', e.payload ->> 'node_id') ORDER BY e.ordinal), '[]'::jsonb)
              FROM public.build_events e WHERE e.build_id = _draft_id AND e.visibility <> 'hidden'));
END;
$$;
COMMENT ON FUNCTION public.composed_draft_state(uuid, text) IS
  'RE-06. One of the caller''s drafts as one value, with what the builder has changed since a tool wrote it. A read by a connected tool needs Read your Sources and is logged; before a change, Compose drafts and a draft a tool composed.';
REVOKE ALL ON FUNCTION public.composed_draft_state(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.composed_draft_state(uuid, text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Still writing, done, or taken over
-- ---------------------------------------------------------------------------
-- A connected tool marks a draft it composed as being written, or done. The builder, in the browser, takes it over: the
-- revision goes up, so the tool's next change is stale and says so. BGNOF, BGPUB, BGBLK, BGAUT, BGSWT as above; BGTKN the
-- builder has taken it over; BGARG the browser asking for a draft to be written.
CREATE OR REPLACE FUNCTION public.set_draft_writing(_draft_id uuid, _writing boolean)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _rec    public.composed_drafts%ROWTYPE;
BEGIN
  -- Not refuse_connector(): a connected tool says it is still writing the draft it composed.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF NOT public.connector_may('drafts:write') THEN RAISE EXCEPTION 'Compose drafts is off for this tool.' USING ERRCODE = 'BGSWT'; END IF;
  IF _writing IS NULL OR (_writing AND _client IS NULL) THEN RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG'; END IF;

  SELECT * INTO _rec FROM public.composed_drafts WHERE build_id = _draft_id AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGNOF'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _draft_id AND b.creator_id = _uid AND b.status = 'draft') THEN
    RAISE EXCEPTION 'not a draft' USING ERRCODE = 'BGPUB';
  END IF;

  IF _writing THEN
    IF _rec.taken_over_at IS NOT NULL THEN RAISE EXCEPTION 'taken over by the builder' USING ERRCODE = 'BGTKN'; END IF;
    UPDATE public.composed_drafts SET writing_since = coalesce(writing_since, now()) WHERE build_id = _draft_id;
  ELSIF _rec.writing_since IS NOT NULL THEN
    UPDATE public.composed_drafts
       SET writing_since = NULL,
           taken_over_at = CASE WHEN _client IS NULL THEN now() ELSE taken_over_at END,
           revision = revision + CASE WHEN _client IS NULL THEN 1 ELSE 0 END,
           updated_at = now()
     WHERE build_id = _draft_id
    RETURNING revision INTO _rec.revision;
  END IF;
  RETURN jsonb_build_object('build_id', _draft_id, 'revision', _rec.revision, 'writing', _writing);
END;
$$;
COMMENT ON FUNCTION public.set_draft_writing(uuid, boolean) IS
  'RE-06. A connected tool marks its draft as being written, or done; the builder takes it over from the browser, which makes the tool''s next change stale.';
REVOKE ALL ON FUNCTION public.set_draft_writing(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_draft_writing(uuid, boolean) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Changing a composed draft, and adding to it
-- ---------------------------------------------------------------------------
-- Four small helpers, SECURITY INVOKER and callable by nobody: only update_composed_draft, which runs as its owner, uses them.

-- A step or piece by the key it was composed with; one the builder made, by "n-" and its id.
CREATE OR REPLACE FUNCTION public.composed_node_id(_build uuid, _key text)
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT n.id FROM public.build_nodes n
   WHERE n.build_id = _build AND (n.source_ref -> 'composed' ->> 'key' = _key OR (_key LIKE 'n-%' AND n.id::text = substr(_key, 3)))
   ORDER BY n.source_ref -> 'composed' ->> 'key' IS NOT DISTINCT FROM _key DESC LIMIT 1
$$;

-- A session by its own key, or by the key it was composed with.
CREATE OR REPLACE FUNCTION public.composed_session_key(_build uuid, _key text)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT m.key FROM public.builds b, LATERAL jsonb_each(coalesce(b.making -> 'sessions_meta', '{}'::jsonb)) AS m(key, value)
   WHERE b.id = _build AND (m.key = _key OR m.value ->> 'composed_key' = _key)
   ORDER BY m.key = _key DESC LIMIT 1
$$;

-- Room for _n more at the top level from _at on. One position holds one node, so the rows after it step aside first.
CREATE OR REPLACE FUNCTION public.composed_make_room(_build uuid, _at integer, _n integer)
RETURNS void
LANGUAGE sql
VOLATILE
SET search_path = ''
AS $$
  UPDATE public.build_nodes SET position = -(position + _n) - 1 WHERE build_id = _build AND parent_id IS NULL AND position >= _at;
  UPDATE public.build_nodes SET position = -position - 1 WHERE build_id = _build AND parent_id IS NULL AND position < 0;
$$;

-- Where something new goes at the top level: after a step and what it brought back, first in its session, or after the
-- session's last step. A piece no step brought back stays after the steps, and the Result stays last.
CREATE OR REPLACE FUNCTION public.composed_place(_build uuid, _session text, _after uuid, _first boolean)
RETURNS integer
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  _p     integer;
  _own   uuid := _after;
  _order jsonb;
BEGIN
  IF _after IS NOT NULL THEN
    SELECT n.position INTO _p FROM public.build_nodes n WHERE n.id = _after;
  ELSIF NOT _first THEN
    SELECT n.id, n.position INTO _own, _p FROM public.build_nodes n
     WHERE n.build_id = _build AND n.parent_id IS NULL AND n.position IS NOT NULL AND n.payload ->> 'session' = _session
       AND n.type IN ('prompt', 'manual_step', 'eval_run')
     ORDER BY n.position DESC LIMIT 1;
  END IF;
  IF _p IS NULL THEN
    SELECT min(n.position) INTO _p FROM public.build_nodes n
     WHERE n.build_id = _build AND n.parent_id IS NULL AND n.payload ->> 'session' = _session AND NOT n.payload ? 'setup';
    IF _p IS NOT NULL THEN RETURN _p; END IF;
    _own := NULL;
    SELECT max(n.position) INTO _p FROM public.build_nodes n
     WHERE n.build_id = _build AND n.parent_id IS NULL AND n.payload ->> 'session' = _session;
    IF _p IS NULL THEN
      SELECT coalesce(b.making -> 'session_order', '[]'::jsonb) INTO _order FROM public.builds b WHERE b.id = _build;
      SELECT max(n.position) INTO _p FROM public.build_nodes n
       WHERE n.build_id = _build AND n.parent_id IS NULL AND n.payload ->> 'session' IN (
         SELECT o.value FROM jsonb_array_elements_text(_order) WITH ORDINALITY AS o(value, at)
          WHERE o.at < (SELECT s.at FROM jsonb_array_elements_text(_order) WITH ORDINALITY AS s(value, at) WHERE s.value = _session LIMIT 1));
      IF _p IS NULL THEN RETURN 0; END IF;
    END IF;
  END IF;
  RETURN coalesce(
    (SELECT min(n.position) FROM public.build_nodes n
      WHERE n.build_id = _build AND n.parent_id IS NULL AND n.position > _p
        AND (_own IS NULL OR n.payload ->> 'made_by' IS DISTINCT FROM _own::text)),
    (SELECT max(n.position) + 1 FROM public.build_nodes n WHERE n.build_id = _build AND n.parent_id IS NULL), 0);
END;
$$;

REVOKE ALL ON FUNCTION public.composed_node_id(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.composed_session_key(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.composed_make_room(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.composed_place(uuid, text, uuid, boolean) FROM PUBLIC, anon, authenticated;

-- _patches is patchesOf's or changeDraft's output (supabase/functions/_shared/format/). All or nothing. Raises BGNOF (no such
-- draft of the caller's), BGPUB (it is no longer a draft), BGKEY (a key the draft does not hold, or one it already does),
-- BGTYP (another kind, or one the registry lacks), BGEDT (the builder changed it), BGBIG (past draft_limits).
CREATE OR REPLACE FUNCTION public.update_composed_draft(_draft_id uuid, _base_revision integer, _patches jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid     uuid := (SELECT auth.uid());
  _rec     public.composed_drafts%ROWTYPE;
  _p       jsonb;
  _op      text;
  _node    public.build_nodes%ROWTYPE;
  _payload jsonb;
  _changed int := 0;
  _at      int := -1;
  _desc_ai boolean := NULL;
  _limits  jsonb := public.draft_limits();
  _grew    boolean := false;
  _bigger  boolean := false;
  _n       jsonb;
  _e       jsonb;
  _id      uuid;
  _parent  uuid;
  _maker   uuid;
  _session text;
  _after   uuid;
  _pos     int;
  _i       int;
  _making  jsonb;
  _order   jsonb;
  _block   uuid[];
  _size    bigint;
BEGIN
  -- Not refuse_connector(): a connected tool changes the drafts it composed (MC-06). Revoked tools are refused here.
  IF public.connector_blocked() THEN
    RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK';
  END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  -- Two hundred changes, and the record and writing that go with them.
  IF jsonb_typeof(_patches) IS DISTINCT FROM 'array' OR jsonb_array_length(_patches) > 202 OR octet_length(_patches::text) > 5242880 THEN
    RAISE EXCEPTION 'malformed patches' USING ERRCODE = 'BGARG';
  END IF;

  SELECT * INTO _rec FROM public.composed_drafts WHERE build_id = _draft_id AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGNOF'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _draft_id AND b.creator_id = _uid AND b.status = 'draft') THEN
    RAISE EXCEPTION 'not a draft' USING ERRCODE = 'BGPUB';
  END IF;

  -- A stale base changes nothing and says where the draft is now.
  IF _base_revision IS DISTINCT FROM _rec.revision THEN
    RETURN jsonb_build_object('build_id', _draft_id, 'revision', _rec.revision, 'stale', true, 'changed', 0);
  END IF;

  FOR _p IN SELECT value FROM jsonb_array_elements(_patches) LOOP
    _at := _at + 1;
    _op := _p ->> 'op';
    IF _op = 'set_title' THEN
      IF btrim(coalesce(_p ->> 'value', '')) = '' THEN RAISE EXCEPTION 'title' USING ERRCODE = 'BGARG'; END IF;
      UPDATE public.builds SET title = left(btrim(_p ->> 'value'), 200) WHERE id = _draft_id;
      _rec."values" := _rec."values" || jsonb_build_object('title', coalesce(_p -> 'origin', '{}'::jsonb));
    ELSIF _op = 'set_description' THEN
      UPDATE public.builds SET outcome = left(_p ->> 'value', 4000) WHERE id = _draft_id;
      _rec."values" := _rec."values" || jsonb_build_object('description', coalesce(_p -> 'origin', '{}'::jsonb));
      _desc_ai := coalesce(_p -> 'origin' ->> 'source', '') = 'ai_written' AND coalesce(_p ->> 'value', '') <> '';

    ELSIF _op IN ('replace', 'remove') THEN
      SELECT * INTO _node FROM public.build_nodes n
       WHERE n.build_id = _draft_id AND n.source_ref -> 'composed' ->> 'key' = _p ->> 'key'
       FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'key' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
      END IF;
      -- What the builder changed in the composer is theirs: a composed node changed since it was written is left alone.
      IF md5(_node.payload::text) IS DISTINCT FROM (_node.source_ref -> 'composed' ->> 'sha') THEN
        RAISE EXCEPTION 'changed by the builder' USING ERRCODE = 'BGEDT', DETAIL = json_build_object('index', _at)::text;
      END IF;
      IF _op = 'remove' THEN
        DELETE FROM public.build_nodes WHERE id = _node.id;
        _rec.rebuilt := (SELECT coalesce(jsonb_agg(r), '[]'::jsonb) FROM jsonb_array_elements(_rec.rebuilt) r WHERE r ->> 'node_id' <> _node.id::text);
        _rec."values" := _rec."values" #- ARRAY['by_key', _p ->> 'key'];
      ELSE
        IF (_p ->> 'type') IS DISTINCT FROM _node.type OR jsonb_typeof(_p -> 'payload') IS DISTINCT FROM 'object' THEN
          RAISE EXCEPTION 'type' USING ERRCODE = 'BGTYP', DETAIL = json_build_object('index', _at)::text;
        END IF;
        -- Content changes; where it sits does not.
        _payload := (_p -> 'payload') - ARRAY['session', 'made_by', 'uses', 'setup', 'tried_with', 'order', 'step', 'unplaced']
          || (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(_node.payload) AS e(k, v)
               WHERE k IN ('session', 'made_by', 'uses', 'setup', 'tried_with', 'order', 'step', 'unplaced'));
        UPDATE public.build_nodes
           SET payload = _payload,
               title = CASE WHEN _p ? 'title' THEN left(_p ->> 'title', 500) ELSE title END,
               source_ref = jsonb_build_object('composed', jsonb_build_object(
                 'key', _p ->> 'key', 'values', coalesce(_p -> 'values', '{}'::jsonb), 'sha', md5(_payload::text)))
         WHERE id = _node.id;
        _bigger := true;
        -- A prompt that is now quoted is no longer rebuilt.
        IF coalesce(_p -> 'values' -> 'text' ->> 'source', '') <> 'rebuilt' THEN
          _rec.rebuilt := (SELECT coalesce(jsonb_agg(r), '[]'::jsonb) FROM jsonb_array_elements(_rec.rebuilt) r WHERE r ->> 'node_id' <> _node.id::text);
        END IF;
        -- Whose words it holds now.
        IF _p ? 'ai_written' THEN
          _rec.ai_written := (_rec.ai_written - _node.id::text) || CASE WHEN (_p ->> 'ai_written')::boolean THEN to_jsonb(_node.id::text) ELSE '[]'::jsonb END;
        END IF;
      END IF;

    ELSIF _op = 'add_part' THEN
      -- { key, name }, after the parts there are.
      SELECT coalesce(b.making, '{}'::jsonb) INTO _making FROM public.builds b WHERE b.id = _draft_id FOR UPDATE;
      IF coalesce(_p ->> 'key', '') = '' OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(coalesce(_making -> 'workstreams', '[]'::jsonb)) w WHERE w ->> 'key' = _p ->> 'key') THEN
        RAISE EXCEPTION 'part key' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
      END IF;
      UPDATE public.builds SET making = _making || jsonb_build_object('workstreams', coalesce(_making -> 'workstreams', '[]'::jsonb)
          || jsonb_build_array(jsonb_build_object('key', _p ->> 'key', 'name', left(coalesce(_p ->> 'name', ''), 200))))
       WHERE id = _draft_id;

    ELSIF _op = 'add_session' THEN
      -- { key, after: a session's key or null for first, absent for last, meta, part: its key, nodes, events }
      IF coalesce(_p ->> 'key', '') = '' OR public.composed_session_key(_draft_id, _p ->> 'key') IS NOT NULL THEN
        RAISE EXCEPTION 'session key' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
      END IF;
      SELECT coalesce(b.making, '{}'::jsonb) INTO _making FROM public.builds b WHERE b.id = _draft_id FOR UPDATE;
      _order := coalesce(_making -> 'session_order', '[]'::jsonb);
      IF jsonb_array_length(_order) >= (_limits ->> 'sessions')::int THEN
        RAISE EXCEPTION 'too large' USING ERRCODE = 'BGBIG', DETAIL = json_build_object('what', 'sessions', 'limit', (_limits ->> 'sessions')::int)::text;
      END IF;
      IF NOT _p ? 'after' THEN _i := jsonb_array_length(_order);
      ELSIF (_p ->> 'after') IS NULL THEN _i := 0;
      ELSE
        SELECT o.at::int INTO _i FROM jsonb_array_elements_text(_order) WITH ORDINALITY AS o(value, at)
         WHERE o.value = public.composed_session_key(_draft_id, _p ->> 'after');
        IF _i IS NULL THEN RAISE EXCEPTION 'session named' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text; END IF;
      END IF;
      _session := 'typed-' || gen_random_uuid()::text;
      -- build_sessions holds the same order: the place after the one it follows.
      SELECT CASE WHEN _i = 0 THEN (SELECT min(s.position) FROM public.build_sessions s WHERE s.build_id = _draft_id)
                  ELSE (SELECT s.position + 1 FROM public.build_sessions s WHERE s.build_id = _draft_id AND s.session_key = _order ->> (_i - 1)) END INTO _pos;
      _pos := coalesce(_pos, (SELECT max(s.position) + 1 FROM public.build_sessions s WHERE s.build_id = _draft_id), 0);
      UPDATE public.build_sessions SET position = -(position + 1) - 1 WHERE build_id = _draft_id AND position >= _pos;
      UPDATE public.build_sessions SET position = -position - 1 WHERE build_id = _draft_id AND position < 0;
      INSERT INTO public.build_sessions (build_id, session_key, import_id, position, collapsed) VALUES (_draft_id, _session, NULL, _pos, false);
      _making := _making
        || jsonb_build_object('session_order', jsonb_insert(_order, ARRAY[_i::text], to_jsonb(_session)))
        || jsonb_build_object('sessions_meta', coalesce(_making -> 'sessions_meta', '{}'::jsonb) || jsonb_build_object(_session,
             (coalesce(_p -> 'meta', '{}'::jsonb) - ARRAY['workstream', 'proposed_links']) || jsonb_build_object('composed_key', _p ->> 'key')
             || CASE WHEN _p ->> 'part' IS NOT NULL THEN jsonb_build_object('workstream', _p ->> 'part') ELSE '{}'::jsonb END));
      IF _p ->> 'part' IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(coalesce(_making -> 'workstreams', '[]'::jsonb)) w WHERE w ->> 'key' = _p ->> 'part') THEN
        RAISE EXCEPTION 'part named' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
      END IF;
      UPDATE public.builds SET making = _making WHERE id = _draft_id;
      _after := NULL;
      _grew := true;

    ELSIF _op = 'add_nodes' THEN
      -- A step and its pieces: { session, after: a step's key or null for first, absent for last, nodes, events }. A piece of a
      -- step already here: { step, nodes }, after what that step brought back so far.
      _after := NULL;
      IF _p ? 'step' THEN
        _after := public.composed_node_id(_draft_id, _p ->> 'step');
        SELECT n.payload ->> 'session' INTO _session FROM public.build_nodes n WHERE n.id = _after AND n.parent_id IS NULL;
      ELSE
        _session := public.composed_session_key(_draft_id, _p ->> 'session');
        IF (_p ->> 'after') IS NOT NULL THEN
          _after := public.composed_node_id(_draft_id, _p ->> 'after');
          IF NOT EXISTS (SELECT 1 FROM public.build_nodes n WHERE n.id = _after AND n.parent_id IS NULL AND n.payload ->> 'session' = _session) THEN
            _session := NULL;
          END IF;
        END IF;
      END IF;
      IF _session IS NULL THEN RAISE EXCEPTION 'place named' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text; END IF;
      _grew := true;

    ELSIF _op = 'add_use' THEN
      -- A link: the step or piece that uses something names it. { key, use: { kind, key } }
      _id := public.composed_node_id(_draft_id, _p -> 'use' ->> 'key');
      SELECT * INTO _node FROM public.build_nodes n WHERE n.id = public.composed_node_id(_draft_id, _p ->> 'key') FOR UPDATE;
      IF NOT FOUND OR _id IS NULL THEN RAISE EXCEPTION 'link named' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text; END IF;
      IF md5(_node.payload::text) IS DISTINCT FROM (_node.source_ref -> 'composed' ->> 'sha') THEN
        RAISE EXCEPTION 'changed by the builder' USING ERRCODE = 'BGEDT', DETAIL = json_build_object('index', _at)::text;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_node.payload -> 'uses', '[]'::jsonb)) u WHERE u ->> 'node_id' = _id::text) THEN
        _payload := _node.payload || jsonb_build_object('uses', coalesce(_node.payload -> 'uses', '[]'::jsonb)
          || jsonb_build_array(jsonb_build_object('kind', coalesce(_p -> 'use' ->> 'kind', 'output'), 'node_id', _id::text)));
        UPDATE public.build_nodes SET payload = _payload, source_ref = jsonb_set(source_ref, '{composed,sha}', to_jsonb(md5(_payload::text))) WHERE id = _node.id;
      END IF;

    ELSIF _op = 'propose_link' THEN
      -- How the work fits together is proposed on the first session, for the builder to keep (LP-07).
      IF jsonb_typeof(_p -> 'link') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'link' USING ERRCODE = 'BGARG'; END IF;
      SELECT b.making INTO _making FROM public.builds b WHERE b.id = _draft_id FOR UPDATE;
      _session := _making -> 'session_order' ->> 0;
      IF _session IS NULL OR NOT coalesce(_making -> 'sessions_meta', '{}'::jsonb) ? _session THEN
        RAISE EXCEPTION 'no session' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
      END IF;
      UPDATE public.builds
         SET making = jsonb_set(_making, ARRAY['sessions_meta', _session, 'proposed_links'],
               coalesce(_making -> 'sessions_meta' -> _session -> 'proposed_links', '[]'::jsonb) || jsonb_build_array(_p -> 'link'))
       WHERE id = _draft_id;

    ELSIF _op = 'set_result' THEN
      -- { payload, values, live_url }
      IF jsonb_typeof(_p -> 'payload') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'payload' USING ERRCODE = 'BGARG'; END IF;
      _payload := (_p -> 'payload') - ARRAY['session', 'made_by', 'uses', 'setup', 'tried_with', 'order', 'step', 'unplaced'];
      SELECT * INTO _node FROM public.build_nodes n WHERE n.build_id = _draft_id AND n.type = 'result' ORDER BY n.position NULLS LAST LIMIT 1 FOR UPDATE;
      IF FOUND AND md5(_node.payload::text) IS DISTINCT FROM (_node.source_ref -> 'composed' ->> 'sha') THEN
        RAISE EXCEPTION 'changed by the builder' USING ERRCODE = 'BGEDT', DETAIL = json_build_object('index', _at)::text;
      END IF;
      IF _node.id IS NOT NULL THEN
        UPDATE public.build_nodes SET payload = _payload,
               source_ref = jsonb_build_object('composed', jsonb_build_object('key', 'result', 'values', coalesce(_p -> 'values', '{}'::jsonb), 'sha', md5(_payload::text)))
         WHERE id = _node.id;
      ELSE
        INSERT INTO public.build_nodes (build_id, parent_id, position, type, payload, source_ref)
        SELECT _draft_id, NULL, coalesce(max(n.position) + 1, 0), 'result', _payload,
               jsonb_build_object('composed', jsonb_build_object('key', 'result', 'values', coalesce(_p -> 'values', '{}'::jsonb), 'sha', md5(_payload::text)))
          FROM public.build_nodes n WHERE n.build_id = _draft_id AND n.parent_id IS NULL;
      END IF;
      _rec."values" := (_rec."values" - 'result') || CASE WHEN _p -> 'values' ? 'summary' THEN jsonb_build_object('result', _p -> 'values' -> 'summary') ELSE '{}'::jsonb END;
      UPDATE public.builds SET live_url = left(_p ->> 'live_url', 2000) WHERE id = _draft_id;
      _bigger := true;

    ELSIF _op = 'move_step' THEN
      -- { key, session, after: a step's key or null for first, absent for last }. What the step brought back goes with it.
      _id := public.composed_node_id(_draft_id, _p ->> 'key');
      _session := public.composed_session_key(_draft_id, _p ->> 'session');
      _after := CASE WHEN (_p ->> 'after') IS NOT NULL THEN public.composed_node_id(_draft_id, _p ->> 'after') END;
      SELECT * INTO _node FROM public.build_nodes n WHERE n.id = _id AND n.parent_id IS NULL AND n.position IS NOT NULL
         AND n.type IN ('prompt', 'manual_step', 'eval_run') FOR UPDATE;
      IF NOT FOUND OR _session IS NULL OR _after = _id OR ((_p ->> 'after') IS NOT NULL AND NOT EXISTS (
           SELECT 1 FROM public.build_nodes n WHERE n.id = _after AND n.parent_id IS NULL AND n.payload ->> 'session' = _session)) THEN
        RAISE EXCEPTION 'step named' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
      END IF;
      SELECT array_agg(n.id ORDER BY n.id <> _id, n.position) INTO _block FROM public.build_nodes n
       WHERE n.build_id = _draft_id AND n.parent_id IS NULL AND n.position IS NOT NULL AND (n.id = _id OR n.payload ->> 'made_by' = _id::text);
      -- In another session, what each holds changes too: one the builder changed stays where it is.
      IF _node.payload ->> 'session' IS DISTINCT FROM _session THEN
        IF EXISTS (SELECT 1 FROM public.build_nodes n WHERE n.build_id = _draft_id AND (n.id = ANY (_block) OR n.parent_id = ANY (_block))
                      AND md5(n.payload::text) IS DISTINCT FROM (n.source_ref -> 'composed' ->> 'sha')) THEN
          RAISE EXCEPTION 'changed by the builder' USING ERRCODE = 'BGEDT', DETAIL = json_build_object('index', _at)::text;
        END IF;
        UPDATE public.build_nodes n SET payload = n.payload || jsonb_build_object('session', _session),
               source_ref = jsonb_set(n.source_ref, '{composed,sha}', to_jsonb(md5((n.payload || jsonb_build_object('session', _session))::text)))
         WHERE n.build_id = _draft_id AND (n.id = ANY (_block) OR n.parent_id = ANY (_block));
      END IF;
      -- Out of the order, then back in at its new place.
      UPDATE public.build_nodes SET position = NULL WHERE id = ANY (_block);
      _pos := public.composed_place(_draft_id, _session, _after, _p ? 'after' AND _after IS NULL);
      PERFORM public.composed_make_room(_draft_id, _pos, cardinality(_block));
      UPDATE public.build_nodes n SET position = _pos + array_position(_block, n.id) - 1 WHERE n.id = ANY (_block);

    ELSIF _op = 'set_gaps' THEN
      IF jsonb_typeof(_p -> 'gaps') IS DISTINCT FROM 'array' OR jsonb_array_length(_p -> 'gaps') > 500 THEN RAISE EXCEPTION 'gaps' USING ERRCODE = 'BGARG'; END IF;
      -- A breakdown's own gaps (RE-02) are written by join_breakdown_draft and stay.
      _rec.gaps := (SELECT coalesce(jsonb_agg(jsonb_build_object('text', left(g ->> 'text', 1000), 'node_id', public.composed_node_id(_draft_id, g ->> 'where')) ORDER BY o), '[]'::jsonb)
                      FROM jsonb_array_elements(_p -> 'gaps') WITH ORDINALITY AS a(g, o) 
                      WHERE coalesce(g ->> 'text', '') <> ''
                        AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(_rec.gaps) h WHERE h ? 'breakdown' AND h ->> 'text' = g ->> 'text'))
                || (SELECT coalesce(jsonb_agg(g), '[]'::jsonb) FROM jsonb_array_elements(_rec.gaps) g WHERE g ? 'breakdown');

    ELSIF _op = 'set_classification' THEN
      IF jsonb_typeof(_p -> 'classification') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'classification' USING ERRCODE = 'BGARG'; END IF;
      _rec.classification := _p -> 'classification';

    ELSIF _op = 'record' THEN
      -- What the server worked out from the draft as it now is: { counts, by_key, skipped, secrets, made_with }.
      IF jsonb_typeof(_p -> 'counts') = 'object' THEN _rec.counts := _p -> 'counts'; END IF;
      IF jsonb_typeof(_p -> 'by_key') = 'object' THEN
        -- One written again with nothing to note has none any more.
        _rec."values" := jsonb_set(_rec."values", '{by_key}', (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb)
          FROM jsonb_each(coalesce(_rec."values" -> 'by_key', '{}'::jsonb) || (_p -> 'by_key')) AS e(k, v) WHERE v <> '{}'::jsonb));
      END IF;
      _rec.skipped := _rec.skipped || coalesce(_p -> 'skipped', '[]'::jsonb);
      _rec.secrets := (SELECT coalesce(jsonb_agg(jsonb_build_object('kind', k, 'count', n)), '[]'::jsonb) FROM (
        SELECT s ->> 'kind' AS k, sum((s ->> 'count')::int) AS n FROM jsonb_array_elements(_rec.secrets || coalesce(_p -> 'secrets', '[]'::jsonb)) s GROUP BY 1) x);
      IF jsonb_array_length(coalesce(_p -> 'made_with', '[]'::jsonb)) > 0 THEN
        _rec.tools := (SELECT array_agg(v) FROM (SELECT v, min(o) FROM (
            SELECT v, o FROM unnest(_rec.tools) WITH ORDINALITY AS a(v, o)
            UNION ALL SELECT left(v, 64), 1000 + o FROM jsonb_array_elements_text(_p -> 'made_with') WITH ORDINALITY AS b(v, o)) y GROUP BY v ORDER BY 2 LIMIT 100) z);
        UPDATE public.builds SET made_with = (SELECT array_agg(v) FROM (SELECT v, min(o) FROM (
            SELECT v, o FROM unnest(made_with) WITH ORDINALITY AS a(v, o)
            UNION ALL SELECT left(v, 64), 1000 + o FROM jsonb_array_elements_text(_p -> 'made_with') WITH ORDINALITY AS b(v, o)) y GROUP BY v ORDER BY 2 LIMIT 20) z)
         WHERE id = _draft_id;
      END IF;

    ELSIF _op = 'writing' AND _p -> 'value' = 'false'::jsonb THEN
      _rec.writing_since := NULL;
    ELSE
      RAISE EXCEPTION 'op' USING ERRCODE = 'BGARG', DETAIL = json_build_object('index', _at)::text;
    END IF;

    -- What a new session or a new step holds, written as create_composed_draft writes it.
    IF _op IN ('add_session', 'add_nodes') THEN
      SELECT count(*) INTO _i FROM jsonb_array_elements(coalesce(_p -> 'nodes', '[]'::jsonb)) n WHERE n ->> 'parent' IS NULL;
      IF _i > 0 THEN
        _pos := public.composed_place(_draft_id, _session, _after, _op = 'add_nodes' AND _p ? 'after' AND _after IS NULL);
        PERFORM public.composed_make_room(_draft_id, _pos, _i);
      END IF;
      FOR _n IN
        SELECT value FROM jsonb_array_elements(coalesce(_p -> 'nodes', '[]'::jsonb)) WITH ORDINALITY n ORDER BY (value ->> 'parent') IS NOT NULL, ordinality
      LOOP
        IF coalesce(_n ->> 'key', '') = '' OR public.composed_node_id(_draft_id, _n ->> 'key') IS NOT NULL THEN
          RAISE EXCEPTION 'key' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM public.node_types t WHERE t.key = _n ->> 'type') THEN
          RAISE EXCEPTION 'node type' USING ERRCODE = 'BGTYP', DETAIL = json_build_object('index', _at)::text;
        END IF;
        IF jsonb_typeof(_n -> 'payload') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'payload' USING ERRCODE = 'BGARG'; END IF;
        _parent := public.composed_node_id(_draft_id, _n ->> 'parent');
        _maker := public.composed_node_id(_draft_id, _n ->> 'made_by');
        -- A step is a top-level node of this draft: nesting is one level, as SW-02 stores it.
        IF (_n ->> 'parent' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.build_nodes b WHERE b.id = _parent AND b.parent_id IS NULL))
           OR (_n ->> 'made_by' IS NOT NULL AND _maker IS NULL) THEN
          RAISE EXCEPTION 'step named' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
        END IF;
        _payload := (_n -> 'payload') - ARRAY['session', 'made_by', 'uses', 'setup', 'tried_with']
          || jsonb_build_object('session', _session)
          || CASE WHEN _maker IS NOT NULL THEN jsonb_build_object('made_by', _maker::text) ELSE '{}'::jsonb END
          || CASE WHEN (_n ->> 'setup') IS NOT NULL THEN jsonb_build_object('setup', jsonb_build_object('session', _session, 'kind', _n ->> 'setup')) ELSE '{}'::jsonb END;
        _i := CASE WHEN _parent IS NULL THEN _pos ELSE coalesce((_n ->> 'position')::int, 0) END;
        IF _parent IS NULL THEN _pos := _pos + 1;
        ELSIF EXISTS (SELECT 1 FROM public.build_nodes b WHERE b.parent_id = _parent AND b.position = _i) THEN
          SELECT max(b.position) + 1 INTO _i FROM public.build_nodes b WHERE b.parent_id = _parent;
        END IF;
        INSERT INTO public.build_nodes (build_id, parent_id, position, type, title, payload, source_ref)
        VALUES (_draft_id, _parent, _i, _n ->> 'type', left(_n ->> 'title', 500), _payload,
          jsonb_build_object('composed', jsonb_build_object('key', _n ->> 'key', 'values', coalesce(_n -> 'values', '{}'::jsonb), 'sha', md5(_payload::text))))
        RETURNING id INTO _id;
        IF coalesce((_n ->> 'rebuilt')::boolean, false) THEN
          _rec.rebuilt := _rec.rebuilt || jsonb_build_array(jsonb_build_object('key', _n ->> 'key', 'node_id', _id, 'settled', NULL));
        END IF;
        IF coalesce((_n ->> 'ai_written')::boolean, false) THEN _rec.ai_written := _rec.ai_written || to_jsonb(_id::text); END IF;
      END LOOP;
      -- The commands a Check was tried with, now that every one of them is here.
      FOR _n IN SELECT value FROM jsonb_array_elements(coalesce(_p -> 'nodes', '[]'::jsonb)) WHERE jsonb_array_length(coalesce(value -> 'tried_with', '[]'::jsonb)) > 0 LOOP
        IF EXISTS (SELECT 1 FROM jsonb_array_elements_text(_n -> 'tried_with') k WHERE public.composed_node_id(_draft_id, k) IS NULL) THEN
          RAISE EXCEPTION 'command named' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
        END IF;
        SELECT * INTO _node FROM public.build_nodes n WHERE n.id = public.composed_node_id(_draft_id, _n ->> 'key');
        _payload := _node.payload || jsonb_build_object('tried_with',
          (SELECT jsonb_agg(public.composed_node_id(_draft_id, k)::text ORDER BY o) FROM jsonb_array_elements_text(_n -> 'tried_with') WITH ORDINALITY AS t(k, o)));
        UPDATE public.build_nodes SET payload = _payload, source_ref = jsonb_set(source_ref, '{composed,sha}', to_jsonb(md5(_payload::text))) WHERE id = _node.id;
      END LOOP;
      -- What happened at each step, after what the draft holds already.
      SELECT coalesce(max(ordinal), 0) INTO _i FROM public.build_events WHERE build_id = _draft_id;
      FOR _e IN SELECT value FROM jsonb_array_elements(coalesce(_p -> 'events', '[]'::jsonb)) LOOP
        _id := public.composed_node_id(_draft_id, _e ->> 'step');
        IF (_e ->> 'kind') NOT IN ('milestone', 'breakage', 'deploy', 'note') OR _id IS NULL THEN RAISE EXCEPTION 'event' USING ERRCODE = 'BGARG'; END IF;
        _i := _i + 1;
        INSERT INTO public.build_events (build_id, ordinal, kind, payload, visibility)
        VALUES (_draft_id, _i, _e ->> 'kind', jsonb_build_object('text', left(_e ->> 'text', 4000), 'node_id', _id), 'kept');
      END LOOP;
    END IF;
    IF _op NOT IN ('record', 'writing') THEN _changed := _changed + 1; END IF;
  END LOOP;

  -- How big it has become. What a draft already holds is never refused for its size, only what makes it bigger.
  IF _grew AND (SELECT count(*) FROM public.build_nodes n WHERE n.build_id = _draft_id AND n.type <> 'result') > (_limits ->> 'nodes')::int THEN
    RAISE EXCEPTION 'too large' USING ERRCODE = 'BGBIG', DETAIL = json_build_object('what', 'nodes', 'limit', (_limits ->> 'nodes')::int)::text;
  END IF;
  IF _grew OR _bigger THEN
    SELECT coalesce(sum(char_length(n.payload::text) + char_length(coalesce(n.title, ''))), 0) INTO _size FROM public.build_nodes n WHERE n.build_id = _draft_id;
    IF _size > (_limits ->> 'chars')::int THEN
      RAISE EXCEPTION 'too large' USING ERRCODE = 'BGBIG', DETAIL = json_build_object('what', 'chars', 'limit', (_limits ->> 'chars')::int)::text;
    END IF;
  END IF;

  UPDATE public.composed_drafts
     SET revision = _rec.revision + 1, "values" = _rec."values", rebuilt = _rec.rebuilt, ai_written = _rec.ai_written, gaps = _rec.gaps,
         counts = _rec.counts, classification = _rec.classification, skipped = _rec.skipped, secrets = _rec.secrets, tools = _rec.tools,
         writing_since = _rec.writing_since, updated_at = now(),
         -- The description the tool set now (after the trigger cleared the old tag), else as it stands.
         description_ai = coalesce(_desc_ai, description_ai)
   WHERE build_id = _draft_id;

  RETURN jsonb_build_object('build_id', _draft_id, 'revision', _rec.revision + 1, 'stale', false, 'changed', _changed);
END;
$$;

COMMENT ON FUNCTION public.update_composed_draft(uuid, integer, jsonb) IS
  'MC-06, RE-06. Changes, adds and moves steps, pieces and sessions of a composed draft by key, all or nothing, while it is the caller''s draft. A stale revision changes nothing.';
REVOKE ALL ON FUNCTION public.update_composed_draft(uuid, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_composed_draft(uuid, integer, jsonb) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. More files, and no more bytes
-- ---------------------------------------------------------------------------
-- MC-06's word for word but for the two limits. BGFIL says which was reached, in DETAIL.
CREATE OR REPLACE FUNCTION public.declare_draft_file(_draft_id uuid, _name text, _media_type text, _size bigint, _sha256 text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _row    public.draft_files%ROWTYPE;
  _limits jsonb := public.draft_limits();
  _files  bigint;
  _bytes  bigint;
BEGIN
  -- Not refuse_connector(): a connected tool sends the files of the drafts it composes (MC-06).
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF _size IS NULL OR _size < 1 OR _size > 20971520 OR _sha256 !~ '^[0-9a-f]{64}$'
     OR char_length(coalesce(_name, '')) NOT BETWEEN 1 AND 200 OR char_length(coalesce(_media_type, '')) NOT BETWEEN 3 AND 100 THEN
    RAISE EXCEPTION 'out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  PERFORM 1 FROM public.builds b WHERE b.id = _draft_id AND b.creator_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGNOF'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _draft_id AND b.status = 'draft') THEN
    RAISE EXCEPTION 'not a draft' USING ERRCODE = 'BGPUB';
  END IF;

  SELECT * INTO _row FROM public.draft_files WHERE build_id = _draft_id AND sha256 = _sha256;
  IF FOUND THEN
    RETURN jsonb_build_object('id', _row.id, 'path', _row.path, 'state', _row.state, 'size', _row.size);
  END IF;
  SELECT count(*), coalesce(sum(size), 0) INTO _files, _bytes FROM public.draft_files WHERE build_id = _draft_id AND state <> 'refused';
  IF _files >= (_limits ->> 'files')::int THEN
    RAISE EXCEPTION 'too many files' USING ERRCODE = 'BGFIL', DETAIL = json_build_object('what', 'files', 'limit', (_limits ->> 'files')::int)::text;
  END IF;
  IF _bytes + _size > (_limits ->> 'files_bytes')::bigint THEN
    RAISE EXCEPTION 'too many bytes' USING ERRCODE = 'BGFIL', DETAIL = json_build_object('what', 'files_bytes', 'limit', (_limits ->> 'files_bytes')::bigint)::text;
  END IF;
  INSERT INTO public.draft_files (user_id, build_id, name, media_type, size, sha256, path)
  VALUES (_uid, _draft_id, _name, _media_type, _size, _sha256, _uid::text || '/' || _draft_id::text || '/' || _sha256)
  RETURNING * INTO _row;
  RETURN jsonb_build_object('id', _row.id, 'path', _row.path, 'state', _row.state, 'size', _row.size);
END;
$$;

REVOKE ALL ON FUNCTION public.declare_draft_file(uuid, text, text, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.declare_draft_file(uuid, text, text, bigint, text) TO authenticated, service_role;
