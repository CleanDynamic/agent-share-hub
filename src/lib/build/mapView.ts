/* MS-13 — what the map shows of itself when it is big: which boxes are near the screen, the minimap's rectangles, and the
   words the phone's stack says in place of lines. Pure: no DOM. The canvas and the editor read the scroll position and call
   these. */

import type { MapGeometry, Rect } from "./mapGeometry";
import { boxes as boxesOf, type MapBox, type MapLayout, type MapNode, type MapRegion, type MapSplit } from "./mapLayout";

/** The measures of a big build. */
export const MAP_VIEW = {
  /** A minimap appears over this many tiles, or when the canvas is taller than `tallScreens` screens. */
  minimapOver: 20,
  tallScreens: 2,
  /** Boxes this many screens above and below the visible area are drawn (the area itself is always). */
  nearScreens: 1,
  /** The minimap's width, and the tallest it grows. */
  minimapWidth: 128,
  minimapMaxHeight: 240,
  /** The canvas column's scrolling area is this tall at most: the viewport less the page's chrome, never under `scrollMin`. */
  scrollMin: 360,
} as const;

/** The part of the canvas in view, in canvas px. */
export interface View {
  top: number;
  height: number;
}

/** Whether the map gets a minimap: many tiles, or taller than two screens of the area it scrolls in. */
export function needsMinimap(tiles: number, canvasHeight: number, viewHeight: number): boolean {
  return tiles > MAP_VIEW.minimapOver || (viewHeight > 0 && canvasHeight > MAP_VIEW.tallScreens * viewHeight);
}

/** The y range drawn: the view and one screen either side. */
export function nearRange(view: View): { from: number; to: number } {
  return { from: view.top - MAP_VIEW.nearScreens * view.height, to: view.top + (1 + MAP_VIEW.nearScreens) * view.height };
}

/** The leaves (boxes, and a collapsed frame's line) whose rectangle meets the range. */
export function nearLeaves(geometry: Pick<MapGeometry, "leaves" | "nodes">, view: View): Set<string> {
  const { from, to } = nearRange(view);
  return new Set(geometry.leaves.filter((id) => geometry.nodes[id] && geometry.nodes[id].y + geometry.nodes[id].height >= from && geometry.nodes[id].y <= to));
}

/** The first leaf whose bottom is below the view's top: the one to keep where it is when sizes above it change. */
export function anchorLeaf(geometry: Pick<MapGeometry, "leaves" | "nodes">, top: number): string | null {
  let best: string | null = null;
  for (const id of geometry.leaves) {
    const rect = geometry.nodes[id];
    if (!rect || rect.y + rect.height <= top) continue;
    if (best === null || rect.y < geometry.nodes[best].y) best = id;
  }
  return best;
}

export interface Minimap {
  scale: number;
  width: number;
  height: number;
  /** Every leaf as an outline, in minimap px. */
  boxes: (Rect & { id: string })[];
}

/** The whole rectangle drawn small: `width` px across, as tall as the canvas's proportions make it, up to `maxHeight`. */
export function minimapOf(geometry: Pick<MapGeometry, "leaves" | "nodes" | "width" | "height">, width: number = MAP_VIEW.minimapWidth, maxHeight: number = MAP_VIEW.minimapMaxHeight): Minimap {
  const scale = Math.min(width / geometry.width, maxHeight / Math.max(1, geometry.height));
  const boxes = geometry.leaves
    .filter((id) => geometry.nodes[id])
    .map((id) => {
      const rect = geometry.nodes[id];
      return { id, x: rect.x * scale, y: rect.y * scale, width: rect.width * scale, height: rect.height * scale };
    });
  return { scale, width: geometry.width * scale, height: geometry.height * scale, boxes };
}

/** The visible area as a frame on the minimap, clamped to it. */
export function minimapFrame(map: Pick<Minimap, "scale" | "height" | "width">, view: View): Rect {
  const y = Math.min(map.height, Math.max(0, view.top * map.scale));
  return { x: 0, y, width: map.width, height: Math.max(2, Math.min(map.height - y, view.height * map.scale)) };
}

/** The scroll position that puts the canvas point under a minimap point in the middle of the view, within the canvas. */
export function scrollForMinimap(y: number, map: Pick<Minimap, "scale">, view: View, canvasHeight: number): number {
  const at = y / map.scale - view.height / 2;
  return Math.round(Math.min(Math.max(0, canvasHeight - view.height), Math.max(0, at)));
}

/**
 * The words a tile says in place of its lines on a phone. `sentences` are the lines' ("Prompt 3 uses Prompt 4", "Support
 * inbox comes from Agent 7"); the tile's own name leads each, so what is left reads from the tile: "Uses Prompt 4".
 */
export function lineWords(own: string, sentences: readonly string[]): string[] {
  return sentences.map((sentence) => {
    const rest = sentence.startsWith(`${own} `) ? sentence.slice(own.length + 1) : sentence;
    return rest.charAt(0).toUpperCase() + rest.slice(1);
  });
}

/* ── phones: the stack ── */


/** What a phone's stack can't be narrower than. */
export const STACK_MIN_WIDTH = 280;

/**
 * The leaves of the tree (boxes, and a collapsed region's line) in the order a phone stacks them: reading order. A leaf comes
 * at the build place of its first tile; a leaf with no tile (a text box) comes right after the leaf before it in the tree.
 * For a map the order check accepts this is `phoneOrder`'s (`mapOrder.ts`), worked out here from the build alone, so nothing
 * has to be measured to stack a map.
 */
export function stackOrder(layout: Pick<MapLayout, "root">, buildIndex: (tile: string) => number): string[] {
  const leaves: { id: string; key: number; at: number }[] = [];
  const tilesOf = (node: MapNode): string[] => (node.kind === "box" ? node.tiles : node.kind === "region" ? tilesOf(node.child) : node.children.flatMap(tilesOf));
  const walk = (node: MapNode) => {
    if (node.kind === "box" || (node.kind === "region" && node.collapsed)) {
      const firsts = tilesOf(node).map(buildIndex).filter((at) => at >= 0);
      leaves.push({ id: node.id, key: firsts.length ? Math.min(...firsts) : Number.NaN, at: leaves.length });
    } else if (node.kind === "region") walk(node.child);
    else node.children.forEach(walk);
  };
  walk(layout.root);
  // A leaf with no tile takes the key of the one before it, and sorts after it.
  let last = -1;
  const keyed = leaves.map((leaf) => {
    const key = Number.isNaN(leaf.key) ? last + 0.5 : leaf.key;
    last = key;
    return { ...leaf, key };
  });
  return keyed.sort((a, b) => a.key - b.key || a.at - b.at).map((leaf) => leaf.id);
}

/**
 * MS-13 Part 4: the map for a phone, from the stored one and nothing else: every box one above the next, full width, in
 * reading order, in Stack layout, with the frames of the parts and sessions that hold boxes standing together in that order
 * drawn round them. A region whose boxes the order separates (a frame that would have to hold boxes with another's between)
 * draws no frame. Ids stay the stored ones, so selection and drawing work as they do on a wide screen; notes beside tiles are
 * left off, as there is no room beside a tile.
 */
export function stackedLayout(layout: MapLayout, buildIndex: (tile: string) => number, width: number): MapLayout {
  const order = stackOrder(layout, buildIndex);
  const at = new Map(order.map((id, index) => [id, index]));
  const leaf = new Map<string, MapNode>();
  const regions: { node: MapRegion; lo: number; hi: number; depth: number }[] = [];
  const walk = (node: MapNode, depth: number): number[] => {
    if (node.kind === "box" || (node.kind === "region" && node.collapsed)) {
      leaf.set(node.id, node.kind === "box" ? flat(node) : node);
      return [at.get(node.id) as number];
    }
    const found = node.kind === "region" ? walk(node.child, depth + 1) : node.children.flatMap((kid) => walk(kid, depth));
    if (node.kind === "region" && found.length) {
      const lo = Math.min(...found);
      const hi = Math.max(...found);
      if (hi - lo + 1 === found.length) regions.push({ node, lo, hi, depth });
    }
    return found;
  };
  walk(layout.root, 0);

  const taken = new Set<string>();
  let made = 0;
  const stack = (lo: number, hi: number): MapNode[] => {
    const out: MapNode[] = [];
    for (let index = lo; index <= hi; ) {
      const candidates = regions.filter((region) => region.lo === index && region.hi <= hi && !taken.has(region.node.id)).sort((a, b) => b.hi - a.hi || a.depth - b.depth);
      const widest = candidates[0];
      if (widest) {
        taken.add(widest.node.id);
        const inside = stack(widest.lo, widest.hi);
        out.push({ ...widest.node, child: inside.length === 1 ? inside[0] : down(inside) });
        index = widest.hi + 1;
      } else {
        out.push(leaf.get(order[index]) as MapNode);
        index += 1;
      }
    }
    return out;
  };
  const down = (children: MapNode[]): MapSplit => ({ kind: "split", id: `stack-${(made += 1)}`, dir: "down", sizes: children.map(() => 0), children });
  const items = order.length ? stack(0, order.length - 1) : [];
  const root = items.length === 1 ? items[0] : items.length ? down(items) : layout.root;
  return { ...layout, width: Math.max(STACK_MIN_WIDTH, Math.round(width)), root };
}

/** A box for the stack: Stack layout, no grid, no notes beside its tiles. Its tiles, titles and indents are kept. */
function flat(box: MapBox): MapBox {
  const { gridColumns, notesSide, ...rest } = box;
  void gridColumns;
  void notesSide;
  return { ...rest, layout: "stack" };
}

/** The tiles a layout holds: how many, for the minimap and the culling thresholds. */
export const tileCountOf = (layout: Pick<MapLayout, "root">): number => boxesOf(layout).reduce((total, box) => total + box.tiles.length, 0);
