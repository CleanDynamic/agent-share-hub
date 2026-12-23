-- =============================================================================
-- OpenBuilds: the Command node type (TR-05 Part 1)
-- =============================================================================
-- Adds one row to public.node_types, `command`: a command run in a terminal, and
-- what it printed. The stored shape is design/reference/tile-rule/README.md,
-- "Stored shapes". Everything a command keeps is in build_nodes.payload; no
-- table, column, policy or grant is touched.
--
-- A command the harness ran sits inside the step that asked for it
-- (payload.made_by, payload.order). One the builder ran by hand is a manual step
-- with payload.command, so it needs no row of its own here.
--
-- Until this is applied the site draws commands it is given, and nothing stores
-- one: the importer and the connector read this table first and keep a command
-- back while its type is missing (supabase/functions/_shared/intake/readers/
-- pieces.ts, TILE_RULE_KINDS), and the composer does not offer it.
--
-- Idempotent and correct in both worlds: ON CONFLICT (key) DO NOTHING, so a
-- second run changes nothing and a row already edited live is never rewritten.

INSERT INTO public.node_types
  (key, label, category, colour, icon, renderer, copyable, is_active, sort, schema)
VALUES
  ('command', 'Command', 'artefact', '#F59E0B', 'Terminal', 'artefact', true, true,
   COALESCE((SELECT max(sort) + 1 FROM public.node_types WHERE category = 'artefact'), 7),
   '{"fields":[
      {"key":"command","label":"Command","type":"text","required":true},
      {"key":"made_by","label":"Asked for by","type":"string","format":"node_id","help":"The step that asked for it"},
      {"key":"order","label":"Place in its step","type":"number","help":"As the session recorded it. Empty: order not recorded"},
      {"key":"shell","label":"Shell","type":"string"},
      {"key":"where","label":"Where","type":"string","help":"Project root, or a folder name. Never a full path"},
      {"key":"requested_by","label":"Requested by","type":"enum","options":["harness","builder"]},
      {"key":"harness","label":"Harness","type":"string"},
      {"key":"end","label":"How it ended","type":"json"},
      {"key":"duration_ms","label":"Duration in milliseconds","type":"number"},
      {"key":"output","label":"Output","type":"json"},
      {"key":"completeness","label":"What is missing","type":"json"}
    ]}'::jsonb)
ON CONFLICT (key) DO NOTHING;
