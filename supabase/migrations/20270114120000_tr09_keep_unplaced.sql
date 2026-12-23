-- =============================================================================
-- OpenBuilds: a replaced piece keeps "Producing step not recorded" (TR-09 Part 3)
-- =============================================================================
-- draftOf (supabase/functions/_shared/format/draft.ts) now marks code or a file
-- that no step brought back with payload.unplaced = true. It stands at the end
-- of its session under "Producing step not recorded" and is not a step.
--
-- update_composed_draft (MC-06) changes what a piece holds, never where it sits,
-- and keeps a list of the keys that say where. `unplaced` is one of them now.
-- The function is MC-06's word for word but for that key, in two places.
--
-- Until this is applied everything else in TR-09 works. The one difference: a
-- tool that replaces such a piece in a draft it composed takes the mark off, and
-- code then reads as a step of its own until the builder moves it.
--
-- Additive: no table, column, policy or stored row is touched. Same signature and
-- grants; running it again changes nothing.

CREATE OR REPLACE FUNCTION public.update_composed_draft(_draft_id uuid, _base_revision integer, _patches jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid     uuid := (SELECT auth.uid());
  _rec     public.composed_drafts%ROWTYPE;
  _p       jsonb;
  _node    public.build_nodes%ROWTYPE;
  _payload jsonb;
  _changed int := 0;
  _at      int := -1;
  _desc_ai boolean := NULL;
BEGIN
  -- Not refuse_connector(): a connected tool changes the drafts it composed (MC-06). Revoked tools are refused here.
  IF public.connector_blocked() THEN
    RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK';
  END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF jsonb_typeof(_patches) IS DISTINCT FROM 'array' OR jsonb_array_length(_patches) > 200 OR octet_length(_patches::text) > 5242880 THEN
    RAISE EXCEPTION 'malformed patches' USING ERRCODE = 'BGARG';
  END IF;

  SELECT * INTO _rec FROM public.composed_drafts WHERE build_id = _draft_id AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGNOF'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _draft_id AND b.creator_id = _uid AND b.status = 'draft') THEN
    RAISE EXCEPTION 'not a draft' USING ERRCODE = 'BGPUB';
  END IF;

  -- A stale base changes nothing and says where the draft is now.
  IF _base_revision IS DISTINCT FROM _rec.revision THEN
    RETURN jsonb_build_object('build_id', _draft_id, 'revision', _rec.revision, 'stale', true, 'changed', 0);
  END IF;

  FOR _p IN SELECT value FROM jsonb_array_elements(_patches) LOOP
    _at := _at + 1;
    IF (_p ->> 'op') = 'set_title' THEN
      IF btrim(coalesce(_p ->> 'value', '')) = '' THEN RAISE EXCEPTION 'title' USING ERRCODE = 'BGARG'; END IF;
      UPDATE public.builds SET title = left(btrim(_p ->> 'value'), 200) WHERE id = _draft_id;
      _rec."values" := _rec."values" || jsonb_build_object('title', coalesce(_p -> 'origin', '{}'::jsonb));
    ELSIF (_p ->> 'op') = 'set_description' THEN
      UPDATE public.builds SET outcome = left(_p ->> 'value', 4000) WHERE id = _draft_id;
      _rec."values" := _rec."values" || jsonb_build_object('description', coalesce(_p -> 'origin', '{}'::jsonb));
      _desc_ai := coalesce(_p -> 'origin' ->> 'source', '') = 'ai_written' AND coalesce(_p ->> 'value', '') <> '';
    ELSIF (_p ->> 'op') IN ('replace', 'remove') THEN
      SELECT * INTO _node FROM public.build_nodes n
       WHERE n.build_id = _draft_id AND n.source_ref -> 'composed' ->> 'key' = _p ->> 'key'
       FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'key' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
      END IF;
      -- What the builder changed in the composer is theirs: a composed node changed since it was written is left alone.
      IF md5(_node.payload::text) IS DISTINCT FROM (_node.source_ref -> 'composed' ->> 'sha') THEN
        RAISE EXCEPTION 'changed by the builder' USING ERRCODE = 'BGEDT', DETAIL = json_build_object('index', _at)::text;
      END IF;
      IF (_p ->> 'op') = 'remove' THEN
        DELETE FROM public.build_nodes WHERE id = _node.id;
        _rec.rebuilt := (SELECT coalesce(jsonb_agg(r), '[]'::jsonb) FROM jsonb_array_elements(_rec.rebuilt) r WHERE r ->> 'node_id' <> _node.id::text);
      ELSE
        IF (_p ->> 'type') IS DISTINCT FROM _node.type OR jsonb_typeof(_p -> 'payload') IS DISTINCT FROM 'object' THEN
          RAISE EXCEPTION 'type' USING ERRCODE = 'BGTYP', DETAIL = json_build_object('index', _at)::text;
        END IF;
        -- Content changes; where it sits does not.
        _payload := (_p -> 'payload') - ARRAY['session', 'made_by', 'uses', 'setup', 'tried_with', 'order', 'step', 'unplaced']
          || (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(_node.payload) AS e(k, v)
               WHERE k IN ('session', 'made_by', 'uses', 'setup', 'tried_with', 'order', 'step', 'unplaced'));
        UPDATE public.build_nodes
           SET payload = _payload,
               title = CASE WHEN _p ? 'title' THEN left(_p ->> 'title', 500) ELSE title END,
               source_ref = jsonb_build_object('composed', jsonb_build_object(
                 'key', _p ->> 'key', 'values', coalesce(_p -> 'values', '{}'::jsonb), 'sha', md5(_payload::text)))
         WHERE id = _node.id;
        -- A prompt that is now quoted is no longer rebuilt.
        IF coalesce(_p -> 'values' -> 'text' ->> 'source', '') <> 'rebuilt' THEN
          _rec.rebuilt := (SELECT coalesce(jsonb_agg(r), '[]'::jsonb) FROM jsonb_array_elements(_rec.rebuilt) r WHERE r ->> 'node_id' <> _node.id::text);
        END IF;
      END IF;
    ELSE
      RAISE EXCEPTION 'op' USING ERRCODE = 'BGARG', DETAIL = json_build_object('index', _at)::text;
    END IF;
    _changed := _changed + 1;
  END LOOP;

  UPDATE public.composed_drafts
     SET revision = _rec.revision + 1, "values" = _rec."values", rebuilt = _rec.rebuilt, updated_at = now(),
         -- The description the tool set now (after the trigger below cleared the old tag), else as it stands.
         description_ai = coalesce(_desc_ai, description_ai)
   WHERE build_id = _draft_id;

  RETURN jsonb_build_object('build_id', _draft_id, 'revision', _rec.revision + 1, 'stale', false, 'changed', _changed);
END;
$$;

COMMENT ON FUNCTION public.update_composed_draft(uuid, integer, jsonb) IS
  'MC-06. Changes steps and pieces of a composed draft by key, all or nothing, while it is the caller''s draft. A stale revision changes nothing.';

REVOKE ALL ON FUNCTION public.update_composed_draft(uuid, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_composed_draft(uuid, integer, jsonb) TO authenticated, service_role;
