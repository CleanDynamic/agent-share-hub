-- =============================================================================
-- RE-12 — builds you're making: a private list, and each step as it was when they started
-- =============================================================================
-- NOT APPLIED. Written for Miles; never applied from a session. Safe to run twice. Additive: the only policies, triggers
-- and constraints dropped are this file's own and source_reads_kind_check, to be made again. Apply after
-- 20270119120000_re11_closest_match.sql. It holds no BEGIN or COMMIT: the migration tool manages the transaction.
--
-- What someone is making from a posted build, for them alone. Its builder is never told: no function here answers anyone
-- but the person making it, nothing is counted on the build, and nothing here writes to builds or build_nodes.
--
--   1. Two tables: makings and making_steps. Read by their owner in the browser. A connected tool reads them only through
--      the functions below, because which tool started one decides what it may see and whether the read is logged.
--   2. The copy. start_making copies every step once, here and never from what a caller sends. A step the person has
--      reached stays theirs whatever the builder does. One they haven't is served only while the build is, and goes when
--      the build is deleted.
--   3. The step rule, in SQL: build_step_ids is numberedSteps (src/lib/build/graph.ts). Both are held to the same cases,
--      supabase/tests/re12-steps.json, by src/lib/build/stepRule.test.ts and supabase/tests/re12-makings.sql.
--   4. start_making, list_makings, making_state, making_step_copies, record_making_step, set_making.
--   4b. RE-15: a step's changes say what kind they are (changed, left_out, added) and hold the words sent in place of the
--      builder's; and a finished one remembers the draft its maker asked for (version_id), so the list can open it. Added with
--      ADD COLUMN IF NOT EXISTS: running this file again over an earlier copy of itself is enough.
--   5. The read log takes an eighth kind, making, and says which one: once an hour for each, as RE-06 logs a draft.
--
-- WHO: the tool that started one needs Compose drafts (drafts:write). Any other of the person's tools needs Read your
-- Sources (sources:read) too, and its reads go in the read log.
--
-- THE STOP: a connected tool is given nothing past a Check until its outcome is recorded, and nothing past one that was
-- not as expected until it is put right or the person says to go on. In the browser the build is open on the page, so
-- there is nothing to hold back.
--
-- LIMITS, each mirrored in supabase/functions/_shared/making/limits.ts: 50 being made (MAX_OPEN_MAKINGS), 20 changes a step
-- (MAX_STEP_CHANGES), 40,000 characters of a step's own words (MAX_CHANGE_TEXT_CHARS), 100 variables (MAX_MAKING_VARIABLES), 20 steps a read (MAX_STEPS_PER_READ).
--
-- Errors raise with a five-letter code and numbers in DETAIL, never content:
--   BGBLK revoked · BGAUT not signed in · BGSWT Compose drafts is off · BGSCP Read your Sources is off, and another tool
--   started this one · BGARG malformed · BGNOF no such making, or no such step in it · BGGON the build isn't served any
--   more and the step wasn't reached · BGCHK waiting at a Check · BGOPN fifty being made
--
-- Until this is applied the list and the button aren't there (src/lib/making/storage.ts).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. The tables
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.makings (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  build_id    UUID        NULL REFERENCES public.builds(id) ON DELETE SET NULL,
  title       TEXT        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  builder     TEXT        NULL CHECK (char_length(builder) <= 100),
  what        TEXT        NOT NULL DEFAULT 'build' CHECK (what IN ('build', 'part', 'session', 'step')),
  what_key    TEXT        NULL CHECK (char_length(what_key) BETWEEN 1 AND 200),
  what_name   TEXT        NULL CHECK (char_length(what_name) <= 300),
  place       TEXT        NOT NULL CHECK (place IN ('harness', 'chat', 'page')),
  client_id   TEXT        NULL CHECK (char_length(client_id) <= 200),
  tool        TEXT        NULL CHECK (char_length(tool) <= 64),
  wants       TEXT        NULL CHECK (char_length(wants) BETWEEN 1 AND 2000),
  variables   JSONB       NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(variables) = 'object'),
  frame       JSONB       NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(frame) = 'object'),
  stamp       TEXT        NOT NULL,
  state       TEXT        NOT NULL DEFAULT 'making' CHECK (state IN ('making', 'finished', 'put_away')),
  on_step     INTEGER     NOT NULL DEFAULT 1 CHECK (on_step >= 1),
  step_count  INTEGER     NOT NULL CHECK (step_count >= 1),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  worked_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT makings_what_key CHECK ((what = 'build') = (what_key IS NULL))
);
COMMENT ON TABLE public.makings IS
  'RE-12. One posted build, part, session or step being made by someone. Theirs alone: its builder is never told, by any function. Written only by the functions in this file.';
COMMENT ON COLUMN public.makings.build_id IS 'NULL once the build is deleted. The title and the builder''s handle stay as they were.';
COMMENT ON COLUMN public.makings.client_id IS 'The connected tool that started it; NULL when it was started on the page. Any other tool needs Read your Sources, and its reads are logged.';
COMMENT ON COLUMN public.makings.variables IS '{ <name>: <what this person uses> }. Never a key, a token or a password: those are only ever set up on their computer.';
COMMENT ON COLUMN public.makings.frame IS 'The build around the steps as it was: its description, sessions, links and what a session is set up with (names and text, as posted).';
COMMENT ON COLUMN public.makings.stamp IS 'What the build''s pieces were at the start, so an edit since can be said. Not when the build''s row last changed: a like changes that.';

CREATE TABLE IF NOT EXISTS public.making_steps (
  making_id   UUID        NOT NULL REFERENCES public.makings(id) ON DELETE CASCADE,
  at          INTEGER     NOT NULL CHECK (at >= 1),
  user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  number      INTEGER     NOT NULL,
  step_id     UUID        NOT NULL,
  type        TEXT        NOT NULL,
  title       TEXT        NULL,
  session     TEXT        NULL,
  step        JSONB       NOT NULL,
  reached_at  TIMESTAMPTZ NULL,
  done_at     TIMESTAMPTZ NULL,
  changes     JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(changes) = 'array'),
  outcome     TEXT        NULL CHECK (outcome IN ('as_expected', 'not_as_expected', 'not_looked_at', 'skipped')),
  got         TEXT        NULL CHECK (char_length(got) BETWEEN 1 AND 1000),
  said_by     TEXT        NULL CHECK (said_by IN ('you', 'your_ai')),
  went_on     BOOLEAN     NOT NULL DEFAULT false,
  PRIMARY KEY (making_id, at),
  UNIQUE (making_id, step_id),
  CONSTRAINT making_steps_outcome CHECK ((outcome IS NULL) = (said_by IS NULL) AND (outcome IS NULL OR type = 'eval_run'))
);
COMMENT ON TABLE public.making_steps IS
  'RE-12. Each step as it was when they started, and what they did with it. The copy is made once, by start_making, and nothing changes it.';
COMMENT ON COLUMN public.making_steps.number IS 'The step''s number on the build page. `at` is its place in what is being made: the same for a whole build.';
COMMENT ON COLUMN public.making_steps.step IS '{ id, type, title, note, payload, pieces: [...] }: the step, what is inside it, what it uses, and what came back from it.';
COMMENT ON COLUMN public.making_steps.reached_at IS 'When it was first given to them. One that wasn''t is served only while the build is.';
COMMENT ON COLUMN public.making_steps.went_on IS 'The person said to go on past a Check that was not as expected.';

-- RE-15: the draft made from it, once its maker asked for one. The build is theirs, so nothing here says anything to the builder.
ALTER TABLE public.makings ADD COLUMN IF NOT EXISTS version_id UUID NULL REFERENCES public.builds(id) ON DELETE SET NULL;
COMMENT ON COLUMN public.makings.version_id IS 'RE-15. Their own version of it: a rebuild they asked for, then posted themselves. Set in the browser only.';
CREATE INDEX IF NOT EXISTS idx_makings_version ON public.makings (version_id) WHERE version_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_makings_user_worked ON public.makings (user_id, worked_at DESC);
CREATE INDEX IF NOT EXISTS idx_makings_build ON public.makings (build_id) WHERE build_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_making_steps_user ON public.making_steps (user_id);

DO $$
DECLARE
  _t text;
BEGIN
  FOREACH _t IN ARRAY ARRAY['makings', 'making_steps'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', _t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', _t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', _t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', _t);
    EXECUTE format('DROP POLICY IF EXISTS "What someone is making is theirs" ON public.%I', _t);
    EXECUTE format('DROP POLICY IF EXISTS "RE-12 connected tools read a making through its functions" ON public.%I', _t);
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.%I', _t);
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.%I', _t);
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.%I', _t);
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.%I', _t);
    -- A step not reached yet is still the builder's, so not even its owner reads the row: making_step_copies asks whether the build is served.
    EXECUTE format('CREATE POLICY "What someone is making is theirs" ON public.%I FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid())%s)', _t,
      CASE _t WHEN 'making_steps' THEN ' AND reached_at IS NOT NULL' ELSE '' END);
    EXECUTE format('CREATE POLICY "RE-12 connected tools read a making through its functions" ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (NOT (SELECT public.is_connector()))', _t);
    EXECUTE format('CREATE POLICY "MC-01 connector tokens do not insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT (SELECT public.is_connector()))', _t);
    EXECUTE format('CREATE POLICY "MC-01 connector tokens do not update" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()))', _t);
    EXECUTE format('CREATE POLICY "MC-01 connector tokens do not delete" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT (SELECT public.is_connector()))', _t);
    EXECUTE format('CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()))', _t);
  END LOOP;
END
$$;

-- What the build is set up with is the builder's words, so the owner's browser reads the row without it: making_state says it while
-- the build is served.
REVOKE SELECT ON public.makings FROM authenticated;
GRANT SELECT (id, user_id, build_id, title, builder, what, what_key, what_name, place, tool, wants, variables, state, on_step, step_count, created_at, worked_at, version_id)
  ON public.makings TO authenticated;

DROP TRIGGER IF EXISTS re12_makings_switch ON public.makings;
CREATE TRIGGER re12_makings_switch BEFORE INSERT OR UPDATE ON public.makings
  FOR EACH ROW EXECUTE FUNCTION public.refuse_switched_off('drafts:write');

-- The build was deleted: what was reached stays, the rest can't be fetched any more, so it goes.
CREATE OR REPLACE FUNCTION public.making_build_gone()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Not refuse_connector(): a trigger, run by the build's own deletion.
  DELETE FROM public.making_steps WHERE making_id = NEW.id AND reached_at IS NULL;
  NEW.frame := NEW.frame - 'setup' - 'outcome';
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.making_build_gone() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS re12_making_build_gone ON public.makings;
CREATE TRIGGER re12_making_build_gone BEFORE UPDATE OF build_id ON public.makings
  FOR EACH ROW WHEN (OLD.build_id IS NOT NULL AND NEW.build_id IS NULL) EXECUTE FUNCTION public.making_build_gone();

-- ---------------------------------------------------------------------------
-- 5. The read log's eighth kind (before the functions that write it)
-- ---------------------------------------------------------------------------
ALTER TABLE public.source_reads DROP CONSTRAINT IF EXISTS source_reads_kind_check;
ALTER TABLE public.source_reads ADD CONSTRAINT source_reads_kind_check
  CHECK (kind IN ('list_my_work', 'list_sources', 'get_source', 'list_notifications', 'get_notification_context', 'breakdown', 'draft', 'making'));
ALTER TABLE public.source_reads ADD COLUMN IF NOT EXISTS making_id UUID NULL REFERENCES public.makings(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_source_reads_making ON public.source_reads (making_id) WHERE making_id IS NOT NULL;
COMMENT ON COLUMN public.source_reads.making_id IS 'RE-12. For a read of a build being made, by a tool that didn''t start it: which.';

-- ---------------------------------------------------------------------------
-- 3. The step rule
-- ---------------------------------------------------------------------------
-- numberedSteps, over what a build serves: a step's id and its number on the page. Change the two together; the cases say when they differ.
CREATE OR REPLACE FUNCTION public.build_step_ids(_build_id uuid, OUT steps uuid[], OUT makers jsonb)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _n        record;
  _prompt   record;
  _has      boolean := false;
  _by       text;
  _tops     uuid[] := '{}';
  _attached uuid[];
  _session  text;
  _before   text;
BEGIN
  makers := '{}'::jsonb;
  steps := '{}';

  -- A command or a text nested in a step is that step's output.
  SELECT coalesce(jsonb_object_agg(n.id, s.parent_id), '{}'::jsonb) INTO makers
    FROM public.served_node_ids(_build_id) s JOIN public.build_nodes n ON n.id = s.id
   WHERE s.parent_id IS NOT NULL AND n.type IN ('command', 'text');

  -- makersOf: made_by says it, or an old build's code directly after the prompt that says it wrote it.
  FOR _n IN
    SELECT n.id, n.type, n.payload, n.source_ref
      FROM public.served_node_ids(_build_id) s JOIN public.build_nodes n ON n.id = s.id
     WHERE s.parent_id IS NULL AND jsonb_typeof(n.payload -> 'setup') IS DISTINCT FROM 'object'
     ORDER BY n.position, n.id
  LOOP
    _by := CASE WHEN _n.type IN ('document', 'code', 'command', 'text') AND jsonb_typeof(_n.payload -> 'made_by') = 'string'
                 AND _n.payload ->> 'made_by' ~ '\S' THEN _n.payload ->> 'made_by' END;
    IF _by IS NOT NULL AND _by <> _n.id::text THEN
      makers := makers || jsonb_build_object(_n.id, _by);
      IF _has AND _by <> _prompt.id::text THEN _has := false; END IF;
      CONTINUE;
    END IF;
    IF _n.type = 'code' AND _has THEN
      _session := public.step_session(_n.payload, _n.source_ref);
      _before := public.step_session(_prompt.payload, _prompt.source_ref);
      IF _session IS NOT DISTINCT FROM _before AND (
           (coalesce(_n.source_ref ->> 'session_id', '') <> '' AND _n.source_ref -> 'session_id' = _prompt.source_ref -> 'session_id'
             AND jsonb_typeof(_prompt.source_ref -> 'index') = 'number' AND jsonb_typeof(_n.source_ref -> 'index') = 'number'
             AND (_n.source_ref ->> 'index')::numeric = (_prompt.source_ref ->> 'index')::numeric + 1)
           OR (jsonb_typeof(_n.payload -> 'ask') = 'string' AND jsonb_typeof(_prompt.payload -> 'text') = 'string'
             AND btrim(regexp_replace(_n.payload ->> 'ask', '\s+', ' ', 'g')) <> ''
             AND btrim(regexp_replace(_n.payload ->> 'ask', '\s+', ' ', 'g')) = btrim(regexp_replace(_prompt.payload ->> 'text', '\s+', ' ', 'g')))) THEN
        makers := makers || jsonb_build_object(_n.id, _prompt.id);
        CONTINUE;
      END IF;
    END IF;
    IF _has AND _n.type = 'document' AND _n.payload -> 'attached' = 'true'::jsonb THEN CONTINUE; END IF;
    IF _n.type = 'prompt' THEN
      _prompt := _n;
      _has := true;
    ELSE
      _has := false;
    END IF;
  END LOOP;

  -- attachmentOwners: a file sent with exactly one step, and that step a prompt.
  WITH served AS MATERIALIZED (SELECT * FROM public.served_node_ids(_build_id))
  SELECT coalesce(array_agg(f.id), '{}') INTO _attached
    FROM (SELECT n.id, count(DISTINCT u.id) AS users, bool_and(u.type = 'prompt') AS all_prompts
            FROM served s JOIN public.build_nodes n ON n.id = s.id
            JOIN (SELECT m.id, m.type, e ->> 'node_id' AS file
                    FROM served t JOIN public.build_nodes m ON m.id = t.id
                   CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(m.payload -> 'uses') = 'array' THEN m.payload -> 'uses' ELSE '[]'::jsonb END) e
                   WHERE jsonb_typeof(e) = 'object' AND e ->> 'kind' = 'file') u ON u.file = n.id::text
           WHERE s.parent_id IS NULL AND n.type = 'document' AND jsonb_typeof(n.payload -> 'setup') IS DISTINCT FROM 'object'
             AND (n.payload -> 'step' = 'true'::jsonb OR n.payload -> 'attached' = 'true'::jsonb)
             AND NOT coalesce(jsonb_typeof(n.payload -> 'made_by') = 'string' AND n.payload ->> 'made_by' ~ '\S', false)
           GROUP BY n.id) f
   WHERE f.users = 1 AND f.all_prompts;

  -- topSteps, without what sits off the steps, what was sent with a prompt and what a step made.
  SELECT coalesce(array_agg(n.id ORDER BY n.position, n.id), '{}') INTO _tops
    FROM public.served_node_ids(_build_id) s JOIN public.build_nodes n ON n.id = s.id
   WHERE s.parent_id IS NULL AND jsonb_typeof(n.payload -> 'setup') IS DISTINCT FROM 'object'
     AND (n.type IN ('prompt', 'agent_config', 'team', 'manual_step', 'code', 'decision')
          OR (n.type = 'eval_run' AND jsonb_typeof(n.payload -> 'tested') = 'string' AND n.payload ->> 'tested' ~ '\S')
          OR (n.type IN ('retrieval_config', 'integration', 'document', 'system_prompt', 'dataset', 'repo') AND n.payload -> 'step' = 'true'::jsonb));

  SELECT coalesce(array_agg(n.id ORDER BY n.position, n.id), '{}') INTO steps
    FROM public.build_nodes n
   WHERE n.id = ANY (_tops) AND NOT n.id = ANY (_attached)
     -- isBuiltNode
     AND NOT coalesce(n.type IN ('agent_config', 'team', 'retrieval_config', 'decision') AND jsonb_typeof(n.payload -> 'made_by') = 'string' AND n.payload ->> 'made_by' ~ '\S', false)
     -- isSetupRepoNode, isContextRepoNode
     AND NOT coalesce(n.type = 'repo' AND jsonb_typeof(n.payload -> 'session') = 'string' AND n.payload ->> 'session' <> '' AND jsonb_typeof(n.payload -> 'usage') = 'array'
              AND ((jsonb_array_length(jsonb_path_query_array(n.payload -> 'usage', '$[*] ? (@.type() == "string")')) > 0
                    AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(n.payload -> 'usage') u
                                     WHERE jsonb_typeof(u) = 'string' AND NOT u #>> '{}' IN ('dependency', 'tool', 'docs', 'copied', 'fork')))
                   OR (n.payload -> 'usage' ? 'context' AND n.payload -> 'own_step' IS DISTINCT FROM 'true'::jsonb)), false)
     -- outputsInSteps
     AND NOT coalesce(n.type = 'code' AND makers ? n.id::text, false)
     AND NOT coalesce(n.type IN ('code', 'document') AND NOT makers ? n.id::text AND n.payload -> 'unplaced' = 'true'::jsonb
              AND n.payload -> 'step' IS DISTINCT FROM 'true'::jsonb AND n.payload -> 'attached' IS DISTINCT FROM 'true'::jsonb, false)
     AND NOT coalesce(n.type = 'document' AND EXISTS (SELECT 1 FROM unnest(_tops) t WHERE t::text = makers ->> n.id::text AND NOT makers ? t::text), false);
END;
$$;

-- sessionKeyOf: the session a piece says it is in.
CREATE OR REPLACE FUNCTION public.step_session(_payload jsonb, _source_ref jsonb)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT coalesce(CASE WHEN jsonb_typeof(_payload -> 'session') = 'string' AND _payload ->> 'session' ~ '\S' THEN _payload ->> 'session' END,
                  CASE WHEN jsonb_typeof(_source_ref -> 'import_session_id') = 'string' AND _source_ref ->> 'import_session_id' ~ '\S' THEN _source_ref ->> 'import_session_id' END);
$$;

-- A piece as anyone reading the build sees it: a dataset whose rows weren't posted has none here (publicPayload in published.ts).
CREATE OR REPLACE FUNCTION public.making_piece(_n public.build_nodes, _more jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT jsonb_strip_nulls(jsonb_build_object('id', _n.id, 'type', _n.type, 'title', _n.title, 'note', _n.note, 'parent', _n.parent_id, 'gap', nullif(_n.is_gap, false)))
      || jsonb_build_object('payload', CASE WHEN _n.type = 'dataset' AND _n.payload -> 'sample_public' = 'false'::jsonb THEN _n.payload - 'sample' ELSE _n.payload END)
      || _more;
$$;

-- What a build's pieces are now. Compared with a making's stamp, it says whether the builder changed anything.
CREATE OR REPLACE FUNCTION public.making_stamp(_build_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT md5(b.title || chr(10) || coalesce(b.outcome, '') || chr(10) || coalesce(
           (SELECT string_agg(n.id::text || md5(concat_ws(chr(10), n.position, n.parent_id, n.title, n.note, n.payload)), ',' ORDER BY n.id)
              FROM public.served_node_ids(_build_id) s JOIN public.build_nodes n ON n.id = s.id), ''))
    FROM public.builds b WHERE b.id = _build_id;
$$;

DO $$
DECLARE
  _fn text;
BEGIN
  FOREACH _fn IN ARRAY ARRAY['build_step_ids(uuid)', 'step_session(jsonb, jsonb)', 'making_piece(public.build_nodes, jsonb)', 'making_stamp(uuid)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', _fn);
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- Who may touch one
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.making_gate(_id uuid, _write boolean)
RETURNS public.makings
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _row    public.makings%ROWTYPE;
BEGIN
  -- Not refuse_connector(): connected tools make builds too. A revoked one is refused here, first.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF NOT public.connector_may('drafts:write') THEN
    RAISE EXCEPTION 'This switch is off for this tool.' USING ERRCODE = 'BGSWT', DETAIL = jsonb_build_object('scope', 'drafts:write')::text;
  END IF;
  IF _write THEN
    SELECT * INTO _row FROM public.makings WHERE id = _id AND user_id = _uid FOR UPDATE;
  ELSE
    SELECT * INTO _row FROM public.makings WHERE id = _id AND user_id = _uid;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such making' USING ERRCODE = 'BGNOF'; END IF;
  IF _client IS NOT NULL AND _row.client_id IS DISTINCT FROM _client THEN
    IF NOT public.connector_may('sources:read') THEN
      RAISE EXCEPTION 'Read your Sources is off for this tool.' USING ERRCODE = 'BGSCP', DETAIL = jsonb_build_object('scope', 'sources:read')::text;
    END IF;
    PERFORM public.log_making_read(ARRAY[_id]);
  END IF;
  RETURN _row;
END;
$$;

-- One line in the read log an hour for each, for a tool that didn't start it.
CREATE OR REPLACE FUNCTION public.log_making_read(_ids uuid[])
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
BEGIN
  -- Not refuse_connector(): called only by the functions here, for a connected tool.
  IF _client IS NULL THEN RETURN; END IF;
  DELETE FROM public.source_reads WHERE user_id = _uid AND at < now() - interval '90 days';  -- READ_LOG_DAYS
  INSERT INTO public.source_reads (user_id, client_id, tool, kind, making_id)
  SELECT _uid, left(_client, 200), public.connector_tool_name(_client), 'making', m.id
    FROM public.makings m
   WHERE m.id = ANY (_ids) AND m.user_id = _uid AND m.client_id IS DISTINCT FROM _client
     AND NOT EXISTS (SELECT 1 FROM public.source_reads r WHERE r.user_id = _uid AND r.client_id = left(_client, 200)
                        AND r.kind = 'making' AND r.making_id = m.id AND r.at > now() - interval '1 hour');
END;
$$;
REVOKE ALL ON FUNCTION public.making_gate(uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_making_read(uuid[]) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. What the page and the connector call
-- ---------------------------------------------------------------------------
-- Everything about one but its steps' text: what it is, where they are, what is done, changed and seen.
CREATE OR REPLACE FUNCTION public.making_said(_row public.makings)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', _row.id, 'build_id', _row.build_id, 'title', _row.title, 'builder', _row.builder,
    'what', _row.what, 'what_key', _row.what_key, 'what_name', _row.what_name,
    'place', _row.place, 'tool', _row.tool, 'wants', _row.wants, 'variables', _row.variables, 'state', _row.state,
    'on_step', _row.on_step, 'step_count', _row.step_count, 'created_at', _row.created_at, 'worked_at', _row.worked_at,
    'done', (SELECT count(*) FROM public.making_steps s WHERE s.making_id = _row.id AND s.done_at IS NOT NULL),
    'changed', (SELECT coalesce(sum(jsonb_array_length(s.changes)), 0) FROM public.making_steps s WHERE s.making_id = _row.id),
    'served', served.is,
    'slug', CASE WHEN served.is THEN (SELECT b.slug FROM public.builds b WHERE b.id = _row.build_id) END,
    'build_changed', served.is AND public.making_stamp(_row.build_id) IS DISTINCT FROM _row.stamp,
    -- RE-15: theirs, so asked for by whose it is and never by who may see it.
    'version', (SELECT jsonb_build_object('id', v.id, 'slug', v.slug, 'posted', v.status = 'published') FROM public.builds v WHERE v.id = _row.version_id AND v.creator_id = _row.user_id))
    FROM (SELECT coalesce(public.build_is_served(_row.build_id), false) AS is) served;
$$;
REVOKE ALL ON FUNCTION public.making_said(public.makings) FROM PUBLIC, anon, authenticated;

-- Where someone is: the first step not done after _after, else the first not done, else NULL.
CREATE OR REPLACE FUNCTION public.making_next(_id uuid, _after integer)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.at FROM public.making_steps s WHERE s.making_id = _id AND s.done_at IS NULL ORDER BY s.at < _after, s.at LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.making_next(uuid, integer) FROM PUBLIC, anon, authenticated;

-- The same build, or the same piece of it, not finished yet, is carried on: asking twice makes no second.
CREATE OR REPLACE FUNCTION public.start_making(_build_id uuid, _place text, _what text DEFAULT 'build', _key text DEFAULT NULL, _wants text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid     uuid := (SELECT auth.uid());
  _client  text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _want    text := nullif(btrim(coalesce(_wants, '')), '');
  _b       record;
  _meta    jsonb;
  _parts   jsonb;
  _name    text;
  _all     uuid[];
  _makers  jsonb;
  _chosen  uuid[];
  _keys    text[];
  _step    uuid;
  _row     public.makings%ROWTYPE;
  _limit   constant integer := 50;  -- MAX_OPEN_MAKINGS
BEGIN
  -- Not refuse_connector(): a connected tool starts one too. A revoked tool is refused here, first.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF NOT public.connector_may('drafts:write') THEN
    RAISE EXCEPTION 'This switch is off for this tool.' USING ERRCODE = 'BGSWT', DETAIL = jsonb_build_object('scope', 'drafts:write')::text;
  END IF;
  IF _build_id IS NULL OR _what IS NULL OR _what NOT IN ('build', 'part', 'session', 'step') OR (_what = 'build') <> (_key IS NULL)
     OR _place IS NULL OR (_client IS NULL) <> (_place = 'page') OR _place NOT IN ('harness', 'chat', 'page')
     OR char_length(coalesce(_key, 'x')) NOT BETWEEN 1 AND 200 OR char_length(coalesce(_want, '')) > 2000 THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;
  IF NOT public.build_is_served(_build_id) THEN RAISE EXCEPTION 'no such build' USING ERRCODE = 'BGNOF'; END IF;

  SELECT b.id, b.title, b.outcome, b.making, p.username INTO _b
    FROM public.builds b LEFT JOIN public.profiles p ON p.id = b.creator_id WHERE b.id = _build_id;
  _meta := CASE WHEN jsonb_typeof(_b.making -> 'sessions_meta') = 'object' THEN _b.making -> 'sessions_meta' ELSE '{}'::jsonb END;
  _parts := CASE WHEN jsonb_typeof(_b.making -> 'workstreams') = 'array' THEN _b.making -> 'workstreams' ELSE '[]'::jsonb END;
  SELECT r.steps, r.makers INTO _all, _makers FROM public.build_step_ids(_build_id) r;

  IF _what = 'build' THEN
    _chosen := _all;
  ELSIF _what = 'step' THEN
    -- A piece is made with the step it is in: what it sits inside, or what made it.
    BEGIN _step := _key::uuid; EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG'; END;
    WITH RECURSIVE up AS (
      SELECT n.id, n.parent_id, 1 AS d FROM public.build_nodes n WHERE n.id = _step AND n.build_id = _build_id
      UNION ALL
      SELECT n.id, n.parent_id, up.d + 1 FROM up JOIN public.build_nodes n ON n.id::text = coalesce(up.parent_id::text, _makers ->> up.id::text) AND n.build_id = _build_id WHERE up.d < 12)
    SELECT up.id INTO _step FROM up WHERE up.id = ANY (_all) ORDER BY up.d LIMIT 1;
    _chosen := CASE WHEN _step IS NULL THEN '{}' ELSE ARRAY[_step] END;
    _key := coalesce(_step::text, _key);
    SELECT coalesce(nullif(btrim(n.title), ''), n.payload ->> 'title') INTO _name FROM public.build_nodes n WHERE n.id = _step;
  ELSE
    IF _what = 'session' THEN
      _keys := ARRAY[_key];
      _name := _meta -> _key ->> 'title';
    ELSE
      SELECT p ->> 'name' INTO _name FROM jsonb_array_elements(_parts) p WHERE p ->> 'key' = _key LIMIT 1;
      IF NOT FOUND THEN RAISE EXCEPTION 'no such part' USING ERRCODE = 'BGNOF'; END IF;
      -- A session that names no part, or one that is gone, is in the first, as the page draws it.
      SELECT coalesce(array_agg(k), '{}') INTO _keys FROM (
        SELECT DISTINCT public.step_session(n.payload, n.source_ref) AS k FROM public.build_nodes n WHERE n.id = ANY (_all)) x
       WHERE k IS NOT NULL AND _key = CASE WHEN EXISTS (SELECT 1 FROM jsonb_array_elements(_parts) p WHERE p ->> 'key' = _meta -> k ->> 'workstream')
                                           THEN _meta -> k ->> 'workstream' ELSE _parts -> 0 ->> 'key' END;
    END IF;
    SELECT coalesce(array_agg(u.id ORDER BY u.ord), '{}') INTO _chosen
      FROM unnest(_all) WITH ORDINALITY u(id, ord) JOIN public.build_nodes n ON n.id = u.id
     WHERE public.step_session(n.payload, n.source_ref) = ANY (_keys);
  END IF;
  IF cardinality(_chosen) = 0 THEN RAISE EXCEPTION 'nothing to make there' USING ERRCODE = 'BGNOF'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('makings:' || _uid::text, 0));
  SELECT * INTO _row FROM public.makings m
   WHERE m.user_id = _uid AND m.build_id = _build_id AND m.what = _what AND m.what_key IS NOT DISTINCT FROM _key AND m.state <> 'finished'
   ORDER BY m.worked_at DESC LIMIT 1;
  IF FOUND THEN
    _row := public.making_gate(_row.id, true);
    IF _row.state = 'put_away' AND (SELECT count(*) FROM public.makings m WHERE m.user_id = _uid AND m.state = 'making') >= _limit THEN
      RAISE EXCEPTION 'fifty being made' USING ERRCODE = 'BGOPN', DETAIL = jsonb_build_object('limit', _limit)::text;
    END IF;
    UPDATE public.makings SET state = 'making', wants = coalesce(_want, wants), worked_at = now() WHERE id = _row.id RETURNING * INTO _row;
    RETURN public.making_said(_row) || jsonb_build_object('reused', true);
  END IF;
  IF (SELECT count(*) FROM public.makings m WHERE m.user_id = _uid AND m.state = 'making') >= _limit THEN
    RAISE EXCEPTION 'fifty being made' USING ERRCODE = 'BGOPN', DETAIL = jsonb_build_object('limit', _limit)::text;
  END IF;

  INSERT INTO public.makings (user_id, build_id, title, builder, what, what_key, what_name, place, client_id, tool, wants, stamp, step_count, frame)
  VALUES (_uid, _build_id, left(_b.title, 300), left(_b.username, 100), _what, _key, left(_name, 300), _place, left(_client, 200), left(public.connector_tool_name(_client), 64),
          _want, public.making_stamp(_build_id), cardinality(_chosen), jsonb_build_object(
    'outcome', _b.outcome,
    'sessions', (SELECT coalesce(jsonb_object_agg(e.key, jsonb_strip_nulls(jsonb_build_object(
                          'title', e.value ->> 'title', 'tool', e.value ->> 'tool', 'model', e.value ->> 'model',
                          'part', (SELECT p ->> 'name' FROM jsonb_array_elements(_parts) p WHERE p ->> 'key' = e.value ->> 'workstream' LIMIT 1)))), '{}'::jsonb)
                   FROM jsonb_each(_meta) e WHERE jsonb_typeof(e.value) = 'object'),
    -- Which sessions ran beside which, said by either (besidePairs in buildLinks.ts), or by a link of the build's.
    'beside', (SELECT coalesce(jsonb_object_agg(x.a, x.bs), '{}'::jsonb) FROM (
                 SELECT a, jsonb_agg(DISTINCT b) AS bs FROM (
                   SELECT e.key AS a, o #>> '{}' AS b FROM jsonb_each(_meta) e
                    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(e.value -> 'parallelWith') = 'array' THEN e.value -> 'parallelWith' ELSE '[]'::jsonb END) o
                   UNION ALL
                   SELECT o #>> '{}', e.key FROM jsonb_each(_meta) e
                    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(e.value -> 'parallelWith') = 'array' THEN e.value -> 'parallelWith' ELSE '[]'::jsonb END) o
                   UNION ALL
                   SELECT p1 ->> 'key', p2 ->> 'key'
                     FROM jsonb_array_elements(CASE WHEN jsonb_typeof(_b.making -> 'links') = 'array' THEN _b.making -> 'links' ELSE '[]'::jsonb END) l
                    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(l -> 'parts') = 'array' THEN l -> 'parts' ELSE '[]'::jsonb END) p1
                    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(l -> 'parts') = 'array' THEN l -> 'parts' ELSE '[]'::jsonb END) p2
                    WHERE l ->> 'kind' = 'parallel' AND p1 ->> 'type' = 'session' AND p2 ->> 'type' = 'session') pairs
                  WHERE a IS NOT NULL AND b IS NOT NULL AND a <> b AND _meta ? a AND _meta ? b GROUP BY a) x),
    'setup', (SELECT coalesce(jsonb_agg(public.making_piece(n.*) ORDER BY s.sort_path), '[]'::jsonb)
                FROM public.served_node_ids(_build_id) s JOIN public.build_nodes n ON n.id = s.id
               WHERE s.parent_id IS NULL AND jsonb_typeof(n.payload -> 'setup') = 'object'
                 AND (_what = 'build' OR n.payload -> 'setup' ->> 'session' IN
                      (SELECT public.step_session(c.payload, c.source_ref) FROM public.build_nodes c WHERE c.id = ANY (_chosen))))))
  RETURNING * INTO _row;

  -- The copy. What is nested in a step, what came back from it and what it uses; a piece an earlier step
  -- being made holds is only named, with that step's number. From a step that isn't being made, it is here whole.
  INSERT INTO public.making_steps (making_id, at, user_id, number, step_id, type, title, session, step)
  WITH served AS MATERIALIZED (SELECT v.*, _makers ->> v.id::text AS maker FROM public.served_node_ids(_build_id) v),
  uses AS MATERIALIZED (
    SELECT u.id AS by, u.type, e ->> 'kind' AS kind, w.id AS what, w.sort_path, w.maker
      FROM served s JOIN public.build_nodes u ON u.id = s.id
     CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(u.payload -> 'uses') = 'array' THEN u.payload -> 'uses' ELSE '[]'::jsonb END) e
      JOIN served w ON w.id::text = e ->> 'node_id')
  SELECT _row.id, c.at, _uid, array_position(_all, n.id), n.id, n.type,
         left(coalesce(nullif(btrim(n.title), ''), nullif(btrim(n.payload ->> 'title'), ''), nullif(btrim(n.payload ->> 'tested'), ''), nullif(btrim(n.payload ->> 'filename'), '')), 300),
         public.step_session(n.payload, n.source_ref),
         public.making_piece(n.*) || jsonb_build_object('pieces', (
           WITH RECURSIVE inside AS (
             SELECT s.id, s.sort_path FROM served s WHERE s.parent_id = n.id
             UNION ALL
             SELECT s.id, s.sort_path FROM inside i JOIN served s ON s.parent_id = i.id),
           made AS (SELECT s.id, s.sort_path FROM served s WHERE s.maker = n.id::text AND s.id NOT IN (SELECT id FROM inside)),
           used AS (
             SELECT DISTINCT u.what AS id, u.sort_path FROM uses u
              WHERE (u.by = n.id OR u.by IN (SELECT id FROM inside)) AND u.what <> n.id
                AND u.what NOT IN (SELECT id FROM inside) AND u.what NOT IN (SELECT id FROM made)),
           results AS (
             SELECT DISTINCT s.id, s.sort_path FROM uses u JOIN served s ON s.id = u.by
              WHERE u.type = 'result' AND u.kind = 'output' AND (u.what = n.id OR u.maker = n.id::text)),
           every AS (
             SELECT 1 AS o, 'inside' AS is, id, sort_path FROM inside UNION ALL SELECT 2, 'used', id, sort_path FROM used
             UNION ALL SELECT 3, 'made', id, sort_path FROM made UNION ALL SELECT 4, 'result', id, sort_path FROM results)
           SELECT coalesce(jsonb_agg(
                    CASE WHEN e.is = 'used' AND _all[from_step.number] = ANY (_chosen)
                         THEN jsonb_strip_nulls(jsonb_build_object('id', p.id, 'type', p.type, 'title', coalesce(p.title, p.payload ->> 'title', p.payload ->> 'filename'))) || jsonb_build_object('is', e.is, 'from', from_step.number)
                         ELSE public.making_piece(p.*, jsonb_build_object('is', e.is) || CASE WHEN e.is = 'used' AND from_step.number IS NOT NULL THEN jsonb_build_object('from', from_step.number) ELSE '{}'::jsonb END) END ORDER BY e.o, e.sort_path), '[]'::jsonb)
             FROM every e JOIN public.build_nodes p ON p.id = e.id
             LEFT JOIN LATERAL (SELECT coalesce(array_position(_all, p.id), array_position(_all::text[], _makers ->> p.id::text)) AS number) from_step ON true))
    FROM unnest(_chosen) WITH ORDINALITY c(id, at) JOIN public.build_nodes n ON n.id = c.id;

  RETURN public.making_said(_row) || jsonb_build_object('reused', false);
END;
$$;
COMMENT ON FUNCTION public.start_making(uuid, text, text, text, text) IS
  'RE-12. Starts making a posted build, part, session or step, or carries on the one already being made. Copies every step as it is now. Its builder is told nothing.';

-- Newest first: what is being made, then finished, then put away. A tool sees those it started; with Read your Sources, all, and it is logged.
CREATE OR REPLACE FUNCTION public.list_makings(_limit integer DEFAULT 50)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _every  boolean;
  _items  jsonb;
  _ids    uuid[];
  _hidden integer;
BEGIN
  -- Not refuse_connector(): this is how a tool finds what to carry on. A revoked tool is refused here, first.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF NOT public.connector_may('drafts:write') THEN
    RAISE EXCEPTION 'This switch is off for this tool.' USING ERRCODE = 'BGSWT', DETAIL = jsonb_build_object('scope', 'drafts:write')::text;
  END IF;
  _every := _client IS NULL OR public.connector_may('sources:read');
  SELECT coalesce(jsonb_agg(public.making_said(m) ORDER BY m.state = 'put_away', m.state = 'finished', m.worked_at DESC), '[]'::jsonb), coalesce(array_agg((m).id), '{}')
    INTO _items, _ids
    FROM (SELECT * FROM public.makings k WHERE k.user_id = _uid AND (_every OR k.client_id = _client)
           ORDER BY k.state = 'put_away', k.state = 'finished', k.worked_at DESC LIMIT least(greatest(coalesce(_limit, 50), 1), 200)) m;
  SELECT count(*) INTO _hidden FROM public.makings k WHERE k.user_id = _uid AND k.state = 'making' AND NOT (_every OR k.client_id = _client);
  PERFORM public.log_making_read(_ids);
  RETURN jsonb_build_object('items', _items, 'hidden', _hidden);
END;
$$;
COMMENT ON FUNCTION public.list_makings(integer) IS
  'RE-12. What the caller is making, newest first, without any step''s text. `hidden`: how many more another tool started, for one without Read your Sources.';

-- One of them: each step's title, what was changed and what a Check showed. No step's text.
CREATE OR REPLACE FUNCTION public.making_state(_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _row    public.makings%ROWTYPE;
  _said   jsonb;
  _served boolean;
BEGIN
  -- Not refuse_connector(): making_gate decides which tool may read it, and refuses a revoked one first.
  _row := public.making_gate(_id, false);
  _said := public.making_said(_row);
  _served := (_said ->> 'served')::boolean;
  RETURN _said || jsonb_build_object(
    'frame', CASE WHEN _served THEN _row.frame ELSE _row.frame - 'setup' - 'outcome' END,
    'next', public.making_next(_id, _row.on_step),
    'steps', (SELECT coalesce(jsonb_agg(jsonb_build_object(
                       'at', s.at, 'number', s.number, 'step_id', s.step_id, 'type', s.type,
                       'title', CASE WHEN _served OR s.reached_at IS NOT NULL THEN s.title END, 'session', s.session,
                       'reached', s.reached_at IS NOT NULL, 'can_read', _served OR s.reached_at IS NOT NULL, 'done', s.done_at IS NOT NULL,
                       'changes', s.changes, 'outcome', s.outcome, 'got', s.got, 'said_by', s.said_by, 'went_on', s.went_on) ORDER BY s.at), '[]'::jsonb)
                FROM public.making_steps s WHERE s.making_id = _id));
END;
$$;
COMMENT ON FUNCTION public.making_state(uuid) IS 'RE-12. One the caller is making: its steps by title, and what they did with each. A making of theirs, or nothing.';

-- RE-14: what a making asks for before its steps are given: the variables in their words, the tools and setup they use, what they run,
-- what the builder left open, and each Check, which goes with the step before it. Nothing here is reaching a step.
CREATE OR REPLACE FUNCTION public.making_outline(_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _row    public.makings%ROWTYPE;
  _served boolean;
BEGIN
  -- Not refuse_connector(): making_gate decides which tool may read it, and refuses a revoked one first.
  _row := public.making_gate(_id, false);
  _served := coalesce(public.build_is_served(_row.build_id), false);
  RETURN (
    WITH pieces AS MATERIALIZED (
      SELECT s.at, 0 AS o, s.step - 'pieces' AS p FROM public.making_steps s WHERE s.making_id = _id AND (_served OR s.reached_at IS NOT NULL)
      UNION ALL
      SELECT s.at, e.o::integer, e.p FROM public.making_steps s CROSS JOIN LATERAL jsonb_array_elements(coalesce(s.step -> 'pieces', '[]'::jsonb)) WITH ORDINALITY e(p, o)
       WHERE s.making_id = _id AND (_served OR s.reached_at IS NOT NULL) AND jsonb_typeof(e.p -> 'payload') = 'object'),
    -- As stepVariables in _shared/making/text.ts: a name in braces, where words are sent to an AI or a person, or in a piece that lists its own.
    asked AS (
      SELECT x.at, x.o, btrim(m[1]) AS name, x.p FROM pieces x
       CROSS JOIN LATERAL jsonb_each(x.p -> 'payload') f
       CROSS JOIN LATERAL jsonb_array_elements(CASE jsonb_typeof(f.value) WHEN 'array' THEN f.value WHEN 'string' THEN jsonb_build_array(f.value) ELSE '[]'::jsonb END) v
       CROSS JOIN LATERAL regexp_matches(v #>> '{}', '\{\s*([A-Za-z_][A-Za-z0-9_ .-]{0,59})\s*\}', 'g') m
       WHERE jsonb_typeof(v) = 'string'
         AND (x.p ->> 'type' IN ('prompt', 'system_prompt', 'agent_config', 'team', 'manual_step', 'eval_run')
              OR EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(x.p -> 'payload' -> 'variables') = 'array' THEN x.p -> 'payload' -> 'variables' ELSE '[]'::jsonb END) d WHERE d ->> 'name' = btrim(m[1])))
         AND f.key NOT IN ('session', 'order', 'step', 'uses', 'changes', 'variables', 'from_steps', 'sent_with', 'dismissed', 'is_gap', 'sample_public', 'composed_key', 'message_uuid', 'source_ref', 'import_id', 'title', 'language', 'filename', 'media', 'map', 'attribution', 'reply', 'reply_kind'))
    SELECT jsonb_build_object(
      'variables', (SELECT coalesce(jsonb_agg(jsonb_build_object('name', a.name, 'at', a.ats, 'description', (
                             SELECT nullif(btrim(d ->> 'description'), '') FROM pieces x
                              CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(x.p -> 'payload' -> 'variables') = 'array' THEN x.p -> 'payload' -> 'variables' ELSE '[]'::jsonb END) d
                              WHERE d ->> 'name' = a.name AND btrim(coalesce(d ->> 'description', '')) <> '' ORDER BY x.at, x.o LIMIT 1)) ORDER BY a.ats[1], a.first, a.name), '[]'::jsonb)
                      FROM (SELECT name, array_agg(DISTINCT at ORDER BY at) AS ats, min(at * 1000 + o) AS first FROM asked GROUP BY name) a),
      'needs', (SELECT coalesce(jsonb_agg(n.p || jsonb_build_object('at', n.at) ORDER BY n.at, n.o), '[]'::jsonb)
                  FROM (SELECT DISTINCT ON (x.p ->> 'id') x.* FROM pieces x WHERE x.p ->> 'type' = 'integration' OR jsonb_typeof(x.p -> 'payload' -> 'setup') = 'object' ORDER BY x.p ->> 'id', x.at) n),
      'runs', (SELECT coalesce(jsonb_agg(jsonb_build_object('at', x.at, 'command', left(x.p -> 'payload' ->> 'command', 200)) ORDER BY x.at, x.o), '[]'::jsonb)
                 FROM (SELECT DISTINCT ON (y.p ->> 'id') y.* FROM pieces y WHERE jsonb_typeof(y.p -> 'payload' -> 'command') = 'string' ORDER BY y.p ->> 'id', y.at) x),
      'gaps', (SELECT coalesce(jsonb_agg(jsonb_build_object('at', x.at, 'title', x.p ->> 'title') ORDER BY x.at, x.o), '[]'::jsonb) FROM pieces x WHERE x.p -> 'gap' = 'true'::jsonb),
      'checks', (SELECT coalesce(jsonb_agg(jsonb_build_object('at', x.at, 'payload', x.p -> 'payload') ORDER BY x.at), '[]'::jsonb) FROM pieces x WHERE x.o = 0 AND x.p ->> 'type' = 'eval_run')));
END;
$$;
COMMENT ON FUNCTION public.making_outline(uuid) IS
  'RE-14. What one the caller is making asks for: its variables, tools, commands, gaps and Checks, without giving a step or reaching one.';

-- Steps as they were when they started. Reading one is reaching it, so it stays theirs. This is where a connected tool is stopped.
CREATE OR REPLACE FUNCTION public.making_step_copies(_id uuid, _at integer[])
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _row    public.makings%ROWTYPE;
  _wait   record;
BEGIN
  -- Not refuse_connector(): making_gate decides which tool may read it, and refuses a revoked one first.
  IF cardinality(coalesce(_at, '{}')) NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG'; END IF;  -- MAX_STEPS_PER_READ
  _row := public.making_gate(_id, true);
  IF NOT coalesce(public.build_is_served(_row.build_id), false)
     AND (SELECT count(*) FROM public.making_steps s WHERE s.making_id = _id AND s.at = ANY (_at) AND s.reached_at IS NOT NULL)
         < (SELECT count(DISTINCT a) FROM unnest(_at) a) THEN
    RAISE EXCEPTION 'the build is gone' USING ERRCODE = 'BGGON';
  END IF;
  IF (SELECT count(*) FROM public.making_steps s WHERE s.making_id = _id AND s.at = ANY (_at)) < (SELECT count(DISTINCT a) FROM unnest(_at) a) THEN
    RAISE EXCEPTION 'no such step' USING ERRCODE = 'BGNOF';
  END IF;
  IF _client IS NOT NULL THEN
    -- A Check in a session that ran beside the step's own holds up nothing in it. A step already reached is theirs to read again.
    SELECT c.at, c.step_id, c.outcome INTO _wait
      FROM public.making_steps c JOIN public.making_steps s ON s.making_id = c.making_id AND s.at = ANY (_at) AND s.reached_at IS NULL AND c.at < s.at
     WHERE c.making_id = _id AND c.type = 'eval_run' AND (c.outcome IS NULL OR (c.outcome = 'not_as_expected' AND NOT c.went_on))
       AND NOT coalesce(_row.frame -> 'beside' -> s.session ? c.session, false)
     ORDER BY c.at LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'waiting at a Check' USING ERRCODE = 'BGCHK', DETAIL = jsonb_build_object('at', _wait.at, 'outcome', _wait.outcome)::text;
    END IF;
  END IF;
  UPDATE public.making_steps SET reached_at = now() WHERE making_id = _id AND at = ANY (_at) AND reached_at IS NULL;
  -- A tool asks for the step it is on. The page reads steps to show and to copy, and says where the person is itself (set_making).
  UPDATE public.makings SET on_step = (SELECT min(a) FROM unnest(_at) a), worked_at = now() WHERE id = _id AND state = 'making' AND _client IS NOT NULL;
  RETURN (SELECT jsonb_agg(jsonb_build_object('at', s.at, 'number', s.number, 'step_id', s.step_id, 'type', s.type, 'title', s.title, 'session', s.session,
                                              'done', s.done_at IS NOT NULL, 'changes', s.changes, 'outcome', s.outcome, 'got', s.got, 'said_by', s.said_by,
                                              'went_on', s.went_on, 'step', s.step) ORDER BY s.at)
            FROM public.making_steps s WHERE s.making_id = _id AND s.at = ANY (_at));
END;
$$;
COMMENT ON FUNCTION public.making_step_copies(uuid, integer[]) IS
  'RE-12. Up to 20 steps as they were when the caller started, and reaching them. Refused for a connected tool past a Check with no outcome, and for a step not reached of a build no longer served.';

-- { done, changes: [{ what, why, kind, text }], outcome, got, by, go_on }. The same call twice changes nothing.
CREATE OR REPLACE FUNCTION public.record_making_step(_id uuid, _at integer, _said jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _client  text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _row     public.makings%ROWTYPE;
  _s       public.making_steps%ROWTYPE;
  _outcome text := _said ->> 'outcome';
  _got     text := left(nullif(btrim(coalesce(_said ->> 'got', '')), ''), 1000);
  _by      text;
  _change  jsonb;
  _changes jsonb;
  _stands  boolean := false;
  _next    integer;
BEGIN
  -- Not refuse_connector(): making_gate decides which tool may write to it, and refuses a revoked one first.
  IF _at IS NULL OR jsonb_typeof(_said) IS DISTINCT FROM 'object' OR (_said ? 'changes' AND jsonb_typeof(_said -> 'changes') <> 'array')
     OR (_outcome IS NOT NULL AND _outcome NOT IN ('as_expected', 'not_as_expected', 'not_looked_at', 'skipped')) THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;
  _row := public.making_gate(_id, true);
  SELECT * INTO _s FROM public.making_steps WHERE making_id = _id AND at = _at FOR UPDATE;
  -- What they did with a step they were never given is nothing. On the page the step is in front of them.
  IF NOT FOUND OR (_s.reached_at IS NULL AND (_client IS NOT NULL OR NOT coalesce(public.build_is_served(_row.build_id), false))) THEN
    RAISE EXCEPTION 'no such step' USING ERRCODE = 'BGNOF';
  END IF;
  -- Who says so: in the browser it is the person. A tool says which, and only the person skips a Check or goes on past one.
  _by := CASE WHEN _client IS NULL THEN 'you' WHEN _said ->> 'by' = 'you' THEN 'you' ELSE 'your_ai' END;
  IF (_outcome IS NOT NULL AND _s.type <> 'eval_run') OR (_outcome = 'skipped' AND _by <> 'you')
     OR (_said -> 'go_on' = 'true'::jsonb AND (_by <> 'you' OR _s.type <> 'eval_run' OR coalesce(_outcome, _s.outcome) IS NULL)) THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;

  _changes := _s.changes;
  FOR _change IN SELECT e FROM jsonb_array_elements(coalesce(_said -> 'changes', '[]'::jsonb)) e LOOP
    IF jsonb_typeof(_change) <> 'object' OR char_length(btrim(coalesce(_change ->> 'what', ''))) NOT BETWEEN 1 AND 600 OR char_length(coalesce(_change ->> 'why', '')) > 600 THEN
      RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
    END IF;
    -- RE-15: `kind` is changed when it isn't said. `text` is the step's words as they were sent, or an added step's.
    IF coalesce(_change ->> 'kind', 'changed') NOT IN ('changed', 'left_out', 'added') OR char_length(coalesce(_change ->> 'text', '')) > 40000  -- MAX_CHANGE_TEXT_CHARS
       OR (_change ->> 'kind' = 'left_out' AND _change ->> 'text' IS NOT NULL) THEN
      RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
    END IF;
    _change := jsonb_strip_nulls(jsonb_build_object('what', btrim(_change ->> 'what'), 'why', nullif(btrim(coalesce(_change ->> 'why', '')), ''),
                                                    'kind', nullif(_change ->> 'kind', 'changed'), 'text', CASE WHEN _change ->> 'text' ~ '\S' THEN _change ->> 'text' END));
    SELECT coalesce(jsonb_agg(CASE WHEN e ->> 'what' = _change ->> 'what' THEN e || _change ELSE e END ORDER BY o), '[]'::jsonb)
           || CASE WHEN bool_or(e ->> 'what' = _change ->> 'what') THEN '[]'::jsonb ELSE jsonb_build_array(_change) END
      INTO _changes FROM jsonb_array_elements(_changes) WITH ORDINALITY x(e, o);
  END LOOP;
  IF jsonb_array_length(_changes) > 20 THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG'; END IF;  -- MAX_STEP_CHANGES

  -- What the person said they saw stands, whatever their AI says after.
  IF _outcome IS NOT NULL AND _by = 'your_ai' AND _s.said_by = 'you' THEN
    _stands := _outcome <> _s.outcome;
    _outcome := NULL;
  END IF;
  UPDATE public.making_steps SET
    reached_at = coalesce(reached_at, now()),
    changes = _changes,
    outcome = coalesce(_outcome, outcome),
    said_by = CASE WHEN _outcome IS NULL THEN said_by ELSE _by END,
    got = CASE WHEN _outcome IS NULL THEN got ELSE coalesce(_got, CASE WHEN _outcome = outcome THEN got END) END,
    went_on = CASE WHEN _said -> 'go_on' = 'true'::jsonb THEN true WHEN _outcome IS NOT NULL AND _outcome IS DISTINCT FROM outcome THEN false ELSE went_on END
   WHERE making_id = _id AND at = _at RETURNING * INTO _s;
  -- A Check is done when its outcome lets them on. Anything else is done when they say so, and can be said not to be.
  UPDATE public.making_steps SET done_at =
    CASE WHEN CASE WHEN _s.type = 'eval_run' THEN _s.outcome IS NOT NULL AND (_s.outcome <> 'not_as_expected' OR _s.went_on)
                   WHEN jsonb_typeof(_said -> 'done') = 'boolean' THEN (_said ->> 'done')::boolean ELSE _s.done_at IS NOT NULL END
         THEN coalesce(_s.done_at, now()) END
   WHERE making_id = _id AND at = _at RETURNING * INTO _s;

  _next := CASE WHEN _s.done_at IS NULL THEN _at ELSE public.making_next(_id, _at) END;
  UPDATE public.makings SET on_step = coalesce(_next, _at), worked_at = now(),
         state = CASE WHEN _next IS NULL THEN 'finished' WHEN state = 'finished' THEN 'making' ELSE state END
   WHERE id = _id RETURNING * INTO _row;
  RETURN jsonb_build_object('at', _at, 'done', _s.done_at IS NOT NULL, 'changes', _s.changes, 'outcome', _s.outcome, 'said_by', _s.said_by, 'went_on', _s.went_on,
                            'stands', _stands, 'next', _next, 'state', _row.state, 'step_count', _row.step_count,
                            'left', (SELECT count(*) FROM public.making_steps s WHERE s.making_id = _id AND s.done_at IS NULL),
                            -- RE-15: where their version is prepared, once nothing is left.
                            'slug', CASE WHEN _next IS NULL AND public.build_is_served(_row.build_id) THEN (SELECT b.slug FROM public.builds b WHERE b.id = _row.build_id) END);
END;
$$;
COMMENT ON FUNCTION public.record_making_step(uuid, integer, jsonb) IS
  'RE-12. What the caller did with one step: done, what they changed, what a Check showed and who says so. Finished when nothing is left. The same call twice changes nothing.';

-- { wants, variables: { name: value or null }, state, on_step, version_id }. Only the person puts one away or takes it back, or says which
-- draft is their version of it (RE-15), in the browser.
CREATE OR REPLACE FUNCTION public.set_making(_id uuid, _to jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _row    public.makings%ROWTYPE;
  _vars   jsonb;
  _state  text := _to ->> 'state';
  _version uuid;
  _limit  constant integer := 50;  -- MAX_OPEN_MAKINGS
BEGIN
  -- Not refuse_connector(): making_gate decides which tool may write to it, and refuses a revoked one first.
  IF jsonb_typeof(_to) IS DISTINCT FROM 'object' OR char_length(coalesce(_to ->> 'wants', '')) > 2000 OR (_to ? 'variables' AND jsonb_typeof(_to -> 'variables') <> 'object')
     OR (_state IS NOT NULL AND (_client IS NOT NULL OR _state NOT IN ('making', 'finished', 'put_away'))) OR jsonb_typeof(coalesce(_to -> 'on_step', '1'::jsonb)) <> 'number'
     OR (_to ? 'version_id' AND (_client IS NOT NULL OR coalesce(_to ->> 'version_id', '') !~ '^[0-9a-fA-F-]{36}$')) THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;
  _row := public.making_gate(_id, true);
  -- A rebuild of the same build, and their own.
  IF _to ? 'version_id' THEN
    SELECT b.id INTO _version FROM public.builds b WHERE b.id = (_to ->> 'version_id')::uuid AND b.creator_id = _row.user_id AND b.parent_build_id = _row.build_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'no such version' USING ERRCODE = 'BGNOF'; END IF;
  END IF;
  IF _state = 'making' AND _row.state <> 'making' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('makings:' || _row.user_id::text, 0));
    IF (SELECT count(*) FROM public.makings m WHERE m.user_id = _row.user_id AND m.state = 'making') >= _limit THEN
      RAISE EXCEPTION 'fifty being made' USING ERRCODE = 'BGOPN', DETAIL = jsonb_build_object('limit', _limit)::text;
    END IF;
  END IF;
  -- Never one whose name says it is a key, whoever sends it: that is set up on their computer and nowhere else.
  SELECT coalesce(jsonb_object_agg(e.key, e.value) FILTER (WHERE jsonb_typeof(e.value) = 'string' AND e.value <> '""'::jsonb), '{}'::jsonb) INTO _vars
    FROM jsonb_each(_row.variables || coalesce(_to -> 'variables', '{}'::jsonb)) e
   WHERE e.key !~* '(secret|passw|token|credential|api[ _-]?key|private[ _-]?key|access[ _-]?key|[_-]key$)';
  IF (SELECT count(*) FROM jsonb_object_keys(_vars)) > 100  -- MAX_MAKING_VARIABLES
     OR EXISTS (SELECT 1 FROM jsonb_each_text(_vars) e WHERE char_length(e.key) > 100 OR char_length(e.value) > 2000) THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;
  UPDATE public.makings SET
    wants = CASE WHEN _to ? 'wants' THEN nullif(btrim(coalesce(_to ->> 'wants', '')), '') ELSE wants END,
    variables = _vars,
    state = coalesce(_state, state),
    version_id = coalesce(_version, version_id),
    on_step = least(greatest(coalesce((_to ->> 'on_step')::integer, on_step), 1), step_count),
    worked_at = now()
   WHERE id = _id RETURNING * INTO _row;
  RETURN public.making_said(_row);
END;
$$;
COMMENT ON FUNCTION public.set_making(uuid, jsonb) IS
  'RE-12. What the caller wants changed, the values they use, and, in the browser only, putting one away, finishing it or taking it back.';

DO $$
DECLARE
  _fn text;
BEGIN
  FOREACH _fn IN ARRAY ARRAY['start_making(uuid, text, text, text, text)', 'list_makings(integer)', 'making_state(uuid)', 'making_outline(uuid)',
                             'making_step_copies(uuid, integer[])', 'record_making_step(uuid, integer, jsonb)', 'set_making(uuid, jsonb)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', _fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', _fn);
  END LOOP;
END
$$;

NOTIFY pgrst, 'reload schema';
