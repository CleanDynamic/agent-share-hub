/* MS-08 — moving boxes and tiles: the sums behind `useMoving` (`MapMoving.tsx`). PURE.

   PLACES. Every place a moving thing could settle, worked out once when it lifts: `allowedDrops` (MS-03) for a box or a placed
   tile, `sourceDrops` for a tile from Sources. A tile's list also gets every box of another session as a refused place, with
   `moveTile`'s or `placeTile`'s reason ("Prompt 4 is in Session 2. This box holds Session 1."), so resting on one can say why.

   UNDER THE POINTER (`spotAt`), on the canvas as it was when the thing lifted: inside a box, within `MOVE.zone` of an edge (a quarter of the box at
   most) is that edge; for a tile from Sources, the rest of the right or bottom quarter of a box of its session splits it; the
   middle swaps (a box) or moves in (a tile). Inside a box that is no place (the moving thing's own), nothing. Between boxes,
   the nearest edge within `MOVE.reach`: an allowed one is taken; a refused one only when the pointer is on its gutter, else
   the nearest allowed one. Off the canvas, out.

   BY KEY (`keyOrder`): every place in reading order, box by box, and in each box top, left, the box itself, right, bottom. */

import { MAP_GRID, type MapGeometry, type Measure, type Rect } from "@/lib/build/mapGeometry";
import { boxes, boxOfTile, moveTile, nodeById, placeTile, type MapLayout, type MapSide } from "@/lib/build/mapLayout";
import { allowedDrops, readingOrder, sourceDrops, tileOptionsOf, type Drop, type OrderFacts } from "@/lib/build/mapOrder";

import { MOVE } from "./canvasRecipes";

/** A box, a tile on the canvas, or a tile dragged in from Sources (unplaced). */
export type MovingThing = { box: string } | { tile: string } | { source: string };

const SIDE_WORDS: Record<MapSide, string> = { left: "to the left of", right: "to the right of", top: "above", bottom: "below" };
const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** Every sentence a move says. */
export const MAP_MOVING_COPY = {
  /** Where a place puts the moving thing, in words: "to the right of Classify". */
  place: (drop: Pick<Drop, "kind" | "side">, name: string): string => {
    if (drop.kind === "swap") return `in ${name}'s place, swapping the two`;
    if (drop.kind === "into") return `into ${name}`;
    if (drop.kind === "split") return `in a new box split from the ${drop.side === "bottom" ? "bottom" : "right"} of ${name}`;
    return `${SIDE_WORDS[drop.side ?? "right"]} ${name}`;
  },
  boxMoved: (what: string, place: string) => `${what} moved ${place}.`,
  swapped: (what: string, other: string) => `${what} and ${other} swapped.`,
  tileMoved: (what: string, place: string) => `${what} moved ${place}.`,
  tileMovedOut: (what: string, side: MapSide, name: string) => `${what} moved to a new box ${SIDE_WORDS[side]} ${name}.`,
  placed: (what: string, place: string) => `${what} placed ${place}.`,
  placedOut: (what: string, side: MapSide, name: string) => `${what} placed in a new box ${SIDE_WORDS[side]} ${name}.`,
  /** By key. */
  pickedUp: (what: string, places: number) =>
    `${what} picked up. ${places === 1 ? "1 place it can go" : `${places} places it can go`}: arrow keys move through them, Enter drops it, Escape puts it back.`,
  nowhere: (what: string) => `${what} can't go anywhere else on the map.`,
  at: (place: string) => `${capital(place)}. Enter drops it here.`,
  noMore: "No more places that way.",
  skipped: (count: number) => (count === 1 ? "Skipped 1 place." : `Skipped ${count} places.`),
  notMoved: "Not moved.",
  putBack: (what: string) => `${what} put back.`,
};

/** One place, as a key: the same place in two lists is the same key. */
export const placeKey = (drop: Pick<Drop, "kind" | "target" | "side">) => `${drop.kind}:${drop.target}:${drop.side ?? ""}`;

/** Every place `moving` could settle, allowed or refused with why. Worked out once, when it lifts. */
export function placesFor(layout: MapLayout, measure: Measure, facts: OrderFacts, moving: MovingThing): Drop[] {
  if ("box" in moving) return allowedDrops(layout, measure, facts, moving);
  const tile = "tile" in moving ? moving.tile : moving.source;
  const drops = "tile" in moving ? allowedDrops(layout, measure, facts, { tile }) : sourceDrops(layout, measure, facts, tile);
  const options = tileOptionsOf(facts);
  const from = boxOfTile(layout, tile)?.id;
  const offered = new Set(drops.filter((drop) => drop.kind === "into").map((drop) => drop.target));
  for (const box of boxes(layout)) {
    if (box.id === from || offered.has(box.id)) continue;
    const result = "tile" in moving ? moveTile(layout, tile, box.id, options) : placeTile(layout, tile, box.id, options);
    if (result.ok === false) drops.push({ target: box.id, kind: "into", allowed: false, reason: result.reason });
  }
  return drops;
}

/** The line an edge place runs along: a box's side. */
export function edgeOf(rect: Rect, side: MapSide): { x1: number; y1: number; x2: number; y2: number } {
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  if (side === "left") return { x1: rect.x, y1: rect.y, x2: rect.x, y2: bottom };
  if (side === "right") return { x1: right, y1: rect.y, x2: right, y2: bottom };
  if (side === "top") return { x1: rect.x, y1: rect.y, x2: right, y2: rect.y };
  return { x1: rect.x, y1: bottom, x2: right, y2: bottom };
}

/** How far a point is from an edge place. */
export function distanceToEdge(point: { x: number; y: number }, rect: Rect, side: MapSide): number {
  const line = edgeOf(rect, side);
  const x = Math.min(Math.max(point.x, Math.min(line.x1, line.x2)), Math.max(line.x1, line.x2));
  const y = Math.min(Math.max(point.y, Math.min(line.y1, line.y2)), Math.max(line.y1, line.y2));
  return Math.hypot(point.x - x, point.y - y);
}

const inside = (point: { x: number; y: number }, rect: Rect) => point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;

/** What is under the pointer: off the canvas, a place (allowed or refused), or nothing. */
export type Spot = "out" | Drop | null;

export function spotAt(point: { x: number; y: number }, places: readonly Drop[], geometry: MapGeometry): Spot {
  if (point.x < 0 || point.y < 0 || point.x > geometry.width || point.y > geometry.height) return "out";
  const byTarget = new Map<string, Drop[]>();
  for (const drop of places) byTarget.set(drop.target, [...(byTarget.get(drop.target) ?? []), drop]);

  for (const [target, list] of byTarget) {
    const rect = geometry.nodes[target];
    if (!rect || !inside(point, rect)) continue;
    const from: Record<MapSide, number> = { left: point.x - rect.x, right: rect.x + rect.width - point.x, top: point.y - rect.y, bottom: rect.y + rect.height - point.y };
    const zone = (side: MapSide) => (side === "left" || side === "right" ? Math.min(MOVE.zone, rect.width / 4) : Math.min(MOVE.zone, rect.height / 4));
    const near = (["left", "right", "top", "bottom"] as const).filter((side) => from[side] <= zone(side)).sort((a, b) => from[a] - from[b]);
    for (const side of near) {
      const edge = list.find((drop) => drop.kind === "insert" && drop.side === side);
      if (edge) return edge;
    }
    const quarter = list
      .filter((drop) => drop.kind === "split" && (drop.side === "right" ? from.right <= rect.width / 4 : from.bottom <= rect.height / 4))
      .sort((a, b) => (a.side === "right" ? from.right / rect.width : from.bottom / rect.height) - (b.side === "right" ? from.right / rect.width : from.bottom / rect.height));
    if (quarter.length) return quarter[0];
    return list.find((drop) => drop.kind === "swap" || drop.kind === "into") ?? null;
  }
  // Inside a box that is no place (the moving thing's own): nothing.
  if (geometry.leaves.some((id) => geometry.nodes[id] && inside(point, geometry.nodes[id]))) return null;

  let nearest: { drop: Drop; at: number } | null = null;
  let nearestAllowed: { drop: Drop; at: number } | null = null;
  for (const drop of places) {
    const rect = geometry.nodes[drop.target];
    if (drop.kind !== "insert" || !drop.side || !rect) continue;
    const at = distanceToEdge(point, rect, drop.side);
    if (at > MOVE.reach) continue;
    if (!nearest || at < nearest.at) nearest = { drop, at };
    if (drop.allowed && (!nearestAllowed || at < nearestAllowed.at)) nearestAllowed = { drop, at };
  }
  if (nearest && !nearest.drop.allowed && nearest.at <= MAP_GRID.gutter) return nearest.drop;
  return nearestAllowed?.drop ?? null;
}

const RANK: Record<string, number> = { top: 0, left: 1, middle: 2, right: 3, splitright: 3.5, bottom: 4, splitbottom: 4.5 };
const rankOf = (drop: Drop) => RANK[drop.kind === "split" ? `split${drop.side}` : drop.kind === "insert" ? (drop.side as string) : "middle"];

/** Every place in reading order: box by box (by its first tile's reading place), and in a box top, left, itself, right, bottom. */
export function keyOrder(places: readonly Drop[], layout: MapLayout, geometry: MapGeometry): Drop[] {
  const order = readingOrder(geometry);
  const index = new Map(order.map((id, at) => [id, at]));
  const firstOf = (id: string) => {
    const node = nodeById(layout, id);
    const ats = node?.kind === "box" ? node.tiles.map((tile) => index.get(tile)).filter((at): at is number => at !== undefined) : [];
    return ats.length ? Math.min(...ats) : Number.POSITIVE_INFINITY;
  };
  const rect = (id: string) => geometry.nodes[id] ?? { x: 0, y: 0, width: 0, height: 0 };
  return [...places].sort((a, b) => firstOf(a.target) - firstOf(b.target) || rect(a.target).y - rect(b.target).y || rect(a.target).x - rect(b.target).x || rankOf(a) - rankOf(b));
}

/** The sentence a drop says when it applies. */
export function dropSentence(moving: MovingThing, what: string, drop: Drop, name: string): string {
  const place = MAP_MOVING_COPY.place(drop, name);
  if ("box" in moving) return drop.kind === "swap" ? MAP_MOVING_COPY.swapped(what, name) : MAP_MOVING_COPY.boxMoved(what, place);
  if ("tile" in moving) return drop.kind === "insert" && drop.side ? MAP_MOVING_COPY.tileMovedOut(what, drop.side, name) : MAP_MOVING_COPY.tileMoved(what, place);
  return drop.kind === "insert" && drop.side ? MAP_MOVING_COPY.placedOut(what, drop.side, name) : MAP_MOVING_COPY.placed(what, place);
}
