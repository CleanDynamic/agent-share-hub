# Storage bucket settings

Lovable's migration and run_sql tools reject any SQL that changes a storage bucket (creating one, or changing its
settings), so bucket settings are not in `supabase/migrations/`. They are made with Lovable's bucket tool, and recorded
here. Apply each one before the migration named beside it.

| Bucket | Settings | Before | Why |
|---|---|---|---|
| `imports` | Private. File size limit raised to 1,200,000 bytes (it was 51,200). | `20261226120000_mc05_sources.sql` | MC-05 keeps a whole redacted copy of each raw send in this bucket. |
| `draft-files` | New. Private. File size limit 20,971,520 bytes (20 MiB). No MIME type list. | `20261227120000_mc06_composed_drafts.sql` | MC-06's composed drafts keep the files a connected tool declares here. |

The policies on `storage.objects` for these buckets are in the migrations, which Lovable can apply.

The SQL tests in `supabase/tests/` make the buckets they need themselves, as the bucket tool would on the live project.
