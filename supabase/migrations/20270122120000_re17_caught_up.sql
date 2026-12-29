-- =============================================================================
-- RE-17 — when someone last caught up, and what the people they follow changed
-- =============================================================================
-- NOT APPLIED. Written for Miles; never applied from a session. Safe to run twice. Additive: the only constraint dropped is
-- source_reads_kind_check, to be made again with two kinds more. Apply after 20270121120000_re16_suggestions.sql. It holds no
-- BEGIN or COMMIT: the migration tool manages the transaction.
--
--   1. public.feed_marks: one time for each person, when they last pressed Mark as caught up. Theirs alone. Reading a feed, on
--      the site or in a connected tool, never writes it.
--   2. public.mark_caught_up(): the button. A connected tool is refused.
--   3. public.followed_changes(): the lines builders wrote when they posted a build again (build_updates), from the people the
--      caller follows, newest first. Row security decides what is read.
--   4. The read log takes two kinds: get_feed and collection. log_source_read is RE-02's but for the lines marked RE-17.
--
-- Until this is applied openbuilds_get_feed reads from the newest back, its reads are logged as list_my_work, and Activity has
-- no Mark as caught up.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, signed in as someone who follows people:
--   EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM public.followed_changes(now(), 50);
--   SHOULD SHOW: idx_build_updates_build_created used once for each build of theirs, and no Seq Scan on build_updates once it is big.

-- ---------------------------------------------------------------------------
-- 1. When they last caught up
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.feed_marks (
  user_id      UUID        PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  caught_up_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.feed_marks IS 'RE-17. When someone last pressed Mark as caught up in Activity: where "what''s new" starts. One time for each person, theirs alone.';

ALTER TABLE public.feed_marks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.feed_marks FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.feed_marks TO authenticated;
GRANT ALL ON public.feed_marks TO service_role;

DROP POLICY IF EXISTS "When someone caught up is theirs" ON public.feed_marks;
CREATE POLICY "When someone caught up is theirs" ON public.feed_marks FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
-- No policy to write: mark_caught_up() does. The restrictive three are the second lock every table of a person's has (MC-01).
DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.feed_marks;
CREATE POLICY "MC-01 connector tokens do not insert" ON public.feed_marks AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT (SELECT public.is_connector()));
DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.feed_marks;
CREATE POLICY "MC-01 connector tokens do not update" ON public.feed_marks AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()));
DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.feed_marks;
CREATE POLICY "MC-01 connector tokens do not delete" ON public.feed_marks AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT (SELECT public.is_connector()));
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.feed_marks;
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.feed_marks AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));
-- Who someone follows, and when they looked, is read by a tool that may read their Sources, and no other.
DROP POLICY IF EXISTS "RE-17 connected tools need Read your Sources" ON public.feed_marks;
CREATE POLICY "RE-17 connected tools need Read your Sources" ON public.feed_marks AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT (SELECT public.is_connector()) OR (SELECT public.connector_may('sources:read')));

-- ---------------------------------------------------------------------------
-- 2. Mark as caught up
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_caught_up()
RETURNS timestamptz
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid uuid := (SELECT auth.uid());
  _at  timestamptz;
BEGIN
  PERFORM public.refuse_connector();
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT';
  END IF;
  INSERT INTO public.feed_marks (user_id, caught_up_at) VALUES (_uid, now())
  ON CONFLICT (user_id) DO UPDATE SET caught_up_at = greatest(public.feed_marks.caught_up_at, excluded.caught_up_at)
  RETURNING caught_up_at INTO _at;
  RETURN _at;
END;
$$;
COMMENT ON FUNCTION public.mark_caught_up() IS 'RE-17. Mark as caught up: the caller''s one time, now. Never moves back. Refuses a connected tool.';
REVOKE ALL ON FUNCTION public.mark_caught_up() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_caught_up() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. What the people they follow changed
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.followed_changes(_before timestamptz, _n integer DEFAULT 50)
RETURNS TABLE (id uuid, note text, created_at timestamptz, build_id uuid, title text, slug text, username text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT u.id, u.note, u.created_at, b.id, b.title::text, b.slug::text, p.username::text
    FROM public.follows f
    JOIN public.builds b ON b.creator_id = f.following_id AND b.status IN ('published', 'gallery')
    JOIN public.build_updates u ON u.build_id = b.id AND u.created_at < _before
    LEFT JOIN public.profiles p ON p.id = b.creator_id
   WHERE f.follower_id = (SELECT auth.uid())
     AND NOT public.is_blocked_between((SELECT auth.uid()), f.following_id)
   ORDER BY u.created_at DESC, u.id DESC
   LIMIT least(greatest(coalesce(_n, 50), 1), 50)
$$;
COMMENT ON FUNCTION public.followed_changes(timestamptz, integer) IS
  'RE-17. The notes builders the caller follows wrote when they posted a build again, earlier than a moment, newest first, 50 at most. Row security applies.';
REVOKE ALL ON FUNCTION public.followed_changes(timestamptz, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.followed_changes(timestamptz, integer) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. The read log
-- ---------------------------------------------------------------------------
ALTER TABLE public.source_reads DROP CONSTRAINT IF EXISTS source_reads_kind_check;
ALTER TABLE public.source_reads ADD CONSTRAINT source_reads_kind_check
  CHECK (kind IN ('list_my_work', 'list_sources', 'get_source', 'list_notifications', 'get_notification_context', 'breakdown', 'draft', 'making', 'get_feed', 'collection'));
COMMENT ON COLUMN public.source_reads.kind IS
  'Which read: list_my_work, list_sources or get_source (MC-08); list_notifications or get_notification_context (MC-14); breakdown (RE-02); draft (RE-06); making (RE-12); get_feed or collection (RE-17).';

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
  IF _kind IS NULL OR _kind NOT IN ('list_my_work', 'list_sources', 'get_source', 'list_notifications', 'get_notification_context', 'get_feed', 'collection') THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  IF cardinality(coalesce(_source_ids, '{}')) > 200 OR ((_inbox OR _kind IN ('get_feed', 'collection')) AND (cardinality(coalesce(_source_ids, '{}')) > 0 OR _group_id IS NOT NULL)) THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  IF _inbox THEN
    IF NOT public.connector_may('proposals:write') THEN
      RAISE EXCEPTION 'Prepare posts and replies is off for this tool.' USING ERRCODE = 'BGSCP';
    END IF;
  -- RE-17: a collection is their own work too, so either switch.
  ELSIF NOT (public.connector_may('sources:read')
          OR (_kind IN ('list_my_work', 'collection') AND cardinality(coalesce(_source_ids, '{}')) = 0 AND _group_id IS NULL
              AND public.connector_may('drafts:write'))) THEN
    RAISE EXCEPTION 'Read your Sources is off for this tool.' USING ERRCODE = 'BGSCP';
  END IF;

  -- One tool's reads are counted one at a time, so parallel reads cannot all pass the count.
  PERFORM pg_advisory_xact_lock(hashtextextended('source_reads:' || _uid::text || ':' || _client, 0));

  DELETE FROM public.source_reads WHERE user_id = _uid AND at < now() - _keep;

  SELECT count(*), min(at) INTO _count, _oldest
    FROM public.source_reads
   WHERE user_id = _uid AND client_id = _client AND at > now() - interval '1 hour'
     AND kind NOT IN ('breakdown', 'collection');  -- RE-02, RE-17: those don't use up a tool's reads of Sources
  -- RE-17: collections are read an item at a time, so the log holds one line an hour for a tool, not one an item.
  IF _kind = 'collection' THEN
    SELECT r.id INTO _id FROM public.source_reads r
     WHERE r.user_id = _uid AND r.client_id = left(_client, 200) AND r.kind = 'collection' AND r.at > now() - interval '1 hour'
     ORDER BY r.at DESC LIMIT 1;
    IF _id IS NOT NULL THEN
      RETURN jsonb_build_object('id', _id, 'reads_this_hour', _count, 'limit', _limit);
    END IF;
  ELSIF _count >= _limit THEN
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
  'MC-08, MC-14, RE-17. Writes one row of the read log for the calling connected tool, after checking Read your Sources (or Compose drafts, for a list of drafts or a collection; or Prepare posts and replies, for the inbox) and counting its reads in the last hour (60). Removes the caller''s rows older than 90 days. Definer.';
REVOKE ALL ON FUNCTION public.log_source_read(text, uuid[], uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_source_read(text, uuid[], uuid) TO authenticated, service_role;
