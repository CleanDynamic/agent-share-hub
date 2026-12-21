-- =============================================================================
-- MC-13 — reading published work: one gate, the reads behind it, the search index
-- =============================================================================
-- What the five public reading tools (openbuilds_search, openbuilds_get_build, openbuilds_get_piece,
-- openbuilds_get_setup, openbuilds_export_reuse) read, and the one rule every read obeys.
--
-- THE GATE. A build is served when it is posted (status published or gallery), not hidden (is_hidden), and has no open
-- report on it (content_reports, target_type 'build', status 'open'): a reported build is out of every read until an
-- admin resolves the report. A piece (a build_nodes row) is served when its build is served, it belongs to that build,
-- it is placed (position IS NOT NULL: the tray is never public, nodes.ts), its own event is not hidden
-- (build_events.visibility 'hidden', which getEvents and portable.ts already drop), and the same holds for every
-- ancestor. A public parent never makes a private child readable; a private parent hides its children.
--
-- The gate is SECURITY DEFINER and returns a boolean, nothing else: it reads the columns whoever asks, because RLS
-- alone would let a hidden build's creator, or an admin, read it. Every read function below is SECURITY INVOKER (the
-- caller's RLS still applies) and calls the gate inside the database, so a read the server forgets to check is still
-- refused.
--
-- FILE BYTES. The tools return file metadata only. A restrictive policy stops a connected tool (a token with a
-- client_id, MC-01's is_connector) reading a build-media object whose build is not served, its builder's own builds
-- excepted. The browser's reads of build-media are unchanged.
--
-- NOTHING RANKS. Search orders by when the build was posted, newest first, then by id. No score is computed for the
-- caller or returned. The caller writes words (websearch_to_tsquery), never operators, SQL or field paths.
--
-- Written for Miles to apply. Safe to run twice. Nothing is dropped. Until it is applied, every public reading tool
-- says reading published work is not available yet (publishedLive asks for public.piece_is_served).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. The gate
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.build_is_served(_build_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.builds b
     WHERE b.id = _build_id
       AND b.status IN ('published', 'gallery')
       AND NOT b.is_hidden
       AND NOT EXISTS (
         SELECT 1 FROM public.content_reports r
          WHERE r.target_type = 'build' AND r.target_id = b.id AND r.status = 'open'
       )
  );
$$;

COMMENT ON FUNCTION public.build_is_served(uuid) IS
  'MC-13. True when the build is posted (published or gallery), not hidden and has no open report. Definer: decides the same whoever asks. Returns a boolean only.';

-- The served pieces of a served build, parents before children, in tree order. Nothing for a build that is not served.
CREATE OR REPLACE FUNCTION public.served_node_ids(_build_id uuid)
RETURNS TABLE (id uuid, parent_id uuid, depth integer, sort_path integer[])
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH RECURSIVE served AS (
    SELECT n.id, n.parent_id, 1 AS depth, ARRAY[n.position] AS sort_path
      FROM public.builds b
      JOIN public.build_nodes n ON n.build_id = b.id
     WHERE b.id = _build_id
       AND public.build_is_served(b.id)
       AND n.parent_id IS NULL
       AND n.position IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM public.build_events ev WHERE ev.id = n.event_id AND ev.visibility = 'hidden')
    UNION ALL
    SELECT c.id, c.parent_id, s.depth + 1, s.sort_path || c.position
      FROM served s
      JOIN public.build_nodes c ON c.parent_id = s.id AND c.build_id = _build_id
     WHERE c.position IS NOT NULL
       AND s.depth < 8
       AND NOT EXISTS (SELECT 1 FROM public.build_events ev WHERE ev.id = c.event_id AND ev.visibility = 'hidden')
  )
  SELECT served.id, served.parent_id, served.depth, served.sort_path FROM served;
$$;

COMMENT ON FUNCTION public.served_node_ids(uuid) IS
  'MC-13. The ids of a served build''s served pieces: placed, their event not hidden, and every ancestor the same. Empty for a build that is not served.';

CREATE OR REPLACE FUNCTION public.piece_is_served(_build_id uuid, _piece_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT _build_id IS NOT NULL AND _piece_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.served_node_ids(_build_id) s WHERE s.id = _piece_id);
$$;

COMMENT ON FUNCTION public.piece_is_served(uuid, uuid) IS
  'MC-13. True only when the build is served (build_is_served) and the piece belongs to it and is served (served_node_ids). Used by every public read and by connector file reads.';

-- What a build says about reuse, from CL-04's reuse-terms facets. Never a grant of permission.
CREATE OR REPLACE FUNCTION public.build_licence_status(_facets text[])
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN 'reuse-terms:permission-required' = ANY (coalesce(_facets, '{}')) THEN 'restricted'
    WHEN 'reuse-terms:different-terms-for-different-parts' = ANY (coalesce(_facets, '{}')) THEN 'mixed'
    WHEN 'reuse-terms:reuse-terms-stated' = ANY (coalesce(_facets, '{}')) THEN 'explicit'
    ELSE 'not_recorded'
  END;
$$;

-- ---------------------------------------------------------------------------
-- 2. The search index
-- ---------------------------------------------------------------------------
-- The expressions here are the ones published_search matches on, character for character, so the planner uses them.
CREATE INDEX IF NOT EXISTS idx_builds_published_text
  ON public.builds
  USING gin (to_tsvector('english'::regconfig, coalesce(title, '') || ' ' || coalesce(outcome, '')))
  WHERE status IN ('published', 'gallery');

CREATE INDEX IF NOT EXISTS idx_build_nodes_text
  ON public.build_nodes
  USING gin ((to_tsvector('english'::regconfig, coalesce(title, '') || ' ' || coalesce(note, ''))
              || jsonb_to_tsvector('english'::regconfig, payload, '["string"]'::jsonb)));

-- ---------------------------------------------------------------------------
-- 3. Search
-- ---------------------------------------------------------------------------
-- _filters: { harness, model_while_building, model_the_app_calls, tools, language }, each an array of at most 10
-- strings of at most 100 characters. Values in one filter are an OR; filters together are an AND. Raises BGQRY for a
-- query that is empty or longer than 500 characters, BGFLT for a filter it does not take.
CREATE OR REPLACE FUNCTION public.published_search(
  _query text,
  _kinds text[] DEFAULT ARRAY['build', 'piece'],
  _filters jsonb DEFAULT '{}'::jsonb,
  _limit integer DEFAULT 5,
  _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _q tsquery;
  _lim integer := least(greatest(coalesce(_limit, 5), 1), 10);
  _off integer := greatest(coalesce(_offset, 0), 0);
  _f jsonb := coalesce(_filters, '{}'::jsonb);
  _key text;
  _harness text[];
  _building text[];
  _calls text[];
  _tools text[];
  _language text[];
  _total integer;
  _items jsonb;
BEGIN
  IF _query IS NULL OR char_length(btrim(_query)) = 0 OR char_length(_query) > 500 THEN
    RAISE EXCEPTION 'published_search: the query is 1 to 500 characters' USING ERRCODE = 'BGQRY';
  END IF;
  IF jsonb_typeof(_f) <> 'object' THEN
    RAISE EXCEPTION 'published_search: filters is an object' USING ERRCODE = 'BGFLT';
  END IF;
  FOR _key IN SELECT jsonb_object_keys(_f) LOOP
    IF _key NOT IN ('harness', 'model_while_building', 'model_the_app_calls', 'tools', 'language')
       OR jsonb_typeof(_f -> _key) <> 'array'
       OR jsonb_array_length(_f -> _key) > 10
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(_f -> _key) v
                   WHERE jsonb_typeof(v) <> 'string' OR char_length(v #>> '{}') NOT BETWEEN 1 AND 100) THEN
      RAISE EXCEPTION 'published_search: filter % is not taken', _key USING ERRCODE = 'BGFLT';
    END IF;
  END LOOP;

  _harness := (SELECT array_agg(v) FROM jsonb_array_elements_text(_f -> 'harness') v);
  _building := (SELECT array_agg(lower(v)) FROM jsonb_array_elements_text(_f -> 'model_while_building') v);
  _calls := (SELECT array_agg('stack:' || CASE WHEN v LIKE 'models.%' THEN v ELSE 'models.' || v END)
               FROM jsonb_array_elements_text(_f -> 'model_the_app_calls') v);
  _tools := (SELECT array_agg('stack:' || v) FROM jsonb_array_elements_text(_f -> 'tools') v);
  _language := (SELECT array_agg('language:' || v) FROM jsonb_array_elements_text(_f -> 'language') v);

  _q := websearch_to_tsquery('english'::regconfig, _query);
  IF numnode(_q) = 0 THEN
    RETURN jsonb_build_object('items', '[]'::jsonb, 'total_count', 0);
  END IF;

  WITH eligible AS (
    SELECT b.id, b.title, b.outcome, b.slug, b.published_at, b.creator_id, b.facets
      FROM public.builds b
     WHERE b.status IN ('published', 'gallery')
       AND NOT b.is_hidden
       AND public.build_is_served(b.id)
       AND (_harness IS NULL
            OR b.facets && (SELECT array_agg('stack:ai-applications.' || h) FROM unnest(_harness) h)
            OR (jsonb_typeof(b.making -> 'sessions') = 'array'
                AND EXISTS (SELECT 1 FROM jsonb_array_elements(b.making -> 'sessions') s WHERE s ->> 'client' = ANY (_harness)))
            OR (jsonb_typeof(b.making -> 'sessions_meta') = 'object'
                AND EXISTS (SELECT 1 FROM jsonb_each(b.making -> 'sessions_meta') m WHERE m.value ->> 'tool' = ANY (_harness))))
       AND (_building IS NULL OR EXISTS (SELECT 1 FROM unnest(b.models_used) m WHERE lower(m) = ANY (_building)))
       AND (_calls IS NULL OR b.facets && _calls)
       AND (_tools IS NULL OR b.facets && _tools)
       AND (_language IS NULL OR b.facets && _language)
  ),
  hits AS (
    SELECT 'build'::text AS kind, e.id AS build_id, NULL::uuid AS piece_id, e.published_at, NULL::integer AS pos
      FROM eligible e
     WHERE 'build' = ANY (_kinds)
       AND to_tsvector('english'::regconfig, coalesce(e.title, '') || ' ' || coalesce(e.outcome, '')) @@ _q
    UNION ALL
    SELECT 'piece', n.build_id, n.id, e.published_at, n.position
      FROM eligible e
      JOIN public.build_nodes n ON n.build_id = e.id
     WHERE 'piece' = ANY (_kinds)
       AND (to_tsvector('english'::regconfig, coalesce(n.title, '') || ' ' || coalesce(n.note, ''))
            || jsonb_to_tsvector('english'::regconfig, n.payload, '["string"]'::jsonb)) @@ _q
       AND public.piece_is_served(n.build_id, n.id)
  ),
  counted AS (SELECT count(*)::integer AS total FROM hits),
  page AS (
    SELECT h.* FROM hits h
     ORDER BY h.published_at DESC NULLS LAST, h.build_id, (h.piece_id IS NOT NULL), h.pos NULLS LAST, h.piece_id
     LIMIT _lim OFFSET _off
  )
  SELECT (SELECT total FROM counted),
         coalesce(jsonb_agg(item ORDER BY ord), '[]'::jsonb)
    INTO _total, _items
    FROM (
      SELECT row_number() OVER (ORDER BY p.published_at DESC NULLS LAST, p.build_id, (p.piece_id IS NOT NULL), p.pos NULLS LAST, p.piece_id) AS ord,
             jsonb_build_object(
               'kind', p.kind,
               'build_id', p.build_id,
               'piece_id', p.piece_id,
               'piece_type', n.type,
               'title', CASE WHEN p.kind = 'build' THEN b.title ELSE n.title END,
               'build_title', b.title,
               'slug', b.slug,
               'creator_handle', pr.username,
               'posted_at', b.published_at,
               'licence_status', public.build_licence_status(b.facets),
               'match_fields', to_jsonb(array_remove(ARRAY[
                  CASE WHEN p.kind = 'build' AND to_tsvector('english'::regconfig, coalesce(b.title, '')) @@ _q THEN 'title' END,
                  CASE WHEN p.kind = 'build' AND to_tsvector('english'::regconfig, coalesce(b.outcome, '')) @@ _q THEN 'description' END,
                  CASE WHEN p.kind = 'piece' AND to_tsvector('english'::regconfig, coalesce(n.title, '')) @@ _q THEN 'title' END,
                  CASE WHEN p.kind = 'piece' AND to_tsvector('english'::regconfig, coalesce(n.note, '')) @@ _q THEN 'note' END,
                  CASE WHEN p.kind = 'piece' AND jsonb_to_tsvector('english'::regconfig, n.payload, '["string"]'::jsonb) @@ _q THEN 'content' END
               ], NULL)),
               'excerpt', left(ts_headline('english'::regconfig,
                  CASE WHEN p.kind = 'build' THEN coalesce(b.title, '') || '. ' || coalesce(b.outcome, '')
                       ELSE coalesce(n.title, '') || '. ' || coalesce(n.note, '') || ' ' ||
                            coalesce((SELECT string_agg(v #>> '{}', ' ')
                                        FROM jsonb_path_query(n.payload - 'uses', 'strict $.**') v
                                       WHERE jsonb_typeof(v) = 'string'), '')
                  END,
                  _q, 'StartSel="", StopSel="", MaxWords=30, MinWords=12, MaxFragments=1'), 240)
             ) AS item
        FROM page p
        JOIN public.builds b ON b.id = p.build_id
        LEFT JOIN public.build_nodes n ON n.id = p.piece_id
        LEFT JOIN public.profiles pr ON pr.id = b.creator_id
    ) x;

  RETURN jsonb_build_object('items', coalesce(_items, '[]'::jsonb), 'total_count', coalesce(_total, 0));
END;
$$;

COMMENT ON FUNCTION public.published_search(text, text[], jsonb, integer, integer) IS
  'MC-13. Full-text search over served builds (title, outcome) and served pieces (title, note, payload strings), with registry filters. Ordered by when posted; no score. Invoker: RLS applies, and the gate is called for every row.';

-- ---------------------------------------------------------------------------
-- 4. A build: overview and one page of its outline
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.published_build(_build_id uuid, _offset integer DEFAULT 0, _limit integer DEFAULT 20)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _lim integer := least(greatest(coalesce(_limit, 20), 1), 50);
  _off integer := greatest(coalesce(_offset, 0), 0);
  _b record;
  _outline jsonb;
  _total integer;
BEGIN
  IF NOT public.build_is_served(_build_id) THEN
    RETURN NULL;
  END IF;

  SELECT b.id, b.slug, b.title, b.outcome, b.made_for, b.made_with, b.live_url, b.repo_url, b.models_used,
         b.published_at, b.updated_at, b.facets, b.making, pr.username
    INTO _b
    FROM public.builds b
    LEFT JOIN public.profiles pr ON pr.id = b.creator_id
   WHERE b.id = _build_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT count(*)::integer INTO _total FROM public.served_node_ids(_build_id);

  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'piece_id', s.id, 'parent_id', s.parent_id, 'depth', s.depth, 'type', n.type, 'title', n.title,
           'setup', CASE WHEN jsonb_typeof(n.payload -> 'setup') = 'object' THEN n.payload -> 'setup' -> 'kind' END,
           'session', coalesce(n.payload -> 'setup' ->> 'session', n.payload ->> 'session'),
           'children', (SELECT count(*) FROM public.served_node_ids(_build_id) c WHERE c.parent_id = s.id)
         ) ORDER BY s.sort_path), '[]'::jsonb)
    INTO _outline
    FROM (SELECT * FROM public.served_node_ids(_build_id) ORDER BY sort_path LIMIT _lim OFFSET _off) s
    JOIN public.build_nodes n ON n.id = s.id;

  RETURN jsonb_build_object(
    'build_id', _b.id,
    'slug', _b.slug,
    'title', _b.title,
    'outcome', _b.outcome,
    'made_for', to_jsonb(coalesce(_b.made_for, '{}')),
    'made_with', to_jsonb(coalesce(_b.made_with, '{}')),
    'live_url', _b.live_url,
    'repo_url', _b.repo_url,
    'models_used', to_jsonb(coalesce(_b.models_used, '{}')),
    'posted_at', _b.published_at,
    'revision', _b.updated_at,
    'creator_handle', _b.username,
    'licence_status', public.build_licence_status(_b.facets),
    'session_order', CASE WHEN jsonb_typeof(_b.making -> 'session_order') = 'array' THEN _b.making -> 'session_order' ELSE '[]'::jsonb END,
    'sessions_meta', CASE WHEN jsonb_typeof(_b.making -> 'sessions_meta') = 'object' THEN (
        SELECT coalesce(jsonb_object_agg(m.key, jsonb_strip_nulls(jsonb_build_object(
                 'title', m.value ->> 'title', 'tool', m.value ->> 'tool', 'model', m.value ->> 'model', 'date', m.value ->> 'date'))), '{}'::jsonb)
          FROM jsonb_each(_b.making -> 'sessions_meta') m WHERE jsonb_typeof(m.value) = 'object')
      ELSE '{}'::jsonb END,
    'outline', _outline,
    'outline_total', _total
  );
END;
$$;

COMMENT ON FUNCTION public.published_build(uuid, integer, integer) IS
  'MC-13. A served build''s overview and one page (at most 50) of its served pieces in tree order. NULL when the build is not served.';

-- ---------------------------------------------------------------------------
-- 5. A piece
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.published_piece(_piece_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _build uuid;
  _n record;
  _uses jsonb;
BEGIN
  SELECT n.build_id INTO _build FROM public.build_nodes n WHERE n.id = _piece_id;
  IF _build IS NULL OR NOT public.piece_is_served(_build, _piece_id) THEN
    RETURN NULL;
  END IF;

  SELECT n.id, n.build_id, n.parent_id, n.type, n.title, n.note, n.payload, n.event_id,
         b.title AS build_title, b.slug, b.updated_at, b.facets, pr.username
    INTO _n
    FROM public.build_nodes n
    JOIN public.builds b ON b.id = n.build_id
    LEFT JOIN public.profiles pr ON pr.id = b.creator_id
   WHERE n.id = _piece_id;

  _uses := CASE WHEN jsonb_typeof(_n.payload -> 'uses') = 'array' THEN _n.payload -> 'uses' ELSE '[]'::jsonb END;

  RETURN jsonb_build_object(
    'piece_id', _n.id,
    'build_id', _n.build_id,
    'parent_id', _n.parent_id,
    'type', _n.type,
    'title', _n.title,
    'note', _n.note,
    'payload', _n.payload - 'uses',
    'build_title', _n.build_title,
    'slug', _n.slug,
    'revision', _n.updated_at,
    'creator_handle', _n.username,
    'licence_status', public.build_licence_status(_n.facets),
    'event', (SELECT jsonb_build_object('kind', ev.kind, 'ordinal', ev.ordinal, 'phase_title', ev.phase_title)
                FROM public.build_events ev WHERE ev.id = _n.event_id AND ev.visibility <> 'hidden'),
    'inputs', (SELECT coalesce(jsonb_agg(jsonb_build_object('kind', u ->> 'kind', 'piece_id', m.id, 'type', m.type, 'title', m.title)), '[]'::jsonb)
                 FROM jsonb_array_elements(_uses) u
                 JOIN public.build_nodes m ON m.id::text = u ->> 'node_id' AND m.build_id = _n.build_id
                WHERE public.piece_is_served(_n.build_id, m.id)),
    'unavailable_inputs', (SELECT count(*) FROM jsonb_array_elements(_uses) u
                            WHERE NOT EXISTS (SELECT 1 FROM public.served_node_ids(_n.build_id) s WHERE s.id::text = u ->> 'node_id')),
    'outputs', (SELECT coalesce(jsonb_agg(jsonb_build_object('piece_id', m.id, 'type', m.type, 'title', m.title)), '[]'::jsonb)
                  FROM public.served_node_ids(_n.build_id) s
                  JOIN public.build_nodes m ON m.id = s.id
                 WHERE jsonb_typeof(m.payload -> 'uses') = 'array'
                   AND EXISTS (SELECT 1 FROM jsonb_array_elements(m.payload -> 'uses') u WHERE u ->> 'node_id' = _n.id::text)),
    'children', (SELECT coalesce(jsonb_agg(jsonb_build_object('piece_id', m.id, 'type', m.type, 'title', m.title) ORDER BY s.sort_path), '[]'::jsonb)
                   FROM public.served_node_ids(_n.build_id) s
                   JOIN public.build_nodes m ON m.id = s.id
                  WHERE s.parent_id = _n.id),
    -- filename is read through to_jsonb: it is on the live table and missing from some replayed histories.
    'files', (SELECT coalesce(jsonb_agg(jsonb_build_object(
                       'file_id', f.id, 'name', coalesce(to_jsonb(f) ->> 'filename', split_part(f.path, '/', -1)),
                       'kind', f.kind, 'mime', f.mime, 'bytes', f.bytes)), '[]'::jsonb)
                FROM public.build_media f
               WHERE f.build_id = _n.build_id
                 AND (f.node_id = _n.id OR strpos(_n.payload::text, f.id::text) > 0))
  );
END;
$$;

COMMENT ON FUNCTION public.published_piece(uuid) IS
  'MC-13. One served piece: its fields, its served inputs (others counted, never named), the served pieces that use it, its served children and its files'' metadata. NULL when not served.';

-- ---------------------------------------------------------------------------
-- 6. A session's setup
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.published_setup(_build_id uuid, _session_key text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _making jsonb;
BEGIN
  IF NOT public.build_is_served(_build_id) OR _session_key IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT b.making INTO _making FROM public.builds b WHERE b.id = _build_id;

  RETURN jsonb_build_object(
    'build_id', _build_id,
    'session', _session_key,
    'session_found', (jsonb_typeof(_making -> 'session_order') = 'array' AND (_making -> 'session_order') ? _session_key)
                     OR (jsonb_typeof(_making -> 'sessions_meta') = 'object' AND (_making -> 'sessions_meta') ? _session_key),
    'items', (SELECT coalesce(jsonb_agg(jsonb_build_object(
                       'piece_id', n.id, 'type', n.type, 'title', n.title, 'payload', n.payload - 'uses') ORDER BY s.sort_path), '[]'::jsonb)
                FROM public.served_node_ids(_build_id) s
                JOIN public.build_nodes n ON n.id = s.id
               WHERE s.parent_id IS NULL
                 AND jsonb_typeof(n.payload -> 'setup') = 'object'
                 AND n.payload -> 'setup' ->> 'session' = _session_key)
  );
END;
$$;

COMMENT ON FUNCTION public.published_setup(uuid, text) IS
  'MC-13. The served setup items of one session of a served build, in order. NULL when the build is not served.';

-- ---------------------------------------------------------------------------
-- 7. File bytes, for a connected tool
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.build_media_is_served(_name text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _first text := split_part(coalesce(_name, ''), '/', 1);
  _build uuid;
BEGIN
  IF _first !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN false;
  END IF;
  _build := _first::uuid;
  RETURN public.build_is_served(_build)
      OR EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _build AND b.creator_id = (SELECT auth.uid()));
END;
$$;

COMMENT ON FUNCTION public.build_media_is_served(text) IS
  'MC-13. A build-media object''s build (its first path segment) is served, or is the caller''s own.';

DROP POLICY IF EXISTS "build-media connector reads served builds" ON storage.objects;
CREATE POLICY "build-media connector reads served builds"
  ON storage.objects
  AS RESTRICTIVE
  FOR SELECT
  TO authenticated
  USING (bucket_id <> 'build-media' OR NOT public.is_connector() OR public.build_media_is_served(name));

-- ---------------------------------------------------------------------------
-- 8. Grants
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.build_is_served(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.served_node_ids(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.piece_is_served(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.build_licence_status(text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.published_search(text, text[], jsonb, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.published_build(uuid, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.published_piece(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.published_setup(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.build_media_is_served(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.build_is_served(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.served_node_ids(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.piece_is_served(uuid, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.build_licence_status(text[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.published_search(text, text[], jsonb, integer, integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.published_build(uuid, integer, integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.published_piece(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.published_setup(uuid, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.build_media_is_served(text) TO authenticated, service_role;
