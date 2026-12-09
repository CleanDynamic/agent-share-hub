/* SW-05a Part 2: what each session built, on the map. A built piece takes no number and is never stored in the layout: where it is
   drawn is worked out each time (README Decision 13), in the box that holds its session's last step, right after that step, in the
   List's order. One whose session has no step on the map goes after the step that made it; with neither, it is not drawn. */

import type { MapLayout, MapNode } from "./mapLayout";

export interface MapBuiltPiece {
  id: string;
  /** Its session's key, or null. */
  session: string | null;
  /** The step that made it, or null. */
  madeBy: string | null;
}

/**
 * The layout with each built piece placed after its session's last step. `order` is the build's steps in order; `sessionOf` gives a
 * step's session key. A piece already in a box (none is, today) stays where it is.
 */
export function placeBuiltOnMap(layout: MapLayout, built: readonly MapBuiltPiece[], order: readonly string[], sessionOf: (stepId: string) => string | undefined): MapLayout {
  if (built.length === 0) return layout;
  const boxOf = new Map<string, string>();
  const walk = (node: MapNode) => {
    if (node.kind === "box") node.tiles.forEach((id) => boxOf.set(id, node.id));
    else if (node.kind === "region") walk(node.child);
    else node.children.forEach(walk);
  };
  walk(layout.root);
  /** After which tile each new piece goes, by box. */
  const after = new Map<string, Map<string, string[]>>();
  const anchorOf = new Map<string, string>();
  for (const piece of built) {
    if (boxOf.has(piece.id)) continue;
    const last = piece.session ? [...order].reverse().find((id) => sessionOf(id) === piece.session && boxOf.has(id)) : undefined;
    const step = last ?? (piece.madeBy && boxOf.has(piece.madeBy) ? piece.madeBy : undefined);
    if (!step) continue;
    const key = piece.session ?? step;
    // Pieces of one session follow each other, in the List's order.
    const anchor = anchorOf.get(key) ?? step;
    const box = boxOf.get(step) as string;
    const inBox = after.get(box) ?? new Map<string, string[]>();
    inBox.set(anchor, [...(inBox.get(anchor) ?? []), piece.id]);
    after.set(box, inBox);
    anchorOf.set(key, anchor);
    boxOf.set(piece.id, box);
  }
  if (after.size === 0) return layout;
  const place = (node: MapNode): MapNode => {
    if (node.kind === "box") {
      const inBox = after.get(node.id);
      return inBox ? { ...node, tiles: node.tiles.flatMap((id) => [id, ...(inBox.get(id) ?? [])]) } : node;
    }
    if (node.kind === "region") return { ...node, child: place(node.child) };
    return { ...node, children: node.children.map(place) };
  };
  return { ...layout, root: place(layout.root) };
}
