// MS-14: the map file. A chat can write the map. PURE.
//
// The maker copies the build out as Markdown (`forChat`), describes the map to any chat or harness in plain words, and drops
// the file the chat writes back onto the canvas. `parseMapFile` reads it into an ordinary `MapLayout`, checked by the same
// functions a drag uses, and stops there: nothing applies until the maker presses Replace map.
//
// THE FORMAT (`openbuilds_map: 1`, named to match the Build File's `openbuilds_build`). A header of `key: value` lines, then
// `## Row` sections read top to bottom. Each row holds `- Box`, `- Text` and `- Column` items whose columns add up to 12; a
// column stacks the boxes indented under it. `Frame:` under a row frames the whole row in a part or a session. `## Two-way`
// lists pairs. Tiles are named by number: a top-level step's `Step.number`, and each Result numbered on after the last step.
// The file never holds a uuid, a pixel size, a band or a line.
//
// TWO PRINCIPLES, FROM `buildfile.ts`, WORD FOR WORD.
// 1. Nothing is silently dropped. Every fix leaves a listed change (`MapFileChange`), so the check window can show it.
// 2. Repair is bounded and named. Only the repairs `MAP_FILE_COPY.repaired` names are attempted, once each: a fence round the
//    whole file, smart quotes and non-breaking spaces, `•` and `*` list markers, `|` between settings, and a missing `cols` on
//    a row's only item. Nothing else is guessed.
//
// WHAT NEVER LEAVES THE SITE (`forChat`): prompt text, code, file contents, settings, secrets, uuids and emails. The chat sees
// titles, kinds, numbers and links, the way `toMarkdown` in `portable.ts` gives a model numbers in place of ids.

import { groupKey, groupOfStep, stepTitle, type SessionGroup, type Step } from "./graph";
import { sessionsMetaOf } from "./making";
import { fitsOf, geometryOf, MAP_GRID, MAP_WIDTH, presetOf, stepWidth, type Measure } from "./mapGeometry";
import {
  boxes,
  boxOfTile,
  insertNode,
  MAP_BACKGROUNDS,
  MAP_FILLS,
  MAP_LIMITS,
  MAP_TILE_PARTS,
  mapLayoutOf,
  mapLayoutRefusal,
  nodeById,
  pathTo,
  placedTiles,
  splitBox,
  unitOf,
  type MapBox,
  type MapEnd,
  type MapFill,
  type MapLayout,
  type MapNode,
  type MapRegion,
  type MapStyle,
  type MapTilePart,
} from "./mapLayout";
import { orderFacts, orderProblems, orderRefusal, slideToLevel, twoWayProblems, twoWayRefusal, isLevel, type OrderFacts } from "./mapOrder";
import { fromStorage } from "./mapStart";
import { REF_KIND } from "./postRefs";
import { sessionMapFor, tileLinksOf, type MapPieceLike, type SessionMapModel } from "./sessionMap";

/* ── the input ── */

/** A Result as the map file needs it (`ListResult`): its id, its title and the number of the step it came from. */
export interface MapFileResult { id: string; title: string; from: string | null }

/** Everything the file is made from and checked against. */
export interface MapFileBuild {
  /** The build's title, for the file's heading. */
  title?: string | null;
  /** The build's slug: what `build:` says. Its id when it has none. */
  slug?: string | null;
  id?: string | null;
  /** The maker's handle, without the @. */
  maker?: string | null;
  steps: readonly Step[];
  groups: readonly SessionGroup[];
  files?: readonly MapPieceLike[];
  making: unknown;
  results?: readonly MapFileResult[];
  /** The canvas's measure, when the editor has one. Absent: `MAP_FILE_MEASURE`, the canvas's own first estimates. */
  measure?: Measure | null;
}

/** What the reader changed, left out, repaired or ignored. Every one is listed in the check window. */
export interface MapFileChange { kind: "fixed" | "left-out" | "repaired" | "ignored"; text: string }

export type MapFileParse = { ok: true; layout: MapLayout; changes: MapFileChange[] } | { ok: false; reason: string };

/** Over this the file is refused before it is read. The drop hook checks `file.size` against the same number. */
export const MAP_FILE_MAX_BYTES = 200 * 1024;
/** The order fix moves a box at most this many times before the file is refused. */
export const MAP_FILE_MAX_MOVES = 50;
/** Over this many pairs, "What can run at the same time" lists only sessions that ran side by side. */
export const MAP_FILE_PAIRS_MAX = 40;
/** The format's version: `openbuilds_map: 1`. */
export const MAP_FILE_VERSION = 1;

/** Sizes before the canvas has measured anything: the canvas's own estimates (`MapCanvas`'s `ESTIMATE` and box head). */
export const MAP_FILE_MEASURE: Measure = {
  tile: () => ({ height: 120, minWidth: MAP_GRID.minBoxPx }),
  chrome: (node) => ({ head: node.kind === "box" ? 48 : 32, noteWidth: 200 }),
};

/** Every sentence the map file says. */
export const MAP_FILE_COPY = {
  // Refused.
  tooLarge: `This map file is over ${MAP_FILE_MAX_BYTES / 1024} KB. A map file is a few KB of text.`,
  notAMapFile: "This isn't a map file: it has no openbuilds_map line.",
  version: (given: string) => `This map file is version ${given}. This site reads version ${MAP_FILE_VERSION}.`,
  noBuild: "This map file doesn't say which build it is for.",
  otherBuild: "This map file is for another build.",
  noTiles: "This map file places no tiles.",
  orderLost: "The order couldn't be kept; try describing the rows again.",
  // Repaired.
  repaired: {
    fence: "The map was inside a fenced block; it was read from inside it.",
    quotes: "Curly quotes and non-breaking spaces were read as plain ones.",
    markers: "List lines starting with • or * were read as starting with -.",
    pipes: "| between settings was read as ·.",
    onlyItem: (row: number) => `Row ${row}'s only box had no columns; it takes all 12.`,
  },
  // Ignored.
  outside: "Ignored text outside the map.",
  lines: (count: number, first: string) => (count === 1 ? `Ignored "${first}". Lines come from the build.` : `Ignored ${count} lines between tiles. Lines come from the build.`),
  setting: (row: number, what: string) => `Row ${row}: "${what}" isn't a setting the map reads; ignored.`,
  header: (key: string, value: string) => `"${key}: ${value}" isn't a value the map reads; ignored.`,
  frame: (row: number, name: string) => `Row ${row}: no part or session is called "${name}"; its frame is left out.`,
  twoWayLine: (text: string) => `"${text}" isn't a two-way pair; ignored.`,
  boxLine: (row: number, text: string) => `Row ${row}: "${text}" isn't a title, explanation or note; ignored.`,
  emptyRow: (row: number) => `Row ${row} has nothing in it; left out.`,
  tileSetting: (row: number, tile: string) => `Row ${row}: tile ${tile} isn't in that box, so its setting is ignored.`,
  // Fixed.
  cols: (row: number, sum: number) => `Row ${row} added up to ${sum} columns; ${sum < 12 ? "widened" : "narrowed"} to 12.`,
  colsMissing: (row: number, count: number) => `Row ${row}: ${count === 1 ? "1 box had" : `${count} boxes had`} no columns; ${count === 1 ? "it shares" : "they share"} what was left.`,
  twice: (tile: string) => `Tile ${tile} was listed twice; its first place is kept.`,
  unknown: (tile: string) => `Tile ${tile} isn't in this build.`,
  emptyBox: (row: number) => `Row ${row}: a box with no tiles left was taken out.`,
  sorted: (label: string) => `${label} listed its tiles out of build order; they're in order now.`,
  split: (label: string, sessions: string[]) => `${label} held tiles from ${joinAnd(sessions)}; it's split into one box per session.`,
  label: (given: string, real: string) => `A box labelled ${given} holds tiles from ${real}; its label is ${real} now.`,
  moved: (label: string) => `${label} moved down to the first row where the order holds.`,
  frameWrong: (row: number, name: string) => `Row ${row}'s frame for ${name} holds tiles from elsewhere; it's left out.`,
  frameOutside: (row: number, name: string) => `Row ${row}'s frame for ${name} sat outside its part's frame; it's left out.`,
  twoWayRemoved: (pair: string, why: string) => `Two-way ${pair} removed. ${why}`,
  twoWaySlid: (pair: string) => `Two-way ${pair}: its ends slid level.`,
  twoWayTwice: (pair: string) => `Two-way ${pair} was listed twice; kept once.`,
  twoWayEnd: (pair: string) => `Two-way ${pair} removed: one end isn't on the map.`,
  cut: (what: "title" | "explanation" | "note", limit: number) => `A ${what} over ${limit} characters was cut to ${limit}.`,
  widened: (width: number) => `The canvas widened to ${width} px so every box fits.`,
  width: (width: number) => `The width was brought to ${width} px, inside what the canvas allows.`,
  // Left out.
  changedSince: (now: number, then: number) => `The build has changed since this file was made: ${now} tiles now, ${then} in the file.`,
  unplaced: (count: number) => (count === 1 ? "1 tile isn't on the map. It's in the list on the left, unplaced." : `${count} tiles aren't on the map. They're in the list on the left, unplaced.`),
  // The comment `writeMapFile` puts at the top of a map it had to simplify.
  simplified: "This map has nesting the file can't hold; it's shown simplified.",
  // The check's ticks.
  placed: (placed: number, of: number) => `${placed} of ${of} tiles placed`,
  orderHolds: "Order holds in every row",
  twoWay: (pairs: string[]) => (pairs.length === 0 ? "No two-way arrows" : `${pairs.length === 1 ? "1 two-way arrow" : `${pairs.length} two-way arrows`}: ${pairs.join(", ")}`),
  frames: (names: string[]) => `Frames for ${joinAnd(names)}`,
  // Names.
  result: "Result",
  session: (number: number) => `Session ${number}`,
  box: (label: string | null) => (label ? `Box ${label}` : "A box"),
};

/** "A and B", "A, B and C". */
function joinAnd(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/* ── what the file knows about the build ── */

interface Context {
  build: MapFileBuild;
  model: SessionMapModel;
  facts: OrderFacts;
  /** Tile id to its number in the file ("3"; a Result "9"). */
  numberOf: Map<string, string>;
  /** Number to tile id. */
  idOf: Map<string, string>;
  /** Tile id to its session key: a step's group, a Result its step's. Null outside any session. */
  sessionOf: (tile: string) => string | null;
  /** Session key to its number, and back. */
  sessionNumber: Map<string, number>;
  sessionByNumber: Map<number, string>;
  /** Session key to its part key, when the build has parts. */
  partOf: (session: string) => string | undefined;
  kindOf: (tile: string) => string;
  titleOf: (tile: string) => string;
  buildOrder: (tile: string) => number;
  /** What `build:` says: the slug, else the id. */
  identity: string;
}

const contextCache = new WeakMap<MapFileBuild, Context>();

function contextOf(build: MapFileBuild): Context {
  const cached = contextCache.get(build);
  if (cached) return cached;
  const files = build.files ?? [];
  const results = build.results ?? [];
  const model = sessionMapFor({ groups: build.groups, steps: build.steps, files, making: build.making });
  const facts = orderFacts(build.steps, build.groups, files, results);
  const numberOf = new Map<string, string>();
  const idOf = new Map<string, string>();
  let highest = 0;
  for (const step of build.steps) {
    if (!step.number) continue;
    numberOf.set(step.id, step.number);
    idOf.set(step.number, step.id);
    if (/^\d+$/.test(step.number)) highest = Math.max(highest, Number(step.number));
  }
  // A Result has no number of its own (its tile shows a tick): the file numbers it on after the last step.
  results.forEach((result, at) => {
    const number = String(highest + at + 1);
    numberOf.set(result.id, number);
    idOf.set(number, result.id);
  });
  const session = new Map<string, string>();
  const sessionNumber = new Map<string, number>();
  const sessionByNumber = new Map<number, string>();
  for (const group of build.groups) {
    if (group.implicit) continue;
    sessionNumber.set(groupKey(group), group.number);
    sessionByNumber.set(group.number, groupKey(group));
  }
  for (const step of build.steps) {
    const group = groupOfStep(build.groups as SessionGroup[], step);
    if (group && !group.implicit) session.set(step.id, groupKey(group));
  }
  for (const result of results) {
    const from = build.steps.find((step) => step.number === result.from);
    const key = from ? session.get(from.id) : undefined;
    if (key) session.set(result.id, key);
  }
  const partOfKey = new Map<string, string>();
  for (const part of model.parts) for (const key of part.sessions) partOfKey.set(key, part.key);
  const stepById = new Map(build.steps.map((step) => [step.id, step]));
  const resultById = new Map(results.map((result) => [result.id, result]));
  const made: Context = {
    build,
    model,
    facts,
    numberOf,
    idOf,
    sessionOf: (tile) => session.get(tile) ?? null,
    sessionNumber,
    sessionByNumber,
    partOf: (key) => partOfKey.get(key),
    kindOf: (tile) => {
      const step = stepById.get(tile);
      return step ? (REF_KIND[step.kind] ?? "Step") : MAP_FILE_COPY.result;
    },
    titleOf: (tile) => {
      const step = stepById.get(tile);
      return clean(step ? stepTitle(step) : (resultById.get(tile)?.title ?? ""));
    },
    buildOrder: (tile) => facts.buildOrder.get(tile) ?? Number.MAX_SAFE_INTEGER,
    identity: (build.slug || build.id || "").trim(),
  };
  contextCache.set(build, made);
  return made;
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

/** One line of plain text: no line breaks, no email, no uuid, and no `|` that would break a table. */
function clean(text: string): string {
  return text.replace(EMAIL, "an email").replace(UUID, "an id").replace(/\s+/g, " ").trim();
}
const cell = (text: string) => clean(text).replace(/\|/g, "\\|");

/** "S2" for a session key, or null. */
const sessionLabel = (context: Context, key: string | null): string | null => {
  const number = key ? context.sessionNumber.get(key) : undefined;
  return number === undefined ? null : `S${number}`;
};

/** The sessions a box's tiles are in, in the order they first come. */
function sessionsOfTiles(context: Context, tiles: readonly string[]): string[] {
  return [...new Set(tiles.map(context.sessionOf).filter((key): key is string => Boolean(key)))];
}

/** A part's name as `Frame:` writes it: its label ("Part A"). */
const partLabel = (context: Context, key: string): string | null => context.model.parts.find((part) => part.key === key)?.label ?? null;

/* ── the file as rows ── */

/** One `- Box` or `- Text`, with tiles by id. */
interface FileBox {
  kind: "box" | "text";
  /** The `S` label written, as a number; null when none. */
  label: number | null;
  cols: number | null;
  tiles: string[];
  layout: MapBox["layout"];
  gridColumns?: 2 | 3;
  notesSide?: "left" | "right";
  indent: MapBox["indent"];
  show: MapBox["show"];
  notes: MapBox["notes"];
  title?: string;
  explanation?: string;
  style?: MapStyle;
  collapsed?: boolean;
}

interface FileColumn { kind: "column"; cols: number | null; children: FileBox[] }

type FileItem = FileBox | FileColumn;

interface FileRow { frames: MapRegion["of"][]; items: FileItem[] }

interface FileHeader { width: number; background: string; numbers: MapLayout["numbers"]; dotGrid: boolean; tiles: number | null }

/**
 * The frames a row keeps: a session frame round tiles of other sessions, or a part frame round other parts' sessions, is
 * left out; so is a session frame outside its part's frame (another part's, or none while its part is framed elsewhere).
 * The reader and the writer both ask this, so a file written is a file read the same way.
 */
function framesKept(context: Context, frames: readonly MapRegion["of"][], tiles: readonly string[], framedParts: ReadonlySet<string>): { part?: { part: string }; session?: { session: string }; dropped: { why: "wrong" | "outside"; of: MapRegion["of"] }[] } {
  const inRow = sessionsOfTiles(context, tiles);
  const dropped: { why: "wrong" | "outside"; of: MapRegion["of"] }[] = [];
  let part = frames.find((frame): frame is { part: string } => "part" in frame);
  let session = frames.find((frame): frame is { session: string } => "session" in frame);
  if (part && inRow.some((key) => context.partOf(key) !== part?.part)) {
    dropped.push({ why: "wrong", of: part });
    part = undefined;
  }
  if (session && inRow.some((key) => key !== session?.session)) {
    dropped.push({ why: "wrong", of: session });
    session = undefined;
  } else if (session) {
    const its = context.partOf(session.session);
    if ((part && its !== part.part) || (!part && its && framedParts.has(its))) {
      dropped.push({ why: "outside", of: session });
      session = undefined;
    }
  }
  return { ...(part ? { part } : {}), ...(session ? { session } : {}), dropped };
}

/* ── writing ── */

/** Proportions as whole columns of 12, each at least 1: largest remainders, so they add up to 12 whenever they can. */
export function colsOf(sizes: readonly number[]): number[] {
  const total = sizes.reduce((sum, size) => sum + size, 0) || 1;
  const exact = sizes.map((size) => (size / total) * MAP_GRID.columns);
  const cols = exact.map((value) => Math.max(1, Math.floor(value)));
  let left = MAP_GRID.columns - cols.reduce((sum, value) => sum + value, 0);
  const order = exact.map((value, at) => ({ at, rest: value - Math.floor(value) })).sort((a, b) => b.rest - a.rest || a.at - b.at);
  for (let at = 0; left > 0 && order.length; at = (at + 1) % order.length) {
    cols[order[at].at] += 1;
    left -= 1;
  }
  return cols;
}

/** A tile the build no longer has can't be written by number: it is left out of the file. */
const writable = (context: Context, box: MapBox): string[] => box.tiles.filter((tile) => context.numberOf.has(tile));

function fileBoxOf(context: Context, box: MapBox, cols: number | null): FileBox {
  const tiles = writable(context, box);
  const label = sessionsOfTiles(context, tiles).map((key) => context.sessionNumber.get(key)).find((number): number is number => number !== undefined) ?? null;
  const keep = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([tile]) => tiles.includes(tile)));
  const out: FileBox = {
    kind: tiles.length ? "box" : "text",
    label: tiles.length ? label : null,
    cols,
    tiles,
    layout: box.layout,
    indent: keep(box.indent),
    show: keep(box.show),
    notes: keep(box.notes),
  };
  if (box.gridColumns) out.gridColumns = box.gridColumns;
  if (box.notesSide) out.notesSide = box.notesSide;
  if (box.title !== undefined) out.title = box.title;
  if (box.explanation !== undefined) out.explanation = box.explanation;
  if (box.style) out.style = box.style;
  if (box.collapsed) out.collapsed = true;
  return out;
}

const loneBoxRegion = (node: MapNode): node is MapRegion & { child: MapBox } =>
  node.kind === "region" && "session" in node.of && node.child.kind === "box" && !node.title && !node.explanation && !node.style && !node.collapsed;
const dressed = (region: MapRegion) => Boolean(region.title || region.explanation || region.style || region.collapsed);

/** The layout as rows the file can hold, and whether anything had to be simplified to get there. */
function rowsOfLayout(context: Context, layout: MapLayout): { rows: FileRow[]; simplified: boolean } {
  let simplified = false;
  const loose = (node: MapNode): MapBox[] => {
    // A node the file can't hold where it stands: its boxes, in tree order.
    simplified = true;
    return boxes({ root: node });
  };
  /** A box, or a lone box's session region (it draws no frame), as one box; null for anything else. */
  const asBox = (node: MapNode): MapBox | null => (node.kind === "box" ? node : loneBoxRegion(node) ? node.child : null);
  const columnOf = (node: MapNode, cols: number | null): FileItem[] => {
    if (node.kind === "split" && node.dir === "down") {
      if (node.sizes.some((size) => size > 0)) simplified = true;
      const children = node.children.flatMap((kid) => {
        const one = asBox(kid);
        return one ? [fileBoxOf(context, one, null)] : loose(kid).map((each) => fileBoxOf(context, each, null));
      });
      return [{ kind: "column", cols, children }];
    }
    const one = asBox(node);
    if (one) return [fileBoxOf(context, one, cols)];
    // A frame round part of a row, or deeper nesting: its boxes, stacked in one column (one box stands alone).
    const list = loose(node);
    if (list.length === 1) return [fileBoxOf(context, list[0], cols)];
    return [{ kind: "column", cols, children: list.map((each) => fileBoxOf(context, each, null)) }];
  };
  /** One row: a session frame peeled off (a part's is given), then its items across, or one item. */
  const rowOf = (rowNode: MapNode, part: MapRegion["of"] | null): FileRow => {
    const frames: MapRegion["of"][] = part ? [part] : [];
    let node = rowNode;
    if (node.kind === "region" && "session" in node.of && !loneBoxRegion(node)) {
      if (dressed(node)) simplified = true;
      frames.push(node.of);
      node = node.child;
    } else if (loneBoxRegion(node) && !part) {
      // A lone box's session region at the top of a row: written, so it reads back the same.
      frames.push(node.of);
      node = node.child;
    }
    while (node.kind === "region" && !loneBoxRegion(node)) {
      simplified = true;
      node = node.child;
    }
    if (node.kind === "split" && node.dir === "across") {
      const cols = colsOf(node.sizes);
      return { frames, items: node.children.flatMap((kid, at) => columnOf(kid, cols[at])) };
    }
    return { frames, items: columnOf(node, 12) };
  };
  const top = layout.root.kind === "split" && layout.root.dir === "down" ? layout.root.children : [layout.root];
  if (layout.root.kind === "split" && layout.root.dir === "down" && layout.root.sizes.some((size) => size > 0)) simplified = true;
  const rows: FileRow[] = [];
  let lastPart: string | null = null;
  for (const rowNode of top) {
    if (rowNode.kind === "region" && "part" in rowNode.of) {
      if (dressed(rowNode)) simplified = true;
      // Two frames of one part next to each other would read back as one.
      if (lastPart === rowNode.of.part) simplified = true;
      lastPart = rowNode.of.part;
      const inner = rowNode.child;
      if (inner.kind === "split" && inner.dir === "down") {
        if (inner.sizes.some((size) => size > 0)) simplified = true;
        inner.children.forEach((kid) => rows.push(rowOf(kid, rowNode.of)));
      } else rows.push(rowOf(inner, rowNode.of));
      continue;
    }
    lastPart = null;
    rows.push(rowOf(rowNode, null));
  }
  // Frames the reader would leave out are not written.
  const framedParts = new Set(rows.flatMap((row) => row.frames.flatMap((frame) => ("part" in frame ? [frame.part] : []))));
  for (const row of rows) {
    const tiles = row.items.flatMap((item) => (item.kind === "column" ? item.children.flatMap((child) => child.tiles) : item.tiles));
    const kept = framesKept(context, row.frames, tiles, framedParts);
    if (kept.dropped.length) simplified = true;
    row.frames = [...(kept.part ? [kept.part] : []), ...(kept.session ? [kept.session] : [])];
  }
  return { rows, simplified };
}

const LAYOUT_WORD: Record<MapBox["layout"], string> = { stack: "Stack", across: "Across", grid: "Grid" };

function settingsOf(context: Context, box: FileBox): string[] {
  const out: string[] = [];
  const num = (tile: string) => context.numberOf.get(tile) as string;
  if (box.kind === "box") {
    out.push(`tiles ${box.tiles.map(num).join(" ")}`);
    if (box.layout === "grid") out.push(`Grid ${box.gridColumns ?? 2}`);
    else if (box.layout !== "stack") out.push(LAYOUT_WORD[box.layout]);
    if (box.notesSide) out.push(`notes ${box.notesSide}`);
    for (const tile of box.tiles) {
      const level = box.indent[tile];
      if (level) out.push(level === 1 ? `indent ${num(tile)}` : `indent ${num(tile)}:${level}`);
    }
    for (const tile of box.tiles) {
      const parts = box.show[tile];
      if (parts?.length) out.push(`show ${num(tile)}: ${parts.join(" ")}`);
    }
  }
  if (box.style?.fill) out.push(`fill ${box.style.fill}`);
  if (box.style?.border) out.push(`border ${box.style.border}`);
  if (box.style?.corners) out.push(`corners ${box.style.corners}`);
  if (box.collapsed) out.push("collapsed");
  return out;
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

function boxLines(context: Context, box: FileBox, indent: string, cols: boolean): string[] {
  const head = box.kind === "text" ? "Text" : box.label === null ? "Box" : `Box S${box.label}`;
  const lines = [`${indent}- ${[head, ...(cols && box.cols !== null ? [`cols ${box.cols}`] : []), ...settingsOf(context, box)].join(" · ")}`];
  const inner = `${indent}  `;
  if (box.kind === "text") {
    if (box.explanation) lines.push(`${inner}${oneLine(box.explanation)}`);
    if (box.title) lines.push(`${inner}Title: ${oneLine(box.title)}`);
    return lines;
  }
  if (box.title !== undefined) lines.push(`${inner}Title: ${oneLine(box.title)}`);
  if (box.explanation !== undefined) lines.push(`${inner}Explanation: ${oneLine(box.explanation)}`);
  for (const tile of box.tiles) if (box.notes[tile] !== undefined) lines.push(`${inner}Note ${context.numberOf.get(tile)}: ${oneLine(box.notes[tile])}`);
  return lines;
}

function frameName(context: Context, of: MapRegion["of"]): string {
  if ("part" in of) return partLabel(context, of.part) ?? of.part;
  return sessionLabel(context, of.session) ?? of.session;
}

function headerLines(context: Context, header: FileHeader): string[] {
  const lines = [`openbuilds_map: ${MAP_FILE_VERSION}`, `build: ${context.identity}`, `width: ${presetOf(header.width) ?? header.width}`, `background: ${header.background}`, `numbers: ${header.numbers}`];
  if (header.tiles !== null) lines.push(`tiles: ${header.tiles}`);
  if (header.dotGrid) lines.push("dot_grid: on");
  return lines;
}

function printRows(context: Context, rows: readonly FileRow[]): string[] {
  const out: string[] = [];
  for (const row of rows) {
    out.push("", "## Row");
    for (const frame of row.frames) out.push(`Frame: ${frameName(context, frame)}`);
    for (const item of row.items) {
      if (item.kind === "column") {
        out.push(`- Column · cols ${item.cols ?? 12}`);
        for (const child of item.children) out.push(...boxLines(context, child, "  ", true));
      } else out.push(...boxLines(context, item, "", true));
    }
  }
  return out;
}

/** A two-way end as the file writes it: a tile's number, or `S2` for a session's first box; null when the file can't name it. */
function endWord(context: Context, layout: MapLayout, end: MapEnd): string | null {
  if ("tile" in end) return context.numberOf.get(end.tile) ?? null;
  const box = nodeById(layout, end.box);
  if (box?.kind !== "box") return null;
  const keys = sessionsOfTiles(context, box.tiles);
  if (keys.length !== 1 || firstBoxOf(context, layout, keys[0])?.id !== box.id) return null;
  return sessionLabel(context, keys[0]);
}

/** A session's first box: the first in tree order whose tiles are all in it. */
function firstBoxOf(context: Context, layout: MapLayout, session: string): MapBox | null {
  return boxes(layout).find((box) => box.tiles.length > 0 && box.tiles.every((tile) => context.sessionOf(tile) === session)) ?? null;
}

/**
 * The stored layout as a map file. A tree the file can't hold (a frame round part of a row, a row nested deeper than a column,
 * space added below a box) is written as close as the format allows, with a comment line at the top that says so.
 */
export function writeMapFile(layout: MapLayout, build: MapFileBuild): string {
  const context = contextOf(build);
  const { rows, simplified: nested } = rowsOfLayout(context, layout);
  let simplified = nested;
  const pairs: string[] = [];
  for (const { a, b } of layout.twoWay) {
    const one = endWord(context, layout, a);
    const other = endWord(context, layout, b);
    if (one && other) pairs.push(`- ${one} <-> ${other}`);
    else simplified = true;
  }
  const lines = [
    ...(simplified ? [`<!-- ${MAP_FILE_COPY.simplified} -->`, ""] : []),
    ...headerLines(context, { width: layout.width, background: layout.background, numbers: layout.numbers, dotGrid: layout.dotGrid, tiles: context.idOf.size }),
    ...printRows(context, rows),
    ...(pairs.length ? ["", "## Two-way", ...pairs] : []),
  ];
  return `${lines.join("\n")}\n`;
}

/* ── Copy for chat ── */

const plural = (count: number, one: string, many: string = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** "How the support inbox triage is built.": the title with its first letter lowered when the next one is lower case too. */
function howBuilt(title: string | null | undefined): string {
  const name = clean(title ?? "");
  if (!name) return "How this build is built.";
  const lowered = /^[A-Z][a-z]/.test(name) ? `${name[0].toLowerCase()}${name.slice(1)}` : name;
  return `How the ${lowered} is built.`;
}

/** A tile's Uses cell: the numbers of the tiles it uses, "made by n" for a File, Code or Result, "tests n" for a check. */
function usesOf(context: Context, tile: string): string {
  const step = context.build.steps.find((each) => each.id === tile);
  const result = context.build.results?.find((each) => each.id === tile);
  if (result) return result.from && context.idOf.has(result.from) ? `made by ${result.from}` : "";
  if (!step) return "";
  const made = step.kind === "file" || step.kind === "code";
  const words: string[] = [];
  for (const link of tileLinksOf(context.build.steps, context.build.files ?? [])) {
    if (link.to !== tile) continue;
    const number = context.numberOf.get(link.from);
    if (!number) continue;
    const word = link.verb === "tests" ? `tests ${number}` : made && link.verb === "uses" ? `made by ${number}` : number;
    if (!words.includes(word)) words.push(word);
  }
  return words.join(", ");
}

function tileTable(context: Context, tiles: readonly string[]): string[] {
  return [
    "| Tile | Kind | Title | Uses |",
    "|---|---|---|---|",
    ...tiles.map((tile) => `| ${context.numberOf.get(tile)} | ${cell(context.kindOf(tile))} | ${cell(context.titleOf(tile))} | ${cell(usesOf(context, tile))} |`.replace(/ {2}\|$/, " |")),
  ];
}

/** A session's title as the composer shows it: its own, else "Session 2". */
function sessionTitleOf(context: Context, key: string): string {
  const session = context.model.sessions.find((each) => each.key === key);
  const meta = sessionsMetaOf(context.build.making)[key];
  return clean(session?.title ?? (meta?.title || MAP_FILE_COPY.session(session?.number ?? context.sessionNumber.get(key) ?? 0)));
}

/** Pairs of sessions the build's stages say ran side by side, as the editor's suggestion reads them. */
function sideBySide(context: Context): [string, string][] {
  const out: [string, string][] = [];
  for (const part of context.model.parts) {
    const keys = part.sessions.filter((key) => context.model.stages.stageOf[key] !== undefined);
    keys.forEach((one, at) => keys.slice(at + 1).forEach((other) => context.model.stages.stageOf[one] === context.model.stages.stageOf[other] && out.push([one, other])));
  }
  return out;
}

/** "What can run at the same time": every pair `canBeSimultaneous` allows, tiles and sessions. */
function simultaneous(context: Context): { tiles: [string, string][]; sessions: [string, string][]; limited: boolean } {
  const tiles = [...context.idOf.values()].sort((a, b) => context.buildOrder(a) - context.buildOrder(b));
  const pairs: [string, string][] = [];
  tiles.forEach((one, at) =>
    tiles.slice(at + 1).forEach((other) => {
      const same = context.sessionOf(one) !== null && context.sessionOf(one) === context.sessionOf(other);
      if (!same && context.facts.canBeSimultaneous(one, other)) pairs.push([one, other]);
    }),
  );
  const keys = [...context.sessionNumber.keys()];
  const sessions: [string, string][] = [];
  keys.forEach((one, at) =>
    keys.slice(at + 1).forEach((other) => {
      const mine = tiles.filter((tile) => context.sessionOf(tile) === one);
      const theirs = tiles.filter((tile) => context.sessionOf(tile) === other);
      if (mine.length && theirs.length && mine.every((a) => theirs.every((b) => context.facts.canBeSimultaneous(a, b)))) sessions.push([one, other]);
    }),
  );
  if (pairs.length <= MAP_FILE_PAIRS_MAX) return { tiles: pairs, sessions, limited: false };
  const beside = sideBySide(context).map(([a, b]) => [a, b].sort().join("|"));
  const kept = pairs.filter(([a, b]) => {
    const sa = context.sessionOf(a);
    const sb = context.sessionOf(b);
    return Boolean(sa && sb) && beside.includes([sa, sb].sort().join("|"));
  });
  return { tiles: kept, sessions, limited: true };
}

/** The guide's example: this build's own sessions in their plain arrangement, so it is always a valid map. */
function exampleFile(context: Context): string[] {
  const { model } = context;
  const lines = [`openbuilds_map: ${MAP_FILE_VERSION}`, `build: ${context.identity}`, "width: standard", "background: grey", "numbers: build", "", "## Row", "- Text · cols 12", `  ${howBuilt(context.build.title)}`];
  const tilesOf = (key: string) => [...context.idOf.values()].filter((tile) => context.sessionOf(tile) === key).sort((a, b) => context.buildOrder(a) - context.buildOrder(b));
  const numbers = (tiles: readonly string[]) => tiles.map((tile) => context.numberOf.get(tile)).join(" ");
  const shareOf = (count: number) => colsOf(Array.from({ length: count }, () => 1));
  for (const part of model.parts) {
    const runs: string[][] = [];
    for (const key of part.sessions.filter((each) => tilesOf(each).length > 0 && context.sessionNumber.has(each))) {
      const last = runs[runs.length - 1];
      if (last && model.stages.stageOf[last[0]] === model.stages.stageOf[key]) last.push(key);
      else runs.push([key]);
    }
    for (const run of runs) {
      const cols = shareOf(run.length);
      lines.push("", "## Row");
      run.forEach((key, at) => {
        const tiles = tilesOf(key);
        const settings = [`Box S${context.sessionNumber.get(key)}`, `cols ${cols[at]}`, `tiles ${numbers(tiles)}`];
        if (run.length === 2) settings.push("Stack", at === 0 ? "notes left" : "notes right");
        else if (run.length === 1) settings.push(tiles.length <= 3 ? "Across" : "Stack");
        else settings.push("Stack");
        lines.push(`- ${settings.join(" · ")}`);
      });
    }
  }
  // Tiles in no session (an old build's first prompts, a Result whose step has none) go in a last row.
  const loose = [...context.idOf.values()].filter((tile) => context.sessionOf(tile) === null).sort((a, b) => context.buildOrder(a) - context.buildOrder(b));
  if (loose.length) lines.push("", "## Row", `- Box · cols 12 · tiles ${numbers(loose)}`);
  return lines;
}

/**
 * The build as one Markdown file a chat can read and answer with a map file: the build, what can run at the same time, how to
 * write the map file with an example, the current map when one is stored, and an empty request. Titles, kinds, numbers and
 * links only.
 */
export function forChat(build: MapFileBuild): string {
  const context = contextOf(build);
  const { model } = context;
  const title = clean(build.title ?? "") || "This build";
  const tiles = [...context.idOf.values()].sort((a, b) => context.buildOrder(a) - context.buildOrder(b));
  const sessionKeys = [...context.sessionNumber.keys()];
  const partsShown = model.hasParts ? model.parts : [];
  const out: string[] = [
    `# ${title}: build for a map`,
    "",
    'This file was copied from OpenBuilds with "Copy for chat". It holds the build and the rules for writing a map file. Read all of it, then read the request at the end, then reply with one map file and nothing else.',
    "",
    "## The build",
    "",
    `- Build: ${context.identity}`,
    ...(build.maker ? [`- Made by: @${clean(build.maker).replace(/^@/, "")}`] : []),
    `- ${plural(tiles.length, "tile")} in ${plural(sessionKeys.length, "session")}${partsShown.length ? ` and ${plural(partsShown.length, "part")}` : ""}`,
  ];
  const sessionBlock = (key: string, level: string) => {
    const session = model.sessions.find((each) => each.key === key);
    const head = [`S${context.sessionNumber.get(key)}`, sessionTitleOf(context, key), ...(session?.app ? [clean(session.app)] : [])].join(" · ");
    const own = tiles.filter((tile) => context.sessionOf(tile) === key);
    if (!own.length) return;
    out.push("", `${level} ${head}`, "", ...tileTable(context, own));
  };
  const loose = tiles.filter((tile) => context.sessionOf(tile) === null);
  if (loose.length) out.push("", "### Not in a session", "", ...tileTable(context, loose));
  if (partsShown.length) {
    for (const part of partsShown) {
      out.push("", `### ${clean(part.label)}`);
      part.sessions.filter((key) => context.sessionNumber.has(key)).forEach((key) => sessionBlock(key, "####"));
    }
  } else sessionKeys.forEach((key) => sessionBlock(key, "###"));

  const pairs = simultaneous(context);
  const words = [...pairs.tiles.map(([a, b]) => `${context.numberOf.get(a)} and ${context.numberOf.get(b)}`), ...pairs.sessions.map(([a, b]) => `${sessionLabel(context, a)} and ${sessionLabel(context, b)}`)];
  out.push("", "### What can happen at the same time", "");
  if (pairs.limited) out.push("This build is large, so only tiles from sessions that ran side by side are listed, with every pair of sessions.", "");
  out.push(words.length ? `These pairs have no link between them, so a two-way arrow is allowed: ${words.join(", ")}.` : "No two tiles here can happen at the same time, so the map has no two-way arrows.");

  const frames = partsShown.length ? `\`Frame: ${clean(partsShown[0].label)}\`` : "`Frame: S1`";
  out.push(
    "",
    "## How to write the map file",
    "",
    "The map is one filled rectangle on a 12-column grid. You describe it top to bottom as rows. The canvas works out exact sizes, bands and lines.",
    "",
    `1. Start with the header block exactly as shown in the example, keeping \`build: ${context.identity}\`.`,
    "2. Each `## Row` is a full-width strip. Rows are read top to bottom.",
    "3. Inside a row, each `- Box` takes a number of columns. The columns in a row add up to 12.",
    "4. To stack boxes inside one column, write `- Column · cols N` and indent the boxes under it.",
    "5. A box holds tiles from one session only. List them by number: `tiles 1 2 3`.",
    "6. Every tile goes in exactly one box. A tile you leave out stays unplaced.",
    "7. A tile can never sit above a tile that comes before it in the build. A tile it uses must be in the same row or a row above.",
    "8. Optional box settings: `Stack`, `Across`, `Grid 2` or `Grid 3`; `notes left` or `notes right`; `indent N` (`indent N:2` for two levels, up to 3); `show N: text settings` to show more of tile N; `fill`, `border` and `corners` from the palette below; `collapsed`.",
    "9. Optional lines under a box: `Title:`, `Explanation:`, `Note N:` (a note beside tile N).",
    `10. ${frames} on the line under a \`## Row\` heading draws a frame around that row; rows next to each other with the same frame share one. \`Frame: S2\` frames it as one session.`,
    "11. `## Two-way` lists pairs as `1 <-> 4`, or `S1 <-> S2` for two sessions. Use only pairs from \"What can happen at the same time\".",
    "12. Do not write lines between tiles. They come from the build.",
    "13. A row can be text only: `- Text · cols 12` with the text on the next line.",
    "",
    `Palette for \`fill\`: ${MAP_FILLS.join(", ")}. For \`border\`: line, dashed, none. For \`corners\`: 4, 8, 12, 16.`,
    "Settings for the header: `width` narrow, standard or wide; `background` grey, dusk, slate or paper; `numbers` build, session or part.",
    "",
    "### Example",
    "",
    "```",
    ...exampleFile(context),
    "```",
  );

  const stored = mapLayoutOf(build.making);
  if (stored) {
    out.push("", "## The current map", "", "Change this map, or start again, as the request says.", "", "```", ...writeMapFile(fromStorage(stored, build.steps as Step[], build.groups as SessionGroup[]), build).trimEnd().split("\n"), "```");
  }
  out.push("", "## My request", "", "(Write in plain language how you want the map to look, then send this file to the chat.)", "");
  return out.join("\n");
}

/** `<slug>.for-chat.md`. */
export const forChatFileName = (build: Pick<MapFileBuild, "slug" | "id">): string => `${(build.slug || build.id || "build").trim()}.for-chat.md`;

/* ── reading ── */

const KNOWN_HEADER = ["openbuilds_map", "build", "width", "background", "numbers", "tiles", "dot_grid"] as const;
type HeaderKey = (typeof KNOWN_HEADER)[number];

const HEADER_LINE = /^([A-Za-z_]+)\s*:\s*(.*)$/;
const FENCE = /^\s*(```|~~~)/;
const LINK = /(?:^|[\s-])S?\d+(?:\.\d+)?\s*(?:-->|->|→|=>)\s*S?\d+/i;
const TWO_WAY = /^-?\s*(S?\d+)\s*(?:<->|↔|<-->)\s*(S?\d+)\s*$/i;

/** True when pasted text is a map file: it starts with a header line, and the header has `openbuilds_map`. */
export function looksLikeMapFile(text: string): boolean {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let at = lines.findIndex((line) => line.trim() !== "");
  if (at >= 0 && FENCE.test(lines[at])) at += 1;
  if (at < 0 || at >= lines.length || !HEADER_LINE.test(lines[at].trim())) return false;
  for (; at < lines.length && !lines[at].startsWith("##"); at += 1) if (/^\s*openbuilds_map\s*:/i.test(lines[at])) return true;
  return false;
}

/** The repairs that come before reading lines: line ends, the fence, quotes and spaces, list markers. */
function repairedLines(text: string, changes: MapFileChange[]): { lines: string[]; outside: boolean } {
  let lines = text.replace(/\r\n?/g, "\n").split("\n");
  let outside = false;
  // A fence round the whole file (with commentary before or after it): read from inside it.
  const headerAt = (list: readonly string[]) => list.findIndex((line) => /^\s*openbuilds_map\s*:/i.test(line));
  let fenced = false;
  const plain: string[] = [];
  const blocks: string[][] = [];
  for (const line of lines) {
    if (FENCE.test(line)) {
      fenced = !fenced;
      if (fenced) blocks.push([]);
      continue;
    }
    if (fenced) blocks[blocks.length - 1].push(line);
    else plain.push(line);
  }
  if (headerAt(plain) < 0) {
    const block = blocks.find((each) => headerAt(each) >= 0);
    if (block) {
      changes.push({ kind: "repaired", text: MAP_FILE_COPY.repaired.fence });
      outside = plain.some((line) => line.trim() !== "") || blocks.some((each) => each !== block && each.some((line) => line.trim() !== ""));
      lines = block;
    }
  }
  const quoted = lines.map((line) => line.replace(/[\u2018\u2019\u201A\u2032]/g, "'").replace(/[\u201C\u201D\u201E\u2033]/g, '"').replace(/[\u00A0\u2007\u202F]/g, " "));
  if (quoted.some((line, at) => line !== lines[at])) changes.push({ kind: "repaired", text: MAP_FILE_COPY.repaired.quotes });
  const marked = quoted.map((line) => line.replace(/^(\s*)[•*]\s+/, "$1- "));
  if (marked.some((line, at) => line !== quoted[at])) changes.push({ kind: "repaired", text: MAP_FILE_COPY.repaired.markers });
  return { lines: marked.map((line) => line.replace(/\t/g, "  ")), outside };
}

const indentOf = (line: string) => line.length - line.trimStart().length;

interface ReadState {
  context: Context;
  changes: MapFileChange[];
  /** Ignored text outside the map, listed once. */
  outside: boolean;
  /** Lines between tiles, listed once. */
  links: string[];
  pipes: boolean;
}

/** One `- Box` / `- Text` / `- Column` line into an item, or null when it is none of them. */
function itemOf(state: ReadState, row: number, content: string): FileItem | null {
  let parts = content.split(/\s*·\s*/);
  if (content.includes("|")) {
    parts = parts.flatMap((part) => part.split(/\s*\|\s*/));
    state.pipes = true;
  }
  parts = parts.map((part) => part.trim()).filter(Boolean);
  const head = parts.shift() ?? "";
  const box = /^box(?:\s+s(\d+))?$/i.exec(head);
  const kind = box ? "box" : /^text$/i.test(head) ? "text" : /^column$/i.test(head) ? "column" : null;
  if (!kind) return null;
  let cols: number | null = null;
  if (kind === "column") {
    for (const part of parts) {
      const match = /^cols?\s+(\d+)$/i.exec(part);
      if (match) cols = Number(match[1]);
      else state.changes.push({ kind: "ignored", text: MAP_FILE_COPY.setting(row, part) });
    }
    return { kind: "column", cols, children: [] };
  }
  const out: FileBox = { kind, label: box?.[1] ? Number(box[1]) : null, cols: null, tiles: [], layout: "stack", indent: {}, show: {}, notes: {} };
  const later: (() => void)[] = [];
  const style: MapStyle = {};
  const { idOf } = state.context;
  for (const part of parts) {
    const lower = part.toLowerCase();
    let match: RegExpExecArray | null;
    if ((match = /^cols?\s+(\d+)$/.exec(lower))) cols = Number(match[1]);
    else if (kind === "box" && (match = /^tiles?\s+(.+)$/.exec(lower))) {
      for (const number of match[1].split(/[\s,]+/).filter(Boolean)) {
        const id = idOf.get(number);
        if (!id) state.changes.push({ kind: "fixed", text: MAP_FILE_COPY.unknown(number) });
        else out.tiles.push(id);
      }
    } else if (lower === "stack" || lower === "across") out.layout = lower;
    else if ((match = /^grid(?:\s+([23]))?$/.exec(lower))) {
      out.layout = "grid";
      out.gridColumns = match[1] === "3" ? 3 : 2;
    } else if (lower === "notes left" || lower === "notes right") out.notesSide = lower === "notes left" ? "left" : "right";
    else if (kind === "box" && (match = /^indent\s+(\d+)(?::([123]))?$/.exec(lower))) {
      const [number, level] = [match[1], (Number(match[2] ?? 1) as 1 | 2 | 3)];
      later.push(() => {
        const id = idOf.get(number);
        if (id && out.tiles.includes(id)) out.indent[id] = level;
        else state.changes.push({ kind: "ignored", text: MAP_FILE_COPY.tileSetting(row, number) });
      });
    } else if (kind === "box" && (match = /^show\s+(\d+)\s*:\s*(.+)$/.exec(lower)) && match[2].split(/[\s,]+/).every((name) => MAP_TILE_PARTS.includes(name as MapTilePart))) {
      const [number, names] = [match[1], [...new Set(match[2].split(/[\s,]+/) as MapTilePart[])]];
      later.push(() => {
        const id = idOf.get(number);
        if (id && out.tiles.includes(id)) out.show[id] = names;
        else state.changes.push({ kind: "ignored", text: MAP_FILE_COPY.tileSetting(row, number) });
      });
    } else if ((match = /^fill\s+(\w+)$/.exec(lower)) && MAP_FILLS.includes(match[1] as MapFill)) style.fill = match[1] as MapFill;
    else if ((match = /^border\s+(line|dashed|none)$/.exec(lower))) style.border = match[1] as MapStyle["border"];
    else if ((match = /^corners\s+(4|8|12|16)$/.exec(lower))) style.corners = Number(match[1]) as MapStyle["corners"];
    else if (lower === "collapsed") out.collapsed = true;
    else state.changes.push({ kind: "ignored", text: MAP_FILE_COPY.setting(row, part) });
  }
  later.forEach((run) => run());
  out.cols = cols;
  if (Object.keys(style).length) out.style = style;
  return out;
}

/** A line under a box or text box: its title, explanation or a tile's note. */
function detailOf(state: ReadState, row: number, item: FileBox, line: string): void {
  let match: RegExpExecArray | null;
  if ((match = /^title\s*:\s*(.*)$/i.exec(line))) item.title = match[1].trim();
  else if ((match = /^explanation\s*:\s*(.*)$/i.exec(line))) item.explanation = match[1].trim();
  else if (item.kind === "box" && (match = /^note\s+(\d+)\s*:\s*(.*)$/i.exec(line))) {
    const id = state.context.idOf.get(match[1]);
    if (id && item.tiles.includes(id)) {
      item.notes[id] = match[2].trim();
      item.notesSide ??= "right";
    } else state.changes.push({ kind: "ignored", text: MAP_FILE_COPY.tileSetting(row, match[1]) });
  } else if (item.kind === "text") item.explanation = item.explanation ? `${item.explanation} ${line}` : line;
  else state.changes.push({ kind: "ignored", text: MAP_FILE_COPY.boxLine(row, line) });
}

/** `Frame: Part A`, `Frame: Classify and rules` (the part's name), `Frame: S2` or `Frame: Session 2`. */
function frameOf(context: Context, name: string): MapRegion["of"] | null {
  const said = name.trim().toLowerCase();
  const session = /^s(?:ession)?\s*(\d+)$/.exec(said);
  if (session) {
    const key = context.sessionByNumber.get(Number(session[1]));
    return key ? { session: key } : null;
  }
  const part = context.model.parts.find((each) => each.label.toLowerCase() === said || (each.name ?? "").trim().toLowerCase() === said);
  return part ? { part: part.key } : null;
}

interface Read {
  header: Partial<Record<HeaderKey, string>>;
  rows: FileRow[];
  /** Row numbers as the file counts them, beside `rows`. */
  rowNumbers: number[];
  twoWay: [string, string][];
}

/** The file's lines into a header, rows and two-way pairs. Nothing here judges the build's rules. */
function readLines(state: ReadState, lines: readonly string[]): Read {
  const header: Partial<Record<HeaderKey, string>> = {};
  const rows: FileRow[] = [];
  const rowNumbers: number[] = [];
  const twoWay: [string, string][] = [];
  let section: "header" | "row" | "two-way" | "other" = "header";
  let rowCount = 0;
  let row: FileRow | null = null;
  let column: { item: FileColumn; indent: number } | null = null;
  let last: FileBox | null = null;
  let itemIndent = 0;
  const other = () => (state.outside = true);
  for (const raw of lines) {
    const line = raw.trimEnd();
    const text = line.trim();
    if (!text) continue;
    if (/^##\s/.test(text) || text === "##") {
      const name = text.replace(/^##\s*/, "").trim().toLowerCase();
      column = null;
      last = null;
      if (/^row\b/.test(name)) {
        section = "row";
        rowCount += 1;
        row = { frames: [], items: [] };
        rows.push(row);
        rowNumbers.push(rowCount);
      } else if (/^two[\s-]?way\b/.test(name)) section = "two-way";
      else {
        section = "other";
        other();
      }
      continue;
    }
    if (LINK.test(text) && !/<->|↔/.test(text)) {
      state.links.push(text.replace(/^-\s*/, ""));
      continue;
    }
    if (section === "header") {
      const match = HEADER_LINE.exec(text);
      const key = match?.[1].toLowerCase() as HeaderKey | undefined;
      if (match && key && (KNOWN_HEADER as readonly string[]).includes(key) && header[key] === undefined) header[key] = match[2].trim().replace(/^[`"']|[`"']$/g, "");
      else other();
      continue;
    }
    if (section === "two-way") {
      const match = TWO_WAY.exec(text);
      if (match) twoWay.push([match[1].toUpperCase(), match[2].toUpperCase()]);
      else state.changes.push({ kind: "ignored", text: MAP_FILE_COPY.twoWayLine(text.replace(/^-\s*/, "")) });
      continue;
    }
    if (section === "other" || !row) {
      other();
      continue;
    }
    const at = rowCount;
    const frame = /^frame\s*:\s*(.+)$/i.exec(text);
    if (frame && indentOf(line) === 0) {
      const of = frameOf(state.context, frame[1]);
      if (!of) state.changes.push({ kind: "ignored", text: MAP_FILE_COPY.frame(at, frame[1].trim()) });
      else if (!row.frames.some((each) => ("part" in each) === ("part" in of))) row.frames.push(of);
      continue;
    }
    const list = /^-\s+(.*)$/.exec(text);
    if (list) {
      const indent = indentOf(line);
      const item = itemOf(state, at, list[1]);
      if (!item) {
        other();
        continue;
      }
      if (row.items.length === 0 && !column) itemIndent = indent;
      if (column && indent > column.indent && item.kind !== "column") {
        column.item.children.push(item);
        last = item;
        continue;
      }
      column = null;
      if (indent > itemIndent && last && item.kind !== "column") {
        // An indented item with no column above it: read as an item of the row, as nothing else can hold it.
        itemIndent = Math.min(itemIndent, indent);
      }
      row.items.push(item);
      if (item.kind === "column") {
        column = { item, indent };
        last = null;
      } else last = item;
      continue;
    }
    if (indentOf(line) > 0 && last) {
      detailOf(state, at, last, text);
      continue;
    }
    other();
  }
  return { header, rows, rowNumbers, twoWay };
}

/** What a box is called in a sentence: "Box S1", or "A box". */
const boxName = (box: Pick<FileBox, "label">) => MAP_FILE_COPY.box(box.label === null ? null : `S${box.label}`);

/** Titles, explanations and notes cut to the limits, each cut listed. */
function cutText(box: FileBox, changes: MapFileChange[]): void {
  const cut = (text: string | undefined, limit: number, what: "title" | "explanation" | "note") => {
    if (text === undefined || text.length <= limit) return text;
    changes.push({ kind: "fixed", text: MAP_FILE_COPY.cut(what, limit) });
    return text.slice(0, limit).trimEnd();
  };
  box.title = cut(box.title, MAP_LIMITS.title, "title");
  box.explanation = cut(box.explanation, MAP_LIMITS.explanation, "explanation");
  for (const tile of Object.keys(box.notes)) box.notes[tile] = cut(box.notes[tile], MAP_LIMITS.note, "note") as string;
  if (box.title === undefined) delete box.title;
  if (box.explanation === undefined) delete box.explanation;
}

interface Mixed { id: string; keeps?: string }

interface Built {
  layout: MapLayout;
  /** Boxes holding tiles from more than one session, to split, and the session each keeps (the one its label names). */
  mixed: Mixed[];
  newId: () => string;
}

/** The rows into a layout: rows down the root, items across, columns down, frames round rows. Fixes as it goes, each listed. */
function buildLayout(state: ReadState, read: Read, header: FileHeader): Built | null {
  const { context, changes } = state;
  let made = 0;
  const newId = () => `m-file-${(made += 1)}`;
  const placed = new Set<string>();
  const mixed: Mixed[] = [];
  const order = context.buildOrder;
  const framedParts = new Set(read.rows.flatMap((row) => row.frames.flatMap((frame) => ("part" in frame ? [frame.part] : []))));

  const boxNode = (item: FileBox, row: number): MapBox | null => {
    const tiles: string[] = [];
    for (const tile of item.tiles) {
      if (placed.has(tile) || tiles.includes(tile)) {
        changes.push({ kind: "fixed", text: MAP_FILE_COPY.twice(context.numberOf.get(tile) as string) });
        continue;
      }
      tiles.push(tile);
    }
    tiles.forEach((tile) => placed.add(tile));
    const keep = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([tile]) => tiles.includes(tile)));
    const sorted = [...tiles].sort((a, b) => order(a) - order(b));
    if (sorted.some((tile, at) => tile !== tiles[at])) changes.push({ kind: "fixed", text: MAP_FILE_COPY.sorted(boxName(item)) });
    if (item.kind === "box" && tiles.length === 0 && item.title === undefined && item.explanation === undefined) {
      changes.push({ kind: "fixed", text: MAP_FILE_COPY.emptyBox(row) });
      return null;
    }
    cutText(item, changes);
    // The label is said right: from the tiles, whatever the file wrote.
    const sessions = sessionsOfTiles(context, sorted);
    const real = sessions.map((key) => context.sessionNumber.get(key)).filter((number): number is number => number !== undefined);
    if (item.label !== null && real.length && !real.includes(item.label)) changes.push({ kind: "fixed", text: MAP_FILE_COPY.label(`S${item.label}`, `S${real[0]}`) });
    const box: MapBox = { kind: "box", id: newId(), tiles: sorted, layout: item.layout, indent: keep(item.indent), show: keep(item.show), notes: keep(item.notes) };
    if (item.gridColumns && item.layout === "grid") box.gridColumns = item.gridColumns;
    if (item.notesSide) box.notesSide = item.notesSide;
    if (item.title !== undefined) box.title = item.title;
    if (item.explanation !== undefined) box.explanation = item.explanation;
    if (item.style) box.style = item.style;
    if (item.collapsed) box.collapsed = true;
    if (sessions.length > 1) {
      // The box keeps the session its label names, when its tiles have it; the others split off beside it.
      const wanted = item.label !== null ? context.sessionByNumber.get(item.label) : undefined;
      mixed.push(wanted && sessions.includes(wanted) ? { id: box.id, keeps: wanted } : { id: box.id });
    }
    return box;
  };

  const rowNodes: { node: MapNode; part: string | null }[] = [];
  read.rows.forEach((row, index) => {
    const number = read.rowNumbers[index];
    const nodes: { node: MapNode; cols: number | null }[] = [];
    for (const item of row.items) {
      if (item.kind === "column") {
        const kids = item.children.map((child) => boxNode(child, number)).filter((node): node is MapBox => node !== null);
        if (!kids.length) continue;
        nodes.push({ node: kids.length === 1 ? kids[0] : { kind: "split", id: newId(), dir: "down", sizes: kids.map(() => 0), children: kids }, cols: item.cols });
      } else {
        const node = boxNode(item, number);
        if (node) nodes.push({ node, cols: item.cols });
      }
    }
    if (!nodes.length) {
      changes.push({ kind: "ignored", text: MAP_FILE_COPY.emptyRow(number) });
      return;
    }
    // Columns: a row's only item without any takes all 12 (a named repair); several without share what is left (fixed).
    if (nodes.length === 1 && nodes[0].cols === null) {
      changes.push({ kind: "repaired", text: MAP_FILE_COPY.repaired.onlyItem(number) });
      nodes[0].cols = 12;
    }
    const missing = nodes.filter((each) => each.cols === null);
    if (missing.length) {
      const given = nodes.reduce((sum, each) => sum + (each.cols ?? 0), 0);
      const share = Math.max(1, (MAP_GRID.columns - given) / missing.length);
      missing.forEach((each) => (each.cols = share));
      changes.push({ kind: "fixed", text: MAP_FILE_COPY.colsMissing(number, missing.length) });
    }
    const cols = nodes.map((each) => Math.max(0, each.cols as number));
    const sum = cols.reduce((total, value) => total + value, 0);
    if (nodes.length > 1 && Math.abs(sum - MAP_GRID.columns) > 1e-9 && !missing.length) changes.push({ kind: "fixed", text: MAP_FILE_COPY.cols(number, sum) });
    let node: MapNode = nodes.length === 1 ? nodes[0].node : { kind: "split", id: newId(), dir: "across", sizes: cols.map((value) => (sum > 0 ? value / sum : 1 / cols.length)), children: nodes.map((each) => each.node) };
    const kept = framesKept(context, row.frames, boxes({ root: node }).flatMap((box) => box.tiles), framedParts);
    for (const dropped of kept.dropped) changes.push({ kind: "fixed", text: (dropped.why === "wrong" ? MAP_FILE_COPY.frameWrong : MAP_FILE_COPY.frameOutside)(number, frameName(context, dropped.of)) });
    if (kept.session) node = { kind: "region", id: newId(), of: kept.session, child: node };
    rowNodes.push({ node, part: kept.part?.part ?? null });
  });
  if (!rowNodes.length) return null;
  // Rows next to each other framed in the same part share one frame, round the rows stacked.
  const tops: MapNode[] = [];
  for (let at = 0; at < rowNodes.length; ) {
    const { part } = rowNodes[at];
    let end = at + 1;
    while (part && end < rowNodes.length && rowNodes[end].part === part) end += 1;
    const run = rowNodes.slice(at, end).map((each) => each.node);
    const inner: MapNode = run.length === 1 ? run[0] : { kind: "split", id: newId(), dir: "down", sizes: run.map(() => 0), children: run };
    tops.push(part ? { kind: "region", id: newId(), of: { part }, child: inner } : inner);
    at = end;
  }
  const root: MapNode = tops.length === 1 ? tops[0] : { kind: "split", id: newId(), dir: "down", sizes: tops.map(() => 0), children: tops };
  const layout: MapLayout = {
    v: 1,
    width: header.width,
    background: header.background,
    dotGrid: header.dotGrid,
    numbers: header.numbers,
    root,
    outlines: [],
    twoWay: [],
    twoWayDismissed: [],
    hiddenLinks: [],
    linkGutters: {},
  };
  return { layout, mixed, newId };
}

/** The header into the layout's settings, each value the map can't read ignored and listed. */
function headerOf(state: ReadState, raw: Read["header"]): FileHeader {
  const out: FileHeader = { width: MAP_WIDTH.standard, background: "grey", numbers: "build", dotGrid: false, tiles: null };
  const ignore = (key: string, value: string) => state.changes.push({ kind: "ignored", text: MAP_FILE_COPY.header(key, value) });
  if (raw.width !== undefined) {
    const value = raw.width.toLowerCase();
    const px = /^(\d+)\s*(px)?$/.exec(value);
    if (value === "narrow" || value === "standard" || value === "wide") out.width = MAP_WIDTH[value];
    else if (px) {
      const asked = Number(px[1]);
      out.width = Math.min(MAP_WIDTH.max, Math.max(MAP_WIDTH.min, asked));
      if (out.width !== asked) state.changes.push({ kind: "fixed", text: MAP_FILE_COPY.width(out.width) });
    } else ignore("width", raw.width);
  }
  if (raw.background !== undefined) {
    const value = raw.background.toLowerCase();
    if ((MAP_BACKGROUNDS as readonly string[]).includes(value)) out.background = value;
    else if (/^#[0-9a-f]{6}$/.test(value)) out.background = value.toUpperCase();
    else ignore("background", raw.background);
  }
  if (raw.numbers !== undefined) {
    const value = raw.numbers.toLowerCase();
    if (value === "build" || value === "session" || value === "part") out.numbers = value;
    else ignore("numbers", raw.numbers);
  }
  if (raw.dot_grid !== undefined) {
    const value = raw.dot_grid.toLowerCase();
    if (value === "on" || value === "off") out.dotGrid = value === "on";
    else ignore("dot_grid", raw.dot_grid);
  }
  if (raw.tiles !== undefined) {
    if (/^\d+$/.test(raw.tiles)) out.tiles = Number(raw.tiles);
    else ignore("tiles", raw.tiles);
  }
  return out;
}

/** What `readMapFile` gives: the layout as the file describes it, before the build's rules are applied. */
export type MapFileRead =
  | { ok: true; layout: MapLayout; changes: MapFileChange[]; twoWay: [string, string][]; header: FileHeader; mixed: Mixed[]; newId: () => string }
  | { ok: false; reason: string };

/**
 * The file read into a layout: the size, the named repairs, the refusals (no `openbuilds_map`, another version, another
 * build, no tile), and the rows, items, columns, frames and settings, each value it can't read ignored and listed. The build's
 * order and two-way rules are `parseMapFile`'s.
 */
export function readMapFile(text: string, build: MapFileBuild): MapFileRead {
  if (byteLength(text) > MAP_FILE_MAX_BYTES) return { ok: false, reason: MAP_FILE_COPY.tooLarge };
  const context = contextOf(build);
  const changes: MapFileChange[] = [];
  const { lines, outside } = repairedLines(text, changes);
  const state: ReadState = { context, changes, outside, links: [], pipes: false };
  const read = readLines(state, lines);
  const version = read.header.openbuilds_map;
  if (version === undefined) return { ok: false, reason: MAP_FILE_COPY.notAMapFile };
  if (version !== String(MAP_FILE_VERSION)) return { ok: false, reason: MAP_FILE_COPY.version(version || "?") };
  const said = (read.header.build ?? "").trim().toLowerCase();
  if (!said) return { ok: false, reason: MAP_FILE_COPY.noBuild };
  const names = [build.slug, build.id].filter((name): name is string => Boolean(name)).map((name) => name.trim().toLowerCase());
  if (!names.includes(said)) return { ok: false, reason: MAP_FILE_COPY.otherBuild };
  const header = headerOf(state, read.header);
  const built = buildLayout(state, read, header);
  if (!built || placedTiles(built.layout).length === 0) return { ok: false, reason: MAP_FILE_COPY.noTiles };
  if (state.pipes) changes.unshift({ kind: "repaired", text: MAP_FILE_COPY.repaired.pipes });
  if (state.links.length) changes.push({ kind: "ignored", text: MAP_FILE_COPY.lines(state.links.length, state.links[0]) });
  if (state.outside) changes.push({ kind: "ignored", text: MAP_FILE_COPY.outside });
  return { ok: true, layout: built.layout, changes, twoWay: read.twoWay, header, mixed: built.mixed, newId: built.newId };
}

const byteLength = (text: string): number => (typeof TextEncoder !== "undefined" ? new TextEncoder().encode(text).length : text.length);

/* ── parsing: the read layout, held to the build's rules ── */

/** The top-level rows of a layout: the root's children when it runs down, else the root. */
const rowsOfRoot = (layout: MapLayout): MapNode[] => (layout.root.kind === "split" && layout.root.dir === "down" ? layout.root.children : [layout.root]);

/** "Box S1" for a box id, by its tiles. */
function labelOfBox(context: Context, layout: MapLayout, id: string): string {
  const box = nodeById(layout, id);
  if (box?.kind !== "box") return MAP_FILE_COPY.box(null);
  return MAP_FILE_COPY.box(sessionLabel(context, sessionsOfTiles(context, box.tiles)[0] ?? null));
}

/** A box holding tiles from more than one session, split into one box per session, side by side in its place (`splitBox`). */
function splitMixed(context: Context, layout: MapLayout, mixed: readonly Mixed[], newId: () => string, changes: MapFileChange[]): MapLayout {
  let next = layout;
  for (const { id, keeps: wanted } of mixed) {
    const box = nodeById(next, id);
    if (box?.kind !== "box") continue;
    const sessions = sessionsOfTiles(context, box.tiles);
    const keeps = wanted ?? sessions[0];
    const others = sessions.filter((key) => key !== keeps);
    changes.push({ kind: "fixed", text: MAP_FILE_COPY.split(MAP_FILE_COPY.box(sessionLabel(context, keeps)), sessions.map((key) => sessionLabel(context, key) ?? key)) });
    // The last session first, so each new box lands right after the box and the widths come out even.
    for (let at = others.length - 1; at >= 0; at -= 1) {
      const moving = box.tiles.filter((tile) => context.sessionOf(tile) === others[at]);
      const result = splitBox(next, id, "across", 1 - 1 / (at + 2), moving, { buildOrder: context.buildOrder, newId });
      if (result.ok) next = result.layout;
    }
  }
  return next;
}

const regionKeys = (layout: MapLayout): string[] => {
  const out: string[] = [];
  const walk = (node: MapNode) => {
    if (node.kind === "region") {
      out.push(JSON.stringify(node.of));
      walk(node.child);
    } else if (node.kind === "split") node.children.forEach(walk);
  };
  walk(layout.root);
  return out;
};

/**
 * Order: each box read before a tile it must come after moves down, as a new row under the first row where the order holds
 * (`insertNode`), until `orderRefusal` is null, or `MAP_FILE_MAX_MOVES` moves are made and the file is refused. A box that
 * is the only thing in its frames moves with them.
 */
function keepOrder(context: Context, layout: MapLayout, measure: Measure, newId: () => string, changes: MapFileChange[]): MapLayout | null {
  let next = layout;
  for (let moves = 0; moves <= MAP_FILE_MAX_MOVES; moves += 1) {
    const problems = orderProblems(next, geometryOf(next, measure), context.facts);
    if (!problems.length) return next;
    if (moves === MAP_FILE_MAX_MOVES) return null;
    const fact = problems[0];
    const box = boxOfTile(next, fact.after);
    if (!box) return null;
    const unit = unitOf(next.root, box.id)?.unit ?? box;
    const rows = rowsOfRoot(next);
    const from = rows.findIndex((row) => pathTo({ root: row }, box.id).length > 0);
    let moved: MapLayout | null = null;
    for (let at = Math.max(0, from); at < rows.length && !moved; at += 1) {
      const target = rows[at];
      if (target.id === unit.id) continue;
      const result = insertNode(next, unit.id, target.id, "bottom", { newId });
      if (!result.ok) continue;
      const still = orderProblems(result.layout, geometryOf(result.layout, measure), context.facts).some((each) => each.before === fact.before && each.after === fact.after);
      if (!still) moved = result.layout;
    }
    if (!moved) return null;
    changes.push({ kind: "fixed", text: MAP_FILE_COPY.moved(labelOfBox(context, next, box.id)) });
    next = moved;
  }
  return null;
}

/** The `## Two-way` pairs: allowed ones kept, ones that aren't level slid level, the rest removed, each listed. */
function twoWayOf(context: Context, layout: MapLayout, pairs: readonly [string, string][], measure: Measure, changes: MapFileChange[]): MapLayout {
  let next = layout;
  const endOf = (word: string): MapEnd | null => {
    const session = /^S(\d+)$/.exec(word);
    if (session) {
      const key = context.sessionByNumber.get(Number(session[1]));
      const box = key ? firstBoxOf(context, next, key) : null;
      return box ? { box: box.id } : null;
    }
    const id = context.idOf.get(word);
    return id ? { tile: id } : null;
  };
  const seen = new Set<string>();
  for (const [one, other] of pairs) {
    const pair = `${one} and ${other}`;
    const key = [one, other].sort().join("|");
    if (seen.has(key)) {
      changes.push({ kind: "fixed", text: MAP_FILE_COPY.twoWayTwice(pair) });
      continue;
    }
    seen.add(key);
    const a = endOf(one);
    const b = endOf(other);
    if (!a || !b) {
      changes.push({ kind: "fixed", text: MAP_FILE_COPY.twoWayEnd(pair) });
      continue;
    }
    const geometry = geometryOf(next, measure);
    const why = twoWayRefusal(next, geometry, context.facts, a, b);
    if (why) {
      changes.push({ kind: "fixed", text: MAP_FILE_COPY.twoWayRemoved(pair, why) });
      continue;
    }
    if (!isLevel(geometry, a, b)) {
      const level = slideToLevel(next, measure, context.facts, a, b);
      if ("reason" in level) {
        changes.push({ kind: "fixed", text: MAP_FILE_COPY.twoWayRemoved(pair, level.reason) });
        continue;
      }
      changes.push({ kind: "fixed", text: MAP_FILE_COPY.twoWaySlid(pair) });
      next = level.layout;
    }
    next = { ...next, twoWay: [...next.twoWay, { a, b }] };
  }
  // A slide made for a later pair can leave an earlier one no longer level: those are removed and listed too.
  for (;;) {
    const problems = twoWayProblems(next, geometryOf(next, measure), context.facts);
    if (!problems.length) return next;
    const first = problems[0];
    const word = (end: MapEnd) => ("tile" in end ? (context.numberOf.get(end.tile) ?? "?") : labelOfBox(context, next, end.box));
    changes.push({ kind: "fixed", text: MAP_FILE_COPY.twoWayRemoved(`${word(first.a)} and ${word(first.b)}`, first.reason) });
    next = { ...next, twoWay: next.twoWay.filter((_, at) => at !== first.index) };
  }
}

/**
 * A map file read and held to the build's rules, pure. Refused (nothing applies) for a file over 200 KB, with no
 * `openbuilds_map` or another version, for another build, or placing no tile. Otherwise every fix, repair, ignored line and
 * left-out tile is listed in `changes`, and the layout passes `mapLayoutRefusal`, `orderRefusal` and `twoWayProblems`.
 */
export function parseMapFile(text: string, build: MapFileBuild): MapFileParse {
  const read = readMapFile(text, build);
  if (!read.ok) return read;
  const context = contextOf(build);
  const measure = build.measure ?? MAP_FILE_MEASURE;
  const changes = [...read.changes];
  let layout = splitMixed(context, read.layout, read.mixed, read.newId, changes);
  const ordered = keepOrder(context, layout, measure, read.newId, changes);
  if (!ordered) return { ok: false, reason: MAP_FILE_COPY.orderLost };
  layout = twoWayOf(context, ordered, read.twoWay, measure, changes);
  // Boxes the file made too narrow for the canvas: the canvas widens, a grid step at a time, as far as it can.
  if (fitsOf(layout)) {
    let width = layout.width;
    while (fitsOf({ ...layout, width }) && width < MAP_WIDTH.max) width = stepWidth(width, 1);
    if (width !== layout.width && !fitsOf({ ...layout, width })) {
      layout = { ...layout, width };
      changes.push({ kind: "fixed", text: MAP_FILE_COPY.widened(width) });
    }
  }
  const total = context.idOf.size;
  if (read.header.tiles !== null && read.header.tiles !== total) changes.push({ kind: "left-out", text: MAP_FILE_COPY.changedSince(total, read.header.tiles) });
  const placed = new Set(placedTiles(layout));
  const unplaced = [...context.idOf.values()].filter((tile) => !placed.has(tile)).length;
  if (unplaced) changes.push({ kind: "left-out", text: MAP_FILE_COPY.unplaced(unplaced) });
  // The checks a drag passes. They hold by construction; a file that still fails one is refused, never saved.
  const geometry = geometryOf(layout, measure);
  const why = mapLayoutRefusal(layout, context.partOf) ?? (orderRefusal(layout, geometry, context.facts) ? MAP_FILE_COPY.orderLost : null);
  if (why) return { ok: false, reason: why };
  if (twoWayProblems(layout, geometry, context.facts).length) return { ok: false, reason: MAP_FILE_COPY.orderLost };
  return { ok: true, layout, changes };
}

/** The check window's ticks: tiles placed, the order, the two-way arrows, the frames. */
export function mapFileCheck(layout: MapLayout, build: MapFileBuild): string[] {
  const context = contextOf(build);
  const ids = new Set(context.idOf.values());
  const placed = placedTiles(layout).filter((tile) => ids.has(tile)).length;
  const ticks = [MAP_FILE_COPY.placed(placed, ids.size)];
  if (!orderRefusal(layout, geometryOf(layout, build.measure ?? MAP_FILE_MEASURE), context.facts)) ticks.push(MAP_FILE_COPY.orderHolds);
  const word = (end: MapEnd) => ("tile" in end ? `tiles ${context.numberOf.get(end.tile) ?? "?"}` : labelOfBox(context, layout, end.box).replace(/^Box /, ""));
  const pairs = layout.twoWay.map(({ a, b }) => ("tile" in a && "tile" in b ? `tiles ${context.numberOf.get(a.tile)} and ${context.numberOf.get(b.tile)}` : `${word(a)} and ${word(b)}`));
  ticks.push(MAP_FILE_COPY.twoWay(pairs));
  const frames = [...new Set(regionKeys(layout).map((key) => frameName(context, JSON.parse(key) as MapRegion["of"])))];
  if (frames.length) ticks.push(MAP_FILE_COPY.frames(frames));
  return ticks;
}
