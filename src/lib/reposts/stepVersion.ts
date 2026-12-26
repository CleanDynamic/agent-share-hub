// RP-09: a posted step's version, without the step: when it and the pieces inside it were last edited (SV-19's column). It is asked again and
// again while the repost window is open, so it reads ids and times and nothing else.

import { db, postLayerError } from "@/lib/openbuilds/types";

/** The most pieces inside one step that are looked at. */
const PIECES = 200;

/** "" when the reader can't read the step any more. Null where the column isn't there: nothing is then said. */
export async function readStepVersion(id: string): Promise<string | null> {
  const answer = await db.from("build_nodes").select("id, updated_at").or(`id.eq.${id},parent_id.eq.${id}`).limit(PIECES);
  if (answer.error) {
    if ((answer.error as { code?: string }).code === "42703") return null;
    throw postLayerError("readStepVersion", answer);
  }
  return ((answer.data ?? []) as { id: string; updated_at: string | null }[]).map((row) => `${row.id} ${row.updated_at ?? ""}`).sort().join("|");
}
