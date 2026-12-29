/* RE-13: the steps nearest to what someone typed, across posted builds (RE-11's search, closest words first). What they typed is sent
   as a search is, cleared of keys and tokens, and kept nowhere. */
import { supabase } from "@/integrations/supabase/client";
import { pieceAddress } from "@/lib/build/addresses";
import { buildLayerError } from "@/lib/build/types";
import { redactSecrets } from "@/lib/secrets/scan";

export interface NearStep {
  id: string;
  title: string;
  build: string;
  by: string | null;
  to: string;
}

interface Row {
  kind: string;
  piece_id: string | null;
  title: string | null;
  build_title: string;
  slug: string | null;
  creator_handle: string | null;
}

const MOST = 3;

/** `not`: the step they are on, which would come first. */
export async function nearestSteps(words: string, not: string): Promise<NearStep[]> {
  const asked = redactSecrets(words).replace(/\s+/g, " ").trim().slice(0, 500);
  if (!asked) return [];
  const { data, error } = await supabase.rpc("published_search", { _query: asked, _kinds: ["piece"], _limit: MOST + 1 });
  if (error) throw buildLayerError("nearestSteps", error);
  const items = ((data as unknown as { items?: Row[] } | null)?.items ?? []) as Row[];
  return items
    .flatMap((row) => (row.kind === "piece" && row.piece_id && row.slug && row.piece_id !== not
      ? [{ id: row.piece_id, title: row.title?.trim() || row.build_title, build: row.build_title, by: row.creator_handle, to: pieceAddress(row.slug, { kind: "node", id: row.piece_id }) }]
      : []))
    .slice(0, MOST);
}
