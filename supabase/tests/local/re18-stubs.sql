-- For a local database only (replay.sh's), before re18-record.ts. CS-14b drops two tables and some columns that RP-02's feed still names in the live
-- project, where that drop hasn't been applied. Empty ones let the feed's functions be made here:
--
--   supabase/tests/local/replay.sh re18 && psql -d re18 -f supabase/tests/local/re18-stubs.sql -f supabase/migrations/20270115120400_rp02_feed.sql
CREATE TABLE IF NOT EXISTS public.build_reproductions (id uuid DEFAULT gen_random_uuid(), build_id uuid, user_id uuid, outcome text, note text, confirmed_at timestamptz, model_used text, worked boolean);
CREATE TABLE IF NOT EXISTS public.bounties (id uuid DEFAULT gen_random_uuid(), build_id uuid, gap_node_id uuid, author_id uuid, status text, reward_gbp numeric, created_at timestamptz);
ALTER TABLE public.builds ADD COLUMN IF NOT EXISTS reproduction_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.builds ADD COLUMN IF NOT EXISTS last_confirmed_at timestamptz;
ALTER TABLE public.builds ADD COLUMN IF NOT EXISTS last_confirmed_model text;
