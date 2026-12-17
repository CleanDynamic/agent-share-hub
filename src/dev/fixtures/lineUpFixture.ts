// SW-03, SW-11a: the dev pages' rows over the grouped build (CM-08 removed Line up steps). DEV ONLY. Kept out of the page's file, which
// exports only components.

import type { NodeTree } from "@/lib/build/types";

/** Every node of a tree, flat. */
export const flatTree = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flatTree(node.children ?? [])]);
export const payloadOf = (node: NodeTree) => (node.payload ?? {}) as Record<string, unknown>;

/** SW-03: the rows a feed card reads, from a tree (`CardNode`). */
export function rowsOf(tree: readonly NodeTree[], buildId: string) {
  return flatTree(tree).map((node) => {
    const payload = payloadOf(node);
    return { id: node.id, build_id: buildId, parent_id: node.parent_id, type: node.type, title: node.title, position: node.position, is_gap: false, tested: payload.tested ?? null, setup: payload.setup ?? null, step: payload.step ?? null, text: typeof payload.text === "string" ? payload.text : null, source: typeof payload.source === "string" ? payload.source : null, session: typeof payload.session === "string" ? payload.session : null, made_by: typeof payload.made_by === "string" ? payload.made_by : null, usage: payload.usage ?? null, own_step: payload.own_step ?? null, system_prompt: typeof payload.system_prompt === "string" ? payload.system_prompt : null };
  });
}
