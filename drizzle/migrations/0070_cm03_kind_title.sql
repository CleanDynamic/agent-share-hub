-- CM-03: a root post has a kind and a title.
--
-- WRITTEN, NOT APPLIED. Miles chooses when to apply it. The app works whether this file is applied or not: it asks for `kind` and
-- `title` and, when the database says a column is not there (42703 or PGRST204), carries on without them and keeps the title as the
-- first line of the body, as it always was (src/lib/openbuilds/postColumns.ts).
--
-- It adds:
--   * openbuild_posts.kind   text, one of ask_for_help, request_a_build, ask_for_feedback, discuss; null on a reply;
--   * openbuild_posts.title  text, at most 140 characters; null on a reply and on a post that is only attachments;
--   * a check that a reply has neither.
--
-- It recreates, so the new columns are written and read:
--   1. posts_need_body_or_attachment()  a title counts as words (a post may have a title and no more);
--   2. posts_guard_update()             a check that only the author changes title or kind, put before the existing edit check
--                                       (patched from its live text; works whether or not CM-01 has been applied);
--   3. create_post(jsonb)               also writes kind and title (the CM-01 text, plus the two);
--   4. get_build_feed                   post_body is the title, a new line and the body, so Home draws what it always drew
--                                       (patched from its live text).
--
-- It fills the columns for the posts there are: the first line of a root post's body becomes its title and is taken out of the body
-- (cut at a space at 140 characters, as the app cuts it); the kind is Ask for help where the post was marked still open, and Discuss
-- where it was not. Replies are left alone. Backfilling a post's body can move its updated_at where a trigger keeps that column.
--
-- ORDER. It applies on a database where CM-01 has not been applied (the guard patch does not depend on it). But CM-01's file replaces
-- create_post with a version that has no kind or title, so if CM-01 is applied AFTER this file, run step 4 of this file again.
--
-- Where a patch's exact text is not what the live function has, the file stops with a message and changes nothing: it is one
-- transaction.

-- 1. The columns.
ALTER TABLE public.openbuild_posts ADD COLUMN IF NOT EXISTS kind  text;
ALTER TABLE public.openbuild_posts ADD COLUMN IF NOT EXISTS title text;

ALTER TABLE public.openbuild_posts DROP CONSTRAINT IF EXISTS openbuild_posts_kind_check;
ALTER TABLE public.openbuild_posts
  ADD CONSTRAINT openbuild_posts_kind_check
  CHECK (kind IS NULL OR kind IN ('ask_for_help', 'request_a_build', 'ask_for_feedback', 'discuss'));

ALTER TABLE public.openbuild_posts DROP CONSTRAINT IF EXISTS openbuild_posts_title_check;
ALTER TABLE public.openbuild_posts
  ADD CONSTRAINT openbuild_posts_title_check
  CHECK (title IS NULL OR (btrim(title) <> '' AND char_length(title) <= 140));

ALTER TABLE public.openbuild_posts DROP CONSTRAINT IF EXISTS openbuild_posts_root_only_check;
ALTER TABLE public.openbuild_posts
  ADD CONSTRAINT openbuild_posts_root_only_check
  CHECK (parent_id IS NULL OR (kind IS NULL AND title IS NULL));

-- 2. A title is words.
CREATE OR REPLACE FUNCTION public.posts_need_body_or_attachment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF btrim(NEW.body) = '' AND btrim(coalesce(NEW.title, '')) = '' AND NOT EXISTS (SELECT 1 FROM public.post_attachments a WHERE a.post_id = NEW.id) THEN
    RAISE EXCEPTION 'A topic or reply needs words or something attached.';
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.posts_need_body_or_attachment() FROM PUBLIC, anon, authenticated;

-- 3. posts_guard_update and get_build_feed: patched from their live definitions. Exact text, counted.
DO $patch$
DECLARE
  _fn   regprocedure;
  _def  text;
  _old  text;
  _new  text;
  _n    int;
BEGIN
  _fn := to_regprocedure('public.posts_guard_update()');
  IF _fn IS NULL THEN
    RAISE EXCEPTION 'CM-03: public.posts_guard_update() was not found; nothing was changed';
  END IF;
  _def := pg_get_functiondef(_fn);
  -- Anchor: the start of the author-only edit check. It is the same line whether or not CM-01 has been applied, and this adds a
  -- separate check before it, so the text CM-01 patches is left exactly as it was and the two files apply in either order.
  _old := $o$  IF (NEW.body, NEW.tags, NEW.about_build_id, NEW.about_node_id,$o$;
  _new := $n$  IF (NEW.title, NEW.kind) IS DISTINCT FROM (OLD.title, OLD.kind) AND _uid <> OLD.author_id THEN
    RAISE EXCEPTION 'Only the author can edit a topic or reply.';
  END IF;

$n$ || _old;
  IF position('NEW.title' in _def) = 0 THEN
    _n := (length(_def) - length(replace(_def, _old, ''))) / length(_old);
    IF _n <> 1 THEN
      RAISE EXCEPTION 'CM-03: posts_guard_update does not have the text this file patches (found % times, expected 1); nothing was changed', _n;
    END IF;
    EXECUTE replace(_def, _old, _new);
  END IF;

  _fn := to_regprocedure('public.get_build_feed(timestamptz, integer, boolean)');
  IF _fn IS NULL THEN
    RAISE EXCEPTION 'CM-03: public.get_build_feed(timestamptz, integer, boolean) was not found; nothing was changed';
  END IF;
  _def := pg_get_functiondef(_fn);
  _old := $o$left(pr.body, 1000) AS post_body,$o$;
  _new := $n$left(CASE WHEN pr.title IS NOT NULL THEN pr.title || E'\n' || pr.body ELSE pr.body END, 1000) AS post_body,$n$;
  IF position('pr.title' in _def) = 0 THEN
    _n := (length(_def) - length(replace(_def, _old, ''))) / length(_old);
    IF _n <> 1 THEN
      RAISE EXCEPTION 'CM-03: get_build_feed does not have the text this file patches (found % times, expected 1); nothing was changed', _n;
    END IF;
    EXECUTE replace(_def, _old, _new);
  END IF;
END;
$patch$;

-- 4. create_post: the CM-01 text, writing kind and title as well.
CREATE OR REPLACE FUNCTION public.create_post(p jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  _uid uuid := (select auth.uid());
  _id  uuid;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to start a topic or reply.';
  END IF;

  INSERT INTO public.openbuild_posts (author_id, parent_id, body, title, kind, about_build_id, about_node_id, still_open, tags)
  VALUES (
    _uid,
    nullif(p ->> 'parent_id', '')::uuid,
    coalesce(p ->> 'body', ''),
    nullif(btrim(p ->> 'title'), ''),
    nullif(p ->> 'kind', ''),
    nullif(p ->> 'about_build_id', '')::uuid,
    nullif(p ->> 'about_node_id', '')::uuid,
    coalesce((p ->> 'still_open')::boolean, false),
    ARRAY(SELECT jsonb_array_elements_text(p -> 'tags'))
  )
  RETURNING id INTO _id;

  INSERT INTO public.post_spaces (post_id, space_id)
  SELECT DISTINCT _id, s::uuid FROM jsonb_array_elements_text(coalesce(p -> 'space_ids', '[]'::jsonb)) s;

  INSERT INTO public.post_attachments (post_id, position, kind, build_id, node_id, part_key, session_key, media_path, media_kind, snapshot)
  SELECT _id, (a.ord - 1)::smallint, a.v ->> 'kind',
         nullif(a.v ->> 'build_id', '')::uuid, nullif(a.v ->> 'node_id', '')::uuid,
         nullif(a.v ->> 'part_key', ''), nullif(a.v ->> 'session_key', ''),
         nullif(a.v ->> 'media_path', ''), nullif(a.v ->> 'media_kind', ''),
         nullif(a.v -> 'snapshot', 'null'::jsonb)
    FROM jsonb_array_elements(coalesce(p -> 'attachments', '[]'::jsonb)) WITH ORDINALITY AS a(v, ord);

  INSERT INTO public.post_mentions (post_id, user_id)
  SELECT DISTINCT _id, m::uuid FROM jsonb_array_elements_text(coalesce(p -> 'mention_ids', '[]'::jsonb)) m;

  RETURN _id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_post(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_post(jsonb) TO authenticated, service_role;

-- 5. The posts there are. The title first (the first line of the body, cut at a space at 140 characters), then the kind.
WITH t AS (
  SELECT id, ltrim(body, E' \t\r\n') AS b FROM public.openbuild_posts WHERE parent_id IS NULL AND title IS NULL
), f AS (
  SELECT id, b, split_part(b, E'\n', 1) AS first_line FROM t
), h AS (
  SELECT id, b,
    CASE
      WHEN char_length(first_line) <= 140 THEN btrim(first_line)
      WHEN char_length(btrim(regexp_replace(left(first_line, 140), '\s+\S*$', ''))) > 40 THEN btrim(regexp_replace(left(first_line, 140), '\s+\S*$', ''))
      ELSE btrim(left(first_line, 140))
    END AS heading
  FROM f
)
UPDATE public.openbuild_posts p
   SET title = h.heading,
       body  = btrim(substr(h.b, char_length(h.heading) + 1), E' \t\r\n')
  FROM h
 WHERE p.id = h.id AND h.heading <> '';

UPDATE public.openbuild_posts
   SET kind = CASE WHEN still_open THEN 'ask_for_help' ELSE 'discuss' END
 WHERE parent_id IS NULL AND kind IS NULL;
