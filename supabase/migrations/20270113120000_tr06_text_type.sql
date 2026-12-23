-- =============================================================================
-- OpenBuilds: the Text node type (TR-06 Part 1)
-- =============================================================================
-- Adds one row to public.node_types, `text`: text that came back from a step and
-- is not a file. A plan is one too (payload.variant = 'plan'), with its items and
-- the states its source recorded for them. The stored shape is
-- design/reference/tile-rule/README.md, "Stored shapes". Everything a text keeps
-- is in build_nodes.payload; no table, column, policy or grant is touched.
--
-- A text sits inside the step it came back from (payload.made_by,
-- payload.order). It never stands in the build on its own.
--
-- Until this is applied the site draws texts it is given, and nothing stores
-- one: the importer and the connector read this table first and keep a text back
-- while its type is missing (supabase/functions/_shared/intake/readers/
-- pieces.ts, TILE_RULE_KINDS), and the composer does not offer it.
--
-- Idempotent and correct in both worlds: ON CONFLICT (key) DO NOTHING, so a
-- second run changes nothing and a row already edited live is never rewritten.

INSERT INTO public.node_types
  (key, label, category, colour, icon, renderer, copyable, is_active, sort, schema)
VALUES
  ('text', 'Text', 'artefact', '#F59E0B', 'FileText', 'artefact', true, true,
   COALESCE((SELECT max(sort) + 1 FROM public.node_types WHERE category = 'artefact'), 8),
   '{"fields":[
      {"key":"text","label":"Text","type":"text","help":"Shown as text, never as HTML"},
      {"key":"made_by","label":"Came back from","type":"string","format":"node_id","help":"The step it came back from"},
      {"key":"order","label":"Place in its step","type":"number","help":"As the session recorded it. Empty: order not recorded"},
      {"key":"heading","label":"Heading","type":"string"},
      {"key":"variant","label":"Variant","type":"enum","options":["plan"],"help":"Empty for plain text"},
      {"key":"plan","label":"Plan","type":"json","help":"Its kind, its items with the states the source recorded, and the plan it revises"},
      {"key":"completeness","label":"What is missing","type":"json"}
    ]}'::jsonb)
ON CONFLICT (key) DO NOTHING;
