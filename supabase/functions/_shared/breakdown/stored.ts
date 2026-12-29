/* RE-03, RE-08: a stored draft in the shape the check reads. PURE. The edge function reads a draft this way to say what is open; the
 * site does too, so both say the same. */

export interface StoredNode {
  id: string;
  parent_id: string | null;
  type: string;
  title: string | null;
  payload: Record<string, unknown> | null;
  source_ref: { composed?: { key?: string } } | null;
}
export interface StoredDraft {
  title: string | null;
  outcome: string | null;
  making: Record<string, unknown> | null;
  nodes: StoredNode[];
}
const STEPS = new Set(["prompt", "manual_step", "eval_run"]);
/** Every word a value holds. Flat, because a stored field can be called "source" or "kind", which in a document aren't content. */
const wordsIn = (value: unknown): Array<string | number> =>
  typeof value === "string" || typeof value === "number" ? [value]
  : value && typeof value === "object" ? Object.values(value).flatMap(wordsIn)
  : [];
/** Where a node sits, not what it says. */
export const PLACED = new Set(["session", "made_by", "uses", "tried_with", "order", "step", "setup"]);

/** The draft in the shape the check reads: sessions, their steps, each step's pieces, by the keys it was composed with. What the
 * builder added or changed on the composer counts, because it is what a reader will see. */
export function draftDocument(draft: StoredDraft): Record<string, unknown> {
  const said = (node: StoredNode) => ({
    ...(node.source_ref?.composed?.key && { key: node.source_ref.composed.key }),
    title: node.title,
    holds: Object.entries(node.payload ?? {}).filter(([name]) => !PLACED.has(name)).flatMap(([, value]) => wordsIn(value)),
  });
  const steps = new Map<string, Record<string, unknown> & { pieces: unknown[] }>();
  const sessions = new Map<string, { steps: unknown[]; around: unknown[] }>();
  const sessionOf = (node: StoredNode) => {
    const key = String(node.payload?.session ?? "");
    if (!sessions.has(key)) sessions.set(key, { steps: [], around: [] });
    return sessions.get(key)!;
  };
  const parents = new Map(draft.nodes.map((node) => [node.id, node]));
  const isStep = (node: StoredNode) => STEPS.has(node.type) && !node.parent_id;
  for (const node of draft.nodes) {
    if (!isStep(node)) continue;
    const step = { ...said(node), pieces: [] };
    steps.set(node.id, step);
    sessionOf(node).steps.push(step);
  }
  let result: unknown;
  for (const node of draft.nodes) {
    if (isStep(node)) continue;
    if (node.type === "result") {
      result = said(node);
      continue;
    }
    let at = node.parent_id ?? (typeof node.payload?.made_by === "string" ? node.payload.made_by : null);
    for (let hops = 0; at && !steps.has(at) && hops < 5; hops++) at = parents.get(at)?.parent_id ?? null;
    const step = at ? steps.get(at) : undefined;
    if (step) step.pieces.push(said(node));
    else sessionOf(node).around.push(said(node));
  }
  return {
    title: draft.title,
    outcome: draft.outcome,
    making: draft.making,
    ...(result !== undefined && { result }),
    sessions: [...sessions.values()],
  };
}
