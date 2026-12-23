// =============================================================================
// What was removed from a piece, counted by kind (TR-05, TR-06, TR-07)
// =============================================================================
// Written to payload.completeness.secrets_removed by the three functions that
// clean a piece before it is stored: command.ts, text.ts and workflow.ts. Where
// two readings name one kind the larger count is kept, so a second pass over
// text that already holds the markers changes nothing. Never a value.
// PURE.
// =============================================================================

type Payload = Record<string, unknown>;
export interface Removed {
  kind: string;
  count: number;
}

const isObj = (value: unknown): value is Payload => value !== null && typeof value === "object" && !Array.isArray(value);

function removedOf(given: unknown, ...found: readonly (readonly Removed[])[]): Removed[] {
  const counts = new Map<string, number>();
  for (const one of [...(Array.isArray(given) ? given : []), ...found.flat()]) {
    if (!isObj(one) || typeof one.kind !== "string" || typeof one.count !== "number") continue;
    counts.set(one.kind, Math.max(counts.get(one.kind) ?? 0, one.count));
  }
  return [...counts].map(([kind, count]) => ({ kind, count }));
}

/** The payload with what was removed counted in it; itself when nothing was. */
export function withRemoved<P extends Payload>(payload: P, ...found: readonly (readonly Removed[])[]): P {
  const completeness = isObj(payload.completeness) ? payload.completeness : {};
  const removed = removedOf(completeness.secrets_removed, ...found);
  return removed.length > 0 ? { ...payload, completeness: { ...completeness, secrets_removed: removed } } : payload;
}
