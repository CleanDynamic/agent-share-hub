-- =============================================================================
-- CN-08 H28: following a topic
-- =============================================================================
-- A topic is a fact Builds filters by, or a pair of them ("claude-code",
-- "claude-code-with-vercel"). Its page is worked out from the builds, so nothing
-- about it is stored but who follows it: the reader and the topic's slug.
--
-- Read by src/lib/build/topicFollows.ts: the Follow button on a topic page, and
-- Home's Following, which adds the followed topics' builds. Nobody else can see
-- what a reader follows, and nobody is told.
--
-- NOT APPLIED. Written for Miles to apply. Until it is, Follow is not drawn and
-- Following is as it was. Safe to run twice.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.topic_follows (
  user_id    uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  slug       text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, slug)
);

ALTER TABLE public.topic_follows DROP CONSTRAINT IF EXISTS topic_follows_slug_ok;
ALTER TABLE public.topic_follows ADD CONSTRAINT topic_follows_slug_ok CHECK (char_length(slug) BETWEEN 1 AND 200 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

COMMENT ON TABLE public.topic_follows IS
  'The topic pages (/topics/<slug>) a reader follows. Private to the reader. Their builds are in Home''s Following.';

ALTER TABLE public.topic_follows ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.topic_follows FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.topic_follows TO authenticated;
GRANT ALL ON public.topic_follows TO service_role;

DROP POLICY IF EXISTS "Own topic follows: read" ON public.topic_follows;
CREATE POLICY "Own topic follows: read" ON public.topic_follows FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own topic follows: add" ON public.topic_follows;
CREATE POLICY "Own topic follows: add" ON public.topic_follows FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own topic follows: remove" ON public.topic_follows;
CREATE POLICY "Own topic follows: remove" ON public.topic_follows FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

NOTIFY pgrst, 'reload schema';
