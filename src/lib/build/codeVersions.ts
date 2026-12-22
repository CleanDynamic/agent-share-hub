// WD-11 Part 3: the versions of a piece of code, followed through `based_on` back to the first.

import { CODE_TYPE, FILE_TYPE, madeByOf, makersOf } from "./graph";
import type { NodeTree } from "./types";

export interface CodeVersion {
  id: string;
  /** 1 for the first version, counting up to the node asked about. */
  version: number;
  /** The step that made it (`made_by`), or the step it sits in; null for code nobody placed. */
  step: string | null;
  source: string;
}

export interface CodeVersions {
  /** Oldest first, ending with the node asked about. */
  versions: CodeVersion[];
  /** False when `based_on` names something that is not in the build (or loops): "Changes only". */
  resolved: boolean;
}

const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);
const payloadOf = (node: NodeTree): Record<string, unknown> => (node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {});

export function codeVersionsOf(tree: readonly NodeTree[], node: string | Pick<NodeTree, "id">): CodeVersions {
  const byId = new Map(flat(tree).map((candidate) => [candidate.id, candidate]));
  const start = byId.get(typeof node === "string" ? node : node.id);
  if (!start) return { versions: [], resolved: false };
  const chain: NodeTree[] = [start];
  const seen = new Set([start.id]);
  let resolved = true;
  for (let at: NodeTree = start; ; ) {
    const raw = payloadOf(at).based_on;
    const earlier = typeof raw === "string" ? raw.trim() : "";
    if (!earlier) break;
    const next = byId.get(earlier);
    if (!next || seen.has(next.id) || (next.type !== CODE_TYPE && next.type !== FILE_TYPE)) {
      resolved = false;
      break;
    }
    seen.add(next.id);
    chain.unshift(next);
    at = next;
  }
  return {
    versions: chain.map((found, i) => ({ id: found.id, version: i + 1, step: makersOf(tree).get(found.id) ?? madeByOf(found) ?? found.parent_id ?? null, source: typeof payloadOf(found).source === "string" ? (payloadOf(found).source as string) : "" })),
    resolved,
  };
}

/**
 * TR-04: the newest version made after each piece, by id: a piece named by no later `based_on` has none. Where two versions were made
 * from one, the one the build holds later is the newer. `order` is the build's reading order of its pieces.
 */
export function laterVersionsOf(tree: readonly NodeTree[], order: readonly string[]): Map<string, string> {
  const at = new Map(order.map((id, i) => [id, i]));
  const next = new Map<string, string[]>();
  for (const node of flat(tree)) {
    if (node.type !== CODE_TYPE && node.type !== FILE_TYPE) continue;
    const raw = payloadOf(node).based_on;
    const from = typeof raw === "string" ? raw.trim() : "";
    if (from && at.has(node.id)) next.set(from, [...(next.get(from) ?? []), node.id]);
  }
  const out = new Map<string, string>();
  for (const id of next.keys()) {
    const seen = new Set([id]);
    const queue = [id];
    let newest: string | null = null;
    for (let one = queue.shift(); one; one = queue.shift())
      for (const later of next.get(one) ?? []) {
        if (seen.has(later)) continue;
        seen.add(later);
        queue.push(later);
        if (newest === null || (at.get(later) as number) > (at.get(newest) as number)) newest = later;
      }
    // Later than the piece itself: a version stored before the one it is based on is no later version.
    if (newest && (at.get(newest) as number) > (at.get(id) ?? -1)) out.set(id, newest);
  }
  return out;
}
