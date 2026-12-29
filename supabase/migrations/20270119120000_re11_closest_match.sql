-- =============================================================================
-- RE-11 — search: closest match first, error text as written, and a session or part by its address
-- =============================================================================
-- Changes one function, public.published_search (MC-13), and adds the reads behind it and public.published_place.
--
-- WHAT CHANGES IN A SEARCH.
--   * Any of the words can match. Before, one step had to hold all of them.
--   * What is as written: a code (ERR_MODULE_NOT_FOUND, TS2345, TypeError), a path or file name, a version and anything in
--     quotes is looked for as it was typed, with no English endings taken off. A path's line number is left out: lines move.
--   * The order comes from the words typed and from nothing else:
--       1. how many of the words it holds (a code or a quoted line counts for the words in it)
--       2. how many of those are in its title or its prompt
--       3. how close together they sit (ts_rank_cd), worked out for the first 200 of an order
--       4. newest first, then id
--     No like, save, rebuild, follower or person is read. The same words give the same order. No score is returned.
--   * At most three steps from one build. The rest are counted (more_in_build), so a long build cannot fill a page.
--   * When nothing holds any of the words, a near spelling in a title or a prompt is found.
--
-- THE GATE IS THE SAME. published_matches is SECURITY DEFINER, because row level security keeps a text index from being used
-- (the match operators are not leakproof), and it applies MC-13's own gate before it returns or counts anything: build_is_served
-- for a build, served_node_ids for a step. It returns ids and which words matched, never text. published_search stays SECURITY
-- INVOKER and reads the text itself, so the caller's policies still apply, a revoked tool's included. Rows a dataset keeps
-- private (payload.sample_public = false) are never matched and never in an excerpt.
--
-- WHAT IT NEEDS. pg_trgm, for near spellings only. RC-P07 (20261001140000) already asks for it. If it cannot be installed the
-- rest of this migration still applies, and a word spelt wrong finds nothing, as today.
--
-- Written for Miles to apply, after 20270118120000. Safe to run twice. Nothing is dropped; idx_build_nodes_text and
-- idx_builds_published_text (MC-13) are no longer read once this is applied, and can be dropped later. Until it is applied the
-- old search answers, and the address of a session or a part says to read the build instead.
--
-- EXPLAIN, on a local copy with 1,000 builds and 40,000 steps of 120 words each (the site has far fewer):
--
--   before, one word, as a visitor:
--     Seq Scan on build_nodes  (actual rows=3080)  Rows Removed by Filter: 36920          4,964 ms
--   after, one word:
--     Bitmap Index Scan on idx_build_nodes_search_english  (actual rows=3400)                 3.5 ms
--     Index Cond: (search_english(published_piece_text(type, title, note, payload)) @@ '''receipt'''::tsquery)
--   after, a code as written:
--     Bitmap Index Scan on idx_build_nodes_search_as_written  (actual rows=1)                 1.1 ms
--     Index Cond: (search_as_written(published_piece_text(type, title, note, payload)) @@ '''err'' & ''module'' & ''not'' & ''found''')
--     Filter: search_holds(..., 'ERR_MODULE_NOT_FOUND')
--
--   The whole of published_search, gate and all, as a visitor: a code and a file 25 ms; one word 260 ms (1,360 steps hold it); seven
--   words 640 ms (2,700 kept); a word spelt wrong 1.3 seconds and four of them 4.7, and only when nothing else was found.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. What is searched
-- ---------------------------------------------------------------------------
-- All three are IMMUTABLE and are what the indexes below are built on. The text is cut at 250,000 characters: a tsvector holds at
-- most 1 MB, and a longer piece would otherwise refuse to save.

CREATE OR REPLACE FUNCTION public.published_piece_text(_type text, _title text, _note text, _payload jsonb)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT left(concat_ws(E'\n', _title, _note, (
    SELECT string_agg(v #>> '{}', E'\n')
      FROM jsonb_path_query(
             CASE WHEN jsonb_typeof(_payload) <> 'object' THEN '{}'::jsonb
                  WHEN _type = 'dataset' AND _payload -> 'sample_public' = 'false'::jsonb THEN _payload - ARRAY['uses', 'session', 'made_by', 'sample']
                  ELSE _payload - ARRAY['uses', 'session', 'made_by'] END, 'strict $.**') v
     WHERE jsonb_typeof(v) = 'string')), 250000);
$$;

COMMENT ON FUNCTION public.published_piece_text(text, text, text, jsonb) IS
  'RE-11. The words of a piece that search reads: its title, note and payload strings. Not its links to other pieces, and not sample rows a dataset keeps private.';

-- The title, and a prompt's own words: these count for more than words elsewhere in a step.
CREATE OR REPLACE FUNCTION public.published_piece_head(_type text, _title text, _payload jsonb)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT left(concat_ws(E'\n', _title, CASE WHEN _type = 'prompt' THEN _payload ->> 'text' END), 250000);
$$;

-- English, for sentences: endings come off, and a path or an address is read as its words.
CREATE OR REPLACE FUNCTION public.search_english(_text text)
RETURNS tsvector
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT to_tsvector('english'::regconfig, regexp_replace(coalesce(_text, ''), '[^[:alnum:]'']+', ' ', 'g'));
$$;

-- As written, for codes, paths, versions and quotes: lower case, nothing taken off.
CREATE OR REPLACE FUNCTION public.search_as_written(_text text)
RETURNS tsvector
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT strip(to_tsvector('simple'::regconfig, regexp_replace(coalesce(_text, ''), '[^[:alnum:]]+', ' ', 'g')));
$$;

-- The same characters in the same order, whatever the case and however the lines were broken.
CREATE OR REPLACE FUNCTION public.search_holds(_text text, _said text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT strpos(regexp_replace(lower(coalesce(_text, '')), '\s+', ' ', 'g'), regexp_replace(lower(_said), '\s+', ' ', 'g')) > 0;
$$;

CREATE INDEX IF NOT EXISTS idx_build_nodes_search_english ON public.build_nodes
  USING gin (public.search_english(public.published_piece_text(type, title, note, payload)));
CREATE INDEX IF NOT EXISTS idx_build_nodes_search_head ON public.build_nodes
  USING gin (public.search_english(public.published_piece_head(type, title, payload)));
CREATE INDEX IF NOT EXISTS idx_build_nodes_search_as_written ON public.build_nodes
  USING gin (public.search_as_written(public.published_piece_text(type, title, note, payload)));

-- ---------------------------------------------------------------------------
-- 2. The words typed
-- ---------------------------------------------------------------------------
-- One row a term. A plain word has `eng`; a code, a file, a version or a quote has `smp` and is held to `said`. `words` is how many
-- words it stands for. A word English leaves out ("the") is no term. At most 30 terms.
CREATE OR REPLACE FUNCTION public.search_terms(_query text)
RETURNS TABLE (n integer, kind text, said text, words integer, eng tsquery, smp tsquery)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
SET client_min_messages = 'warning'  -- "the" alone would say so, once a word
AS $$
DECLARE
  _rest text := translate(left(coalesce(_query, ''), 500), '“”„‘’', '"""''''');
  _quoted constant text := '"([^"]{2,250})"|`([^`]{2,250})`|(?:^|[\s(\[])''([^'']{2,250})''(?=$|[\s)\].,:;!?])';
  _m text[];
  _token text;
  _word text;
  _kind text;
  _plain text;
  _seen text[] := '{}';
BEGIN
  n := 0;
  FOR _m IN SELECT regexp_matches(_rest, _quoted, 'g') LOOP
    _token := btrim(coalesce(_m[1], _m[2], _m[3]));
    _plain := btrim(regexp_replace(_token, '[^[:alnum:]]+', ' ', 'g'));
    CONTINUE WHEN _plain = '' OR n >= 30 OR lower(_token) = ANY (_seen);
    _seen := _seen || lower(_token);
    n := n + 1; kind := 'quoted'; said := _token; words := cardinality(string_to_array(_plain, ' '));
    eng := NULL; smp := plainto_tsquery('simple'::regconfig, _plain);
    RETURN NEXT;
  END LOOP;
  _rest := regexp_replace(_rest, _quoted, ' ', 'g');

  FOR _token IN SELECT regexp_split_to_table(_rest, '\s+') LOOP
    _token := btrim(_token, '.,;:!?()[]{}<>"''`*|=');
    -- "src/tax.ts:42:7" and "src/tax.ts(42,7)": the file, without the line.
    _token := btrim(regexp_replace(_token, '(:\d+){1,2}$|\(\d+(,\d+)?$', ''), '.,;:');
    CONTINUE WHEN _token = '' OR n >= 30;
    _kind := CASE
      WHEN _token ~ '^v?\d+(\.\d+)+([-+][[:alnum:].]+)?$' OR _token ~ '^v\d+$' THEN 'version'
      WHEN _token ~ '^[[:alnum:]_@~.\\/:-]*[\\/][[:alnum:]_@~.\\/:-]*$'
           AND (_token ~ '^(\.{0,2}|~|[A-Za-z]:|@[[:alnum:]-]+|https?:)[\\/]' OR _token ~ '[\\/].*[\\/]' OR _token ~ '\.[A-Za-z][A-Za-z0-9]{0,5}$') THEN 'file'
      WHEN _token ~ '^[[:alnum:]_.-]*[[:alnum:]_-]\.[A-Za-z][A-Za-z0-9]{0,5}$' THEN 'file'
      WHEN _token ~ '[[:alnum:]]_[[:alnum:]]' OR _token ~ '^E[A-Z]{4,}$' OR _token ~ '^[A-Z][A-Za-z]*(Error|Exception)$'
           OR (_token ~ '^#?[A-Z]{1,8}-?\d{3,}$') OR _token ~* '^0x[0-9a-f]{4,}$' THEN 'code'
    END;
    IF _kind IS NOT NULL THEN
      _plain := btrim(regexp_replace(_token, '[^[:alnum:]]+', ' ', 'g'));
      CONTINUE WHEN _plain = '' OR lower(_token) = ANY (_seen);
      _seen := _seen || lower(_token);
      n := n + 1; kind := _kind; said := _token; words := cardinality(string_to_array(_plain, ' '));
      eng := NULL; smp := plainto_tsquery('simple'::regconfig, _plain);
      RETURN NEXT;
      CONTINUE;
    END IF;
    FOR _word IN SELECT regexp_split_to_table(_token, '[^[:alnum:]'']+') LOOP
      CONTINUE WHEN _word = '' OR n >= 30;
      eng := plainto_tsquery('english'::regconfig, _word);
      CONTINUE WHEN numnode(eng) = 0 OR eng::text = ANY (_seen);
      _seen := _seen || eng::text;
      n := n + 1; kind := 'word'; said := _word; words := 1; smp := NULL;
      RETURN NEXT;
    END LOOP;
  END LOOP;
END;
$$;

COMMENT ON FUNCTION public.search_terms(text) IS
  'RE-11. The terms of a search: plain words in English, and codes, file names, versions and quoted text as written. Operators are words like any other.';

-- How many of the words a text holds.
CREATE OR REPLACE FUNCTION public.search_words_held(_text text, _query text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT coalesce(sum(t.words), 0)::integer
    FROM public.search_terms(_query) t, (SELECT public.search_english(_text) AS v) e
   WHERE CASE WHEN t.eng IS NOT NULL THEN e.v @@ t.eng ELSE public.search_holds(_text, t.said) END;
$$;

-- ---------------------------------------------------------------------------
-- 3. A near spelling, if pg_trgm is here
-- ---------------------------------------------------------------------------
-- The operators are named with the schema the extension is in, read from the catalogue, as RC-P07 does.
DO $do$
DECLARE
  _ext text;
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'RE-11: pg_trgm could not be installed (%), so near spellings are not found', SQLERRM;
  END;
  SELECT ns.nspname INTO _ext FROM pg_catalog.pg_extension e JOIN pg_catalog.pg_namespace ns ON ns.oid = e.extnamespace WHERE e.extname = 'pg_trgm';
  IF _ext IS NULL THEN
    RETURN;
  END IF;

  EXECUTE format($sql$
    CREATE INDEX IF NOT EXISTS idx_build_nodes_search_near ON public.build_nodes
      USING gin (left(lower(public.published_piece_head(type, title, payload)), 4000) %1$I.gin_trgm_ops)
  $sql$, _ext);

  EXECUTE format($sql$
    CREATE OR REPLACE FUNCTION public.published_near(_words text[])
    RETURNS TABLE (build_id uuid, piece_id uuid, word text, likeness real)
    LANGUAGE plpgsql
    STABLE
    SECURITY DEFINER
    SET search_path = ''
    AS $fn$
    BEGIN
      -- The index finds texts that share enough of the word; then one of the text's own words has to be it, near enough: the same
      -- letters in another order ("reciept"), or most of the same threes ("invoce"), and no more than two letters longer or shorter.
      -- The nearest 1,000 texts are read that closely.
      PERFORM set_config('pg_trgm.word_similarity_threshold', '0.35', true);
      RETURN QUERY
        SELECT c.build_id, c.piece_id, c.w, max(x.near)::real
          FROM (
            SELECT n.build_id, n.id AS piece_id, w, left(lower(public.published_piece_head(n.type, n.title, n.payload)), 4000) AS words,
                   %1$I.word_similarity(w, left(lower(public.published_piece_head(n.type, n.title, n.payload)), 4000)) AS likeness
              FROM unnest(_words) w
              JOIN public.build_nodes n ON w OPERATOR(%1$I.<%%) left(lower(public.published_piece_head(n.type, n.title, n.payload)), 4000)
            UNION ALL
            SELECT b.id, NULL::uuid, w, lower(concat_ws(' ', b.title, b.outcome)), %1$I.word_similarity(w, lower(concat_ws(' ', b.title, b.outcome)))
              FROM unnest(_words) w
              JOIN public.builds b ON w OPERATOR(%1$I.<%%) lower(concat_ws(' ', b.title, b.outcome))
             WHERE b.status IN ('published', 'gallery')
            ORDER BY 5 DESC, 1, 2 NULLS FIRST, 3
            LIMIT 1000
          ) c
          CROSS JOIN LATERAL (
            SELECT CASE WHEN char_length(o) = char_length(c.w) AND %1$I.similarity(o, c.w) < 0.4 AND left(o, 1) = left(c.w, 1)
                         AND (SELECT string_agg(l, '' ORDER BY l) FROM regexp_split_to_table(o, '') l) = (SELECT string_agg(l, '' ORDER BY l) FROM regexp_split_to_table(c.w, '') l) THEN 1
                        ELSE %1$I.similarity(o, c.w) END AS near
              FROM (SELECT DISTINCT o FROM regexp_split_to_table(c.words, '[^[:alnum:]]+') o) o
             WHERE abs(char_length(o) - char_length(c.w)) <= 2
          ) x
         WHERE x.near >= 0.4
         GROUP BY c.build_id, c.piece_id, c.w;
    END;
    $fn$
  $sql$, _ext);
  -- Ungated: only published_matches calls it.
  REVOKE ALL ON FUNCTION public.published_near(text[]) FROM PUBLIC, anon, authenticated;
END;
$do$;

-- ---------------------------------------------------------------------------
-- 4. What matches, in order
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.published_matches(
  _query text,
  _kinds text[],
  _filters jsonb,
  _limit integer,
  _offset integer
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
SET jit = off  -- compiling costs about a second here and saves nothing
AS $$
DECLARE
  _lim integer := least(greatest(coalesce(_limit, 5), 1), 10);
  _off integer := greatest(coalesce(_offset, 0), 0);
  _f jsonb := coalesce(_filters, '{}'::jsonb);
  _harness text[] := (SELECT array_agg(v) FROM jsonb_array_elements_text(_f -> 'harness') v);
  _building text[] := (SELECT array_agg(lower(v)) FROM jsonb_array_elements_text(_f -> 'model_while_building') v);
  _calls text[] := (SELECT array_agg('stack:' || CASE WHEN v LIKE 'models.%' THEN v ELSE 'models.' || v END) FROM jsonb_array_elements_text(_f -> 'model_the_app_calls') v);
  _tools text[] := (SELECT array_agg('stack:' || v) FROM jsonb_array_elements_text(_f -> 'tools') v);
  _language text[] := (SELECT array_agg('language:' || v) FROM jsonb_array_elements_text(_f -> 'language') v);
  _steps_first boolean := _kinds[1] = 'piece';
  _eligible uuid[];
  _t record;
  _ids uuid[];
  _heads uuid[];
  _hit_ids uuid[] := '{}';
  _hit_ns integer[] := '{}';
  _head_ids uuid[] := '{}';
  _head_ns integer[] := '{}';
  _near_words text[];
  _total integer;
  _items jsonb;
BEGIN
  IF public.connector_blocked() OR char_length(coalesce(_query, '')) > 500 THEN
    RETURN jsonb_build_object('items', '[]'::jsonb, 'total', 0);
  END IF;

  -- The gate for a build, and the filters. Never relaxed.
  SELECT array_agg(b.id) INTO _eligible
    FROM public.builds b
   WHERE b.status IN ('published', 'gallery')
     AND NOT b.is_hidden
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
     AND public.build_is_served(b.id);

  -- One look in an index for each term, planned on its own: a step's words are never read again to count them. As one join the
  -- planner reads every step instead.
  IF 'piece' = ANY (_kinds) THEN
    FOR _t IN SELECT * FROM public.search_terms(_query) LOOP
      IF _t.eng IS NOT NULL THEN
        EXECUTE 'SELECT array_agg(n.id) FROM public.build_nodes n WHERE public.search_english(public.published_piece_text(n.type, n.title, n.note, n.payload)) @@ $1'
          INTO _ids USING _t.eng;
        EXECUTE 'SELECT array_agg(n.id) FROM public.build_nodes n WHERE public.search_english(public.published_piece_head(n.type, n.title, n.payload)) @@ $1'
          INTO _heads USING _t.eng;
      ELSE
        EXECUTE 'SELECT array_agg(n.id), array_agg(n.id) FILTER (WHERE public.search_holds(public.published_piece_head(n.type, n.title, n.payload), $2))
                   FROM public.build_nodes n
                  WHERE public.search_as_written(public.published_piece_text(n.type, n.title, n.note, n.payload)) @@ $1
                    AND public.search_holds(public.published_piece_text(n.type, n.title, n.note, n.payload), $2)'
          INTO _ids, _heads USING _t.smp, _t.said;
      END IF;
      _hit_ids := _hit_ids || _ids;
      _hit_ns := _hit_ns || array_fill(_t.n, ARRAY[coalesce(cardinality(_ids), 0)]);
      _head_ids := _head_ids || _heads;
      _head_ns := _head_ns || array_fill(_t.n, ARRAY[coalesce(cardinality(_heads), 0)]);
    END LOOP;
  END IF;

  WITH terms AS MATERIALIZED (SELECT * FROM public.search_terms(_query)),
  held_pieces AS (
    SELECT n.build_id, n.id AS piece_id, array_agg(t.n) AS ns, sum(t.words)::integer AS held
      FROM unnest(_hit_ids, _hit_ns) AS p(id, n)
      JOIN terms t ON t.n = p.n
      JOIN public.build_nodes n ON n.id = p.id
     WHERE n.build_id = ANY (_eligible)
     GROUP BY n.build_id, n.id
  ),
  head_words AS (
    SELECT p.id, sum(t.words)::integer AS words FROM unnest(_head_ids, _head_ns) AS p(id, n) JOIN terms t ON t.n = p.n GROUP BY p.id
  ),
  -- The gate for a step, once for each build rather than once for each step.
  served AS (
    SELECT h.build_id, s.id FROM (SELECT DISTINCT build_id FROM held_pieces) h CROSS JOIN LATERAL public.served_node_ids(h.build_id) s
  ),
  held AS (
    SELECT h.build_id, h.piece_id, h.ns, h.held, coalesce(w.words, 0) AS head
      FROM held_pieces h
      JOIN served s ON s.id = h.piece_id
      LEFT JOIN head_words w ON w.id = h.piece_id
    UNION ALL
    SELECT x.id, NULL::uuid, x.ns, x.held, x.held AS head
      FROM (
        SELECT b.id, array_agg(t.n) AS ns, sum(t.words)::integer AS held
          FROM public.builds b
          CROSS JOIN LATERAL (SELECT concat_ws(E'\n', b.title, b.outcome) AS words, public.search_english(concat_ws(E'\n', b.title, b.outcome)) AS v) w
          JOIN terms t ON CASE WHEN t.eng IS NOT NULL THEN w.v @@ t.eng ELSE public.search_holds(w.words, t.said) END
         WHERE 'build' = ANY (_kinds) AND b.id = ANY (_eligible)
         GROUP BY b.id
      ) x
  ),
  first_order AS (
    SELECT h.*, b.published_at, n.position AS pos,
           row_number() OVER (ORDER BY h.held DESC, h.head DESC, b.published_at DESC NULLS LAST, h.build_id, (h.piece_id IS NOT NULL), n.position NULLS LAST, h.piece_id) AS band
      FROM held h
      JOIN public.builds b ON b.id = h.build_id
      LEFT JOIN public.build_nodes n ON n.id = h.piece_id
  ),
  close AS (
    SELECT f.*,
           CASE WHEN f.band <= 200 AND cardinality(f.ns) > 1 THEN coalesce((
             SELECT ts_rank_cd(public.search_english(CASE WHEN f.piece_id IS NULL THEN concat_ws(E'\n', b.title, b.outcome)
                                                         ELSE public.published_piece_text(n.type, n.title, n.note, n.payload) END), q.q)
               FROM (SELECT string_agg('(' || t.eng::text || ')', ' & ')::tsquery AS q FROM terms t WHERE t.n = ANY (f.ns) AND t.eng IS NOT NULL HAVING count(*) > 1) q,
                    public.builds b LEFT JOIN public.build_nodes n ON n.id = f.piece_id
              WHERE b.id = f.build_id), 0) ELSE 0 END AS closeness
      FROM first_order f
  ),
  -- Three steps a build at most, the closest three.
  of_build AS (
    SELECT c.*,
           row_number() OVER (PARTITION BY c.build_id, (c.piece_id IS NULL) ORDER BY c.held DESC, c.head DESC, c.closeness DESC, c.pos NULLS LAST, c.piece_id) AS nth,
           count(*) FILTER (WHERE c.piece_id IS NOT NULL) OVER (PARTITION BY c.build_id) AS steps
      FROM close c
  ),
  kept AS (
    SELECT o.*,
           row_number() OVER (ORDER BY (_steps_first AND o.piece_id IS NULL), o.held DESC, o.head DESC, o.closeness DESC, o.published_at DESC NULLS LAST,
                                       o.build_id, (o.piece_id IS NOT NULL), o.pos NULLS LAST, o.piece_id) AS ord
      FROM of_build o
     WHERE o.piece_id IS NULL OR o.nth <= 3
  )
  SELECT (SELECT count(*) FROM kept)::integer,
         (SELECT jsonb_agg(jsonb_build_object(
                   'build_id', k.build_id, 'piece_id', k.piece_id, 'held', k.held, 'near', false,
                   'exact', (SELECT coalesce(jsonb_agg(DISTINCT t.kind), '[]'::jsonb) FROM terms t WHERE t.n = ANY (k.ns) AND t.kind <> 'word'),
                   'more_in_build', CASE WHEN k.piece_id IS NULL THEN 0 ELSE greatest(k.steps - 3, 0) END) ORDER BY k.ord)
            FROM (SELECT * FROM kept ORDER BY ord LIMIT _lim OFFSET _off) k)
    INTO _total, _items;

  IF _total > 0 THEN
    RETURN jsonb_build_object('items', coalesce(_items, '[]'::jsonb), 'total', _total);
  END IF;

  -- Nothing holds any of the words: a near spelling of one, never of a code or a quote.
  -- The four longest words are tried.
  _near_words := (SELECT array_agg(x.w) FROM (SELECT lower(t.said) AS w FROM public.search_terms(_query) t WHERE t.kind = 'word' AND char_length(t.said) >= 4
                                               ORDER BY char_length(t.said) DESC, t.n LIMIT 4) x);
  IF _near_words IS NULL OR to_regprocedure('public.published_near(text[])') IS NULL THEN
    RETURN jsonb_build_object('items', '[]'::jsonb, 'total', 0);
  END IF;

  WITH found AS MATERIALIZED (
    SELECT * FROM public.published_near(_near_words) x WHERE x.build_id = ANY (_eligible) AND CASE WHEN x.piece_id IS NULL THEN 'build' ELSE 'piece' END = ANY (_kinds)
  ),
  served AS (
    SELECT s.id FROM (SELECT DISTINCT f.build_id FROM found f WHERE f.piece_id IS NOT NULL) f CROSS JOIN LATERAL public.served_node_ids(f.build_id) s
  ),
  near AS (
    SELECT x.build_id, x.piece_id, count(DISTINCT x.word)::integer AS held, sum(x.likeness) AS likeness
      FROM found x
     WHERE x.piece_id IS NULL OR x.piece_id IN (SELECT s.id FROM served s)
     GROUP BY x.build_id, x.piece_id
  ),
  of_build AS (
    SELECT x.*, b.published_at,
           row_number() OVER (PARTITION BY x.build_id, (x.piece_id IS NULL) ORDER BY x.held DESC, x.likeness DESC, x.piece_id) AS nth,
           count(*) FILTER (WHERE x.piece_id IS NOT NULL) OVER (PARTITION BY x.build_id) AS steps
      FROM near x JOIN public.builds b ON b.id = x.build_id
  ),
  kept AS (
    SELECT o.*, row_number() OVER (ORDER BY (_steps_first AND o.piece_id IS NULL), o.held DESC, o.likeness DESC, o.published_at DESC NULLS LAST, o.build_id, (o.piece_id IS NOT NULL), o.piece_id) AS ord
      FROM of_build o WHERE o.piece_id IS NULL OR o.nth <= 3
  )
  SELECT (SELECT count(*) FROM kept)::integer,
         (SELECT jsonb_agg(jsonb_build_object('build_id', k.build_id, 'piece_id', k.piece_id, 'held', 0, 'near', true, 'exact', '[]'::jsonb,
                   'more_in_build', CASE WHEN k.piece_id IS NULL THEN 0 ELSE greatest(k.steps - 3, 0) END) ORDER BY k.ord)
            FROM (SELECT * FROM kept ORDER BY ord LIMIT _lim OFFSET _off) k)
    INTO _total, _items;
  RETURN jsonb_build_object('items', coalesce(_items, '[]'::jsonb), 'total', coalesce(_total, 0));
END;
$$;

COMMENT ON FUNCTION public.published_matches(text, text[], jsonb, integer, integer) IS
  'RE-11. Which served builds and steps hold the words, closest first: how many words, how many in a title or prompt, how close together, then newest. Definer, and gated by build_is_served and served_node_ids. Returns ids and which kinds of term matched, never text and never a score. Reads no like, save, rebuild or person.';

-- ---------------------------------------------------------------------------
-- 5. Search
-- ---------------------------------------------------------------------------
-- The same arguments, refusals and fields as MC-13's, with these added to each item: words_held, words_asked, exact (code, file,
-- version, quoted), place, near, more_in_build, made_with and needs.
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
  _f jsonb := coalesce(_filters, '{}'::jsonb);
  _key text;
  _found jsonb;
  _any tsquery;
  _asked integer;
  _item jsonb;
  _items jsonb := '[]'::jsonb;
  _h record;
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

  SELECT string_agg('(' || coalesce(t.eng, plainto_tsquery('english'::regconfig, t.said))::text || ')', ' | ') FILTER (WHERE numnode(coalesce(t.eng, plainto_tsquery('english'::regconfig, t.said))) > 0)::tsquery,
         coalesce(sum(t.words), 0)::integer
    INTO _any, _asked
    FROM public.search_terms(_query) t;
  IF _asked = 0 THEN
    RETURN jsonb_build_object('items', '[]'::jsonb, 'total_count', 0);
  END IF;

  _found := public.published_matches(_query, _kinds, _f, _limit, _offset);

  -- One item at a time, each read by its id: at most ten.
  FOR _h IN SELECT (i.v ->> 'build_id')::uuid AS build_id, (i.v ->> 'piece_id')::uuid AS piece_id, (i.v ->> 'held')::integer AS held, (i.v ->> 'near')::boolean AS near,
                   i.v -> 'exact' AS exact, (i.v ->> 'more_in_build')::integer AS more_in_build
              FROM jsonb_array_elements(_found -> 'items') WITH ORDINALITY AS i(v, ord) ORDER BY i.ord LOOP
  SELECT jsonb_build_object(
           'kind', CASE WHEN _h.piece_id IS NULL THEN 'build' ELSE 'piece' END,
           'build_id', b.id,
           'piece_id', n.id,
           'piece_type', n.type,
           'title', CASE WHEN _h.piece_id IS NULL THEN b.title ELSE n.title END,
           'build_title', b.title,
           'slug', b.slug,
           'creator_handle', pr.username,
           'posted_at', b.published_at,
           'licence_status', public.build_licence_status(b.facets),
           'match_fields', (SELECT coalesce(jsonb_agg(p.field ORDER BY p.ord), '[]'::jsonb) FROM jsonb_to_recordset(w.places) AS p(field text, ord integer)),
           'place', w.places -> 0 ->> 'most',
           'excerpt', x.excerpt,
           'words_held', _h.held,
           'words_asked', _asked,
           'exact', _h.exact,
           'near', _h.near,
           'more_in_build', _h.more_in_build,
           'made_with', CASE WHEN _h.piece_id IS NULL THEN jsonb_build_object(
               'harnesses', (SELECT coalesce(jsonb_agg(DISTINCT v), '[]'::jsonb) FROM (
                    SELECT m.value ->> 'tool' AS v FROM jsonb_each(CASE WHEN jsonb_typeof(b.making -> 'sessions_meta') = 'object' THEN b.making -> 'sessions_meta' ELSE '{}'::jsonb END) m
                    UNION SELECT split_part(f, 'stack:ai-applications.', 2) FROM unnest(b.facets) f WHERE f LIKE 'stack:ai-applications.%') a WHERE v <> ''),
               'models', to_jsonb(coalesce(b.models_used, '{}')),
               'tools', (SELECT coalesce(jsonb_agg(substr(f, 7) ORDER BY f), '[]'::jsonb) FROM unnest(b.facets) f WHERE f LIKE 'stack:%' AND f NOT LIKE 'stack:ai-applications.%' AND f NOT LIKE 'stack:models.%'))
             ELSE jsonb_build_object(
               'harnesses', to_jsonb(array_remove(ARRAY[s.meta ->> 'tool'], NULL)),
               'models', to_jsonb(array_remove(ARRAY[coalesce(n.payload ->> 'model', s.meta ->> 'model')], NULL)),
               'tools', (SELECT coalesce(jsonb_agg(DISTINCT v), '[]'::jsonb) FROM (
                    SELECT n.payload ->> 'tool' AS v UNION SELECT n.payload ->> 'service'
                    UNION SELECT c.payload ->> 'service' FROM public.build_nodes c WHERE c.build_id = n.build_id AND c.parent_id = n.id AND c.type = 'integration' AND public.piece_is_served(c.build_id, c.id)) a WHERE v <> ''))
             END,
           'needs', CASE WHEN _h.piece_id IS NULL THEN NULL ELSE jsonb_build_object(
               'pieces', (SELECT coalesce(jsonb_agg(jsonb_build_object('piece_id', m.id, 'type', m.type, 'title', m.title)), '[]'::jsonb)
                            FROM (SELECT DISTINCT m.id, m.type, m.title FROM jsonb_array_elements(s.uses) u
                                    JOIN public.build_nodes m ON m.id = CASE WHEN u ->> 'node_id' ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN (u ->> 'node_id')::uuid END AND m.build_id = n.build_id
                                   WHERE m.parent_id IS DISTINCT FROM n.id AND public.piece_is_served(n.build_id, m.id) ORDER BY m.id LIMIT 5) m),
               'not_public', (SELECT count(DISTINCT u ->> 'node_id') FROM jsonb_array_elements(s.uses) u
                               WHERE NOT EXISTS (SELECT 1 FROM public.served_node_ids(n.build_id) q WHERE q.id::text = u ->> 'node_id')),
               'session', s.key,
               'setup_items', (SELECT count(*) FROM public.served_node_ids(n.build_id) q JOIN public.build_nodes m ON m.id = q.id
                                WHERE s.key IS NOT NULL AND q.parent_id IS NULL AND m.id <> n.id AND m.payload -> 'setup' ->> 'session' = s.key)) END
         )
    INTO _item
    FROM public.builds b
    LEFT JOIN public.build_nodes n ON n.id = _h.piece_id
    LEFT JOIN public.profiles pr ON pr.id = b.creator_id
    -- The session a step is in: its own, or that of the step it sits in.
    CROSS JOIN LATERAL (
      SELECT k.key, b.making -> 'sessions_meta' -> k.key AS meta,
             CASE WHEN jsonb_typeof(n.payload -> 'uses') = 'array' THEN n.payload -> 'uses' ELSE '[]'::jsonb END AS uses
        FROM (SELECT (WITH RECURSIVE up AS (
                       SELECT a.id, a.parent_id, a.payload, 1 AS depth FROM public.build_nodes a WHERE a.id = n.id
                       UNION ALL SELECT a.id, a.parent_id, a.payload, up.depth + 1 FROM up JOIN public.build_nodes a ON a.id = up.parent_id WHERE up.depth < 8)
                      SELECT coalesce(up.payload -> 'setup' ->> 'session', up.payload ->> 'session') FROM up
                       WHERE coalesce(up.payload -> 'setup' ->> 'session', up.payload ->> 'session') IS NOT NULL ORDER BY up.depth LIMIT 1) AS key) k
    ) s
    -- Which of its fields hold the words, and the one that holds the most.
    CROSS JOIN LATERAL (
      SELECT coalesce(jsonb_agg(jsonb_build_object('field', r.field, 'ord', r.ord, 'most', r.most) ORDER BY r.ord), '[]'::jsonb) AS places
        FROM (SELECT c.field, c.ord, first_value(c.field) OVER (ORDER BY c.held DESC, c.ord) AS most
                FROM (SELECT f.field, f.ord, public.search_words_held(f.words, _query) AS held
                        FROM (VALUES
                          ('title', 1, CASE WHEN n.id IS NULL THEN b.title ELSE n.title END),
                          ('description', 2, CASE WHEN n.id IS NULL THEN b.outcome END),
                          ('prompt', 3, CASE WHEN n.type = 'prompt' THEN n.payload ->> 'text' END),
                          ('note', 4, n.note),
                          ('content', 5, CASE WHEN n.id IS NOT NULL THEN public.published_piece_text(n.type, NULL, NULL, CASE WHEN n.type = 'prompt' THEN n.payload - 'text' ELSE n.payload END) END)
                        ) f(field, ord, words)) c
               WHERE c.held > 0) r
    ) w
    -- At most 240 characters: around what is as written when it holds one, else around the words.
    CROSS JOIN LATERAL (
      SELECT CASE WHEN a.at > 0 THEN btrim(substr(f.words, greatest(a.at - 60, 1), 240))
                  WHEN _any IS NULL OR _h.near THEN left(f.words, 240)
                  ELSE left(ts_headline('english'::regconfig, f.words, _any, 'StartSel="", StopSel="", MaxWords=30, MinWords=12, MaxFragments=1'), 240) END AS excerpt
        FROM (SELECT CASE WHEN n.id IS NULL THEN coalesce(b.title, '') || '. ' || coalesce(b.outcome, '')
                          ELSE public.published_piece_text(n.type, n.title, n.note, n.payload) END AS words) f
        CROSS JOIN LATERAL (SELECT coalesce((SELECT strpos(lower(f.words), lower(t.said)) FROM public.search_terms(_query) t
                                              WHERE t.smp IS NOT NULL AND strpos(lower(f.words), lower(t.said)) > 0 ORDER BY t.words DESC, t.n LIMIT 1), 0) AS at) a
    ) x
   WHERE b.id = _h.build_id AND (_h.piece_id IS NULL OR n.id IS NOT NULL);
  _items := _items || CASE WHEN _item IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(_item) END;
  END LOOP;

  RETURN jsonb_build_object('items', _items, 'total_count', coalesce((_found ->> 'total')::integer, 0));
END;
$$;

COMMENT ON FUNCTION public.published_search(text, text[], jsonb, integer, integer) IS
  'MC-13, RE-11. Full-text search over served builds (title, outcome) and served pieces (title, note, payload strings), with registry filters. Any word can match; ordered by the words typed (how many, in a title or prompt, how close together), then newest, and by nothing else; no score. At most three pieces of a build. Invoker: RLS applies to everything read here, and published_matches applies the gate.';

-- ---------------------------------------------------------------------------
-- 6. A session or a part, by the key in its address
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.published_place(_build_id uuid, _kind text, _key text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _b record;
  _meta jsonb;
  _parts jsonb;
  _part jsonb;
  _keys text[];
BEGIN
  IF _kind NOT IN ('session', 'part') OR char_length(coalesce(_key, '')) NOT BETWEEN 1 AND 200 OR NOT public.build_is_served(_build_id) THEN
    RETURN NULL;
  END IF;
  SELECT b.id, b.title, b.slug, b.updated_at, b.facets, b.making, pr.username INTO _b
    FROM public.builds b LEFT JOIN public.profiles pr ON pr.id = b.creator_id WHERE b.id = _build_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  _meta := CASE WHEN jsonb_typeof(_b.making -> 'sessions_meta') = 'object' THEN _b.making -> 'sessions_meta' ELSE '{}'::jsonb END;
  _parts := CASE WHEN jsonb_typeof(_b.making -> 'workstreams') = 'array' THEN _b.making -> 'workstreams' ELSE '[]'::jsonb END;
  _keys := ARRAY(
    SELECT v FROM (
      SELECT v, ord FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(_b.making -> 'session_order') = 'array' THEN _b.making -> 'session_order' ELSE '[]'::jsonb END) WITH ORDINALITY AS o(v, ord)
      UNION ALL
      SELECT k, 100000 + row_number() OVER (ORDER BY k) FROM jsonb_object_keys(_meta) k WHERE NOT coalesce(_b.making -> 'session_order' ? k, false)) a
     ORDER BY ord);

  IF _kind = 'session' THEN
    IF NOT _key = ANY (_keys) THEN
      RETURN NULL;
    END IF;
    RETURN jsonb_build_object(
      'kind', 'session', 'key', _key, 'title', _meta -> _key ->> 'title', 'tool', _meta -> _key ->> 'tool', 'model', _meta -> _key ->> 'model',
      'build_id', _b.id, 'build_title', _b.title, 'slug', _b.slug, 'revision', _b.updated_at, 'creator_handle', _b.username,
      'licence_status', public.build_licence_status(_b.facets),
      'children', (SELECT coalesce(jsonb_agg(jsonb_build_object('piece_id', n.id, 'type', n.type, 'title', n.title) ORDER BY s.sort_path), '[]'::jsonb)
                     FROM public.served_node_ids(_build_id) s JOIN public.build_nodes n ON n.id = s.id
                    WHERE s.parent_id IS NULL AND coalesce(n.payload -> 'setup' ->> 'session', n.payload ->> 'session') = _key));
  END IF;

  SELECT p INTO _part FROM jsonb_array_elements(_parts) p WHERE p ->> 'key' = _key LIMIT 1;
  IF _part IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'kind', 'part', 'key', _key, 'title', _part ->> 'name', 'tool', NULL, 'model', NULL,
    'build_id', _b.id, 'build_title', _b.title, 'slug', _b.slug, 'revision', _b.updated_at, 'creator_handle', _b.username,
    'licence_status', public.build_licence_status(_b.facets),
    -- A session that names no part, or one that is gone, is in the first, as the page draws it.
    'children', (SELECT coalesce(jsonb_agg(jsonb_build_object('piece_id', _build_id::text || ':' || k, 'type', 'session', 'title', _meta -> k ->> 'title') ORDER BY ord), '[]'::jsonb)
                   FROM unnest(_keys) WITH ORDINALITY AS u(k, ord)
                  WHERE _key = CASE WHEN EXISTS (SELECT 1 FROM jsonb_array_elements(_parts) p WHERE p ->> 'key' = _meta -> k ->> 'workstream')
                                    THEN _meta -> k ->> 'workstream' ELSE _parts -> 0 ->> 'key' END));
END;
$$;

COMMENT ON FUNCTION public.published_place(uuid, text, text) IS
  'RE-11. One session of a served build with its served steps, or one part with its sessions, by the key its address holds. NULL when the build is not served or has no such session or part.';

-- ---------------------------------------------------------------------------
-- 7. Grants
-- ---------------------------------------------------------------------------
-- The five that read only what they are given are called by the indexes as well, so whoever may write a step may call them.
REVOKE ALL ON FUNCTION public.published_piece_text(text, text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.published_piece_head(text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_english(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_as_written(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_holds(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_terms(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_words_held(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.published_matches(text, text[], jsonb, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.published_search(text, text[], jsonb, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.published_place(uuid, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.published_piece_text(text, text, text, jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.published_piece_head(text, text, jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.search_english(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.search_as_written(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.search_holds(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.search_terms(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.search_words_held(text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.published_matches(text, text[], jsonb, integer, integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.published_search(text, text[], jsonb, integer, integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.published_place(uuid, text, text) TO anon, authenticated, service_role;
