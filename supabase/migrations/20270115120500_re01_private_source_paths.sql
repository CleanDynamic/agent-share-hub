-- RE-01: a build's nodes no longer say which file or record each value was copied from.
--
-- NOT APPLIED. For Miles, once the mcp function that goes with it is deployed. It holds no BEGIN or COMMIT: the migration tool
-- manages the transaction. Safe to run again, which moves anything an older mcp function wrote in between.
--
-- WHY. create_composed_draft and update_composed_draft store each node's values in source_ref.composed.values, and a value's `ref`
-- names its source: a file path, a record. build_nodes can be read by anyone once a build is posted. No page shows a ref and
-- nothing on the site reads one.
--
-- WHAT IT DOES. For every composed node: moves each `ref` to composed_drafts."values".by_key.<key>.refs, which only the draft's
-- owner reads, and takes it out of the node. How a value is known (`source`), the node's key and its sha stay. A ref already on
-- the record is kept. When a record has no room (composed_drafts_record_size) its refs are dropped, not left in public.
--
-- WHAT IT DOES NOT CHANGE. payload, title and note are untouched, so no step reads as edited and nobody is notified.
--
-- To check after (SHOULD BE 0):
--   SELECT count(*) FROM public.build_nodes WHERE jsonb_path_exists(source_ref, '$.composed.values.*.ref');

DO $$
DECLARE
  _build uuid;
  _refs  jsonb;
BEGIN
  FOR _build IN
    SELECT DISTINCT n.build_id FROM public.build_nodes n WHERE jsonb_path_exists(n.source_ref, '$.composed.values.*.ref')
  LOOP
    -- { <key>: { <payload key>: <ref> } }
    SELECT jsonb_object_agg(x.key, x.refs) INTO _refs FROM (
      SELECT n.source_ref -> 'composed' ->> 'key' AS key, jsonb_object_agg(e.k, e.v -> 'ref') AS refs
        FROM public.build_nodes n, jsonb_each(n.source_ref -> 'composed' -> 'values') AS e(k, v)
       WHERE n.build_id = _build AND jsonb_path_exists(n.source_ref, '$.composed.values.*.ref')
         AND jsonb_path_exists(e.v, '$.ref') AND n.source_ref -> 'composed' ->> 'key' IS NOT NULL
       GROUP BY 1
    ) x;

    BEGIN
      UPDATE public.composed_drafts d
         SET "values" = d."values" || jsonb_build_object('by_key', coalesce(d."values" -> 'by_key', '{}'::jsonb) || (
               SELECT jsonb_object_agg(r.key, coalesce(d."values" -> 'by_key' -> r.key, '{}'::jsonb)
                        || jsonb_build_object('refs', r.value || coalesce(d."values" -> 'by_key' -> r.key -> 'refs', '{}'::jsonb)))
                 FROM jsonb_each(_refs) r))
       WHERE d.build_id = _build AND _refs IS NOT NULL;
    EXCEPTION WHEN check_violation THEN
      RAISE NOTICE 'RE-01: a draft''s record has no room for its refs; they are dropped';
    END;

    UPDATE public.build_nodes n
       SET source_ref = jsonb_set(n.source_ref, '{composed,values}', (
             SELECT jsonb_object_agg(e.k, CASE WHEN jsonb_typeof(e.v) = 'object' THEN e.v - 'ref' ELSE e.v END)
               FROM jsonb_each(n.source_ref -> 'composed' -> 'values') AS e(k, v)))
     WHERE n.build_id = _build AND jsonb_path_exists(n.source_ref, '$.composed.values.*.ref');
  END LOOP;
END;
$$;
