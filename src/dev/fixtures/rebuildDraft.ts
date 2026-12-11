// SW-03b: the grouped build's rebuild draft, for the follow-up dev page and its tests. DEV ONLY. Kept out of the page's file, which
// exports only components.

import { groupedTree } from "@/dev/fixtures/grouped";
import type { NodeTreatment } from "@/hooks/useRebuildDiff";
import { rebuildMarks } from "@/lib/build/rebuild";
import type { Build, BuildRecord, NodeTree } from "@/lib/build/types";

import { GROUPED_BUILD } from "@/pages/dev/ConnectedGrouped";

export const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);

/**
 * SW-03b P2: the grouped build's rebuild draft, as a rebuild's copy holds it (every node carries its source's identity), with four
 * changes: Step 2 renamed, the traceback (Step 2.2) moved into Step 1, the dataset (Step 1.2) edited where it stands, and the repository (Step 1.3)
 * replaced so that it pairs by place alone. The marks are `rebuildMarks`, less the unchanged, as `useRebuildDiff` gives the composer.
 */
export function rebuildDraft(): { tree: NodeTree[]; marks: Map<string, NodeTreatment> } {
  const carried = (tree: NodeTree[]): NodeTree[] => tree.map((node) => ({ ...node, source_ref: node.id === "g3" ? null : { turn: node.id }, children: carried(node.children ?? []) }));
  const record = (id: string, tree: NodeTree[]): BuildRecord => ({ build: { id, title: GROUPED_BUILD.title, outcome: null, making: {} } as unknown as Build, tree, tray: [], events: [], nodeTypes: [] }) as BuildRecord;
  const source = carried(JSON.parse(JSON.stringify(groupedTree)));
  /* The draft keeps the source's ids (the marks pair by `source_ref`), so the files a step uses and the outputs it made still point home. */
  const copy = (node: NodeTree, parent: string | null): NodeTree => ({ ...node, build_id: "draft", parent_id: parent, children: (node.children ?? []).map((child) => copy(child, node.id)) });
  const draft = source.map((node) => copy(node, null));
  const find = (id: string) => flat(draft).find((node) => node.id === id) as NodeTree;
  const trace = find("g8").children.pop() as NodeTree;
  const step1 = find("g1");
  step1.children.push({ ...trace, parent_id: "g1", position: step1.children.length });
  find("g8").title = "Fix the router, then test it";
  const data = find("g2");
  data.title = "tickets-2026.csv";
  data.payload = { ...(data.payload as Record<string, unknown>), description: "Every ticket since March" };
  const repo = find("g3");
  repo.title = "owner/router-bot";
  repo.payload = { ...(repo.payload as Record<string, unknown>), url: "https://github.com/owner/router-bot", description: "The new router" };
  const marks = new Map<string, NodeTreatment>();
  for (const [id, mark] of rebuildMarks(record("source", source), record("draft", draft)).marks) if (mark.kind !== "unchanged") marks.set(id, mark);
  return { tree: draft, marks };
}
