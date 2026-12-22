// WD-11 Part 3: the versions of a piece of code, followed through `based_on` back to the first.

import { CODE_TYPE, FILE_TYPE, madeByOf, outputMakersOf } from "./graph";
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
  const makers = outputMakersOf(tree);
  return {
    versions: chain.map((found, i) => ({ id: found.id, version: i + 1, step: madeByOf(found) ?? makers.get(found.id) ?? found.parent_id ?? null, source: typeof payloadOf(found).source === "string" ? (payloadOf(found).source as string) : "" })),
    resolved,
  };
}
