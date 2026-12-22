// TR-02: the few payload fields a feed card, a post and a label load so they number a build's steps and the pieces inside them
// exactly as the build page does. One list of columns and one reading of them, so the three places cannot drift apart.

import type { Json } from "@/integrations/supabase/types";

/** What the numbering reads, as columns of `build_nodes`. Every one is small: no text, no source. */
export const PLACE_COLUMNS = [
  "tested:payload->tested",
  "setup:payload->setup",
  "step:payload->step",
  "session:payload->>session",
  "made_by:payload->>made_by",
  "usage:payload->usage",
  "own_step:payload->own_step",
  // Code an older build says its prompt wrote, and the order a session recorded.
  "changed_after:payload->>changed_after",
  "order:payload->order",
  // A prompt's attachments are numbered before what the prompt made.
  "uses:payload->uses",
  "attached:payload->attached",
  "sent_again:payload->sent_again",
].join(", ");

export interface PlaceRow {
  id: string;
  parent_id: string | null;
  position: number | null;
  type: string;
  title: string | null;
  tested?: unknown;
  setup?: unknown;
  step?: unknown;
  session?: unknown;
  made_by?: string | null;
  usage?: unknown;
  own_step?: unknown;
  changed_after?: unknown;
  order?: unknown;
  uses?: unknown;
  attached?: unknown;
  sent_again?: unknown;
}

/** A row as the build's own readers take a node: its place and the payload fields above. */
export const placedNode = (row: PlaceRow) => ({
  id: row.id,
  parent_id: row.parent_id,
  position: row.position,
  type: row.type,
  title: row.title,
  payload: Object.fromEntries(
    (["tested", "setup", "step", "session", "made_by", "usage", "own_step", "changed_after", "order", "uses", "attached", "sent_again"] as const).flatMap((key) => (row[key] === undefined || row[key] === null ? [] : [[key, row[key]]])),
  ) as { [key: string]: Json },
});
