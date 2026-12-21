-- =============================================================================
-- RT-03 Part 6: custom entries, saved to the maker's account for reuse
-- =============================================================================
-- A custom entry is a harness, tool, MCP server or model the registry doesn't
-- list (design/prompts/rt-series/README.md, Decision 7). A build stores it in
-- its own payload, where the name would go. This table keeps a copy on the
-- maker's account, so the pickers can offer it again under "Yours"
-- (src/lib/build/customEntries.ts).
--
-- NOT APPLIED. Written for Miles to apply. Until it is, the read answers none
-- and the save does nothing: the pickers leave out "Yours" without an error.
--
-- fields holds the entry's own fields and nothing else: link, runs_at,
-- made_by, model_kind, built_on, ran_in. A key is never one of them: a pasted
-- config's env and headers are dropped before an entry is made.
--
-- One row per maker, kind and name as compared (normalised_name: lower case,
-- spaces, dots, dashes and underscores gone), so saving it again marks it
-- used (last_used_at) instead of adding a second. The unique index is also the
-- index the prompt asks for on (user_id, kind, normalised_name): a picker's
-- read is by user_id, and the upsert's conflict target is all three.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.custom_entries (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind            text        NOT NULL,
  name            text        NOT NULL,
  normalised_name text        NOT NULL,
  fields          jsonb       NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_used_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.custom_entries DROP CONSTRAINT IF EXISTS custom_entries_kind_check;
ALTER TABLE public.custom_entries ADD CONSTRAINT custom_entries_kind_check CHECK (kind IN ('harness', 'tool', 'server', 'model'));
ALTER TABLE public.custom_entries DROP CONSTRAINT IF EXISTS custom_entries_name_check;
ALTER TABLE public.custom_entries ADD CONSTRAINT custom_entries_name_check CHECK (char_length(name) BETWEEN 1 AND 60 AND char_length(normalised_name) BETWEEN 1 AND 60);
ALTER TABLE public.custom_entries DROP CONSTRAINT IF EXISTS custom_entries_fields_check;
ALTER TABLE public.custom_entries ADD CONSTRAINT custom_entries_fields_check CHECK (jsonb_typeof(fields) = 'object' AND pg_column_size(fields) <= 4096);

CREATE UNIQUE INDEX IF NOT EXISTS custom_entries_user_kind_name ON public.custom_entries (user_id, kind, normalised_name);

ALTER TABLE public.custom_entries ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_entries TO authenticated;
GRANT ALL ON public.custom_entries TO service_role;

DROP POLICY IF EXISTS "Own custom entries: read" ON public.custom_entries;
CREATE POLICY "Own custom entries: read" ON public.custom_entries FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own custom entries: add" ON public.custom_entries;
CREATE POLICY "Own custom entries: add" ON public.custom_entries FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own custom entries: change" ON public.custom_entries;
CREATE POLICY "Own custom entries: change" ON public.custom_entries FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own custom entries: remove" ON public.custom_entries;
CREATE POLICY "Own custom entries: remove" ON public.custom_entries FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
