-- CS-14b (1 of 2). Stop reading proof, bounty, level and money data in SQL.
--
-- WRITTEN, NOT APPLIED. Miles applies it, after CS-14's two migrations and after a backup. Apply 20261208120100_cs14b_drop.sql after it.
--
-- Every function below is replaced from its latest definition in the migrations, changed only so that it no longer selects, joins or
-- filters on what CS-14b drops: build_reproductions, builds.reproduction_count / last_confirmed_at / last_confirmed_model /
-- completeness, the bounty tables and their reward column, user_progress and the level, and the price columns of builds. A function
-- whose answer named a removed column loses that column from its shape; every other column keeps its place.
--
-- Where an earlier migration patched a function from its live text (UX-15's block check, CS-09b's light rebuilds) the patch is
-- carried into the full text here, so nothing already fixed is undone.
--
--   get_build_feed       leaves out the noted-reproduction and open-bounty rows, and the proof, bounty and reward columns
--   get_profile_feed     leaves out reproduction notes (the 'notes' filter now answers nothing)
--   profile_reader_view  no longer returns level_visible
--   get_profile_side     no longer counts notes, reproductions by others, or returns a level
--   profile_pins_guard   no longer accepts a reproduction note as a pin
--   has_open_ask         is "a still-open topic exists" and nothing else
--   search_build_ids     is ordered by newest, not by reproduction count
--   rebuild_tree         no longer returns reproduction_count
--   builds_count_spread  no longer returns the 'reproductions' spread
--   gallery_facets_base, gallery_facets, classification_facets
--                        count every published build: there is no completeness bar. The `thresholds` argument stays so the
--                        client's call still works, and is ignored.
--   handle_new_user      no longer inserts a user_progress row at sign-up
--
-- gallery_facets_base is replaced from the repository's copy (20260824140000). CA-13 noted the live one may have drifted: if the live
-- facets show anything this copy does not, tell the maintainer before applying.
--
-- No trigger in the migrations writes builds.completeness or a price default, so none is dropped here.
--
-- The app reads every one of these through its missing-column fallback, so it works whether this file is applied or not.


-- ----------------------------------------------------------------------------------------------------------------------
-- 1. get_build_feed: the shape changes, so it is dropped and made again with its grants.
-- ----------------------------------------------------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.get_build_feed(timestamptz, integer, boolean);

CREATE FUNCTION public.get_build_feed(
  before         TIMESTAMPTZ DEFAULT now(),
  page_size      INT DEFAULT 20,
  only_following BOOLEAN DEFAULT false
)
RETURNS TABLE (
  item_kind             TEXT,
  item_at               TIMESTAMPTZ,
  build_id              UUID,
  slug                  TEXT,
  title                 TEXT,
  outcome               TEXT,
  shape                 TEXT,
  cover_media_id        UUID,
  creator_id            UUID,
  creator_username      TEXT,
  creator_display       TEXT,
  creator_avatar        TEXT,
  rebuild_count         INT,
  parent_build_id       UUID,
  source_title_at_fork  TEXT,
  source_handle_at_fork TEXT,
  rebuild_note          TEXT,
  status                TEXT,
  made_for              TEXT[],
  cover_bucket          TEXT,
  cover_path            TEXT,
  cover_kind            TEXT,
  cover_poster_path     TEXT,
  -- UX-04: the root post of a 'post' or 'reply_group' row. Null on every other kind.
  post_id               UUID,
  post_created_at       TIMESTAMPTZ,
  post_author_id        UUID,
  post_author_username  TEXT,
  post_author_display   TEXT,
  post_author_avatar    TEXT,
  post_body             TEXT,
  post_still_open       BOOLEAN,
  post_reply_count      INT,
  -- UX-04: the newest reply of a 'reply_group' row, and how many replies are new to the viewer. Null on every other kind.
  reply_id              UUID,
  reply_at              TIMESTAMPTZ,
  reply_author_id       UUID,
  reply_author_username TEXT,
  reply_author_display  TEXT,
  reply_author_avatar   TEXT,
  reply_body            TEXT,
  reply_new_count       INT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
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
      -- following: by the viewer or by someone they follow, one index range per person
      (
        SELECT x.id, x.created_at
        FROM (SELECT f.following_id AS id FROM followed f UNION SELECT (select auth.uid())) who
        CROSS JOIN LATERAL (
          SELECT p.id, p.created_at
          FROM public.openbuild_posts p
          WHERE p.author_id = who.id
            AND p.parent_id IS NULL
            AND p.hidden_by IS NULL
            AND p.created_at < get_build_feed.before
          ORDER BY p.created_at DESC
          LIMIT (SELECT bounds.n FROM bounds)
        ) x
        WHERE only_following
        ORDER BY x.created_at DESC
        LIMIT (SELECT bounds.n FROM bounds)
      )
      UNION
      -- following: in a space the viewer belongs to, one index range per space
      (
        SELECT sp.post_id AS id, sp.created_at
        FROM public.space_members m
        CROSS JOIN LATERAL (
          SELECT s.post_id, s.created_at
          FROM public.post_spaces s
          WHERE s.space_id = m.space_id
            AND s.created_at < get_build_feed.before
          ORDER BY s.created_at DESC
          LIMIT (SELECT bounds.n FROM bounds)
        ) sp
        WHERE only_following
          AND m.user_id = (select auth.uid())
        ORDER BY sp.created_at DESC
        LIMIT (SELECT bounds.n FROM bounds)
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
      u.post_id,
      u.reply_id,
      u.reply_new_count
    FROM (
      -- -------------------------------------------------------------------
      -- 'build': a published build that is nobody's child
      -- -------------------------------------------------------------------
      (
        SELECT
          'build'::TEXT   AS item_kind,
          b.published_at  AS item_at,
          b.id            AS build_id,
          NULL::UUID      AS post_id,
          NULL::UUID      AS reply_id,
          NULL::INT       AS reply_new_count
        FROM public.builds b
        WHERE b.status IN ('published', 'gallery')
          AND b.published_at IS NOT NULL
          AND b.parent_build_id IS NULL
          AND b.published_at < get_build_feed.before
          AND (NOT only_following OR b.creator_id IN (SELECT following_id FROM followed))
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
          NULL::UUID      AS post_id,
          NULL::UUID      AS reply_id,
          NULL::INT       AS reply_new_count
        FROM public.builds b
        WHERE b.status IN ('published', 'gallery')
          AND b.published_at IS NOT NULL
          AND b.parent_build_id IS NOT NULL
          AND NOT b.rebuild_light
          AND b.published_at < get_build_feed.before
          AND (NOT only_following OR b.creator_id IN (SELECT following_id FROM followed))
          AND NOT public.is_blocked_between((select auth.uid()), b.creator_id)
        ORDER BY b.published_at DESC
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
          h.id            AS post_id,
          NULL::UUID      AS reply_id,
          NULL::INT       AS reply_new_count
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
          h.root_id           AS post_id,
          h.reply_id          AS reply_id,
          CASE WHEN NOT only_following THEN NULL ELSE COALESCE((
            SELECT count(*)::INT
            FROM (
              SELECT 1
              FROM public.openbuild_posts x
              WHERE x.root_id = h.root_id
                AND x.parent_id IS NOT NULL
                AND x.hidden_by IS NULL
                AND x.author_id <> (select auth.uid())
                AND x.created_at > (
                  SELECT t.seen_at FROM public.topic_reads t WHERE t.user_id = (select auth.uid()) AND t.root_id = h.root_id
                )
              LIMIT 100
            ) counted
          ), 0) END                   AS reply_new_count
        FROM reply_hits h
        JOIN public.openbuild_posts rt ON rt.id = h.root_id AND rt.hidden_by IS NULL
        ORDER BY h.created_at DESC
        LIMIT (SELECT bounds.n FROM bounds)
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
    b.rebuild_count,
    b.parent_build_id,
    b.source_title_at_fork,
    b.source_handle_at_fork,
    b.rebuild_note,
    b.status,
    b.made_for,
    cm.bucket      AS cover_bucket,
    cm.path        AS cover_path,
    cm.kind        AS cover_kind,
    cm.poster_path AS cover_poster_path,
    page.post_id,
    pr.created_at  AS post_created_at,
    pr.author_id   AS post_author_id,
    pa.username    AS post_author_username,
    pa.display_name AS post_author_display,
    pa.avatar_url  AS post_author_avatar,
    left(pr.body, 1000) AS post_body,
    pr.still_open  AS post_still_open,
    pr.reply_count AS post_reply_count,
    page.reply_id,
    rr.created_at  AS reply_at,
    rr.author_id   AS reply_author_id,
    ra.username    AS reply_author_username,
    ra.display_name AS reply_author_display,
    ra.avatar_url  AS reply_author_avatar,
    left(rr.body, 1000) AS reply_body,
    page.reply_new_count
  FROM page
  -- LEFT now: a post row has no build. Every build row still has its build and its maker, by primary key, fifty at most.
  LEFT JOIN public.builds b
    ON b.id = page.build_id
  LEFT JOIN public.profiles p
    ON p.id = b.creator_id
  LEFT JOIN public.build_media cm
    ON cm.id = b.cover_media_id
  -- the root post and its maker, and the newest reply and its maker
  LEFT JOIN public.openbuild_posts pr
    ON pr.id = page.post_id
  LEFT JOIN public.profiles pa
    ON pa.id = pr.author_id
  LEFT JOIN public.openbuild_posts rr
    ON rr.id = page.reply_id
  LEFT JOIN public.profiles ra
    ON ra.id = rr.author_id
  ORDER BY page.item_at DESC, page.build_id DESC NULLS LAST, page.post_id DESC NULLS LAST, page.item_kind DESC;
$$;

COMMENT ON FUNCTION public.get_build_feed(TIMESTAMPTZ, INT, BOOLEAN) IS
  'The home feed: published builds, rebuilds, root posts and reply groups as one ordered page, newest first, keyset-paged on item_at. only_following keeps the rows whose actor the caller follows or made (RC-P11), and is the only scope that carries reply groups (UX-04). Light rebuilds are left out (CS-09b); blocked people are left out (UX-15). SECURITY INVOKER. Consumed by src/lib/feed/getBuildFeed.ts.';

REVOKE ALL ON FUNCTION public.get_build_feed(TIMESTAMPTZ, INT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_build_feed(TIMESTAMPTZ, INT, BOOLEAN) TO anon, authenticated;

-- ----------------------------------------------------------------------------------------------------------------------
-- 2. The profile: reader view first (its shape changes), then what reads it.
-- ----------------------------------------------------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.profile_reader_view(text);

CREATE OR REPLACE FUNCTION public.profile_reader_view(p_username text)
RETURNS TABLE (user_id uuid, own boolean, follows boolean, notes_visible text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT p.id,
         p.id = (select auth.uid()),
         EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = (select auth.uid()) AND f.following_id = p.id),
         coalesce(p.profile_settings->>'notes_visible', 'everyone')
    FROM public.profiles p
   WHERE lower(p.username) = lower(ltrim(btrim(p_username), '@'))
     AND NOT public.is_blocked_between((select auth.uid()), p.id)
     AND (
       NOT coalesce(p.is_private, false)
       OR p.id = (select auth.uid())
       OR EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = (select auth.uid()) AND f.following_id = p.id)
     )
   LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.profile_reader_view(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.profile_reader_view(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_profile_feed(
  p_username text,
  p_filter   text        DEFAULT 'all',
  p_cursor   timestamptz DEFAULT NULL,
  p_limit    int         DEFAULT 20
)
RETURNS TABLE (kind text, id uuid, created_at timestamptz, pinned_position int)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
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
        AND p.author_id = who.user_id AND p.parent_id IS NULL AND p.hidden_by IS NULL AND p.created_at < bounds.before
        AND NOT EXISTS (SELECT 1 FROM pins WHERE pins.item_kind = 'topic' AND pins.item_id = p.id)
      ORDER BY p.created_at DESC LIMIT (SELECT n FROM bounds))
    UNION ALL
    (SELECT 'reply'::text, p.id, p.created_at
       FROM who, bounds, public.openbuild_posts p
      WHERE bounds.f IN ('all', 'replies')
        AND p.author_id = who.user_id AND p.parent_id IS NOT NULL AND p.hidden_by IS NULL AND p.created_at < bounds.before
        AND EXISTS (SELECT 1 FROM public.openbuild_posts root WHERE root.id = p.root_id AND root.hidden_by IS NULL)
        AND NOT EXISTS (SELECT 1 FROM pins WHERE pins.item_kind = 'reply' AND pins.item_id = p.id)
      ORDER BY p.created_at DESC LIMIT (SELECT n FROM bounds))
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
         WHERE p.parent_id IS NULL AND p.hidden_by IS NULL
        UNION ALL
        SELECT 'reply', p.id, p.created_at, pins.position
          FROM pins JOIN public.openbuild_posts p ON pins.item_kind = 'reply' AND p.id = pins.item_id
         WHERE p.parent_id IS NOT NULL AND p.hidden_by IS NULL
           AND EXISTS (SELECT 1 FROM public.openbuild_posts root WHERE root.id = p.root_id AND root.hidden_by IS NULL)
      ) x
     WHERE p_cursor IS NULL
       AND (bounds.f = 'all'
            OR (bounds.f = 'builds' AND x.kind = 'build') OR (bounds.f = 'topics' AND x.kind = 'topic')
            OR (bounds.f = 'replies' AND x.kind = 'reply'))
  )
  SELECT kind, id, created_at, pinned_position FROM pinned
  UNION ALL
  SELECT kind, id, created_at, pinned_position FROM page
  ORDER BY pinned_position NULLS LAST, created_at DESC
$$;

CREATE OR REPLACE FUNCTION public.get_profile_side(p_username text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH who AS (SELECT * FROM public.profile_reader_view(p_username)),
  mine AS (
    SELECT b.id, b.made_with FROM who, public.builds b
     WHERE b.creator_id = who.user_id AND b.status IN ('published', 'gallery') AND b.published_at IS NOT NULL
     LIMIT 1000
  )
  SELECT jsonb_build_object(
    'builds',   (SELECT count(*) FROM mine),
    'topics',   (SELECT count(*) FROM who, public.openbuild_posts p WHERE p.author_id = who.user_id AND p.parent_id IS NULL AND p.hidden_by IS NULL),
    'replies',  (SELECT count(*) FROM who, public.openbuild_posts p WHERE p.author_id = who.user_id AND p.parent_id IS NOT NULL AND p.hidden_by IS NULL),
    'rebuilt_from', (SELECT count(*) FROM who, mine JOIN public.builds c ON c.parent_build_id = mine.id
                      WHERE c.creator_id <> who.user_id AND c.status IN ('published', 'gallery')),
    'first_rebuild_slug', (SELECT c.slug FROM who, mine JOIN public.builds c ON c.parent_build_id = mine.id
                            WHERE c.creator_id <> who.user_id AND c.status IN ('published', 'gallery') AND c.published_at IS NOT NULL
                            ORDER BY c.published_at ASC LIMIT 1),
    'steps_added', (SELECT count(DISTINCT n.build_id) FROM who, public.build_nodes n JOIN public.builds b ON b.id = n.build_id
                     WHERE n.contributor_id = who.user_id AND b.creator_id <> who.user_id),
    'topics_started', (SELECT count(DISTINCT a.post_id) FROM who, mine JOIN public.post_attachments a ON a.build_id = mine.id
                        JOIN public.openbuild_posts p ON p.id = a.post_id
                        WHERE p.parent_id IS NULL AND p.hidden_by IS NULL AND p.author_id <> who.user_id),
    'works_in', coalesce((SELECT jsonb_agg(t.tool ORDER BY t.uses DESC, t.tool) FROM (
                  SELECT tool, count(*) AS uses FROM mine, unnest(coalesce(mine.made_with, '{}')) AS u(tool)
                   WHERE btrim(tool) <> '' GROUP BY tool ORDER BY count(*) DESC, tool LIMIT 5) t), '[]'::jsonb),
    'spaces', coalesce((SELECT jsonb_agg(jsonb_build_object('slug', s.slug, 'name', s.name,
                  'standing', CASE WHEN s.creator_id = who.user_id THEN 'created' WHEN m.role = 'moderator' THEN 'moderator' ELSE 'member' END)
                  ORDER BY (s.creator_id = who.user_id) DESC, (m.role = 'moderator') DESC, m.created_at DESC)
                FROM who, public.space_members m JOIN public.spaces s ON s.id = m.space_id
               WHERE m.user_id = who.user_id AND NOT m.invited), '[]'::jsonb)
  )
  FROM who
$$;

CREATE OR REPLACE FUNCTION public.profile_pins_guard()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  made boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF (SELECT count(*) FROM public.profile_pins WHERE user_id = NEW.user_id) >= 3 THEN
      RAISE EXCEPTION 'A profile holds 3 pins. Unpin one first.' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.position IS NULL THEN
      SELECT min(n) INTO NEW.position FROM generate_series(1, 3) AS g(n)
       WHERE NOT EXISTS (SELECT 1 FROM public.profile_pins p WHERE p.user_id = NEW.user_id AND p.position = g.n);
    END IF;
  END IF;

  made := CASE NEW.item_kind
    WHEN 'build' THEN EXISTS (SELECT 1 FROM public.builds b WHERE b.id = NEW.item_id AND b.creator_id = NEW.user_id
                                AND b.status IN ('published', 'gallery'))
    WHEN 'topic' THEN EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = NEW.item_id AND p.author_id = NEW.user_id
                                AND p.parent_id IS NULL)
    WHEN 'reply' THEN EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = NEW.item_id AND p.author_id = NEW.user_id
                                AND p.parent_id IS NOT NULL)
    ELSE false
  END;
  IF NOT made THEN
    RAISE EXCEPTION 'You can only pin something you made.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------------------------------------------------
-- 3. Builds: still-open filter, search order, rebuild family, count spreads, facets.
-- ----------------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.has_open_ask(b public.builds)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT public.still_open_topic_count(b) > 0;
$$;

CREATE OR REPLACE FUNCTION public.search_build_ids(
  q           TEXT,
  max_results INT DEFAULT 200
)
RETURNS TABLE (build_id UUID)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  needle  TEXT := pg_catalog.left(
                    pg_catalog.btrim(
                      pg_catalog.regexp_replace(COALESCE(q, ''), '\s+', ' ', 'g')
                    ),
                    80
                  );
  like_pattern TEXT;
  cap     INT := LEAST(GREATEST(COALESCE(max_results, 200), 0), 200);
BEGIN
  IF pg_catalog.char_length(needle) < 2 THEN
    RETURN;
  END IF;

  -- The reader's text, literally: backslash first, then the two wildcards.
  like_pattern := '%'
    || pg_catalog.replace(
         pg_catalog.replace(
           pg_catalog.replace(needle, '\', '\\'),
           '%', '\%'),
         '_', '\_')
    || '%';

  RETURN QUERY
  WITH hits AS (
    SELECT b.id
      FROM public.builds b
     WHERE b.status IN ('published', 'gallery')
       AND b.title ILIKE like_pattern
    UNION
    SELECT b.id
      FROM public.builds b
     WHERE b.status IN ('published', 'gallery')
       AND b.outcome ILIKE like_pattern
    UNION
    SELECT b.id
      FROM public.builds b
     WHERE b.status IN ('published', 'gallery')
       AND EXISTS (
             SELECT 1
               FROM pg_catalog.unnest(b.made_for || b.made_with) AS tag(v)
              WHERE tag.v ILIKE like_pattern
           )
    UNION
    SELECT n.build_id
      FROM public.build_nodes n
     WHERE n.position IS NOT NULL
       AND n.title ILIKE like_pattern
  )
  SELECT b.id
    FROM public.builds b
    JOIN hits h ON h.id = b.id
   WHERE b.status IN ('published', 'gallery')
     AND NOT public.is_blocked_between((select auth.uid()), b.creator_id)
   ORDER BY b.published_at DESC NULLS LAST, b.id
   LIMIT cap;
END;
$$;

DROP FUNCTION IF EXISTS public.rebuild_tree(uuid, integer);

CREATE OR REPLACE FUNCTION public.rebuild_tree(
  root      UUID,
  max_nodes INT DEFAULT 200
)
RETURNS TABLE (
  id                 UUID,
  parent_build_id    UUID,
  depth              INT,
  slug               TEXT,
  title              TEXT,
  creator_id         UUID,
  published_at       TIMESTAMPTZ,
  rebuild_note       TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH RECURSIVE family AS (
    SELECT b.id,
           b.parent_build_id,
           0 AS depth,
           b.slug,
           b.title,
           b.creator_id,
           b.published_at,
           b.rebuild_note,
           ARRAY[b.id] AS path
      FROM public.builds b
     WHERE b.id = rebuild_tree.root
    UNION ALL
    SELECT c.id,
           c.parent_build_id,
           f.depth + 1,
           c.slug,
           c.title,
           c.creator_id,
           c.published_at,
           c.rebuild_note,
           f.path || c.id
      FROM public.builds c
      JOIN family f ON c.parent_build_id = f.id
     WHERE f.depth < 20
       AND c.status IN ('published', 'gallery')
       AND NOT c.id = ANY (f.path)
  )
  SELECT family.id,
         family.parent_build_id,
         family.depth,
         family.slug,
         family.title,
         family.creator_id,
         family.published_at,
         family.rebuild_note
    FROM family
   ORDER BY family.depth, family.published_at
   LIMIT LEAST(GREATEST(rebuild_tree.max_nodes, 1), 200);
$$;

COMMENT ON FUNCTION public.rebuild_tree(UUID, INT) IS
  'The rebuild family of a build: the root and every published descendant, breadth first, at most 200. SECURITY INVOKER. Consumed by src/lib/build/lineage.ts.';

REVOKE ALL ON FUNCTION public.rebuild_tree(UUID, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rebuild_tree(UUID, INT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.builds_count_spread()
RETURNS TABLE (kind text, value integer, builds integer)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT 'steps'::text, least(b.step_count, 60), count(*)::integer
  FROM public.builds b
  WHERE b.status IN ('published', 'gallery') AND b.step_count IS NOT NULL
  GROUP BY 2
  UNION ALL
  SELECT 'sessions'::text, least(b.session_count, 20), count(*)::integer
  FROM public.builds b
  WHERE b.status IN ('published', 'gallery')
  GROUP BY 2
  UNION ALL
  SELECT 'rebuilds'::text, least(b.rebuild_count, 20), count(*)::integer
  FROM public.builds b
  WHERE b.status IN ('published', 'gallery')
  GROUP BY 2
  UNION ALL
  SELECT 'likes'::text, least(b.like_count, 50), count(*)::integer
  FROM public.builds b
  WHERE b.status IN ('published', 'gallery')
  GROUP BY 2
$$;

CREATE OR REPLACE FUNCTION public.gallery_facets_base(thresholds JSONB DEFAULT '{}'::jsonb)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH visible AS (
    SELECT b.made_for, b.made_with
    FROM public.builds b
    WHERE b.status IN ('published', 'gallery')
  ),
  roles AS (
    SELECT btrim(role) AS value, count(*)::int AS count
    FROM visible, unnest(COALESCE(visible.made_for, '{}')) AS role
    WHERE btrim(role) <> ''
    GROUP BY btrim(role)
  ),
  tools AS (
    SELECT btrim(tool) AS value, count(*)::int AS count
    FROM visible, unnest(COALESCE(visible.made_with, '{}')) AS tool
    WHERE btrim(tool) <> ''
    GROUP BY btrim(tool)
  )
  SELECT jsonb_build_object(
    'roles',
    COALESCE(
      (
        SELECT jsonb_agg(
                 jsonb_build_object(
                   'value', r.value,
                   'count', r.count,
                   -- a role is free text a creator typed; there is no registry
                   -- of roles to give it a nicer name than the one they chose
                   'label', NULL,
                   'logo_url', NULL
                 )
                 ORDER BY r.count DESC, r.value ASC
               )
        FROM roles r
      ),
      '[]'::jsonb
    ),
    'tools',
    COALESCE(
      (
        SELECT jsonb_agg(
                 jsonb_build_object(
                   'value', t.value,
                   'count', t.count,
                   'label', reg.name,
                   'logo_url', reg.logo_url
                 )
                 ORDER BY t.count DESC, t.value ASC
               )
        FROM tools t
        -- WHERE A MATCH EXISTS. made_with holds what the creator typed, which
        -- is what the gallery query filters on, so the join only ever supplies
        -- a display name and a logo. An unmatched tool is still offered as a
        -- filter under the creator's own spelling.
        LEFT JOIN LATERAL (
          SELECT reg_inner.name, reg_inner.logo_url
          FROM public.ai_tools_registry reg_inner
          WHERE lower(reg_inner.name) = lower(t.value)
             OR lower(COALESCE(reg_inner.slug, '')) = lower(t.value)
          ORDER BY reg_inner.is_official DESC, reg_inner.name ASC
          LIMIT 1
        ) reg ON TRUE
      ),
      '[]'::jsonb
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.gallery_facets(thresholds jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT public.gallery_facets_base(thresholds)
    || jsonb_build_object(
         'patterns',
         COALESCE(
           (
             SELECT jsonb_agg(jsonb_build_object('value', p.value, 'count', p.count) ORDER BY p.count DESC, p.value ASC)
             FROM (
               SELECT pattern AS value, count(*)::int AS count
               FROM public.builds b, unnest(b.patterns) AS pattern
               WHERE b.status IN ('published', 'gallery')
               GROUP BY pattern
             ) p
           ),
           '[]'::jsonb
         )
       );
$$;

CREATE OR REPLACE FUNCTION public.classification_facets(thresholds jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT jsonb_agg(jsonb_build_object('value', f.value, 'count', f.count) ORDER BY f.count DESC, f.value ASC)
      FROM (
        SELECT facet AS value, count(*)::int AS count
        FROM public.builds b, unnest(b.facets) AS facet
        WHERE b.status IN ('published', 'gallery')
        GROUP BY facet
      ) f
    ),
    '[]'::jsonb
  );
$$;

-- ----------------------------------------------------------------------------------------------------------------------
-- 4. Sign-up: no user_progress row.
-- ----------------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, username, display_name, account_type)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'account_type', 'user')
  );
  RETURN NEW;
END $$;
