// What became of a saved item's source: the same, edited or removed (SV-19, moved here by RE-17).
//
// Pure, and one rule for two readers: Library (src/lib/library/sourceVersions.ts, which holds the reads) and the connector, which
// says "Changed since you saved it" of a copy it gives back (supabase/functions/mcp/collections.ts).

/** What the state of a source needs of a saved item. */
export interface SavedSource {
  kind: string;
  ref: string | null;
  buildId: string | null;
  sourceVersion: string | null;
  snapshot?: unknown;
}

export type SourceState = "same" | "edited" | "removed";

export interface SourceStatus {
  state: SourceState;
  /** The source's version now, as the database wrote it; null when it is gone or the column is not there yet. */
  version: string | null;
}

/** The kinds whose source is a tile in a build. */
export const NODE_KINDS: ReadonlySet<string> = new Set(["step", "part", "session"]);

export interface StampRow {
  id: string;
  build_id: string;
  parent_id: string | null;
  type: string;
  updated_at: string | null;
  /** `payload->>session` and `source_ref->>import_session_id`: the two ways a prompt tile names its session. */
  session: string | null;
  import_session: string | null;
}

export const ms = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : Number.NaN);

export const newest = (stamps: readonly (string | null)[]): string | null => {
  let best: string | null = null;
  for (const stamp of stamps) if (stamp && (best === null || ms(stamp) > ms(best))) best = stamp;
  return best;
};

/** A node and everything below it. Children are looked up from a Map, not searched for ⟦js-set-map-lookups⟧. */
function subtree(rows: readonly StampRow[], rootId: string): StampRow[] {
  const children = new Map<string, StampRow[]>();
  for (const row of rows) if (row.parent_id) children.set(row.parent_id, [...(children.get(row.parent_id) ?? []), row]);
  const root = rows.find((row) => row.id === rootId);
  if (!root) return [];
  const out: StampRow[] = [];
  const walk = (row: StampRow) => {
    out.push(row);
    for (const child of children.get(row.id) ?? []) walk(child);
  };
  walk(root);
  return out;
}

/** The tiles that make up a saved item's source, among one build's rows. Empty when the source is not there. */
export function sourceRows(kind: string, ref: string | null, rows: readonly StampRow[]): StampRow[] {
  if (!ref) return [];
  // SW-03 P4: a saved step is its group: the tiles nested in it are its source too, so editing or adding one marks it. A tile
  // inside a step has only itself (and what is nested in it) as its source.
  if (kind === "step") return subtree(rows, ref);
  if (kind === "part") return subtree(rows, ref);
  if (kind === "session") return rows.filter((row) => row.type === "prompt" && (row.session === ref || row.import_session === ref));
  return [];
}

/** The version of a saved item's source in one build's rows: null when it is not there or has no stamp. */
export function versionOf(kind: string, ref: string | null, rows: readonly StampRow[]): string | null {
  return newest(sourceRows(kind, ref, rows).map((row) => row.updated_at));
}

/** Same, Edited or Removed, from what the item recorded and what the source is now. */
/** SW-03 P4: the ids of the tiles a saved step's snapshot holds with it (`children` with roles, groupSnapshot.ts). */
const groupIdsOf = (snapshot: unknown): string[] => {
  const value = snapshot && typeof snapshot === "object" ? (snapshot as { role?: unknown; children?: unknown }) : null;
  if (value?.role !== "instruction" || !Array.isArray(value.children)) return [];
  return value.children.flatMap((child) => (child && typeof child === "object" && typeof (child as { id?: unknown }).id === "string" ? [(child as { id: string }).id] : []));
};

export function statusOf(item: SavedSource, rowsOfBuild: readonly StampRow[] | null, complete: boolean): SourceStatus {
  if (!NODE_KINDS.has(item.kind)) return { state: "same", version: null };
  if (!item.buildId || !item.ref) return { state: "removed", version: null };
  const found = sourceRows(item.kind, item.ref, rowsOfBuild ?? []);
  if (found.length === 0) return complete ? { state: "removed", version: null } : { state: "same", version: null };
  const version = newest(found.map((row) => row.updated_at));
  const edited = item.sourceVersion !== null && version !== null && ms(version) > ms(item.sourceVersion);
  // A tile taken out of a saved step's group leaves no newer stamp: the step reads Edited when a tile it was saved with is gone.
  const ids = item.kind === "step" && complete ? new Set((rowsOfBuild ?? []).map((row) => row.id)) : null;
  const takenOut = ids !== null && groupIdsOf(item.snapshot).some((id) => !ids.has(id));
  return { state: edited || takenOut ? "edited" : "same", version };
}

