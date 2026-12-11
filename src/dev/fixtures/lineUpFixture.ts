// SW-03, SW-11a: the dev pages' rows and Line up steps over the grouped build. DEV ONLY. Kept out of the page's file, which
// exports only components.

import { groupedLooseTree, groupedTree } from "@/dev/fixtures/grouped";
import type { NodeTree } from "@/lib/build/types";
import { lineUpOf } from "@/pages/site/openbuilds/postModel";

/** Every node of a tree, flat. */
export const flatTree = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flatTree(node.children ?? [])]);
export const payloadOf = (node: NodeTree) => (node.payload ?? {}) as Record<string, unknown>;

/** SW-03: the rows a feed card and Line up steps read, from a tree (`CardNode`, `LineStepRow`). */
export function rowsOf(tree: readonly NodeTree[], buildId: string) {
  return flatTree(tree).map((node) => {
    const payload = payloadOf(node);
    return { id: node.id, build_id: buildId, parent_id: node.parent_id, type: node.type, title: node.title, position: node.position, is_gap: false, tested: payload.tested ?? null, setup: payload.setup ?? null, step: payload.step ?? null, text: typeof payload.text === "string" ? payload.text : null, source: typeof payload.source === "string" ? payload.source : null, session: typeof payload.session === "string" ? payload.session : null, made_by: typeof payload.made_by === "string" ? payload.made_by : null, usage: payload.usage ?? null, own_step: payload.own_step ?? null, system_prompt: typeof payload.system_prompt === "string" ? payload.system_prompt : null };
  });
}

/** SW-03: Line up steps over two replies: one rebuilt from the grouped build, one made before SW-02 (every step a group of one). */
export function lineUpOfFixture() {
  const reply = (id: string, buildId: string) => ({ id, authorId: id, author: { name: id, handle: id, avatarUrl: null }, attachments: [{ kind: "build", buildId }], replies: [], pinnedBy: null, pinnedAt: null, createdAt: "2026-12-01T00:00:00Z" });
  const thread = { ...reply("maya", "post"), replies: [reply("kit", "kit"), reply("jo", "jo")] };
  const edited = groupedTree.map((node) => (node.id === "g8" ? { ...node, children: node.children.map((child) => ({ ...child, payload: { ...payloadOf(child), source: "KeyError: 'refunds'" } as NodeTree["payload"] })) } : node));
  const facts = new Map(["kit", "jo"].map((id) => [id, { id, slug: id, title: id, status: "published", creatorId: id, parentBuildId: "post", sourceHandle: "maya" }]));
  // SW-11a: Ticket router as a step of its own (not built by a prompt), its instructions edited by Kit, so Line up steps shows "System prompt".
  const agent = (prompt: string): NodeTree => {
    const built = groupedTree.find((node) => node.id === "g10") as NodeTree;
    const { made_by: _madeBy, ...rest } = payloadOf(built);
    return { ...built, id: "g20", position: 20, payload: { ...rest, system_prompt: prompt } as NodeTree["payload"], children: [] };
  };
  const steps = new Map([
    ["post", rowsOf([...groupedTree, agent("Read each new ticket and send it to billing, delivery or product.")], "post")],
    ["kit", rowsOf([...edited, agent("Read each new ticket and send it to billing, delivery or product. Mark refunds urgent.")], "kit")],
    ["jo", rowsOf(groupedLooseTree(), "jo")],
  ]);
  return lineUpOf(thread as never, "post", { steps, facts } as never);
}
