/**
 * MV-01: what the Map keeps in `builds.making`, beside the keys it already holds, and the rules that keep its order true.
 *
 * ORDER IS POSITION. Time runs down the Map: a moment is one row, and steps on one row happened at the same time and share
 * a number. A step is never placed before the step before it in its session, before a step whose output it takes in, or
 * above the box its session sits in.
 *
 * Readers never throw: a missing or malformed key reads as empty, a bad background as the default, an unknown fill as
 * `DEFAULT_FILL`. Writers return a new `making` and never touch another key.
 */
import { normaliseHex } from "@/lib/theme/partColour";
import { CANVAS_BACKGROUNDS, DEFAULT_FILL } from "@/pages/site/compose/canvasRecipes";

import type { Step } from "./graph";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf } from "./making";
import { numberSessions } from "./sessionNumbers";
import { MAP_FILLS, type MapFill } from "./mapLayout";

export const MOMENT_MAP_COPY = {
  /** MV-02: the Map's frame, as a screen reader names it. */
  label: "Map of the build",
  part: (n: number) => `Part ${n} ·`,
  session: (n: number) => `Session ${n}`,
  made: "Made",
  with: "Sent with",
  tileMore: "Show all",
  tileLess: "Show less",
  /** MV-03: a tab's two edges, as a screen reader names them, and what an open tab says under its name. */
  uses: "Inputs",
  usedIn: "Outputs",
  step: (n: number) => `Step ${n}`,
  usedInSteps: (steps: string) => `Used in ${steps}`,
  /** The key under the bar: two outlined tabs. */
  keyTabs: "Same colour: made here, used there",
  /** MV-04: the bar above the Map, and the key's same-time line. */
  start: "Start",
  next: "Next",
  back: "Back",
  showAll: "Show all",
  expandAll: "Expand all",
  collapseAll: "Collapse all",
  /** Playing: the row shown last, by the number its steps carry. */
  playing: (n: number, of: number) => `Step ${n} of ${of}`,
  together: (names: string) => `At the same time: ${names}`,
  hint: "Click a tile for its details, double-click to read it",
  /** MV-06: where no Details stands beside the Map, a click reads the tile (BP-07). */
  hintRead: "Click a tile to read it",
  keySame: "At the same time",
  /** The bar's buttons, as a screen reader names the group. */
  bar: "Map controls",
  notEarlier: {
    session: (n: number) => `Can't be earlier: it comes after Step ${n} in its session.`,
    input: (name: string, n: number) => `Can't be earlier: it takes in ${name} from Step ${n}.`,
    box: (n: number) => `Can't be earlier: its box sits below Step ${n}.`,
    /** The step is alone on the top row: Earlier would change nothing. */
    first: "Already the first step",
  },
  /**
   * Later would change nothing for the last step in its session: nothing below it, or the box after it can't start any higher
   * than the row under it. A note, not a refusal.
   */
  notLater: (session: number | null) => (session ? `Already the last step in Session ${session}` : "Already the last step in its session"),
} as const;

/* ---------------------------------------------------------------- the shape */

/** `picture` draws the picture on the right, as boxes stored before `picture-left` read; `picture-left` on the left. */
export type MapBoxLayout = "picture" | "picture-left" | "plain";
export type MapBoxAlign = "left" | "centre" | "right" | "full";
export type MapPictureSize = "s" | "m" | "l";

/** A box's dress: how a session is drawn on the Map (`making.map_boxes[sessionKey]`). */
export interface MapBox {
  description?: string;
  picture?: string;
  layout?: MapBoxLayout;
  align?: MapBoxAlign;
  fill?: MapFill;
  pictureSize?: MapPictureSize;
}

/** Where a box's picture sits (README decision 10): `picture-left`, `picture` (right) or none. */
export type PictureSide = "left" | "right" | "none";

/** MV-07: a box's picture side, from its stored layout: none when it has no picture or is `plain`. */
export const pictureSideOf = (box: MapBox): PictureSide => (!box.picture ? "none" : box.layout === "picture-left" ? "left" : box.layout === "picture" ? "right" : "none");

/** MV-07: the layout that draws a picture on a side. */
export const layoutOf = (side: PictureSide): MapBoxLayout => (side === "left" ? "picture-left" : side === "right" ? "picture" : "plain");

/** The Map's background when none is stored, or the stored one is not a preset or a hex. */
export const DEFAULT_MAP_CANVAS = "dusk";

type MakingLike = Readonly<Record<string, unknown>> | null | undefined;

const objectOf = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const ALIGNS: readonly MapBoxAlign[] = ["left", "centre", "right", "full"];
const SIZES: readonly MapPictureSize[] = ["s", "m", "l"];

/* ---------------------------------------------------------------- readers */

/** `map_moments`: each step's row. Only whole or half rows of 1 and up are kept; anything else reads as not stored. */
export function mapMomentsOf(making: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, value] of Object.entries(objectOf(objectOf(making).map_moments)))
    if (typeof value === "number" && Number.isFinite(value) && value >= 1) out[id] = value;
  return out;
}

/** `map_with`: a step drawn as "Sent with" on another's tile. A step sent with itself is dropped. */
export function mapWithOf(making: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, host] of Object.entries(objectOf(objectOf(making).map_with)))
    if (typeof host === "string" && host !== "" && host !== id) out[id] = host;
  return out;
}

/** `map_canvas`: a `CANVAS_BACKGROUNDS` key, or `#RRGGBB`; anything else is the default. */
export function mapCanvasOf(making: unknown): string {
  const raw = objectOf(making).map_canvas;
  if (typeof raw === "string" && (Object.keys(CANVAS_BACKGROUNDS) as string[]).includes(raw)) return raw;
  return normaliseHex(raw) ?? DEFAULT_MAP_CANVAS;
}

/**
 * One stored box, read into the shape. `picture` (right) and `picture-left` keep their side. The source's other layouts,
 * which the MV-00 fixtures carry, read as the nearest: `stack` as `plain`, `centre` as `plain` with its tiles centred when
 * no alignment is stored.
 */
function boxOf(value: unknown): MapBox {
  const raw = objectOf(value);
  const box: MapBox = {};
  if (typeof raw.description === "string" && raw.description.trim() !== "") box.description = raw.description;
  if (typeof raw.picture === "string" && raw.picture.trim() !== "") box.picture = raw.picture;
  if (raw.layout === "picture" || raw.layout === "picture-left") box.layout = raw.layout;
  else if (raw.layout === "plain" || raw.layout === "stack" || raw.layout === "centre") box.layout = "plain";
  if (ALIGNS.includes(raw.align as MapBoxAlign)) box.align = raw.align as MapBoxAlign;
  else if (raw.layout === "centre") box.align = "centre";
  if (raw.fill !== undefined && raw.fill !== null) box.fill = MAP_FILLS.includes(raw.fill as MapFill) ? (raw.fill as MapFill) : DEFAULT_FILL;
  const size = raw.pictureSize ?? raw.picSize;
  if (SIZES.includes(size as MapPictureSize)) box.pictureSize = size as MapPictureSize;
  return box;
}

/** `map_boxes`: each session's box, by session key. */
export function mapBoxesOf(making: unknown): Record<string, MapBox> {
  const out: Record<string, MapBox> = {};
  for (const [key, value] of Object.entries(objectOf(objectOf(making).map_boxes))) out[key] = boxOf(value);
  return out;
}

/** One session's box; an empty dress when none is stored. */
export function mapBoxOf(making: unknown, sessionKey: string): MapBox {
  return mapBoxesOf(making)[sessionKey] ?? {};
}

/* ---------------------------------------------------------------- writers */

const withKey = (making: MakingLike, key: string, value: unknown): Record<string, unknown> => {
  const next: Record<string, unknown> = { ...objectOf(making) };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
};

/** Writes `map_moments`, keeping only rows of 1 and up. */
export function setMapMoments(making: MakingLike, moments: Readonly<Record<string, number>>): Record<string, unknown> {
  return withKey(making, "map_moments", mapMomentsOf({ map_moments: moments }));
}

/** Writes `map_with`. */
export function setMapWith(making: MakingLike, sentWith: Readonly<Record<string, string>>): Record<string, unknown> {
  return withKey(making, "map_with", mapWithOf({ map_with: sentWith }));
}

/** Writes `map_canvas`: a preset as it is, a hex normalised; anything else writes the default. */
export function setMapCanvas(making: MakingLike, canvas: string): Record<string, unknown> {
  return withKey(making, "map_canvas", mapCanvasOf({ map_canvas: canvas }));
}

/**
 * Changes one session's box. A field set to undefined is taken away; a box left with nothing is taken away; every other
 * box is kept as stored.
 */
export function setMapBox(making: MakingLike, sessionKey: string, patch: Readonly<{ [K in keyof MapBox]?: MapBox[K] | undefined }>): Record<string, unknown> {
  const boxes: Record<string, unknown> = { ...objectOf(objectOf(making).map_boxes) };
  const merged: Record<string, unknown> = { ...mapBoxOf(making, sessionKey) };
  for (const [field, value] of Object.entries(patch)) {
    if (value === undefined) delete merged[field];
    else merged[field] = value;
  }
  const box = boxOf(merged);
  if (Object.keys(box).length === 0) delete boxes[sessionKey];
  else boxes[sessionKey] = box;
  return withKey(making, "map_boxes", boxes);
}

/* ---------------------------------------------------------------- placement */

/** What placement reads of a step: `buildSteps`' top-level steps fit it. */
export type MapStepIn = Pick<Step, "id" | "kind" | "uses" | "title" | "defaultTitle"> & { session?: string | null; sessionId?: string | null; made?: Step["made"] };

export type FloorWhy = "session" | "input" | "box";

/**
 * The highest a step may sit: `at` is the first row it may take. `why` names the rule that holds it there, and `step` the
 * step that rule names, on row `stepNumber`, with `name` the file it takes in for `input`. A step held only by the top of
 * the Map has no `why`, `at` 1 and `stepNumber` 0.
 */
export interface MapFloor {
  at: number;
  why: FloorWhy | null;
  step?: string;
  name?: string;
  stepNumber: number;
}

export interface PlacedStep<S extends MapStepIn = MapStepIn> {
  step: S;
  /** Its row, from 1, with no gaps. */
  moment: number;
  /** Its session's key ("" for a step in none). */
  session: string;
  /** The outputs it made, which are drawn on its tile, not as tiles. */
  outputs: { id: string; name: string }[];
  /** The steps drawn as "Sent with" on its tile (`map_with`). */
  sentWith: string[];
  /** The outputs of other steps it takes in. */
  inputs: string[];
  floor: MapFloor;
}

export interface MapPlacement<S extends MapStepIn = MapStepIn> {
  /** The placed steps, in the order they were given. */
  list: PlacedStep<S>[];
  byId: ReadonlyMap<string, PlacedStep<S>>;
  /** Output id to the placed step that made it. */
  madeBy: ReadonlyMap<string, string>;
  /** The session keys in the order their boxes are drawn. */
  order: readonly string[];
  /** Session key to its number, the one the List shows (`numberSessions`, as `sessionGroups` numbers them). */
  sessionNumbers: ReadonlyMap<string, number>;
  /** What placement was made from, so a move can place again. */
  from: { steps: readonly S[]; making: unknown; madeBy: ReadonlyMap<string, string>; named?: ReadonlyMap<string, string> };
}

/**
 * Output id to the id of the step that made it, from every top-level node's `payload.made_by`: files and code alike
 * (`madeFilesOf` in `graph.ts` reads files only).
 */
export function madeByOfNodes(nodes: readonly { id: string; parent_id?: string | null; payload?: unknown }[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const node of nodes) {
    if (node.parent_id) continue;
    const by = objectOf(node.payload).made_by;
    if (typeof by === "string" && by !== "" && by !== node.id) out.set(node.id, by);
  }
  return out;
}

const sessionOfStep = (step: MapStepIn): string => step.session ?? step.sessionId ?? "";
const nameOf = (step: MapStepIn | undefined): string => step?.title ?? step?.defaultTitle ?? "";

/**
 * Places each step on its row. `madeBy` is output id to the step that made it (`madeByOfNodes`): an output made by a step
 * on the Map is drawn on that step's tile, and so is a step `map_with` sends with another, and a repository. Every other
 * step is a tile:
 *
 * - its stored `map_moments` row, or with none, the row after the step before it in its session (row 1 for the first);
 * - raised to its floor: never above the step before it in its session, a step whose output it takes in, or the first row
 *   of its session's box, which sits below every box above it (a session marked `withAbove` shares the box row above);
 * - then numbered 1, 2, 3 with no gaps, steps on one row sharing a number.
 *
 * Keys naming no tile (an output, or a step inside another) are ignored.
 */
export function placeSteps<S extends MapStepIn>(steps: readonly S[], making: unknown, madeBy: ReadonlyMap<string, string> = new Map(), named: ReadonlyMap<string, string> = new Map()): MapPlacement<S> {
  return place(steps, making, madeBy, mapMomentsOf(making), named);
}

/**
 * `named` is output id to name for an output that is not a step: WD-11 (Decision 20) made code a step made is its maker's output like a
 * file, so `buildSteps` no longer lists it, and the Map draws it on its maker's tile by the name given here.
 */
function place<S extends MapStepIn>(steps: readonly S[], making: unknown, madeByGiven: ReadonlyMap<string, string>, moments: Readonly<Record<string, number>>, namedGiven: ReadonlyMap<string, string> = new Map()): MapPlacement<S> {
  const list = Array.isArray(steps) ? steps.filter((s): s is S => Boolean(s) && typeof s.id === "string") : [];
  const byStep = new Map(list.map((s) => [s.id, s]));
  const withMap = mapWithOf(making);
  /* TR-02: a step holds the pieces it made (`step.made`), in the order the session recorded: they are its outputs here too, first and in that order. */
  const made = list.flatMap((s) => (s.made ?? []).map((piece) => ({ id: piece.id, by: s.id, name: namedGiven.get(piece.id) || nameOf(piece) })));
  const madeByIn = new Map([...made.map((piece) => [piece.id, piece.by] as const), ...madeByGiven]);
  const named = new Map([...made.map((piece) => [piece.id, piece.name] as const), ...namedGiven]);
  const madeBy = new Map([...madeByIn].filter(([out, by]) => (byStep.has(out) || named.has(out)) && byStep.has(by) && out !== by && !madeByIn.has(by)));
  const sentWith = new Map(Object.entries(withMap).filter(([id, host]) => byStep.has(id) && byStep.has(host) && !madeBy.has(host) && !withMap[host]));
  const isTile = (s: S) => !madeBy.has(s.id) && !sentWith.has(s.id) && s.kind !== "repo";

  /* Rows as given: stored, or the row after the step before it in its session. */
  const out: PlacedStep<S>[] = [];
  const lastRow = new Map<string, number>();
  for (const s of list) {
    if (!isTile(s)) continue;
    const session = sessionOfStep(s);
    const stored = moments[s.id];
    const moment = stored ?? (lastRow.get(session) ?? 0) + 1;
    lastRow.set(session, moment);
    out.push({
      step: s,
      moment,
      session,
      outputs: [...list.filter((o) => madeBy.get(o.id) === s.id).map((o) => ({ id: o.id, name: nameOf(o) })), ...[...named].filter(([id]) => !byStep.has(id) && madeBy.get(id) === s.id).map(([id, name]) => ({ id, name }))],
      sentWith: list.filter((o) => sentWith.get(o.id) === s.id).map((o) => o.id),
      inputs: [...new Set((Array.isArray(s.uses) ? s.uses : []).map((u) => u?.node_id).filter((id): id is string => typeof id === "string" && madeBy.has(id) && madeBy.get(id) !== s.id))],
      floor: { at: 1, why: null, stepNumber: 0 },
    });
  }

  /* Boxes: one row of boxes per stage; a session marked withAbove joins the stage above. */
  const meta = sessionsMetaOf(making);
  const order = [...new Set([...sessionOrderOf(making), ...out.map((p) => p.session)])].filter((key) => out.some((p) => p.session === key));
  const stageOf = new Map<string, number>();
  let stage = -1;
  for (const key of order) {
    if (!(meta[key]?.withAbove && stage >= 0)) stage += 1;
    stageOf.set(key, stage);
  }

  /* Floors, until nothing moves: each raise can only lift what sits below it, so this ends. */
  const placedById = new Map(out.map((p) => [p.step.id, p]));
  const index = new Map(list.map((s, i) => [s.id, i]));
  const floors = new Map<string, { at: number; why: FloorWhy | null; step?: string; name?: string }>();
  for (let pass = 0, moved = true; moved && pass <= out.length + 1; pass++) {
    moved = false;
    const before = new Map<string, PlacedStep<S>>();
    for (const p of [...out].sort((a, b) => a.moment - b.moment || (index.get(a.step.id) ?? 0) - (index.get(b.step.id) ?? 0))) {
      let floor: { at: number; why: FloorWhy | null; step?: string; name?: string } = { at: 1, why: null };
      const prev = before.get(p.session);
      if (prev) floor = { at: prev.moment + 1, why: "session", step: prev.step.id };
      for (const id of p.inputs) {
        const maker = placedById.get(madeBy.get(id) ?? "");
        if (maker && maker.moment + 1 > floor.at) floor = { at: maker.moment + 1, why: "input", step: maker.step.id, name: nameOf(byStep.get(id)) || named.get(id) || "" };
      }
      const st = stageOf.get(p.session) ?? 0;
      let above: PlacedStep<S> | undefined;
      for (const q of out) if ((stageOf.get(q.session) ?? 0) < st && q.moment > (above?.moment ?? 0)) above = q;
      if (above && above.moment + 1 > floor.at) floor = { at: above.moment + 1, why: "box", step: above.step.id };
      floors.set(p.step.id, floor);
      if (p.moment < floor.at) {
        p.moment = floor.at;
        moved = true;
      }
      before.set(p.session, p);
    }
  }

  /* Numbered 1, 2, 3 with no gaps. */
  const rank = new Map([...new Set(out.map((p) => p.moment))].sort((a, b) => a - b).map((m, i) => [m, i + 1]));
  for (const p of out) p.moment = rank.get(p.moment) ?? p.moment;
  for (const p of out) {
    const f = floors.get(p.step.id);
    const holder = f?.step ? placedById.get(f.step) : undefined;
    p.floor = f?.why && holder ? { ...f, at: holder.moment + 1, stepNumber: holder.moment } : { at: 1, why: null, stepNumber: 0 };
  }
  return { list: out, byId: placedById, madeBy, order, sessionNumbers: sessionNumbersOf(list, making), from: { steps: list, making, madeBy: madeByGiven, named: namedGiven } };
}

/**
 * Each session's number as the List shows it: `numberSessions` over the sessions `sessionGroups` opens for keyed steps (those
 * the steps name, those the order holds, and those made here with a date), each where its first step stands.
 */
function sessionNumbersOf(steps: readonly MapStepIn[], making: unknown): ReadonlyMap<string, number> {
  const meta = sessionsMetaOf(making);
  const order = sessionOrderOf(making);
  const firstTile = new Map<string, number>();
  steps.forEach((step, at) => {
    const key = sessionOfStep(step);
    if (key && !firstTile.has(key)) firstTile.set(key, at);
  });
  const keys = [...new Set([...firstTile.keys(), ...Object.keys(meta).filter((key) => meta[key]?.date), ...order])];
  return numberSessions(keys.map((key) => ({ key, firstTile: firstTile.get(key) ?? null })), order, { meta, workstreams: storedWorkstreamsOf(making) }).numberOf;
}

/** The sentence a refused Earlier shows, from its floor. */
export function refusalOf(floor: MapFloor): string | null {
  if (floor.why === "session") return MOMENT_MAP_COPY.notEarlier.session(floor.stepNumber);
  if (floor.why === "input") return MOMENT_MAP_COPY.notEarlier.input(floor.name ?? "", floor.stepNumber);
  if (floor.why === "box") return MOMENT_MAP_COPY.notEarlier.box(floor.stepNumber);
  return null;
}

export type MapMove =
  | { refused: false; moments: Record<string, number> }
  /**
   * A refused move is disabled, and `reason` says why: a floor's sentence from `MOMENT_MAP_COPY.notEarlier`, shown in the
   * refusal style; or, when `nowhere`, the move would change nothing and the reason is a note, not a refusal
   * (`notEarlier.first`, `notLater`). Null for a step that is not on the Map, and, until it has a note, for Later on a step
   * that is not the last in its session but whose next row holds only steps that must come after it.
   */
  | { refused: true; reason: string | null; nowhere: boolean; floor: MapFloor };

/**
 * Moves a step a row earlier (-1) or later (1). A step that shares its row with another first moves half a row, onto a row
 * of its own (above or below the row it shared, the first and last rows included); a step alone on its row joins the next.
 * Earlier is refused when it would put the step above its floor. Either way is refused, and so disabled, whenever the move
 * would change no tile's row: worked out by placing again and comparing, never by asking whether the step is first or last.
 * The moments returned are every tile's row after the move, placed again (so a step that must follow it moves down with it).
 */
export function moveStep<S extends MapStepIn>(placed: MapPlacement<S>, id: string, dir: -1 | 1): MapMove {
  const me = placed.byId.get(id);
  if (!me) return { refused: true, reason: null, nowhere: false, floor: { at: 1, why: null, stepNumber: 0 } };
  const shares = placed.list.some((p) => p.moment === me.moment && p.step.id !== id);
  const target = shares ? me.moment + dir * 0.5 : me.moment + dir;
  if (dir < 0 && target < me.floor.at && me.floor.why) return { refused: true, reason: refusalOf(me.floor), nowhere: false, floor: me.floor };
  // A row of its own above the first is made by moving every other tile down one, since no row sits above 1.
  const lift = target < 1 ? 1 : 0;
  const moments = Object.fromEntries(placed.list.map((p) => [p.step.id, (p.step.id === id ? target : p.moment) + lift]));
  const again = Object.fromEntries(place(placed.from.steps, placed.from.making, placed.from.madeBy, moments, placed.from.named).list.map((p) => [p.step.id, p.moment]));
  // The one check that turns the move off also gives its note, so the button and the note never disagree.
  if (placed.list.every((p) => again[p.step.id] === p.moment)) {
    // OPEN: Later also does nothing for a step alone on its row when every step on the row below must come after it (IHT's
    // Desk voice, the CLI's schema step). That step is not the last in its session, so it has no note yet: reason null.
    const last = dir > 0 && !placed.list.some((p) => p.session === me.session && p.moment > me.moment);
    const reason = dir < 0 ? MOMENT_MAP_COPY.notEarlier.first : last ? MOMENT_MAP_COPY.notLater(placed.sessionNumbers.get(me.session) ?? null) : null;
    return { refused: true, reason, nowhere: true, floor: me.floor };
  }
  return { refused: false, moments: again };
}
