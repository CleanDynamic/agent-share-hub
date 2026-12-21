/* CN-02 H22: a posted rebuild hears that its source changed a step after the rebuild. Pure: no reads, no writes.

   Decision 2 of the CN series: a change travels as an offer, never a sync. The rebuild is an independent copy that knows where it came
   from; it is told when its source changes a step it took, and takes the change or keeps its own.

   - THE PAIRING is `matchNodes`, with the rebuild's own decisions (`rebuildPairsOf`), as `changeSet` pairs them. A step is told about
     only when `changeSet` finds the two read differently now: a source that changed a step back to what the rebuild has says nothing.
   - "AFTER THE REBUILD" is the source step's version, `build_nodes.updated_at` (SV-19), newer than the rebuild's fork
     (`builds.created_at`). Until that migration is applied a step has no version, and nothing is said.
   - "WHEN YOU REBUILT" is the source step as the fork found it, kept on the copy as `payload.source_was` (fork.ts). A rebuild made before
     the fork kept it has none: its own step stands for it, which is exact until its builder edits the step, and the choice is then
     between the source now and theirs.
   - AN ANSWER is remembered on the rebuild's step: `payload.source_seen` is the source version taken or kept, so the byline stays quiet
     until the source changes again. Take it also writes `payload.updated_from`, read by the step's credit as "Updated from <source>".

   These three keys are the rebuild's bookkeeping (`SOURCE_KEYS` in forkRules.ts): `methodOf` drops them, so a further rebuild starts
   without them and `changeSet` never reads them as a change. */

import type { PieceSnapshot } from "@/lib/social/work";

import { changeSet } from "./rebuild";
import type { BuildRecord, NodeTree } from "./types";
import { snapshotOfNode, versionsOf, type Versions } from "./useThis";

type Payload = Record<string, unknown>;

const isRecord = (value: unknown): value is Payload => typeof value === "object" && value !== null && !Array.isArray(value);
const payloadOf = (node: { payload?: unknown }): Payload => (isRecord(node.payload) ? node.payload : {});
const ms = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : Number.NaN);

/** One step of the rebuild whose source changed it after the rebuild, and nobody has answered. */
export interface SourceChange {
  /** The rebuild's step. */
  nodeId: string;
  /** The source's step it pairs with. */
  sourceNodeId: string;
  /** "4", or "2.3" for a tile inside a step: the number the rebuild's page shows it by. */
  number: string;
  /** The source step's version now, as the database wrote it: what an answer records. */
  version: string;
}

/** A node's version, by id: `build_nodes.updated_at`, null before SV-19's migration. */
export type Stamps = ReadonlyMap<string, string | null>;

export interface SourceChangesInput {
  /** The source's record as it is now. */
  source: BuildRecord;
  /** The rebuild's record. */
  rebuild: BuildRecord;
  /** The source's step versions. */
  stamps: Stamps;
  /** When the rebuild was forked: `builds.created_at`. */
  rebuiltAt: string | null | undefined;
}

/** The source version a step's answer recorded, or null. */
export const seenOf = (node: { payload?: unknown }): string | null => {
  const seen = payloadOf(node).source_seen;
  return typeof seen === "string" && seen ? seen : null;
};

/** The steps of a posted rebuild whose source changed them after the rebuild, unanswered, in the rebuild's reading order. */
export function sourceChangesOf({ source, rebuild, stamps, rebuiltAt }: SourceChangesInput): SourceChange[] {
  const forked = ms(rebuiltAt);
  if (!Number.isFinite(forked)) return [];
  const changes = changeSet(source, rebuild);
  const drafts = new Map(flat(rebuild.tree).map((node) => [node.id, node]));
  const out: SourceChange[] = [];
  for (const change of changes.changed) {
    const version = stamps.get(change.source_node_id) ?? null;
    if (!version || !(ms(version) > forked)) continue;
    const number = changes.places?.draft[change.node_id];
    if (!number) continue;
    const draft = drafts.get(change.node_id);
    const seen = draft ? seenOf(draft) : null;
    if (seen && ms(seen) >= ms(version)) continue;
    out.push({ nodeId: change.node_id, sourceNodeId: change.source_node_id, number, version });
  }
  return out;
}

const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);

/** What the fork keeps on a copied step: the source step's words as they were, for "when you rebuilt". Null: no words to keep. */
export function sourceWasOf(node: { type: string; title?: string | null; payload?: unknown }): Payload | null {
  const own = snapshotOfNode({ type: node.type, title: node.title ?? null, payload: payloadOf(node) as never });
  if (!own.payload.text?.trim()) return null;
  return { title: own.title, payload: own.payload };
}

/** The step as the rebuild found it: `source_was`, else (a rebuild from before the fork kept it) the rebuild's own step. */
function wasOf(yours: NodeTree): { title: string | null; payload: PieceSnapshot["payload"] } {
  const kept = payloadOf(yours).source_was;
  if (isRecord(kept) && isRecord(kept.payload)) {
    return { title: typeof kept.title === "string" ? kept.title : null, payload: snapshotOfNode({ type: yours.type, title: null, payload: kept.payload as never }).payload };
  }
  const own = snapshotOfNode(yours);
  return { title: own.title, payload: own.payload };
}

/**
 * The versions CS-08's panel shows: as it was when you rebuilt, the source now, and yours, read the way a suggestion is (`versionsOf`),
 * the source now standing where the suggestion stands. Two versions when your step is still as you rebuilt it.
 */
export function sourceVersionsOf(sourceNow: Pick<NodeTree, "type" | "title" | "payload">, yours: NodeTree): Versions | null {
  const now = snapshotOfNode(sourceNow);
  return versionsOf({ workKind: "suggestion", snapshot: { type: now.type, title: now.title, payload: now.payload, was: wasOf(yours) } } as never, yours);
}

/** What Take it or Keep mine writes on the rebuild's step, beside the words Take it takes. */
export function answerPayload(version: string, taken: { source: string; at: string } | null): Payload {
  return { source_seen: version, ...(taken ? { updated_from: { build: taken.source, at: taken.at } } : null) };
}
