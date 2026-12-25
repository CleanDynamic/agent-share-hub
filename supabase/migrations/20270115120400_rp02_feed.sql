-- RP-02, file 5 of 5: reposts in the feed, and what the app reads. WRITTEN, NOT APPLIED. After _rp02_comment_work.
--
-- THE LAST ONE. The app asks get_repost_state whether reposts are live, so nothing changes on the site until this file is applied.
--
--   1. The reference README's rules, in functions the feed asks. All are SECURITY DEFINER, answer only for the caller, and read what row
--      security would let them read. "The circle" is the people the reader follows, and the reader.
--        following_reposters(key)        who in the circle reposted one thing, newest first (rule 2)
--        moved_by_repost(key, at)        whether its card has moved up: the newest of those came more than a day after it (rule 3)
--        following_reposts(before, n)    a page of things passed on, each once, at its newest repost, whichever page asks
--        following_posts(before, n)      UX-04's Following posts, less those whose card has moved up
--   2. get_build_feed is DROPPED AND MADE AGAIN: its return type gains eight columns, at the end, and Postgres can't add columns to a
--      function in place. Its arguments, its grants and every column it had are as they were. From its live text, with:
--        - the kind 'repost', in Following only
--        - on the original's own row, when it was passed on within a day of being posted: the names, and no second card
--        - an original whose card has moved up is not also listed at its old place: one thing, one card
--        - a thread's later posts are not replies, and a deleted post is not listed
--   3. get_profile_feed gains the filter 'reposts' (plain reposts, by when they were reposted), and 'all' includes them. Same return type.
--   4. get_repost_state(keys): is each on for me, and its count, in one read.
--      get_repost_cards(posts): under each repost with words, the earlier words (ten back at most) and the original, in one read. Words and
--      names the reader may not see are never in the answer: only why.
--
-- Additive but for the drop in 2. Correct run twice. Never applied by Claude Code.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, in the SQL editor, signed in as someone who follows people (SET request.jwt.claims):
--   1. EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM public.following_reposts(now(), 20);
--      SHOULD SHOW: a Function Scan. Run its body in its place to see idx_reposts_person once for each person in the circle.
--   2. EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM public.get_build_feed(now(), 20, true);
--      SHOULD SHOW: a few milliseconds more than before the file for the same person, and no Seq Scan on reposts once it holds rows.
--   3. EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM public.get_repost_state(ARRAY['build:<a build>']);

-- 1. The rules --------------------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.following_reposters(_key text)
RETURNS TABLE (place integer, user_id uuid, username text, display_name text, avatar_url text, first_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT row_number() OVER (ORDER BY r.first_at DESC, r.id DESC)::integer, r.user_id, p.username::text, p.display_name::text, p.avatar_url::text, r.first_at
    FROM public.reposts r
    JOIN public.profiles p ON p.id = r.user_id
   WHERE r.target_key = _key
     AND r.undone_at IS NULL
     AND (r.user_id = (SELECT auth.uid()) OR r.user_id IN (SELECT f.following_id FROM public.follows f WHERE f.follower_id = (SELECT auth.uid())))
     AND NOT public.is_blocked_between((SELECT auth.uid()), r.user_id)
   ORDER BY 1
$$;
REVOKE ALL ON FUNCTION public.following_reposters(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.following_reposters(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.moved_by_repost(_key text, _at timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.reposts r
     WHERE r.target_key = _key
       AND r.undone_at IS NULL
       AND r.first_at > _at + interval '1 day'
       AND (r.user_id = (SELECT auth.uid()) OR EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = (SELECT auth.uid()) AND f.following_id = r.user_id))
       AND NOT public.is_blocked_between((SELECT auth.uid()), r.user_id)
  )
$$;
REVOKE ALL ON FUNCTION public.moved_by_repost(text, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.moved_by_repost(text, timestamptz) TO anon, authenticated, service_role;

-- Read fifty at a time from everyone in the circle, newest first, and asked about one by one until the page is full: what may not be shown
-- never shortens a page, and only what is about to be shown is asked about.
CREATE OR REPLACE FUNCTION public.following_reposts(_before timestamptz, _n integer)
RETURNS TABLE (id uuid, target_kind text, build_id uuid, post_id uuid, first_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid      uuid := (SELECT auth.uid());
  _want     integer := least(greatest(coalesce(_n, 20), 1), 50);
  _followed uuid[];
  _circle   uuid[];
  _at       timestamptz := _before;
  _last     uuid := '00000000-0000-0000-0000-000000000000';
  _seen     integer;
  _row      record;
BEGIN
  IF _uid IS NULL OR _before IS NULL THEN
    RETURN;
  END IF;
  _followed := ARRAY(SELECT f.following_id FROM public.follows f WHERE f.follower_id = _uid AND NOT public.is_blocked_between(_uid, f.following_id));
  _circle := _followed || _uid;
  LOOP
    _seen := 0;
    FOR _row IN
      SELECT x.*
        FROM unnest(_circle) AS c(person)
       CROSS JOIN LATERAL (
         SELECT r.* FROM public.reposts r
          WHERE r.user_id = c.person AND r.undone_at IS NULL AND r.first_at <= _at AND (r.first_at, r.id) < (_at, _last)
          ORDER BY r.first_at DESC, r.id DESC
          LIMIT 50
       ) x
       ORDER BY x.first_at DESC, x.id DESC
       LIMIT 50
    LOOP
      _seen := _seen + 1;
      _at := _row.first_at;
      _last := _row.id;
      -- The newest repost of the thing only, whichever page asks: an older one never brings it back.
      CONTINUE WHEN EXISTS (
        SELECT 1 FROM public.reposts later
         WHERE later.target_key = _row.target_key AND later.undone_at IS NULL AND later.user_id = ANY (_circle) AND (later.first_at, later.id) > (_row.first_at, _row.id));
      -- In Following anyway, and passed on within a day of being posted: its own card carries the line.
      CONTINUE WHEN _row.target_kind = 'build' AND EXISTS (
        SELECT 1 FROM public.builds b
         WHERE b.id = _row.build_id AND b.creator_id = ANY (_followed) AND NOT (b.parent_build_id IS NOT NULL AND b.rebuild_light)
           AND _row.first_at <= b.published_at + interval '1 day');
      CONTINUE WHEN _row.target_kind = 'post' AND EXISTS (
        SELECT 1 FROM public.openbuild_posts p
         WHERE p.id = _row.post_id AND p.parent_id IS NULL AND _row.first_at <= p.created_at + interval '1 day'
           AND (p.author_id = ANY (_circle)
                OR EXISTS (SELECT 1 FROM public.post_spaces s JOIN public.space_members m ON m.space_id = s.space_id WHERE s.post_id = p.id AND m.user_id = _uid)));
      CONTINUE WHEN NOT public.repost_target_shown(_row.target_kind, _row.build_id, _row.session_key, _row.node_id, _row.post_id);

      id := _row.id; target_kind := _row.target_kind; build_id := _row.build_id; post_id := _row.post_id; first_at := _row.first_at;
      RETURN NEXT;
      _want := _want - 1;
      EXIT WHEN _want = 0;
    END LOOP;
    EXIT WHEN _want = 0 OR _seen < 50;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.following_reposts(timestamptz, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.following_reposts(timestamptz, integer) TO anon, authenticated, service_role;

-- UX-04's two legs of Following for posts, by the people the reader follows or the reader, and in the reader's spaces, word for word but for
-- the last condition of each: a post whose card has moved up is not also listed here. They are a function because row security would make
-- that condition cost more than the rest of the feed. get_build_feed still asks row security about every post it returns.
CREATE OR REPLACE FUNCTION public.following_posts(_before timestamptz, _n integer)
RETURNS TABLE (id uuid, created_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH me AS MATERIALIZED (SELECT auth.uid() AS uid),
  circle AS MATERIALIZED (
    SELECT f.following_id AS id FROM public.follows f WHERE f.follower_id = (SELECT me.uid FROM me)
    UNION
    SELECT me.uid FROM me
  ),
  reposters AS MATERIALIZED (SELECT circle.id FROM circle WHERE NOT public.is_blocked_between((SELECT me.uid FROM me), circle.id))
  (
    SELECT x.id, x.created_at
      FROM circle
     CROSS JOIN LATERAL (
       SELECT p.id, p.created_at
         FROM public.openbuild_posts p
        WHERE p.author_id = circle.id
          AND p.parent_id IS NULL
          AND p.hidden_by IS NULL
          AND p.deleted_at IS NULL
          AND p.created_at < _before
          AND NOT EXISTS (
            SELECT 1 FROM public.reposts r
             WHERE r.target_key = 'post:' || p.id::text AND r.undone_at IS NULL AND r.first_at > p.created_at + interval '1 day'
               AND r.user_id IN (SELECT reposters.id FROM reposters))
        ORDER BY p.created_at DESC
        LIMIT least(greatest(coalesce(_n, 20), 1), 50)
     ) x
     ORDER BY x.created_at DESC
     LIMIT least(greatest(coalesce(_n, 20), 1), 50)
  )
  UNION
  (
    SELECT sp.post_id, sp.created_at
      FROM public.space_members m
     CROSS JOIN LATERAL (
       SELECT s.post_id, s.created_at
         FROM public.post_spaces s
        WHERE s.space_id = m.space_id
          AND s.created_at < _before
          AND NOT EXISTS (
            SELECT 1 FROM public.reposts r
             WHERE r.target_key = 'post:' || s.post_id::text AND r.undone_at IS NULL AND r.first_at > s.created_at + interval '1 day'
               AND r.user_id IN (SELECT reposters.id FROM reposters))
        ORDER BY s.created_at DESC
        LIMIT least(greatest(coalesce(_n, 20), 1), 50)
     ) sp
     WHERE m.user_id = (SELECT me.uid FROM me)
     ORDER BY sp.created_at DESC
     LIMIT least(greatest(coalesce(_n, 20), 1), 50)
  )
$$;
REVOKE ALL ON FUNCTION public.following_posts(timestamptz, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.following_posts(timestamptz, integer) TO anon, authenticated, service_role;

-- 2. Home -----------------------------------------------------------------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.get_build_feed(timestamptz, integer, boolean);
CREATE FUNCTION public.get_build_feed(before timestamp with time zone DEFAULT now(), page_size integer DEFAULT 20, only_following boolean DEFAULT false)
RETURNS TABLE(item_kind text, item_at timestamp with time zone, build_id uuid, slug text, title text, outcome text, shape text, cover_media_id uuid, creator_id uuid, creator_username text, creator_display text, creator_avatar text, reproduction_count integer, rebuild_count integer, parent_build_id uuid, source_title_at_fork text, source_handle_at_fork text, rebuild_note text, repro_note text, repro_model text, repro_user_username text, status text, made_for text[], last_confirmed_at timestamp with time zone, last_confirmed_model text, cover_bucket text, cover_path text, cover_kind text, cover_poster_path text, repro_worked boolean, bounty_id uuid, bounty_reward_gbp numeric, bounty_gap_title text, post_id uuid, post_created_at timestamp with time zone, post_author_id uuid, post_author_username text, post_author_display text, post_author_avatar text, post_body text, post_still_open boolean, post_reward_gbp numeric, post_reply_count integer, reply_id uuid, reply_at timestamp with time zone, reply_author_id uuid, reply_author_username text, reply_author_display text, reply_author_avatar text, reply_body text, reply_new_count integer, repost_target_kind text, repost_target_key text, repost_session_key text, repost_node_id uuid, repost_piece_title text, repost_original_at timestamp with time zone, reposters jsonb, reposter_count integer)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $$
  WITH bounds AS (
    -- The cap is INSIDE the function: page_size arrives over the wire from a browser. A caller asking for a million gets fifty.
    SELECT LEAST(GREATEST(COALESCE(get_build_feed.page_size, 20), 1), 50) AS n
  ),
  followed AS (SELECT following_id FROM public.follows WHERE follower_id = (select auth.uid())),
  -- ---------------------------------------------------------------------------------------------------------------------
  -- 'post': the root posts this page shows, newest first, each once. UNION (not ALL) drops a post found by two legs.
  -- ---------------------------------------------------------------------------------------------------------------------
  post_hits AS (
    SELECT u.id, u.created_at
    FROM (
      -- following: by the viewer or someone they follow, or in a space the viewer belongs to (RP-02: the function above)
      (
        SELECT f.id, f.created_at
        FROM public.following_posts(get_build_feed.before, (SELECT bounds.n FROM bounds)) f
        WHERE only_following
      )
      UNION
      -- everyone: any topic that is not hidden, in a space or in none
      (
        SELECT p.id, p.created_at
        FROM public.openbuild_posts p
        WHERE NOT only_following
          AND p.parent_id IS NULL
          AND NOT public.is_blocked_between((select auth.uid()), p.author_id)
          AND p.hidden_by IS NULL
          AND p.deleted_at IS NULL
          AND p.created_at < get_build_feed.before
        ORDER BY p.created_at DESC
        LIMIT (SELECT bounds.n FROM bounds)
      )
    ) u
    -- a post found through a space may be hidden or a reply by the time it is read; the join below is the last word
    ORDER BY u.created_at DESC
    LIMIT (SELECT bounds.n FROM bounds)
  ),
  -- ---------------------------------------------------------------------------------------------------------------------
  -- 'reply_group': the newest qualifying reply of each root, from two legs. Each leg reads up to four pages of replies so that one
  -- busy thread cannot crowd out the others; a page can still come back short when it does.
  -- ---------------------------------------------------------------------------------------------------------------------
  reply_hits AS (
    SELECT DISTINCT ON (c.root_id) c.root_id, c.id AS reply_id, c.created_at
    FROM (
      -- someone the viewer follows replied
      (
        SELECT x.id, x.root_id, x.created_at
        FROM followed f
        CROSS JOIN LATERAL (
          SELECT r.id, r.root_id, r.created_at
          FROM public.openbuild_posts r
          WHERE r.author_id = f.following_id
            AND r.parent_id IS NOT NULL
            AND r.thread_position IS NULL
            AND r.hidden_by IS NULL
            AND r.created_at < get_build_feed.before
          ORDER BY r.created_at DESC
          LIMIT (SELECT bounds.n * 4 FROM bounds)
        ) x
        WHERE only_following
          AND f.following_id <> (select auth.uid())
        ORDER BY x.created_at DESC
        LIMIT (SELECT bounds.n * 4 FROM bounds)
      )
      UNION ALL
      -- anyone but the viewer replied under a root the viewer made
      (
        SELECT r.id, r.root_id, r.created_at
        FROM public.openbuild_posts root
        JOIN public.openbuild_posts r ON r.root_id = root.id
        WHERE only_following
          AND root.author_id = (select auth.uid())
          AND root.parent_id IS NULL
          AND r.parent_id IS NOT NULL
          AND r.thread_position IS NULL
          AND r.hidden_by IS NULL
          AND r.author_id <> (select auth.uid())
          AND NOT public.is_blocked_between((select auth.uid()), r.author_id)
          AND r.created_at < get_build_feed.before
        ORDER BY r.created_at DESC
        LIMIT (SELECT bounds.n * 4 FROM bounds)
      )
      UNION ALL
      -- anyone replied under one of the 50 newest topics of a space the viewer belongs to
      (
        SELECT r.id, r.root_id, r.created_at
        FROM public.space_members m
        CROSS JOIN LATERAL (
          SELECT s.post_id
          FROM public.post_spaces s
          WHERE s.space_id = m.space_id
          ORDER BY s.created_at DESC
          LIMIT 50
        ) ps
        JOIN public.openbuild_posts r ON r.root_id = ps.post_id
        WHERE only_following
          AND m.user_id = (select auth.uid())
          AND r.parent_id IS NOT NULL
          AND r.thread_position IS NULL
          AND r.hidden_by IS NULL
          AND r.author_id <> (select auth.uid())
          AND NOT public.is_blocked_between((select auth.uid()), r.author_id)
          AND r.created_at < get_build_feed.before
        ORDER BY r.created_at DESC
        LIMIT (SELECT bounds.n * 4 FROM bounds)
      )
      UNION ALL
      -- everyone: any reply
      (
        SELECT r.id, r.root_id, r.created_at
        FROM public.openbuild_posts r
        WHERE NOT only_following
          AND r.parent_id IS NOT NULL
          AND r.thread_position IS NULL
          AND NOT public.is_blocked_between((select auth.uid()), r.author_id)
          AND r.hidden_by IS NULL
          AND r.created_at < get_build_feed.before
        ORDER BY r.created_at DESC
        LIMIT (SELECT bounds.n * 4 FROM bounds)
      )
    ) c
    ORDER BY c.root_id, c.created_at DESC
  ),
  page AS MATERIALIZED (
    SELECT
      u.item_kind,
      u.item_at,
      u.build_id,
      u.repro_note,
      u.repro_model,
      u.repro_user_id,
      u.repro_worked,
      u.bounty_id,
      u.bounty_reward_gbp,
      u.gap_node_id,
      u.post_id,
      u.reply_id,
      u.reply_new_count,
      u.repost_id
    FROM (
      -- -------------------------------------------------------------------
      -- 'build': a published build that is nobody's child
      -- -------------------------------------------------------------------
      (
        SELECT
          'build'::TEXT   AS item_kind,
          b.published_at  AS item_at,
          b.id            AS build_id,
          NULL::TEXT      AS repro_note,
          NULL::TEXT      AS repro_model,
          NULL::UUID      AS repro_user_id,
          NULL::BOOLEAN   AS repro_worked,
          NULL::UUID      AS bounty_id,
          NULL::NUMERIC   AS bounty_reward_gbp,
          NULL::UUID      AS gap_node_id,
          NULL::UUID      AS post_id,
          NULL::UUID      AS reply_id,
          NULL::INT       AS reply_new_count,
          NULL::UUID      AS repost_id
        FROM public.builds b
        WHERE b.status IN ('published', 'gallery')
          AND b.published_at IS NOT NULL
          AND b.parent_build_id IS NULL
          AND b.published_at < get_build_feed.before
          AND (NOT only_following OR (b.creator_id IN (SELECT following_id FROM followed) AND NOT public.moved_by_repost('build:' || b.id::text, b.published_at)))
          AND NOT public.is_blocked_between((select auth.uid()), b.creator_id)
        ORDER BY b.published_at DESC
        LIMIT (SELECT bounds.n FROM bounds)
      )

      UNION ALL

      -- -------------------------------------------------------------------
      -- 'rebuild': a published build that names a parent
      -- -------------------------------------------------------------------
      (
        SELECT
          'rebuild'::TEXT AS item_kind,
          b.published_at  AS item_at,
          b.id            AS build_id,
          NULL::TEXT      AS repro_note,
          NULL::TEXT      AS repro_model,
          NULL::UUID      AS repro_user_id,
          NULL::BOOLEAN   AS repro_worked,
          NULL::UUID      AS bounty_id,
          NULL::NUMERIC   AS bounty_reward_gbp,
          NULL::UUID      AS gap_node_id,
          NULL::UUID      AS post_id,
          NULL::UUID      AS reply_id,
          NULL::INT       AS reply_new_count,
          NULL::UUID      AS repost_id
        FROM public.builds b
        WHERE b.status IN ('published', 'gallery')
          AND b.published_at IS NOT NULL
          AND b.parent_build_id IS NOT NULL
          AND NOT b.rebuild_light
          AND b.published_at < get_build_feed.before
          AND (NOT only_following OR (b.creator_id IN (SELECT following_id FROM followed) AND NOT public.moved_by_repost('build:' || b.id::text, b.published_at)))
          AND NOT public.is_blocked_between((select auth.uid()), b.creator_id)
        ORDER BY b.published_at DESC
        LIMIT (SELECT bounds.n FROM bounds)
      )

      UNION ALL

      -- -------------------------------------------------------------------
      -- 'repro_note': somebody ran a published build and wrote something
      -- -------------------------------------------------------------------
      (
        SELECT
          'repro_note'::TEXT AS item_kind,
          r.confirmed_at     AS item_at,
          r.build_id         AS build_id,
          r.note             AS repro_note,
          r.model_used       AS repro_model,
          r.user_id          AS repro_user_id,
          r.worked           AS repro_worked,
          NULL::UUID         AS bounty_id,
          NULL::NUMERIC      AS bounty_reward_gbp,
          NULL::UUID         AS gap_node_id,
          NULL::UUID         AS post_id,
          NULL::UUID         AS reply_id,
          NULL::INT          AS reply_new_count,
          NULL::UUID         AS repost_id
        FROM public.build_reproductions r
        WHERE r.note IS NOT NULL
          AND btrim(r.note) <> ''
          AND r.confirmed_at < get_build_feed.before
          AND (NOT only_following OR r.user_id IN (SELECT following_id FROM followed))
          AND NOT public.is_blocked_between((select auth.uid()), r.user_id)
          AND EXISTS (
            SELECT 1
            FROM public.builds b
            WHERE b.id = r.build_id
              AND b.status IN ('published', 'gallery')
          )
        ORDER BY r.confirmed_at DESC
        LIMIT (SELECT bounds.n FROM bounds)
      )

      UNION ALL

      -- -------------------------------------------------------------------
      -- 'bounty': an OPEN ask on a published build (NS-P52)
      -- -------------------------------------------------------------------
      (
        SELECT
          'bounty'::TEXT  AS item_kind,
          bo.created_at   AS item_at,
          bo.build_id     AS build_id,
          NULL::TEXT      AS repro_note,
          NULL::TEXT      AS repro_model,
          NULL::UUID      AS repro_user_id,
          NULL::BOOLEAN   AS repro_worked,
          bo.id           AS bounty_id,
          bo.reward_gbp   AS bounty_reward_gbp,
          bo.gap_node_id  AS gap_node_id,
          NULL::UUID      AS post_id,
          NULL::UUID      AS reply_id,
          NULL::INT       AS reply_new_count,
          NULL::UUID      AS repost_id
        FROM public.bounties bo
        WHERE bo.status = 'open'
          AND bo.build_id IS NOT NULL
          AND bo.created_at < get_build_feed.before
          AND (NOT only_following OR bo.author_id IN (SELECT following_id FROM followed))
          AND NOT public.is_blocked_between((select auth.uid()), bo.author_id)
          AND EXISTS (
            SELECT 1
            FROM public.builds b
            WHERE b.id = bo.build_id
              AND b.status IN ('published', 'gallery')
          )
        ORDER BY bo.created_at DESC
        LIMIT (SELECT bounds.n FROM bounds)
      )

      UNION ALL

      -- -------------------------------------------------------------------
      -- 'post': a root post (UX-04)
      -- -------------------------------------------------------------------
      (
        SELECT
          'post'::TEXT    AS item_kind,
          h.created_at    AS item_at,
          NULL::UUID      AS build_id,
          NULL::TEXT      AS repro_note,
          NULL::TEXT      AS repro_model,
          NULL::UUID      AS repro_user_id,
          NULL::BOOLEAN   AS repro_worked,
          NULL::UUID      AS bounty_id,
          NULL::NUMERIC   AS bounty_reward_gbp,
          NULL::UUID      AS gap_node_id,
          h.id            AS post_id,
          NULL::UUID      AS reply_id,
          NULL::INT       AS reply_new_count,
          NULL::UUID      AS repost_id
        FROM post_hits h
        -- the last word on hidden: a post found by the space leg is checked here as well
        WHERE EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = h.id AND p.hidden_by IS NULL AND NOT public.is_blocked_between((select auth.uid()), p.author_id))
        ORDER BY h.created_at DESC
        LIMIT (SELECT bounds.n FROM bounds)
      )

      UNION ALL

      -- -------------------------------------------------------------------
      -- 'reply_group': one item per root, carrying its newest reply and the count of new ones (UX-04)
      -- -------------------------------------------------------------------
      (
        SELECT
          'reply_group'::TEXT AS item_kind,
          h.created_at        AS item_at,
          NULL::UUID          AS build_id,
          NULL::TEXT          AS repro_note,
          NULL::TEXT          AS repro_model,
          NULL::UUID          AS repro_user_id,
          NULL::BOOLEAN       AS repro_worked,
          NULL::UUID          AS bounty_id,
          NULL::NUMERIC       AS bounty_reward_gbp,
          NULL::UUID          AS gap_node_id,
          h.root_id           AS post_id,
          h.reply_id          AS reply_id,
          CASE WHEN NOT only_following THEN NULL ELSE COALESCE((
            SELECT count(*)::INT
            FROM (
              SELECT 1
              FROM public.openbuild_posts x
              WHERE x.root_id = h.root_id
                AND x.parent_id IS NOT NULL
                AND x.thread_position IS NULL
                AND x.hidden_by IS NULL
                AND x.author_id <> (select auth.uid())
                AND x.created_at > (
                  SELECT t.seen_at FROM public.topic_reads t WHERE t.user_id = (select auth.uid()) AND t.root_id = h.root_id
                )
              LIMIT 100
            ) counted
          ), 0) END                   AS reply_new_count,
          NULL::UUID                  AS repost_id
        FROM reply_hits h
        JOIN public.openbuild_posts rt ON rt.id = h.root_id AND rt.hidden_by IS NULL AND rt.deleted_at IS NULL
        ORDER BY h.created_at DESC
        LIMIT (SELECT bounds.n FROM bounds)
      )

      UNION ALL

      -- -------------------------------------------------------------------
      -- 'repost': one item per thing passed on, at its newest repost, in Following only (RP-02)
      -- -------------------------------------------------------------------
      (
        SELECT
          'repost'::TEXT  AS item_kind,
          h.first_at      AS item_at,
          h.build_id      AS build_id,
          NULL::TEXT      AS repro_note,
          NULL::TEXT      AS repro_model,
          NULL::UUID      AS repro_user_id,
          NULL::BOOLEAN   AS repro_worked,
          NULL::UUID      AS bounty_id,
          NULL::NUMERIC   AS bounty_reward_gbp,
          NULL::UUID      AS gap_node_id,
          h.post_id       AS post_id,
          NULL::UUID      AS reply_id,
          NULL::INT       AS reply_new_count,
          h.id            AS repost_id
        FROM public.following_reposts(CASE WHEN only_following THEN get_build_feed.before END, (SELECT bounds.n FROM bounds)) h
      )
    ) u
    ORDER BY u.item_at DESC
    LIMIT (SELECT bounds.n FROM bounds)
  )
  SELECT
    page.item_kind,
    page.item_at,
    page.build_id,
    b.slug,
    b.title,
    b.outcome,
    b.shape,
    b.cover_media_id,
    b.creator_id,
    p.username     AS creator_username,
    p.display_name AS creator_display,
    p.avatar_url   AS creator_avatar,
    b.reproduction_count,
    b.rebuild_count,
    b.parent_build_id,
    b.source_title_at_fork,
    b.source_handle_at_fork,
    b.rebuild_note,
    page.repro_note,
    page.repro_model,
    rp.username    AS repro_user_username,
    b.status,
    b.made_for,
    b.last_confirmed_at,
    b.last_confirmed_model,
    cm.bucket      AS cover_bucket,
    cm.path        AS cover_path,
    cm.kind        AS cover_kind,
    cm.poster_path AS cover_poster_path,
    page.repro_worked,
    page.bounty_id,
    page.bounty_reward_gbp,
    gn.title       AS bounty_gap_title,
    page.post_id,
    pr.created_at  AS post_created_at,
    pr.author_id   AS post_author_id,
    pa.username    AS post_author_username,
    pa.display_name AS post_author_display,
    pa.avatar_url  AS post_author_avatar,
    left(CASE WHEN pr.title IS NOT NULL THEN pr.title || E'\n' || pr.body ELSE pr.body END, 1000) AS post_body,
    coalesce(pr.kind IN ('ask_for_help', 'request_a_build', 'ask_for_feedback'), false)  AS post_still_open,
    NULL::NUMERIC  AS post_reward_gbp,
    pr.reply_count AS post_reply_count,
    page.reply_id,
    rr.created_at  AS reply_at,
    rr.author_id   AS reply_author_id,
    ra.username    AS reply_author_username,
    ra.display_name AS reply_author_display,
    ra.avatar_url  AS reply_author_avatar,
    left(rr.body, 1000) AS reply_body,
    page.reply_new_count,
    rx.target_kind AS repost_target_kind,
    rx.target_key  AS repost_target_key,
    rx.session_key AS repost_session_key,
    rx.node_id     AS repost_node_id,
    CASE rx.target_kind WHEN 'step' THEN xn.title WHEN 'session' THEN b.making -> 'sessions_meta' -> rx.session_key ->> 'title' END AS repost_piece_title,
    CASE WHEN rx.id IS NOT NULL THEN coalesce(b.published_at, pr.created_at) END AS repost_original_at,
    who.people     AS reposters,
    who.many       AS reposter_count
  FROM page
  -- LEFT now: a post row has no build. Every build row still has its build and its maker, by primary key, fifty at most.
  LEFT JOIN public.builds b
    ON b.id = page.build_id
  LEFT JOIN public.profiles p
    ON p.id = b.creator_id
  LEFT JOIN public.build_media cm
    ON cm.id = b.cover_media_id
  LEFT JOIN public.profiles rp
    ON rp.id = page.repro_user_id
  LEFT JOIN public.build_nodes gn
    ON gn.id = page.gap_node_id
  -- the root post and its maker, and the newest reply and its maker
  LEFT JOIN public.openbuild_posts pr
    ON pr.id = page.post_id
  LEFT JOIN public.profiles pa
    ON pa.id = pr.author_id
  LEFT JOIN public.openbuild_posts rr
    ON rr.id = page.reply_id
  LEFT JOIN public.profiles ra
    ON ra.id = rr.author_id
  -- what was passed on, and by whom: on a 'repost' row, and on the original's own row in Following when it was passed on within a day
  LEFT JOIN public.reposts rx
    ON rx.id = page.repost_id
  LEFT JOIN public.build_nodes xn
    ON xn.id = rx.node_id
  LEFT JOIN LATERAL (
    SELECT count(*)::INT AS many,
           jsonb_agg(jsonb_build_object('id', f.user_id, 'username', f.username, 'display_name', f.display_name, 'avatar_url', f.avatar_url, 'at', f.first_at)
                     ORDER BY f.first_at DESC, f.user_id) FILTER (WHERE f.place <= 3) AS people
      FROM public.following_reposters(CASE
             WHEN page.item_kind = 'repost' THEN rx.target_key
             WHEN NOT only_following THEN NULL
             WHEN page.item_kind IN ('build', 'rebuild') THEN 'build:' || page.build_id::text
             WHEN page.item_kind = 'post' THEN 'post:' || page.post_id::text
           END) f
    HAVING count(*) > 0
  ) who ON true
  ORDER BY page.item_at DESC, page.build_id DESC NULLS LAST, page.post_id DESC NULLS LAST, page.item_kind DESC;
$$;
REVOKE ALL ON FUNCTION public.get_build_feed(timestamptz, integer, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_build_feed(timestamptz, integer, boolean) TO anon, authenticated, service_role;

-- 3. A profile --------------------------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_profile_feed(p_username text, p_filter text DEFAULT 'all'::text, p_cursor timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 20)
RETURNS TABLE(kind text, id uuid, created_at timestamp with time zone, pinned_position integer)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $$
  WITH who AS (SELECT * FROM public.profile_reader_view(p_username)),
  bounds AS (
    SELECT least(greatest(coalesce(p_limit, 20), 1), 50) AS n,
           coalesce(p_cursor, 'infinity'::timestamptz)   AS before,
           coalesce(p_filter, 'all')                     AS f
  ),
  pins AS (
    SELECT pp.item_kind, pp.item_id, pp.position
      FROM public.profile_pins pp JOIN who ON pp.user_id = who.user_id
  ),
  everything AS (
    (SELECT 'build'::text AS kind, b.id, b.published_at AS created_at
       FROM who, bounds, public.builds b
      WHERE bounds.f IN ('all', 'builds')
        AND b.creator_id = who.user_id AND b.status IN ('published', 'gallery') AND b.published_at IS NOT NULL
        AND b.published_at < bounds.before
        AND NOT EXISTS (SELECT 1 FROM pins WHERE pins.item_kind = 'build' AND pins.item_id = b.id)
      ORDER BY b.published_at DESC LIMIT (SELECT n FROM bounds))
    UNION ALL
    (SELECT 'topic'::text, p.id, p.created_at
       FROM who, bounds, public.openbuild_posts p
      WHERE bounds.f IN ('all', 'topics')
        AND p.author_id = who.user_id AND p.parent_id IS NULL AND p.hidden_by IS NULL AND p.deleted_at IS NULL AND p.created_at < bounds.before
        AND NOT EXISTS (SELECT 1 FROM pins WHERE pins.item_kind = 'topic' AND pins.item_id = p.id)
      ORDER BY p.created_at DESC LIMIT (SELECT n FROM bounds))
    UNION ALL
    (SELECT 'reply'::text, p.id, p.created_at
       FROM who, bounds, public.openbuild_posts p
      WHERE bounds.f IN ('all', 'replies')
        AND p.author_id = who.user_id AND p.parent_id IS NOT NULL AND p.thread_position IS NULL AND p.hidden_by IS NULL AND p.created_at < bounds.before
        AND EXISTS (SELECT 1 FROM public.openbuild_posts root WHERE root.id = p.root_id AND root.hidden_by IS NULL)
        AND NOT EXISTS (SELECT 1 FROM pins WHERE pins.item_kind = 'reply' AND pins.item_id = p.id)
      ORDER BY p.created_at DESC LIMIT (SELECT n FROM bounds))
    UNION ALL
    (SELECT 'repro_note'::text, r.id, r.confirmed_at
       FROM who, bounds, public.build_reproductions r
      WHERE bounds.f IN ('all', 'notes')
        AND public.profile_notes_shown(who.own, who.follows, who.notes_visible)
        AND r.user_id = who.user_id AND r.note IS NOT NULL AND btrim(r.note) <> '' AND r.confirmed_at < bounds.before
        AND EXISTS (SELECT 1 FROM public.builds b WHERE b.id = r.build_id AND b.status IN ('published', 'gallery') AND b.creator_id <> r.user_id)
        AND NOT EXISTS (SELECT 1 FROM pins WHERE pins.item_kind = 'repro_note' AND pins.item_id = r.id)
      ORDER BY r.confirmed_at DESC LIMIT (SELECT n FROM bounds))
    UNION ALL
    (SELECT 'repost'::text, x.id, x.first_at
       FROM who, bounds, public.reposts x
      WHERE bounds.f IN ('all', 'reposts')
        AND x.user_id = who.user_id AND x.undone_at IS NULL AND x.first_at < bounds.before
        AND public.repost_target_shown(x.target_kind, x.build_id, x.session_key, x.node_id, x.post_id)
      ORDER BY x.first_at DESC LIMIT (SELECT n FROM bounds))
  ),
  page AS (
    SELECT e.kind, e.id, e.created_at, NULL::int AS pinned_position
      FROM everything e ORDER BY e.created_at DESC LIMIT (SELECT n FROM bounds)
  ),
  pinned AS (
    SELECT x.kind, x.id, x.created_at, x.position AS pinned_position
      FROM bounds, (
        SELECT 'build'::text AS kind, b.id, b.published_at AS created_at, pins.position
          FROM pins JOIN public.builds b ON pins.item_kind = 'build' AND b.id = pins.item_id
         WHERE b.status IN ('published', 'gallery') AND b.published_at IS NOT NULL
        UNION ALL
        SELECT 'topic', p.id, p.created_at, pins.position
          FROM pins JOIN public.openbuild_posts p ON pins.item_kind = 'topic' AND p.id = pins.item_id
         WHERE p.parent_id IS NULL AND p.hidden_by IS NULL AND p.deleted_at IS NULL
        UNION ALL
        SELECT 'reply', p.id, p.created_at, pins.position
          FROM pins JOIN public.openbuild_posts p ON pins.item_kind = 'reply' AND p.id = pins.item_id
         WHERE p.parent_id IS NOT NULL AND p.thread_position IS NULL AND p.hidden_by IS NULL
           AND EXISTS (SELECT 1 FROM public.openbuild_posts root WHERE root.id = p.root_id AND root.hidden_by IS NULL)
        UNION ALL
        SELECT 'repro_note', r.id, r.confirmed_at, pins.position
          FROM who, pins JOIN public.build_reproductions r ON pins.item_kind = 'repro_note' AND r.id = pins.item_id
         WHERE public.profile_notes_shown(who.own, who.follows, who.notes_visible)
           AND r.note IS NOT NULL AND btrim(r.note) <> ''
           AND EXISTS (SELECT 1 FROM public.builds b WHERE b.id = r.build_id AND b.status IN ('published', 'gallery'))
      ) x
     WHERE p_cursor IS NULL
       AND (bounds.f = 'all'
            OR (bounds.f = 'builds' AND x.kind = 'build') OR (bounds.f = 'topics' AND x.kind = 'topic')
            OR (bounds.f = 'replies' AND x.kind = 'reply') OR (bounds.f = 'notes' AND x.kind = 'repro_note'))
  )
  SELECT kind, id, created_at, pinned_position FROM pinned
  UNION ALL
  SELECT kind, id, created_at, pinned_position FROM page
  ORDER BY pinned_position NULLS LAST, created_at DESC
$$;

-- 4. What the app reads ---------------------------------------------------------------------------------------------------------------------

-- For each thing asked about (at most 200): whether the caller's plain repost of it stands, and how many times it has been passed on: plain
-- reposts that stand, and posts that carry it as their original and stand. A step the site hid counts none of either.
CREATE OR REPLACE FUNCTION public.get_repost_state(p_keys text[])
RETURNS TABLE (target_key text, reposted boolean, repost_count integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH asked AS (
    SELECT DISTINCT k.key, split_part(k.key, ':', 1) AS kind, split_part(k.key, ':', 2)::uuid AS id, substr(k.key, 46) AS session
      FROM unnest(p_keys[1:200]) AS k(key)
     WHERE k.key ~ '^((build|step|post):[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|session:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:.+)$'
  )
  SELECT a.key,
         EXISTS (SELECT 1 FROM public.reposts r WHERE r.user_id = (SELECT auth.uid()) AND r.target_key = a.key AND r.undone_at IS NULL),
         ((SELECT count(*) FROM public.reposts r WHERE r.target_key = a.key AND r.undone_at IS NULL
              AND NOT (a.kind = 'step' AND EXISTS (SELECT 1 FROM public.site_hidden_steps h WHERE h.node_id = a.id)))
          + CASE a.kind
              WHEN 'build' THEN (SELECT count(*) FROM public.post_attachments x JOIN public.openbuild_posts p ON p.id = x.post_id
                                  WHERE x.build_id = a.id AND x.kind = 'build' AND x.role = 'original' AND x.removed IS NULL AND x.hidden_by IS NULL AND p.hidden_by IS NULL AND p.deleted_at IS NULL)
              WHEN 'session' THEN (SELECT count(*) FROM public.post_attachments x JOIN public.openbuild_posts p ON p.id = x.post_id
                                  WHERE x.build_id = a.id AND x.session_key = a.session AND x.kind = 'session' AND x.role = 'original' AND x.removed IS NULL AND x.hidden_by IS NULL AND p.hidden_by IS NULL AND p.deleted_at IS NULL)
              WHEN 'step' THEN (SELECT count(*) FROM public.post_attachments x JOIN public.openbuild_posts p ON p.id = x.post_id
                                  WHERE x.node_id = a.id AND x.kind = 'step' AND x.role = 'original' AND x.removed IS NULL AND x.hidden_by IS NULL AND p.hidden_by IS NULL AND p.deleted_at IS NULL)
              ELSE (SELECT count(*) FROM public.post_attachments x JOIN public.openbuild_posts p ON p.id = x.post_id
                                  WHERE x.ref_post_id = a.id AND x.kind = 'post' AND x.role = 'original' AND x.hidden_by IS NULL AND p.hidden_by IS NULL AND p.deleted_at IS NULL)
            END)::integer
    FROM asked a
$$;
REVOKE ALL ON FUNCTION public.get_repost_state(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_repost_state(text[]) TO anon, authenticated, service_role;

-- Why the reader isn't shown someone's words: NULL when they are. 'blocked' is someone the reader blocked; 'unavailable' is someone who
-- blocked them, and doesn't say so.
CREATE OR REPLACE FUNCTION public.repost_words_withheld(_post public.openbuild_posts)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN _post.id IS NULL OR _post.deleted_at IS NOT NULL OR _post.removed_at IS NOT NULL THEN 'removed'
    WHEN EXISTS (SELECT 1 FROM public.user_blocks u WHERE u.blocker_id = (SELECT auth.uid()) AND u.blocked_id = _post.author_id) THEN 'blocked'
    WHEN EXISTS (SELECT 1 FROM public.user_blocks u WHERE u.blocked_id = (SELECT auth.uid()) AND u.blocker_id = _post.author_id) THEN 'unavailable'
    WHEN _post.hidden_by IS NOT NULL OR _post.site_hidden_by IS NOT NULL
      OR EXISTS (SELECT 1 FROM public.openbuild_posts r WHERE r.id = _post.root_id AND (r.hidden_by IS NOT NULL OR r.site_hidden_by IS NOT NULL)) THEN 'hidden'
  END
$$;
REVOKE ALL ON FUNCTION public.repost_words_withheld(public.openbuild_posts) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.repost_words_withheld(public.openbuild_posts) TO service_role;

-- Someone's words as a card shows them, or only why not.
CREATE OR REPLACE FUNCTION public.repost_words(_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _post     public.openbuild_posts%ROWTYPE;
  _withheld text;
BEGIN
  SELECT * INTO _post FROM public.openbuild_posts p WHERE p.id = _id;
  _withheld := public.repost_words_withheld(_post);
  IF _withheld IS NOT NULL THEN
    RETURN jsonb_build_object('state', _withheld);
  END IF;
  RETURN (SELECT jsonb_build_object('state', 'ok', 'id', _post.id, 'root_id', _post.root_id, 'title', _post.title, 'kind', _post.kind, 'body', left(_post.body, 4000),
                   'created_at', _post.created_at, 'reply_count', _post.reply_count, 'is_repost', _post.is_repost,
                   'author', jsonb_build_object('id', a.id, 'username', a.username, 'display_name', a.display_name, 'avatar_url', a.avatar_url))
            FROM public.profiles a WHERE a.id = _post.author_id);
END;
$$;
REVOKE ALL ON FUNCTION public.repost_words(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.repost_words(uuid) TO service_role;

-- For each post (at most 50): { earlier: [words, nearest first], original }, the original's `of` saying what it is (a post, or a size of work). An earlier post that can't be shown keeps its place, and what
-- is under it is still walked. Work the reader may not see says only that it is gone: a build taken back to a draft reads as removed.
CREATE OR REPLACE FUNCTION public.get_repost_cards(p_ids uuid[])
RETURNS TABLE (post_id uuid, earlier jsonb, original jsonb)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _id    uuid;
  _post  public.openbuild_posts%ROWTYPE;
  _step  record;
  _at    uuid;
  _i     integer;
  _own   public.post_attachments%ROWTYPE;
  _build public.builds%ROWTYPE;
  _owner uuid;
  _uid   uuid := (SELECT auth.uid());
BEGIN
  FOREACH _id IN ARRAY coalesce(p_ids[1:50], '{}') LOOP
    SELECT * INTO _post FROM public.openbuild_posts p WHERE p.id = _id;
    IF public.repost_words_withheld(_post) IS NOT NULL THEN
      CONTINUE;
    END IF;

    earlier := '[]'::jsonb;
    _at := _id;
    FOR _i IN 1 .. 10 LOOP
      SELECT a.ref_post_id INTO _step FROM public.post_attachments a WHERE a.post_id = _at AND a.role = 'earlier';
      EXIT WHEN NOT FOUND;
      earlier := earlier || jsonb_build_array(public.repost_words(_step.ref_post_id));
      EXIT WHEN _step.ref_post_id IS NULL;
      _at := _step.ref_post_id;
    END LOOP;

    original := NULL;
    SELECT * INTO _own FROM public.post_attachments a WHERE a.post_id = _id AND a.role = 'original';
    IF FOUND THEN
      IF _own.kind = 'post' THEN
        original := public.repost_words(_own.ref_post_id);
      ELSIF _own.removed IS NOT NULL THEN
        original := jsonb_build_object('state', _own.removed);
      ELSIF _own.hidden_by IS NOT NULL OR (_own.kind = 'step' AND EXISTS (SELECT 1 FROM public.site_hidden_steps h WHERE h.node_id = _own.node_id)) THEN
        original := jsonb_build_object('state', 'hidden');
      ELSE
        SELECT * INTO _build FROM public.builds b WHERE b.id = _own.build_id;
        _owner := public.post_attachment_owner(_own.kind, _own.build_id, _own.node_id, _own.session_key);
        original := CASE
          WHEN _build.id IS NULL OR _build.status = 'draft' OR _build.is_hidden THEN jsonb_build_object('state', 'build')
          WHEN EXISTS (SELECT 1 FROM public.user_blocks u WHERE u.blocker_id = _uid AND u.blocked_id IN (_build.creator_id, _owner)) THEN jsonb_build_object('state', 'blocked')
          WHEN EXISTS (SELECT 1 FROM public.user_blocks u WHERE u.blocked_id = _uid AND u.blocker_id IN (_build.creator_id, _owner)) THEN jsonb_build_object('state', 'unavailable')
          WHEN _own.kind = 'session' AND NOT public.build_has_session(_own.build_id, _own.session_key) THEN jsonb_build_object('state', 'session')
        END;
        IF original IS NULL THEN
          original := (
            SELECT jsonb_build_object('state', 'ok', 'build_id', _build.id, 'build_slug', _build.slug, 'build_title', _build.title, 'posted_at', _build.published_at,
                     'node_id', _own.node_id, 'session_key', _own.session_key, 'seen_steps', _own.seen_steps, 'snapshot', _own.snapshot,
                     'author', jsonb_build_object('id', a.id, 'username', a.username, 'display_name', a.display_name, 'avatar_url', a.avatar_url))
              FROM public.profiles a WHERE a.id = _build.creator_id);
        END IF;
      END IF;
      original := original || jsonb_build_object('of', _own.kind);
    END IF;
    post_id := _id;
    RETURN NEXT;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.get_repost_cards(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_repost_cards(uuid[]) TO anon, authenticated, service_role;
