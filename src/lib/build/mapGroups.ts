/* LP-11: the build's groups on the Map by moments. PURE. They are the List's own groups (`linkGroupsOf`), so the Map stores and works out
   nothing of its own: this file says which of their pieces the Map draws, what a group's label reads, and where its line goes.

   A loop is one repeat line round its turns, down their left and back up to the first. Sessions beside each other are a fork into their
   boxes, and lines from those into the step their work came together in. The lines keep to the space round the boxes and between them
   and never cross a tile. A line is solid for what was recorded and dashed for what something was set up to do, and its label says
   which in words. */

import type { BesideGroup, DelegatedGroup, LinkGroup, LinkGroups, LoopGroup, StartedGroup } from "./linkGroups";

export const MAP_GROUP_COPY = {
  recorded: "Recorded",
  setUp: "Set up to",
  repeat: "Repeats",
  /** "Set up to continue when the review asks for changes". */
  goesOn: (words: string) => `continue ${words}`,
  does: { beside: "work beside each other", started: "start them", delegated: "do these" } satisfies Record<Exclude<LinkGroup["kind"], "loop">, string>,
  bySetup: "By setup",
  byTask: "By task",
  show: "Show the setups",
  hide: "Hide the setups",
  /** Conversations nobody gave a title or a setup. */
  more: (n: number) => `${n.toLocaleString("en-GB")} more in the group`,
} as const;

/** More pieces than this are not listed on the Map: the group's window has them. */
export const MAP_GROUP_LIST = 10;

/** The words after a group's name: what its line stands for, and for a loop the rule it goes round by. */
export function mapGroupWords(group: LinkGroup): string {
  if (group.kind !== "loop") return group.link.intent === "set_up" ? `${MAP_GROUP_COPY.setUp} ${MAP_GROUP_COPY.does[group.kind]}` : MAP_GROUP_COPY.recorded;
  const rule = group.lines.find((line) => line.key === "continue") ?? group.lines.find((line) => line.key === "stop") ?? group.lines[0];
  const said = !rule ? null : rule.key === "continue" ? MAP_GROUP_COPY.goesOn(lower(rule.words)) : `${rule.label.toLowerCase()} ${lower(rule.words)}`;
  if (group.link.intent !== "set_up") return [MAP_GROUP_COPY.recorded, said].filter(Boolean).join(": ");
  return said ? `${MAP_GROUP_COPY.setUp} ${said}` : MAP_GROUP_COPY.repeat;
}
const lower = (words: string): string => (/^[A-Z][a-z]* ?/.test(words) && /^(When|While|Until|If|As|After|Every|Each|Before|Once)\b/.test(words) ? words.charAt(0).toLowerCase() + words.slice(1) : words);

/** A group with a line round or between pieces the Map draws. */
export interface MapLineGroup {
  group: BesideGroup | LoopGroup;
  /** Its label stands above this piece: a step's tile, or a session's box and the boxes beside it. */
  above: { step: string } | { session: string };
  /** The steps or sessions it is about, in order, as the Map draws them. */
  steps: string[];
  sessions: string[];
  /** The step the work came together in, by its id; null when it is no step the Map draws. */
  join: string | null;
  dashed: boolean;
}

export interface MapGroups {
  lines: MapLineGroup[];
  /** Under a step's tile. */
  inStep: ReadonlyMap<string, (StartedGroup | DelegatedGroup)[]>;
}

export const NO_MAP_GROUPS: MapGroups = { lines: [], inStep: new Map() };

/** What of the build's groups the Map draws: `steps` and `sessions` are the pieces it has a place for. */
export function mapGroupsOf(groups: LinkGroups | null, steps: ReadonlySet<string>, sessions: ReadonlySet<string>): MapGroups {
  if (!groups) return NO_MAP_GROUPS;
  const lines = groups.all.flatMap((group): MapLineGroup[] => {
    const dashed = group.link.intent === "set_up";
    if (group.kind === "beside") {
      const keys = group.members.map((member) => member.key).filter((key) => sessions.has(key));
      const joined = group.joined && typeof group.joined === "object" ? (groups.pieces.piece(group.joined.id)?.home?.id ?? group.joined.id) : null;
      return keys.length > 1 ? [{ group, above: { session: keys[0] }, steps: [], sessions: keys, join: joined && steps.has(joined) ? joined : null, dashed }] : [];
    }
    if (group.kind !== "loop") return [];
    const own = group.turns.flatMap((turn) => (turn.step && steps.has(turn.id) ? [turn.id] : []));
    const whole = group.turns.flatMap((turn) => (turn.session && sessions.has(turn.id) ? [turn.id] : []));
    if (own.length > 0) return [{ group, above: { step: own[0] }, steps: own, sessions: [], join: null, dashed }];
    return whole.length > 0 ? [{ group, above: { session: whole[0] }, steps: [], sessions: whole, join: null, dashed }] : [];
  });
  return { lines, inStep: groups.inStep };
}

/* ── where a line goes ── */

export interface MapRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** What the Map measured, in its own coordinates. `stage`: the row of boxes a session's box is in. */
export interface MapMeasured {
  boxes: ReadonlyMap<string, MapRect & { stage: number }>;
  tiles: ReadonlyMap<string, MapRect & { session: string }>;
  /** The labels, by group. */
  labels: ReadonlyMap<string, MapRect>;
}

export interface MapGroupMeasure {
  /** From the boxes to the first line outside them, and from one line there to the next. */
  rail: number;
  step: number;
  /** From a row of boxes to the line above or below it; half the gap between two boxes. */
  clear: number;
  half: number;
  /** Down a box to its head's mark, and down a tile to its badge. */
  boxDrop: number;
  tileDrop: number;
  /** From a turn's tile to the repeat line. */
  turn: number;
  radius: number;
}

export type MapPoint = readonly [x: number, y: number];

export interface MapGroupLine {
  id: string;
  key: string;
  points: MapPoint[];
  dashed: boolean;
  /** An arrow at its last point: a repeat line's way back, a join's way in. */
  arrow: boolean;
}

const rowOf = (boxes: MapMeasured["boxes"], stage: number): MapRect => {
  const row = [...boxes.values()].filter((box) => box.stage === stage);
  return { top: Math.min(...row.map((box) => box.top)), bottom: Math.max(...row.map((box) => box.bottom)), left: Math.min(...row.map((box) => box.left)), right: Math.max(...row.map((box) => box.right)) };
};

/** From a line outside the boxes to a place on a box's side, by the space above (or below) its row and between it and its neighbour. */
function reach(rail: number, side: "left" | "right", box: MapRect & { stage: number }, boxes: MapMeasured["boxes"], y: number, via: "above" | "below", m: MapGroupMeasure): MapPoint[] {
  const row = rowOf(boxes, box.stage);
  const outer = side === "left" ? box.left <= row.left + 1 : box.right >= row.right - 1;
  const edge = side === "left" ? box.left : box.right;
  if (outer) return [[rail, y], [edge, y]];
  const bus = via === "above" ? row.top - m.clear : row.bottom + m.clear;
  const gap = side === "left" ? box.left - m.half : box.right + m.half;
  return [[rail, bus], [gap, bus], [gap, y], [edge, y]];
}

/** Each group's lines. A group whose pieces were not measured has none. */
export function mapGroupLines(groups: readonly MapLineGroup[], at: MapMeasured, m: MapGroupMeasure): MapGroupLine[] {
  const { boxes, tiles, labels } = at;
  if (boxes.size === 0) return [];
  const far = { left: Math.min(...[...boxes.values()].map((box) => box.left)), right: Math.max(...[...boxes.values()].map((box) => box.right)) };
  const out: MapGroupLine[] = [];
  // Each line outside the boxes stands clear of the one before it on its side.
  const used = { left: 0, right: 0 };
  const rail = (side: "left" | "right"): number => {
    const away = m.rail + m.step * used[side];
    used[side] += 1;
    return side === "left" ? far.left - away : far.right + away;
  };
  for (const { group, steps, sessions, join, dashed } of groups) {
    const add = (key: string, points: MapPoint[], arrow = false) => out.push({ id: group.id, key: `${group.id}-${key}`, points: tidy(points), dashed, arrow });
    if (group.kind === "loop") {
      const turns = steps.flatMap((id) => tiles.get(id) ?? []);
      const homes = new Set(turns.map((tile) => tile.session));
      if (turns.length > 1 && homes.size === 1) {
        const x = Math.min(...turns.map((tile) => tile.left)) - m.turn;
        const first = turns[0];
        const last = turns[turns.length - 1];
        add("round", [[last.left, last.top + m.tileDrop], [x, last.top + m.tileDrop], [x, first.top + m.tileDrop], [first.left, first.top + m.tileDrop]], true);
        turns.slice(1, -1).forEach((tile, n) => add(`turn-${n + 2}`, [[x, tile.top + m.tileDrop], [tile.left, tile.top + m.tileDrop]]));
        continue;
      }
      // The turns are in several sessions: the line goes round their boxes, outside them, and in at each.
      const ways = turns.length > 1 ? turns.flatMap((tile) => { const box = boxes.get(tile.session); return box ? [{ box, y: tile.top + m.tileDrop, end: tile.left }] : []; }) : sessions.flatMap((key) => { const box = boxes.get(key); return box ? [{ box, y: box.top + m.boxDrop, end: box.left }] : []; });
      if (ways.length < 2) continue;
      const x = rail("left");
      const paths = ways.map(({ box, y, end }) => [...reach(x, "left", box, boxes, y, "above", m), [end, y] as MapPoint]);
      add("round", [...[...paths[paths.length - 1]].reverse(), ...paths[0]], true);
      paths.slice(1, -1).forEach((path, n) => add(`turn-${n + 2}`, path));
      continue;
    }
    const members = sessions.flatMap((key) => { const box = boxes.get(key); return box ? [{ key, box }] : []; });
    const label = labels.get(group.id);
    if (members.length < 2 || !label) continue;
    // The fork: from the label into each box.
    const x = rail("left");
    for (const { key, box } of members) add(`into-${key}`, [[label.left, (label.top + label.bottom) / 2] as MapPoint, [x, (label.top + label.bottom) / 2], ...reach(x, "left", box, boxes, box.top + m.boxDrop, "above", m)]);
    // Their work, into the step it came together in: by the side of the boxes its tile is nearer to.
    const target = join ? tiles.get(join) : undefined;
    const home = target && boxes.get(target.session);
    if (!target || !home) continue;
    const y = target.top + m.tileDrop;
    const row = rowOf(boxes, home.stage);
    const side = target.left - row.left <= row.right - target.right ? "left" : "right";
    const toTile = (end: number): MapPoint => [end, y];
    let out_: number | null = null;
    for (const { key, box } of members) {
      if (key === target.session) continue;
      // The box next to it, level with the tile: straight across the space between them.
      const beside = box.stage === home.stage && y > box.top && y < box.bottom;
      if (beside && Math.abs(home.left - box.right - 2 * m.half) < 2) add(`join-${key}`, [[box.right, y], toTile(target.left)], true);
      else if (beside && Math.abs(box.left - home.right - 2 * m.half) < 2) add(`join-${key}`, [[box.left, y], toTile(target.right)], true);
      else {
        out_ ??= rail(side);
        const down = box.stage > home.stage ? box.top + m.boxDrop * 2 : box.bottom - m.boxDrop;
        add(`join-${key}`, [...reach(out_, side, box, boxes, down, box.stage > home.stage ? "above" : "below", m)].reverse().concat(reach(out_, side, home, boxes, y, "above", m), [toTile(side === "left" ? target.left : target.right)]), true);
      }
    }
  }
  return out;
}

/** The corners alone: no point twice, and none on the way from one to the next. */
function tidy(points: readonly MapPoint[]): MapPoint[] {
  const out: MapPoint[] = [];
  for (const raw of points) {
    const point: MapPoint = [Math.round(raw[0]), Math.round(raw[1])];
    const last = out[out.length - 1];
    if (last && last[0] === point[0] && last[1] === point[1]) continue;
    const before = out[out.length - 2];
    if (before && ((before[0] === last[0] && last[0] === point[0] && between(before[1], last[1], point[1])) || (before[1] === last[1] && last[1] === point[1] && between(before[0], last[0], point[0])))) out.pop();
    out.push(point);
  }
  return out;
}
const between = (a: number, b: number, c: number): boolean => (a <= b && b <= c) || (a >= b && b >= c);

/** The line as an SVG path, its corners rounded. */
export function pathOf(points: readonly MapPoint[], radius: number): string {
  if (points.length < 2) return "";
  const toward = (from: MapPoint, to: MapPoint, by: number): MapPoint => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    return [from[0] + ((to[0] - from[0]) * by) / long, from[1] + ((to[1] - from[1]) * by) / long];
  };
  const word = ([x, y]: MapPoint) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;
  let path = `M ${word(points[0])}`;
  for (let at = 1; at < points.length - 1; at += 1) {
    const [before, corner, after] = [points[at - 1], points[at], points[at + 1]];
    const by = Math.min(radius, Math.hypot(corner[0] - before[0], corner[1] - before[1]) / 2, Math.hypot(after[0] - corner[0], after[1] - corner[1]) / 2);
    path += ` L ${word(toward(corner, before, by))} Q ${word(corner)} ${word(toward(corner, after, by))}`;
  }
  return `${path} L ${word(points[points.length - 1])}`;
}
