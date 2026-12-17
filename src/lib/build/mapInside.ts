// MS-10: inside a box. PURE.
//
// Layout (Stack, Across, Grid), reorder, indent, Show, notes and titles. None of it changes a tile's content or the build's
// order: every operation changes one box's arrangement through `updateBox`, and a reorder is only ever to a place
// `allowedTileSlots` (MS-03) allows. What a tile can show comes from the step itself (`tilePartsOf`), offering only the parts
// the List's card can draw in place on the map.

import type { Step } from "./graph";
import { CONNECTION_LABEL } from "./graph";
import { codeMonoLineOf } from "./tileLines";
import { slotsOf, type MapGeometry, type Measure } from "./mapGeometry";
import { boxOfTile, MAP_LAYOUT_COPY, MAP_LIMITS, MAP_TILE_PARTS, updateBox, type MapBox, type MapLayout, type MapTilePart, type TreeOptions, type TreeResult } from "./mapLayout";
import { allowedTileSlots, type OrderFacts } from "./mapOrder";
import { DATASET_USE_LABEL, datasetAccessLine, datasetStructureLine } from "./sourceTiles";
import { AGENT_PATTERN_LABEL, CHECK_METHOD_LABEL, CHECK_REVIEWER_LABEL, EFFORT_LABEL } from "./tileExtras";

/** The deepest a tile can be indented. */
export const MAX_INDENT = 3;

const lower = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

/** Every sentence inside a box says. */
export const MAP_INSIDE_COPY = {
  stack: "Stack",
  across: "Across",
  grid: (columns: 2 | 3) => `Grid, ${columns} columns`,
  laidOut: (name: string, how: string) => `${name}: ${lower(how)}.`,
  widenAsk: (count: number) => `Widen the box to fit ${count} tiles side by side?`,
  widen: "Widen",
  widened: (name: string, count: number) => `${name} widened to fit ${count} tiles side by side.`,
  notesLeft: "Notes on the left",
  notesRight: "Notes on the right",
  notesOff: "Notes off",
  notesSet: (name: string, how: string) => `${name}: ${lower(how)}.`,
  movedTo: (tile: string, place: number, of: number) => `${tile} moved to place ${place} of ${of} in its box.`,
  cantUp: (tile: string, other: string) => `${tile} comes after ${lower(other)}, so it can't move up.`,
  cantDown: (tile: string, other: string) => `${tile} comes before ${lower(other)}, so it can't move down.`,
  first: (tile: string) => `${tile} is already first in its box.`,
  last: (tile: string) => `${tile} is already last in its box.`,
  alone: (tile: string) => `${tile} is the only tile in its box.`,
  indented: (tile: string, level: number) => `${tile} indented to level ${level}.`,
  outdented: (tile: string, level: number) => (level === 0 ? `${tile} no longer indented.` : `${tile} indented to level ${level}.`),
  firstTile: "The first tile of a box can't be indented.",
  deepest: `Tiles indent ${MAX_INDENT} levels at most.`,
  underAbove: "A tile goes at most one level under the tile above it.",
  notIndented: "This tile isn't indented.",
  stackOnly: "Tiles indent in a Stack only.",
  parts: { text: "Text", settings: "Settings", files: "Files", code: "Code", picture: "Picture" } satisfies Record<MapTilePart, string>,
  shown: (part: string, tile: string) => `${part} shown on ${tile}.`,
  hidden: (part: string, tile: string) => `${part} hidden on ${tile}.`,
  noPart: (part: string) => `This tile has no ${part.toLowerCase()}.`,
  noted: (tile: string) => `Note on ${tile} saved.`,
  noteRemoved: (tile: string) => `Note on ${tile} removed.`,
  titled: (name: string) => `Title of ${name} saved.`,
  titleCleared: (name: string) => `${name} takes its session's title again.`,
  textAdded: "Text box added.",
};

/* ── Part 1: layout ── */

/** Stack, Across or Grid (2 or 3 columns). Tiles keep their order: Stack and Across read it one way, Grid row by row. */
export function setBoxLayout(layout: MapLayout, boxId: string, kind: MapBox["layout"], columns: 2 | 3 = 2, options: TreeOptions = {}): TreeResult {
  return updateBox(
    layout,
    boxId,
    (box) => {
      const { gridColumns: _was, ...rest } = box;
      return kind === "grid" ? { ...rest, layout: kind, gridColumns: columns } : { ...rest, layout: kind };
    },
    options,
  );
}

/** The box width Across needs at `width` for the box's tiles to keep their minimum width, or null when it fits. */
export function acrossNeeds(box: MapBox, width: number, measure: Measure): number | null {
  const laid = slotsOf(box, width, measure, "across");
  return "needs" in laid ? laid.needs : null;
}

/** Left, Right or Off (null) for a box's notes column. */
export function setNotesSide(layout: MapLayout, boxId: string, side: MapBox["notesSide"] | null, options: TreeOptions = {}): TreeResult {
  return updateBox(
    layout,
    boxId,
    (box) => {
      const { notesSide: _was, ...rest } = box;
      return side ? { ...rest, notesSide: side } : rest;
    },
    options,
  );
}

/* ── Part 3: indent ── */

/** Each tile's level kept at most one under the tile above it, and the first tile at none. Absent keys are level 0. */
export function clampIndent(tiles: readonly string[], indent: MapBox["indent"]): MapBox["indent"] {
  const out: MapBox["indent"] = {};
  let above = -1;
  for (const tile of tiles) {
    const level = Math.min(indent[tile] ?? 0, above + 1, MAX_INDENT);
    if (level > 0) out[tile] = level as 1 | 2 | 3;
    above = level;
  }
  return out;
}

/**
 * One level in (`by` 1) or out (-1). Never the first tile, never past `MAX_INDENT`, never more than one under the tile above;
 * a tile coming out takes the tiles under it with it as far as they must go. Order never changes.
 */
export function indentTile(layout: MapLayout, tile: string, by: 1 | -1, options: TreeOptions = {}): TreeResult {
  const box = boxOfTile(layout, tile);
  if (!box) return { ok: false, reason: MAP_LAYOUT_COPY.notPlaced };
  if (box.layout !== "stack") return { ok: false, reason: MAP_INSIDE_COPY.stackOnly };
  const at = box.tiles.indexOf(tile);
  const level = box.indent[tile] ?? 0;
  if (by === 1) {
    if (at === 0) return { ok: false, reason: MAP_INSIDE_COPY.firstTile };
    if (level >= MAX_INDENT) return { ok: false, reason: MAP_INSIDE_COPY.deepest };
    if (level + 1 > (box.indent[box.tiles[at - 1]] ?? 0) + 1) return { ok: false, reason: MAP_INSIDE_COPY.underAbove };
  } else if (level === 0) return { ok: false, reason: MAP_INSIDE_COPY.notIndented };
  return updateBox(layout, box.id, (each) => ({ ...each, indent: clampIndent(each.tiles, { ...each.indent, [tile]: (level + by) as 1 | 2 | 3 }) }), options);
}

/* ── Part 2: reorder ── */

/**
 * Move `tile` to `index` among its box's tiles (as `allowedTileSlots` counts them), only where the build's order allows. Indents
 * are kept within the rule for the new order. A box whose tiles end up in build order stores build order: the only order a box
 * stores that differs from it is one the order allows.
 */
export function reorderTile(layout: MapLayout, tile: string, index: number, facts: OrderFacts, options: TreeOptions = {}): TreeResult {
  const box = boxOfTile(layout, tile);
  if (!box) return { ok: false, reason: MAP_LAYOUT_COPY.notPlaced };
  const slot = allowedTileSlots(box, tile, facts)[index];
  if (!slot) return { ok: false, reason: MAP_LAYOUT_COPY.notATile };
  if (!slot.allowed) return { ok: false, reason: slot.reason as string };
  const rest = box.tiles.filter((each) => each !== tile);
  const tiles = [...rest.slice(0, index), tile, ...rest.slice(index)];
  return updateBox(layout, box.id, (each) => ({ ...each, tiles, indent: clampIndent(tiles, each.indent) }), options);
}

/**
 * The next allowed place for `tile` going `by` (-1 up or left, 1 down or right), skipping places the order refuses; or the
 * sentence that says why it can't go that way ("Tile 6 comes after tile 5, so it can't move up.").
 */
export function nextSlot(box: Pick<MapBox, "tiles">, tile: string, by: 1 | -1, facts: OrderFacts, nameOf: (tile: string) => string): { index: number } | { reason: string } {
  const at = box.tiles.indexOf(tile);
  if (box.tiles.length < 2) return { reason: MAP_INSIDE_COPY.alone(nameOf(tile)) };
  if (by === -1 && at === 0) return { reason: MAP_INSIDE_COPY.first(nameOf(tile)) };
  if (by === 1 && at === box.tiles.length - 1) return { reason: MAP_INSIDE_COPY.last(nameOf(tile)) };
  const slots = allowedTileSlots(box, tile, facts);
  for (let index = at + by; index >= 0 && index < slots.length; index += by) if (slots[index].allowed) return { index };
  const blocker = box.tiles[at + by];
  return { reason: by === -1 ? MAP_INSIDE_COPY.cantUp(nameOf(tile), nameOf(blocker)) : MAP_INSIDE_COPY.cantDown(nameOf(tile), nameOf(blocker)) };
}

/**
 * Where a tile dragged to `point` (canvas px) would land in its box, as an index among the other tiles (what
 * `allowedTileSlots` counts): after every other tile whose slot comes before the point in the box's reading. Null when the
 * point isn't inside the box.
 */
export function slotIndexAt(layout: MapLayout, geometry: MapGeometry, tile: string, point: { x: number; y: number }): number | null {
  const box = boxOfTile(layout, tile);
  const rect = box ? geometry.nodes[box.id] : undefined;
  if (!box || !rect || point.x < rect.x || point.x > rect.x + rect.width || point.y < rect.y || point.y > rect.y + rect.height) return null;
  const before = (other: string) => {
    const slot = geometry.tiles[other];
    if (!slot) return false;
    if (box.layout === "stack") return point.y > slot.y + slot.height / 2;
    if (box.layout === "across") return point.x > slot.x + slot.width / 2;
    // Grid: a row above the point, or the same row and left of the point.
    if (point.y > slot.y + slot.height) return true;
    return point.y >= slot.y && point.x > slot.x + slot.width / 2;
  };
  return box.tiles.filter((other) => other !== tile && before(other)).length;
}

/* ── Part 4: Show ── */

type Kind = Step["kind"];
/** Kinds whose List card draws its body only with the text part on (`useShows("text")`). Agents and teams always draw theirs. */
const TEXT_KINDS: readonly Kind[] = ["prompt", "check", "manual", "tool", "decision", "retrieval", "system_prompt", "dataset", "repo", "file"];

/** A settings part's rows, "Model" and "Opus 5.5", in the order the step's details give them. Empty: it has none. */
export function settingsRowsOf(step: Step): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const add = (label: string, value: string | number | null | undefined) => {
    const said = typeof value === "number" ? value.toLocaleString("en-GB") : value?.trim();
    if (said) rows.push({ label, value: said });
  };
  switch (step.kind) {
    case "prompt":
      add("Model", step.settings?.model || step.model);
      if (step.settings && step.settings.effort !== "default") add("Reasoning effort", EFFORT_LABEL[step.settings.effort]);
      break;
    case "agent":
      add("Model", step.models?.length ? step.models.map((each) => each.model).join(", ") : step.model);
      add("Harness", step.harness);
      add("Memory", step.memory);
      break;
    case "team":
      add("Pattern", step.pattern ? AGENT_PATTERN_LABEL[step.pattern] : null);
      break;
    case "code":
      // WD-14: one row, the mono line the tile and its window share (scope, file, language), in place of Language and File.
      add("Code", codeMonoLineOf(step));
      add("Where it worked", step.runsWhere);
      break;
    case "check":
      add("Method", step.check?.method ? CHECK_METHOD_LABEL[step.check.method] : null);
      add("Judged by", step.check?.reviewer ? CHECK_REVIEWER_LABEL[step.check.reviewer] : null);
      break;
    case "tool":
      add("Connection", step.app?.connection ? CONNECTION_LABEL[step.app.connection] : null);
      add("Where it worked", step.app?.runsAt === "local" ? "On this computer" : step.app?.runsAt === "web" ? "On the web" : null);
      break;
    case "manual":
      add("Where", step.where?.name);
      break;
    case "decision":
      add("Provider", step.decision?.provider);
      add("Model", step.decision?.model);
      break;
    case "system_prompt":
      add("Version", step.systemPrompt?.version);
      break;
    case "dataset":
      add("Role", step.dataset?.use ? DATASET_USE_LABEL[step.dataset.use] : null);
      add("Structure", step.dataset ? datasetStructureLine(step.dataset) : null);
      add("Access", step.dataset ? datasetAccessLine(step.dataset) : null);
      break;
    case "repo":
      add("Address", step.repo?.url);
      break;
    case "retrieval":
      add("Embedding model", step.retrieval?.embeddingModel);
      add("Results", step.retrieval?.k);
      break;
    default:
      break;
  }
  return rows;
}

/**
 * The parts a tile has that the map can switch, in the fixed order. Text is the card's body where the List draws it only
 * with the text part (a prompt with words, a check, a source or manual tile); a code tile's is its code. Files and Picture
 * are a prompt's attachments, split by kind. A Result has none to switch.
 */
export function tilePartsOf(step: Step | undefined): MapTilePart[] {
  if (!step) return [];
  const has: Record<MapTilePart, boolean> = {
    text: TEXT_KINDS.includes(step.kind) && (step.kind !== "prompt" || step.text.trim().length > 0),
    settings: settingsRowsOf(step).length > 0,
    files: step.kind === "prompt" && Boolean(step.attachments?.some((each) => each.kind !== "picture")),
    code: step.kind === "code" && step.text.trim().length > 0,
    picture: step.kind === "prompt" && Boolean(step.attachments?.some((each) => each.kind === "picture")),
  };
  return MAP_TILE_PARTS.filter((part) => has[part]);
}

/** What the default (`show` absent: the text part) draws for this step: a code tile's text is its code. */
const defaultOf = (step: Step): MapTilePart[] => (step.kind === "code" ? ["code"] : ["text"]);

/** The parts shown now, among those it has, for the checkboxes. */
export function shownParts(step: Step, stored: readonly MapTilePart[] | undefined): MapTilePart[] {
  const raw = (stored ?? ["text"]).map((part) => (step.kind === "code" && part === "text" ? "code" : part));
  const has = tilePartsOf(step);
  return MAP_TILE_PARTS.filter((part) => has.includes(part) && raw.includes(part));
}

/** Switch one part on or off. Back at the default, the tile's key goes, so `show` holds only changes. */
export function toggleShow(layout: MapLayout, step: Step, part: MapTilePart, on: boolean, options: TreeOptions = {}): TreeResult {
  const box = boxOfTile(layout, step.id);
  if (!box) return { ok: false, reason: MAP_LAYOUT_COPY.notPlaced };
  if (!tilePartsOf(step).includes(part)) return { ok: false, reason: MAP_INSIDE_COPY.noPart(MAP_INSIDE_COPY.parts[part]) };
  const now = shownParts(step, box.show[step.id]);
  const next = MAP_TILE_PARTS.filter((each) => (each === part ? on : now.includes(each)));
  const plain = defaultOf(step);
  const isDefault = next.length === plain.length && next.every((each) => plain.includes(each));
  return updateBox(
    layout,
    box.id,
    (each) => {
      const { [step.id]: _was, ...show } = each.show;
      return { ...each, show: isDefault ? show : { ...show, [step.id]: next } };
    },
    options,
  );
}

/* ── Part 5: notes ── */

/**
 * A tile's note, up to `MAP_LIMITS.note` characters; empty takes it away. A box with its notes column off takes `side` (the
 * side with more room, which the editor works out), so the note is drawn.
 */
export function setNote(layout: MapLayout, tile: string, text: string, side: "left" | "right" = "right", options: TreeOptions = {}): TreeResult {
  const box = boxOfTile(layout, tile);
  if (!box) return { ok: false, reason: MAP_LAYOUT_COPY.notPlaced };
  if (text.length > MAP_LIMITS.note) return { ok: false, reason: MAP_LAYOUT_COPY.note };
  return updateBox(
    layout,
    box.id,
    (each) => {
      const { [tile]: _was, ...notes } = each.notes;
      if (!text) return { ...each, notes };
      return { ...each, notes: { ...notes, [tile]: text }, notesSide: each.notesSide ?? side };
    },
    options,
  );
}

/** The side of a box with more room on the canvas: the one farther from the canvas's edge. */
export function roomierSide(geometry: MapGeometry, boxId: string): "left" | "right" {
  const rect = geometry.nodes[boxId];
  if (!rect) return "right";
  return rect.x > geometry.width - (rect.x + rect.width) ? "left" : "right";
}
