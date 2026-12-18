# Apply the four community migrations

## Confirmed file checks

The merged CM-01 contains `DO $cm01_create$`. CM-10 contains `purpose_examples_ok` and already has runner id `a1d32f43-b788-4505-9251-17d94037cfb0`. The four files retain columns and tables; they retire references and access instead.

## Application order

After approval, apply these files exactly as supplied through the migration tool, each in its own transaction:

1. `supabase/migrations/20261209120000_cm01_drop_rewards.sql`
2. `supabase/migrations/20261219120000_cm10_spaces.sql`
3. `supabase/migrations/20261220120000_cm11_still_open.sql`
4. `supabase/migrations/20261221120000_cm11_runner_standing.sql`

Do not edit these files. Do not apply `20261222120000_cm11_drop_retired.sql`. Stop at the first error and paste the error word for word. Report any notices returned by each application; if the tool does not expose notices, say so rather than inventing them.

## Verification and types

When all four succeed, run these read-only checks and show the results:

```sql
select slug, creator_id
from public.spaces
where slug in (
  'agents-and-automation',
  'apps-and-coding',
  'creative-and-everyday-work',
  'models-and-machine-learning'
)
order by slug;

select prosrc ~ 'p ->> ''kind''' as writes_kind
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'create_post';
```

Regenerate the generated database types, check the resulting build report, and commit only this request's changes. Leave all unrelated app code and data alone.
