// MS-05: the plain arrangement a map starts from. PURE.
//
// When `making.map_layout` is absent the composer and the build page both draw this, worked out on every render, and it is
// written only once the maker changes something (README Decision 4). So its ids are made from the build's keys, never
// random: the same build gives the same layout on every render.
//
// One region per part, stacked in the parts' order (none when the build has one part). Inside each part, one session region
// per session holding one box of its top-level tiles in build order; sessions that ran side by side (the same stage, from
// `stagesOf` through `sessionMapFor`) sit in one `across` split, the stages stack. A Result gets a full-width box at the end
// of its part, inside its session's region when that keeps the region a rectangle.
//
// LEGACY SESSIONS (`typed-legacy-<n>`) work here like any session: their keys are only ever read, and `startFromBuild` is
// only stored once the maker edits (MS-06). MS-06 must then key a legacy session's region by its first tile's id instead,
// because a `typed-legacy-<n>` key is never written (`graph.ts` refuses it).

import { groupKey, groupOfStep, type SessionGroup, type Step } from "./graph";
import { LEGACY_SESSION_PREFIX } from "./making";
import { geometryOf, MAP_WIDTH, type Measure } from "./mapGeometry";
import { boxes, type MapBox, type MapEnd, type MapLayout, type MapNode, type MapRegion, type MapSplit } from "./mapLayout";
import { isLevel, twoWayRefusal, type OrderFacts } from "./mapOrder";
import { sessionMapFor } from "./sessionMap";
import { workstreamMark } from "./workstreams";

/** What a Result needs here: its id and the number of the step it came from (`ListResult`). */
export type StartResult = { id: string; from: string | null };

const box = (id: string, tiles: string[]): MapBox => ({ kind: "box", id, tiles, layout: "stack", indent: {}, show: {}, notes: {} });
const split = (id: string, dir: MapSplit["dir"], children: MapNode[]): MapNode =>
  children.length === 1 ? children[0] : { kind: "split", id, dir, sizes: children.map(() => (dir === "across" ? 1 / children.length : 0)), children };
const region = (id: string, of: MapRegion["of"], child: MapNode): MapRegion => ({ kind: "region", id, of, child });

/** The plain arrangement of a build: valid, readable, and the same on every render. */
export function startFromBuild(steps: readonly Step[], groups: readonly SessionGroup[], making: unknown, results: readonly StartResult[] = []): MapLayout {
  const model = sessionMapFor({ groups, steps, making });
  const keyOfNumber = new Map<string, string>();
  const implicit: string[] = [];
  for (const group of groups) {
    for (const number of group.stepNumbers) {
      if (group.implicit) implicit.push(number);
      else keyOfNumber.set(number, groupKey(group));
    }
  }
  const tilesOf = new Map<string, string[]>();
  const implicitTiles: string[] = [];
  for (const step of steps) {
    if (implicit.includes(step.number)) implicitTiles.push(step.id);
    const key = keyOfNumber.get(step.number);
    if (key) tilesOf.set(key, [...(tilesOf.get(key) ?? []), step.id]);
  }

  // Results by the session of the step each came from; a Result whose step has no session goes at the very end.
  const resultsOf = new Map<string, string[]>();
  const loose: string[] = [];
  for (const result of results) {
    const key = result.from ? keyOfNumber.get(result.from) : undefined;
    if (key && tilesOf.has(key)) resultsOf.set(key, [...(resultsOf.get(key) ?? []), result.id]);
    else loose.push(result.id);
  }

  const outlines: string[] = [];
  const sessionNode = (key: string, withResults: boolean): MapNode => {
    const tiles = box(`m-box-${key}`, tilesOf.get(key) ?? []);
    const extra = withResults ? (resultsOf.get(key) ?? []).map((id) => box(`m-result-${id}`, [id])) : [];
    return region(`m-session-${key}`, { session: key }, split(`m-session-${key}-col`, "down", [tiles, ...extra]));
  };

  /** One part's rows: a run of sessions in one stage side by side, the stages stacked, then any Result that couldn't go in its session's region. */
  const rowsOf = (partKey: string, sessions: readonly string[]): MapNode[] => {
    const placed = sessions.filter((key) => tilesOf.has(key));
    const runs: string[][] = [];
    for (const key of placed) {
      const last = runs[runs.length - 1];
      if (last && model.stages.stageOf[last[0]] === model.stages.stageOf[key]) last.push(key);
      else runs.push([key]);
    }
    const after: MapNode[] = [];
    const rows = runs.map((run, at) => {
      const alone = run.length === 1 && at === runs.length - 1;
      const kids = run.map((key) => {
        if (resultsOf.has(key) && !alone) {
          // The Result's full-width box would leave its session region not a rectangle: it goes after the rows, and the session is outlined.
          outlines.push(key);
          after.push(...(resultsOf.get(key) ?? []).map((id) => box(`m-result-${id}`, [id])));
        }
        return sessionNode(key, alone);
      });
      return split(`m-${partKey}-row-${at}`, "across", kids);
    });
    return [...rows, ...after];
  };

  const top: MapNode[] = [];
  if (implicitTiles.length) top.push(box("m-box-implicit", implicitTiles));
  if (model.hasParts) {
    for (const part of model.parts) {
      const rows = rowsOf(part.key, part.sessions);
      if (rows.length) top.push(region(`m-part-${part.key}`, { part: part.key }, split(`m-part-${part.key}-rows`, "down", rows)));
    }
  } else {
    top.push(...rowsOf("build", model.parts.flatMap((part) => part.sessions)));
  }
  top.push(...loose.map((id) => box(`m-result-${id}`, [id])));

  return {
    v: 1,
    width: MAP_WIDTH.standard,
    background: "grey",
    dotGrid: false,
    numbers: "build",
    root: top.length ? split("m-root", "down", top) : box("m-box-empty", []),
    outlines,
    twoWay: [],
    twoWayDismissed: [],
    hiddenLinks: [],
    linkGutters: {},
  };
}

/* ── MS-06: legacy keys ──
   A `typed-legacy-<n>` key is only ever read (`graph.ts` refuses to store one), so a layout is written with each legacy
   session's key replaced by its first tile's id, and read back the other way. Session keys sit in a region's `of`, in
   `outlines` and in `twoWayDismissed` ("keyA|keyB", sorted). */

/** Swap session keys throughout a layout. */
function rekey(layout: MapLayout, swap: (key: string) => string): MapLayout {
  const node = (each: MapNode): MapNode => {
    if (each.kind === "box") return each;
    if (each.kind === "split") return { ...each, children: each.children.map(node) };
    const of = "session" in each.of ? { session: swap(each.of.session) } : each.of;
    return { ...each, of, child: node(each.child) };
  };
  const pair = (keys: string) => keys.split("|").map(swap).sort().join("|");
  return { ...layout, root: node(layout.root), outlines: layout.outlines.map(swap), twoWayDismissed: layout.twoWayDismissed.map(pair) };
}

/** Legacy session keys and their first tiles' ids, both ways. */
function legacyKeys(steps: readonly Step[], groups: readonly SessionGroup[]): { stored: Map<string, string>; read: Map<string, string> } {
  const stored = new Map<string, string>();
  const read = new Map<string, string>();
  for (const group of groups) {
    const key = groupKey(group);
    if (!key.startsWith(LEGACY_SESSION_PREFIX)) continue;
    const first = steps.find((step) => group.stepNumbers.includes(step.number));
    if (!first) continue;
    stored.set(key, first.id);
    read.set(first.id, key);
  }
  return { stored, read };
}

/** The layout as it is written: no legacy key in it. */
export function forStorage(layout: MapLayout, steps: readonly Step[], groups: readonly SessionGroup[]): MapLayout {
  const { stored } = legacyKeys(steps, groups);
  return stored.size ? rekey(layout, (key) => stored.get(key) ?? key) : layout;
}

/** A stored layout as the canvas reads it: a legacy session's first tile's id back to its key. */
export function fromStorage(layout: MapLayout, steps: readonly Step[], groups: readonly SessionGroup[]): MapLayout {
  const { read } = legacyKeys(steps, groups);
  return read.size ? rekey(layout, (key) => read.get(key) ?? key) : layout;
}

/* ── MS-12: numbers ── */

/**
 * README Decision 11: every tile's badge in a scheme, by step id. Build: none (each card shows its own `Step.number`).
 * Session: `S<session number>·<position in session>`. Part: `<part mark>·S<n>·<position>` when the build has parts. An
 * agent's children keep their "3.1" form under their parent: the parent's badge, then the child's number past the parent's
 * ("S8·5.1"), so a child never reads as a tile of its own.
 */
export function mapNumbers(steps: readonly Step[], groups: readonly SessionGroup[], making: unknown, numbers: MapLayout["numbers"]): Map<string, string> {
  const out = new Map<string, string>();
  if (numbers === "build") return out;
  const model = sessionMapFor({ groups, steps, making });
  for (const step of steps) {
    const group = groupOfStep(groups, step);
    if (!group) continue;
    const session = `S${group.number}·${group.stepNumbers.indexOf(step.number) + 1}`;
    const part = numbers === "part" ? model.parts.find((entry) => entry.sessions.includes(groupKey(group))) : undefined;
    const badge = part ? `${workstreamMark(part.index, model.labels)}·${session}` : session;
    out.set(step.id, badge);
    const children = (parent: Step) =>
      parent.children.forEach((child) => {
        out.set(child.id, childBadge(badge, step.number, child.number));
        children(child);
      });
    children(step);
  }
  return out;
}

/** A child's badge under its top-level tile's: "S2·3" and "7.1" (under "7") give "S2·3.1". */
export const childBadge = (parentBadge: string, parentNumber: string, childNumber: string): string =>
  childNumber.startsWith(`${parentNumber}.`) ? `${parentBadge}${childNumber.slice(parentNumber.length)}` : childNumber;

/* ── MS-12: Start from the build ── */

const sameEnd = (a: MapEnd, b: MapEnd) => ("tile" in a && "tile" in b ? a.tile === b.tile : "box" in a && "box" in b ? a.box === b.box : false);

/**
 * "Start from the build": the plain arrangement, carrying over from `old` by tile id and by session or part key:
 * - each tile's note, Show choice and indent (and its box's notes side when a note comes with it);
 * - box titles, explanations and styles: each new box takes them from the first old box, in tree order, that holds one of
 *   its tiles and hasn't given them already (a session's first box);
 * - region titles, explanations and styles, by the session or part they frame;
 * - outlines, hidden links, the dismissed suggestions, background, dot grid, numbers and width;
 * - two-way arrows still allowed and still level on the new arrangement (a box end follows its box), judged on `measure`.
 * Lines moved to a gutter (`linkGutters`) aren't kept: the gutters are new.
 */
export function restartFromBuild(old: MapLayout, plain: MapLayout, measure: Measure | null, facts: OrderFacts): MapLayout {
  const oldBoxes = boxes(old);
  const holder = new Map<string, MapBox>();
  for (const each of oldBoxes) for (const tile of each.tiles) holder.set(tile, each);
  const oldRegions = new Map<string, MapRegion>();
  const walk = (node: MapNode) => {
    if (node.kind === "region") {
      oldRegions.set(JSON.stringify(node.of), node);
      walk(node.child);
    } else if (node.kind === "split") node.children.forEach(walk);
  };
  walk(old.root);
  const used = new Set<string>();
  /** Old box id to the new box that took its dress. */
  const moved = new Map<string, string>();
  const dress = <T extends MapBox | MapRegion>(node: T, from: MapBox | MapRegion | undefined): T => {
    if (!from) return node;
    const out = { ...node };
    if (from.title !== undefined) out.title = from.title;
    if (from.explanation !== undefined) out.explanation = from.explanation;
    if (from.style !== undefined) out.style = from.style;
    return out;
  };
  const visit = (node: MapNode): MapNode => {
    if (node.kind === "split") return { ...node, children: node.children.map(visit) };
    if (node.kind === "region") return { ...dress(node, oldRegions.get(JSON.stringify(node.of))), child: visit(node.child) };
    const next: MapBox = { ...node, indent: {}, show: {}, notes: {} };
    for (const tile of node.tiles) {
      const from = holder.get(tile);
      if (!from) continue;
      if (from.indent[tile]) next.indent[tile] = from.indent[tile];
      if (from.show[tile]) next.show[tile] = from.show[tile];
      if (from.notes[tile] !== undefined) {
        next.notes[tile] = from.notes[tile];
        next.notesSide ??= from.notesSide ?? "right";
      }
    }
    const source = oldBoxes.find((each) => !used.has(each.id) && each.tiles.some((tile) => node.tiles.includes(tile)));
    if (!source) return next;
    used.add(source.id);
    moved.set(source.id, node.id);
    return dress(next, source);
  };
  const root = visit(plain.root);
  const carried: MapLayout = {
    ...plain,
    root,
    width: old.width,
    background: old.background,
    dotGrid: old.dotGrid,
    numbers: old.numbers,
    outlines: [...new Set([...plain.outlines, ...old.outlines])],
    hiddenLinks: [...old.hiddenLinks],
    twoWayDismissed: [...old.twoWayDismissed],
    twoWay: [],
  };
  // Without the canvas's measure nothing says what is level: no arrow is carried over.
  if (!measure) return carried;
  const geometry = geometryOf(carried, measure);
  const follow = (end: MapEnd): MapEnd | null => ("tile" in end ? end : moved.has(end.box) ? { box: moved.get(end.box) as string } : null);
  for (const pair of old.twoWay) {
    const a = follow(pair.a);
    const b = follow(pair.b);
    if (!a || !b || carried.twoWay.some((each) => (sameEnd(each.a, a) && sameEnd(each.b, b)) || (sameEnd(each.a, b) && sameEnd(each.b, a)))) continue;
    if (twoWayRefusal(carried, geometry, facts, a, b) || !isLevel(geometry, a, b)) continue;
    carried.twoWay.push({ ...pair, a, b });
  }
  return carried;
}
