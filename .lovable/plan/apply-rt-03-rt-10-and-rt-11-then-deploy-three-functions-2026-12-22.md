# Apply RT-03, RT-10 and RT-11, then deploy three functions

## What I checked (read-only, just now)

| Check | Result |
|---|---|
| `custom_entries` table | not there yet |
| `custom_entry_names` view | not there yet |
| `import_sessions_client_check` | still the six old values |
| Existing `import_sessions.client` values | `claude` (9), `claude-code` (2); both stay allowed by RT-10 |
| `is_admin(uuid)` (used by RT-11) | present, callable by signed-in people |
| The three files | no `BEGIN`/`COMMIT`, no bucket changes, no column or table removal |

So none of the three is applied, and nothing in them should be refused.

## Steps

1. Apply `supabase/migrations/20270104120000_rt03_custom_entries.sql` exactly as written: creates `custom_entries` (each person reads and changes only their own rows).
2. Apply `supabase/migrations/20270105120000_rt10_import_clients.sql` exactly as written: widens the list of tools an import can name; no row changes.
3. Apply `supabase/migrations/20270106120000_rt11_custom_entry_names.sql` exactly as written: adds the admin-only view of names three or more makers typed.
4. Each file runs in its own transaction, in that order. At the first error I stop and send the file name and the error word for word, with no fix of my own.
5. After each, confirm the saved copy is byte-identical to its file. After all three, confirm the table, the view, its grants and the new constraint are in place, and refresh the generated types.
6. Deploy `parse-transcript`, `parse-lovable` and `mcp` from the project's code, unchanged.
7. Check each answers: signed-out calls to `parse-transcript` and `parse-lovable` are refused, and `mcp`'s discovery address answers without a token.
8. Commit, and report what applied, what deployed and what was not tested.

## Things to know

- `mcp` may be held back from a direct deploy and only go live when the app is published. If that happens I will say so and you publish; I will not publish on my own.
- No app code, function code or other migration is edited. `cl04`, `cn00` and everything in `SKIPPED.md` stay untouched.
- Not covered: an import or a custom entry made through a connected tool.

## Technical details

- Migrations go through the migration tool with `source_path`, so the SQL is taken byte for byte.
- RT-11's view runs as its owner with `security_barrier`; the admin check is in its `WHERE`. The security advisor may flag it as a definer view; that is by the file's design and I will report it, not change it.
- Verification queries: `to_regclass` for the table and view, `pg_get_constraintdef` for `import_sessions_client_check`, `pg_policies` for the four `custom_entries` rules, `has_table_privilege` for `anon`/`authenticated` on the view.
