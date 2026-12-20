// CN-01: where a publish-sheet row takes the creator. This is what was left of the checklist panel (CompletenessPanel, removed)
// once the sheet was its only reader: the sheet's row for a missing first step selects the step that exists, or adds one.

import type { NodeCategory, NodeTree, NodeType, RequirementKey } from "@/lib/build";

interface FlatNode {
  node: NodeTree;
  category: NodeCategory | undefined;
}

/**
 * Every placed node, with its category, MINUS the gaps.
 *
 * The exclusion mirrors computeCompleteness exactly. A gap is the creator
 * writing down that a part is missing, and a checklist that answered "what
 * satisfied this?" with the admission that nothing did would be worse than
 * saying nothing.
 */
function flattenPlaced(tree: NodeTree[], nodeTypes: NodeType[]): FlatNode[] {
  const categoryOf = new Map(
    nodeTypes.map((type) => [type.key, type.category as NodeCategory])
  );
  const out: FlatNode[] = [];
  const walk = (nodes: NodeTree[]) => {
    for (const node of nodes) {
      if (!node.is_gap) out.push({ node, category: categoryOf.get(node.type) });
      walk(node.children ?? []);
    }
  };
  walk(tree);
  return out;
}

/** The node that satisfied a node-shaped requirement, or null. */
export function satisfyingNode(
  key: RequirementKey,
  placed: FlatNode[]
): NodeTree | null {
  const first = (predicate: (entry: FlatNode) => boolean) =>
    placed.find(predicate)?.node ?? null;

  switch (key) {
    case "instruction_or_artefact":
      return first(
        (entry) => entry.category === "instruction" || entry.category === "artefact"
      );
    case "evidence":
      return first((entry) => entry.category === "evidence");
    case "prerequisite":
      return first((entry) => entry.node.type === "prerequisite");
    case "comparison":
      return first(
        (entry) =>
          entry.node.type === "comparison_table" || entry.node.type === "eval_run"
      );
    case "dataset":
      return first((entry) => entry.node.type === "dataset");
    default:
      return null;
  }
}

/**
 * The type to create when a node-shaped requirement has nothing satisfying it.
 *
 * Read out of the registry rather than hardcoded, so a type retired in
 * node_types stops being offered here without a code change. Where the rule
 * names a type — prerequisite, dataset, comparison_table — this asks for that
 * type by key, because that is the same thing the rule tests for.
 */
export function typeToAdd(key: RequirementKey, nodeTypes: NodeType[]): string | null {
  const active = nodeTypes.filter((type) => type.is_active);
  const byKey = (wanted: string) =>
    active.find((type) => type.key === wanted)?.key ?? null;
  const byCategory = (category: string) =>
    [...active]
      .filter((type) => type.category === category)
      .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))[0]?.key ?? null;

  switch (key) {
    case "instruction_or_artefact":
      return byCategory("instruction") ?? byCategory("artefact");
    case "evidence":
      return byCategory("evidence");
    case "prerequisite":
      return byKey("prerequisite");
    case "comparison":
      return byKey("comparison_table") ?? byKey("eval_run");
    case "dataset":
      return byKey("dataset");
    default:
      return null;
  }
}

/**
 * Put the creator in front of the thing that would tick a requirement: a node that exists is selected and scrolled to, and
 * one that does not is created, with the tree's own add. Returns what it did.
 */
export function focusRequirement(
  key: RequirementKey,
  tree: NodeTree[],
  nodeTypes: NodeType[],
  onSelectNode: (nodeId: string) => void,
  onAddNode: (typeKey: string) => void
): "selected" | "added" | "none" {
  const node = satisfyingNode(key, flattenPlaced(tree, nodeTypes));
  if (node) {
    onSelectNode(node.id);
    const row = document.querySelector(`[data-node-id="${node.id}"]`);
    if (row && typeof row.scrollIntoView === "function") row.scrollIntoView({ block: "center" });
    return "selected";
  }
  const typeKey = typeToAdd(key, nodeTypes);
  if (!typeKey) return "none";
  onAddNode(typeKey);
  return "added";
}
