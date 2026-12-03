// MS-09: sessions and parts on the canvas. PURE.
//
// Which boxes a session or part owns, whether its region exists, and what pressing Frame would do: wrap the boxes at once
// when together they are one rectangle (`frameRegion`), else propose the smallest rearrangement that makes them one, or
// refuse and name the session in the way. Nothing here stores anything: the editor applies a plan through `apply`, which
// runs the order check on it as it does on every step. Which regions draw a frame is `drawnFrames` in `mapLayout.ts`.

import { boxes, frameRegion, mapLayoutRefusal, pathTo, type MapBox, type MapLayout, type MapNode, type MapRegion, type TreeOptions } from "./mapLayout";

type Of = MapRegion["of"];

/** What the plan needs to know about the build: which session a tile is in, which part a session is in, and their names. */
export interface RegionFacts {
  sessionOf: (tile: string) => string | undefined;
  partOf: (session: string) => string | undefined;
  /** "Session 2". */
  sessionName: (session: string) => string;
  /** "Part B". */
  partName: (part: string) => string;
}

/** Every sentence a frame plan can say. */
export const MAP_REGION_COPY = {
  none: (name: string) => `No box of ${name} is on the map.`,
  inTheWay: (part: string, session: string) => `${part} can't be framed while ${session} sits inside it. Open ${session}'s frame or move it out first.`,
  cantGather: (name: string) => `${name}'s boxes can't be gathered into one rectangle without making a box too narrow.`,
};

export const sameOf = (a: Of, b: Of): boolean => ("part" in a ? "part" in b && a.part === b.part : "session" in b && a.session === b.session);
export const keyOf = (of: Of): string => ("part" in of ? of.part : of.session);

/** The region of a session or part, or null: no frame has been made, or it was opened. */
export function regionFor(layout: Pick<MapLayout, "root">, of: Of): MapRegion | null {
  const find = (node: MapNode): MapRegion | null => {
    if (node.kind === "region") return sameOf(node.of, of) ? node : find(node.child);
    if (node.kind === "split") {
      for (const kid of node.children) {
        const found = find(kid);
        if (found) return found;
      }
    }
    return null;
  };
  return find(layout.root);
}

/** The boxes that hold tiles of a session, or of any session of a part. */
export function boxesOf(layout: Pick<MapLayout, "root">, of: Of, facts: Pick<RegionFacts, "sessionOf" | "partOf">): MapBox[] {
  const mine = (tile: string) => {
    const session = facts.sessionOf(tile);
    if (session === undefined) return false;
    return "session" in of ? session === of.session : facts.partOf(session) === of.part;
  };
  return boxes(layout).filter((box) => box.tiles.some(mine));
}

/** A region whose boxes are all `ids`'s and nothing else, as `frameRegion` would make one. */
export type FramePlan =
  | { kind: "now"; layout: MapLayout }
  | { kind: "proposal"; layout: MapLayout; moved: number }
  | { kind: "refused"; reason: string };

/** The session whose box sits among `ids`'s in reading order without being one of them, framed or not. */
function inTheWay(layout: MapLayout, ids: ReadonlySet<string>, facts: RegionFacts): { session: string; framed: boolean } | null {
  const all = boxes(layout);
  const held = all.map((box, at) => (ids.has(box.id) ? at : -1)).filter((at) => at >= 0);
  if (held.length === 0) return null;
  for (const box of all.slice(held[0], held[held.length - 1] + 1)) {
    if (ids.has(box.id)) continue;
    const session = box.tiles.map(facts.sessionOf).find((key): key is string => key !== undefined);
    if (!session) continue;
    const framed = pathTo(layout, box.id).some((node) => node.kind === "region" && "session" in node.of && node.of.session === session);
    return { session, framed };
  }
  return null;
}

/**
 * What Frame does for a session or a part. A session: the boxes already form a rectangle, so wrap them; else propose the
 * smallest rearrangement. A part holds only whole sessions of that part, framed or not (`mapLayoutRefusal` with `partOf`),
 * so a proposal that would take a box out of another part's session frame is not offered: the session in the way is named.
 */
export function framePlan(layout: MapLayout, of: Of, facts: RegionFacts, options: TreeOptions = {}): FramePlan {
  const name = "part" in of ? facts.partName(of.part) : facts.sessionName(of.session);
  const ids = boxesOf(layout, of, facts).map((box) => box.id);
  if (ids.length === 0) return { kind: "refused", reason: MAP_REGION_COPY.none(name) };
  const set = new Set(ids);
  const result = frameRegion(layout, of, ids, options);
  const refusal = (made: MapLayout) => mapLayoutRefusal(made, facts.partOf);
  if (result.ok) {
    const why = refusal(result.layout);
    return why ? { kind: "refused", reason: why } : { kind: "now", layout: result.layout };
  }
  if (!("proposal" in result)) return { kind: "refused", reason: (result as { reason: string }).reason };
  const way = inTheWay(layout, set, facts);
  if ("part" in of && way?.framed) return { kind: "refused", reason: MAP_REGION_COPY.inTheWay(name, facts.sessionName(way.session)) };
  if (!result.proposal) {
    if (way && "part" in of) return { kind: "refused", reason: MAP_REGION_COPY.inTheWay(name, facts.sessionName(way.session)) };
    return { kind: "refused", reason: MAP_REGION_COPY.cantGather(name) };
  }
  // The proposal makes the boxes one rectangle; framing it is then the next press, so the plan is the rearranged layout.
  const gathered = frameRegion(result.proposal, of, ids, options);
  if (gathered.ok === false) return { kind: "refused", reason: gathered.reason };
  const why = refusal(gathered.layout);
  if (why) return { kind: "refused", reason: why };
  return { kind: "proposal", layout: gathered.layout, moved: result.moved };
}
