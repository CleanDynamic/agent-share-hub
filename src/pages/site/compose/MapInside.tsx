/* MS-10 — inside a box, in the editor (`07-inside-a-box.png`): layout, reorder, indent, Show, titles, explanations, notes
   and text boxes. The pure sums are `mapInside.ts` and `mapLayout.ts`; this is the editor's side of them. None of it changes
   a tile's content or the build's order, and every action goes through `editor.apply`: one undo step each, checked against
   the build's order, said in the live region.

   LAYOUT. A box's ··· menu (README Decision 16) holds Stack, Across, Grid with 2 or 3 columns, and its notes column: Left,
   Right or Off. Across that would make tiles narrower than their minimum doesn't refuse outright: the bar asks "Widen the box
   to fit 3 tiles side by side?" with Widen, which moves the box's edge first (`moveEdges`, whole or not at all) and then sets
   Across, as one step; when the neighbours have no room, the bar gives the reason.

   REORDER. A tile dragged inside its box lands only where `allowedTileSlots` allows (`within`, for `useMoving`); with a tile
   selected, Alt and an arrow moves it to the next allowed place, or says why it can't go that way.

   INDENT. Tab and Shift Tab on a selected tile in a Stack; a drag right or left by a step at its own place.

   SHOW. A selected tile's bar has a checkbox for each part it has (`tilePartsOf`). Each part is drawn inside the card.

   TEXT. A click on the selected box's title edits it (E does too); a click on the line under it edits its explanation; the
   ··· menu has both for the keyboard. A tile's ··· has Add note; a click on a note edits it. Text in the toolbar adds a text
   box above the selection, or at the top of the canvas. Every field is `ExplanationField`, with its limit. */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import type { Step } from "@/lib/build/graph";
import { fitsOf, geometryOf, INDENT_STEP, LEADER_DROP } from "@/lib/build/mapGeometry";
import { acrossNeeds, indentTile, MAP_INSIDE_COPY, nextSlot, reorderTile, roomierSide, setBoxLayout, setNote, setNotesSide, shownParts, slotIndexAt, tilePartsOf, toggleShow } from "@/lib/build/mapInside";
import { addTextBox, boxOfTile, MAP_LIMITS, nodeById, setExplanation, setTitle, type MapBox, type MapLayout, type MapTilePart, type TreeResult } from "@/lib/build/mapLayout";
import type { Drop, OrderFacts } from "@/lib/build/mapOrder";
import { t } from "@/lib/theme/tokens";

import { SHOW_BOX } from "./canvasRecipes";
import { ExplanationField } from "./ExplanationField";
import { NOTE_WIDTH, type BoxText } from "./MapCanvas";
import type { MoreItem } from "./MapShaping";
import { edgeChain, moveEdges, sideEdge } from "./mapShaping";
import type { MapEditor } from "./useMapEditor";

/** Every string the editor's controls inside a box say. */
export const MAP_INSIDE_UI_COPY = {
  editTitle: "Edit title",
  addExplanation: "Add explanation",
  editExplanation: "Edit explanation",
  addNote: "Add note",
  editNote: "Edit note",
  show: (part: string) => `Show ${part.toLowerCase()}`,
  noteOf: (tile: string) => `Note on ${tile}`,
  explained: (name: string) => `Explanation of ${name} saved.`,
  explanationCleared: (name: string) => `Explanation of ${name} removed.`,
};

/** What `useInside` needs from the editor. */
export interface InsideInput {
  editor: MapEditor;
  facts: OrderFacts;
  /** The build's top-level steps by id. */
  stepOf: (id: string) => Step | undefined;
  /** What sentences call a box ("Classify") and a tile ("Tile 5"). */
  boxName: (id: string) => string;
  tileName: (id: string) => string;
  /** Move the focus to a tile or a box once it is drawn. */
  focusTile: (id: string) => void;
  focusBox: (id: string) => void;
  announce: (message: string) => void;
}

export interface Inside {
  /** The bar's controls for the selection: a tile's Show checkboxes, or Widen while Across asks for room. */
  bar: ReactNode;
  /** The ··· menu's controls for the selection. */
  more: MoreItem[];
  /** The line under the bar: the question Across asks. */
  note: string | null;
  /** Alt and the arrows, Tab and Shift Tab on a tile; E on a box. True when one was used. */
  onKey: (event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }, at: { tile: string | null; box: string | null }) => boolean;
  /** For `useMoving`: a tile's place among its own box's tiles under the pointer. */
  within: (tile: string, pointer: { x: number; y: number }, start: { x: number; y: number }) => Drop | null | undefined;
  /** The note field, over the canvas in canvas px. */
  layer: ReactNode;
  /** The canvas's text editing: which head field is open, and its handlers. */
  editingText: { id: string; field: BoxText } | null;
  onStartText: (id: string, field: BoxText) => void;
  onText: (id: string, field: BoxText, text: string | null) => void;
  onNote: (tile: string) => void;
  /** The toolbar's Text: a text box above the selection, or at the top of the canvas. */
  addText: () => void;
}

const LAYOUTS: { key: string; kind: MapBox["layout"]; columns?: 2 | 3; label: string }[] = [
  { key: "stack", kind: "stack", label: MAP_INSIDE_COPY.stack },
  { key: "across", kind: "across", label: MAP_INSIDE_COPY.across },
  { key: "grid-2", kind: "grid", columns: 2, label: MAP_INSIDE_COPY.grid(2) },
  { key: "grid-3", kind: "grid", columns: 3, label: MAP_INSIDE_COPY.grid(3) },
];
const SIDES: { key: string; side: MapBox["notesSide"] | null; label: string }[] = [
  { key: "notes-left", side: "left", label: MAP_INSIDE_COPY.notesLeft },
  { key: "notes-right", side: "right", label: MAP_INSIDE_COPY.notesRight },
  { key: "notes-off", side: null, label: MAP_INSIDE_COPY.notesOff },
];
/** How far past the width Across needs a widen may go, to land on the grid: a gutter at a time. */
const WIDEN_TRIES = [0, 12, 24, 48, 96];

export function useInside({ editor, facts, stepOf, boxName, tileName, focusTile, focusBox, announce }: InsideInput): Inside {
  const { layout, selected, geometry, measure } = editor;
  const [offer, setOffer] = useState<{ box: string; count: number } | null>(null);
  const [editingText, setEditingText] = useState<{ id: string; field: BoxText } | null>(null);
  const [noting, setNoting] = useState<string | null>(null);

  const one = selected.length === 1 ? selected[0] : null;
  const node = one ? nodeById(layout, one) : null;
  const oneBox = node?.kind === "box" ? node : null;
  const oneTile = one && !node && boxOfTile(layout, one) ? one : null;

  // A new selection, or a change to the map, ends the question; a field stays only while its box or tile is selected.
  const selectionKey = selected.join("|");
  useEffect(() => setOffer(null), [selectionKey, layout]);
  useEffect(() => {
    setEditingText((was) => (was && !selected.includes(was.id) ? null : was));
    setNoting((was) => (was && !selected.includes(was) ? null : was));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey]);

  /* ── Part 1: layout ── */
  const widen = useCallback(
    (boxId: string): TreeResult => {
      const box = nodeById(layout, boxId) as MapBox | null;
      const rect = geometry?.nodes[boxId];
      if (!box || !geometry || !measure || !rect) return { ok: false, reason: MAP_INSIDE_COPY.widenAsk(box?.tiles.length ?? 0) };
      const needs = acrossNeeds(box, rect.width, measure);
      if (needs === null) return setBoxLayout(layout, boxId, "across", 2, { fits: fitsOf });
      let refused: TreeResult | null = null;
      for (const side of ["right", "left"] as const) {
        const edge = sideEdge(layout, geometry, boxId, side);
        if (!edge) continue;
        for (const extra of WIDEN_TRIES) {
          const by = needs - rect.width + extra;
          const moved = moveEdges(layout, geometry, edgeChain(geometry, edge), side === "right" ? by : -by, true);
          if (!("layout" in moved)) {
            refused ??= moved;
            break;
          }
          const after = geometryOf(moved.layout, measure).nodes[boxId];
          if (after && acrossNeeds(box, after.width, measure) === null) return setBoxLayout(moved.layout, boxId, "across", 2, { fits: fitsOf });
        }
      }
      return refused ?? { ok: false, reason: MAP_INSIDE_COPY.widenAsk(box.tiles.length).replace("?", ".") };
    },
    [layout, geometry, measure],
  );
  const setLayout = (boxId: string, kind: MapBox["layout"], columns: 2 | 3, label: string) => {
    const box = nodeById(layout, boxId) as MapBox | null;
    const rect = geometry?.nodes[boxId];
    if (kind === "across" && box && rect && measure && acrossNeeds(box, rect.width, measure) !== null) {
      setOffer({ box: boxId, count: box.tiles.length });
      announce(MAP_INSIDE_COPY.widenAsk(box.tiles.length));
      return;
    }
    editor.apply(setBoxLayout(layout, boxId, kind, columns, { fits: fitsOf }), MAP_INSIDE_COPY.laidOut(boxName(boxId), label));
  };
  const acceptWiden = () => {
    if (!offer) return;
    const { box, count } = offer;
    setOffer(null);
    if (editor.apply(widen(box), MAP_INSIDE_COPY.widened(boxName(box), count))) focusBox(box);
  };

  /* ── Part 2 and 3: reorder and indent by key ── */
  const reorderBy = (tile: string, by: 1 | -1) => {
    const box = boxOfTile(layout, tile);
    if (!box) return;
    const next = nextSlot(box, tile, by, facts, tileName);
    if ("reason" in next) return editor.refuse(next.reason);
    if (editor.apply(reorderTile(layout, tile, next.index, facts), MAP_INSIDE_COPY.movedTo(tileName(tile), next.index + 1, box.tiles.length))) focusTile(tile);
  };
  const indentBy = (tile: string, by: 1 | -1) => {
    const result = indentTile(layout, tile, by);
    const level = "layout" in result ? (boxOfTile(result.layout, tile)?.indent[tile] ?? 0) : 0;
    if (editor.apply(result, by === 1 ? MAP_INSIDE_COPY.indented(tileName(tile), level) : MAP_INSIDE_COPY.outdented(tileName(tile), level))) focusTile(tile);
  };
  const onKey: Inside["onKey"] = (event, at) => {
    if (event.ctrlKey || event.metaKey) return false;
    if (at.tile) {
      const arrow = event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : 0;
      if (event.altKey && arrow) return reorderBy(at.tile, arrow), true;
      // Tab indents only in a Stack, so elsewhere it still leaves the tile.
      if (!event.altKey && event.key === "Tab" && boxOfTile(layout, at.tile)?.layout === "stack") return indentBy(at.tile, event.shiftKey ? -1 : 1), true;
      return false;
    }
    if (at.box && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "e") {
      setEditingText({ id: at.box, field: "title" });
      return true;
    }
    return false;
  };

  /* ── Part 2 and 3: by pointer, for `useMoving` ── */
  const judged = useRef<{ layout: MapLayout; places: Map<string, Drop | null> } | null>(null);
  const within: Inside["within"] = (tile, pointer, start) => {
    if (!geometry) return undefined;
    const box = boxOfTile(layout, tile);
    if (!box) return undefined;
    const index = slotIndexAt(layout, geometry, tile, pointer);
    if (index === null) return undefined;
    const at = box.tiles.indexOf(tile);
    const step = box.layout === "stack" && index === at && Math.abs(pointer.x - start.x) >= INDENT_STEP ? (pointer.x > start.x ? 1 : -1) : 0;
    if (index === at && !step) return null;
    const key = step ? `indent:${step}` : `at:${index}`;
    if (judged.current?.layout !== layout) judged.current = { layout, places: new Map() };
    const known = judged.current.places;
    if (known.has(key)) return known.get(key) as Drop | null;
    const result = editor.check(step ? indentTile(layout, tile, step as 1 | -1) : reorderTile(layout, tile, index, facts));
    const level = "layout" in result ? (boxOfTile(result.layout, tile)?.indent[tile] ?? 0) : 0;
    const sentence = step ? (step === 1 ? MAP_INSIDE_COPY.indented(tileName(tile), level) : MAP_INSIDE_COPY.outdented(tileName(tile), level)) : MAP_INSIDE_COPY.movedTo(tileName(tile), index + 1, box.tiles.length);
    const place: Drop = "layout" in result ? { target: `${box.id}#${key}`, kind: "within", allowed: true, result: result.layout, sentence } : { target: `${box.id}#${key}`, kind: "within", allowed: false, reason: result.reason };
    known.set(key, place);
    return place;
  };

  /* ── Part 4: Show ── */
  const tileStep = oneTile ? stepOf(oneTile) : undefined;
  const tileBox = oneTile ? boxOfTile(layout, oneTile) : null;
  const parts = tileStep ? tilePartsOf(tileStep) : [];
  const shown = tileStep && tileBox ? shownParts(tileStep, tileBox.show[tileStep.id]) : [];
  const toggle = (part: MapTilePart) => {
    if (!tileStep) return;
    const on = !shown.includes(part);
    const word = MAP_INSIDE_COPY.parts[part];
    editor.apply(toggleShow(layout, tileStep, part, on), on ? MAP_INSIDE_COPY.shown(word, tileName(tileStep.id)) : MAP_INSIDE_COPY.hidden(word, tileName(tileStep.id)));
  };

  const bar =
    parts.length || offer ? (
      <>
        {parts.map((part) => (
          <ShowBox key={part} part={part} checked={shown.includes(part)} onToggle={() => toggle(part)} />
        ))}
        {offer && oneBox?.id === offer.box ? (
          <Button variant="ghost" size={28} fontSize={13} data-testid="map-widen" onClick={acceptWiden} style={{ padding: "0 8px", color: t.text }}>
            {MAP_INSIDE_COPY.widen}
          </Button>
        ) : null}
      </>
    ) : null;

  /* ── Part 5: titles, explanations and notes ── */
  const onStartText = useCallback((id: string, field: BoxText) => setEditingText({ id, field }), []);
  const onText: Inside["onText"] = (id, field, value) => {
    setEditingText(null);
    focusBox(id);
    if (value === null) return;
    const box = nodeById(layout, id) as MapBox | null;
    const was = (field === "title" ? box?.title : box?.explanation) ?? "";
    if (value === was) return;
    // The sentence names the box as it is called now, before a new title takes over.
    const name = boxName(id);
    if (field === "title") editor.apply(setTitle(layout, id, value), value ? MAP_INSIDE_COPY.titled(name) : MAP_INSIDE_COPY.titleCleared(name));
    else editor.apply(setExplanation(layout, id, value), value ? MAP_INSIDE_UI_COPY.explained(name) : MAP_INSIDE_UI_COPY.explanationCleared(name));
  };
  const onNote = useCallback((tile: string) => {
    editor.select(tile);
    setNoting(tile);
  }, [editor]);
  const commitNote = (tile: string, value: string | null) => {
    setNoting(null);
    focusTile(tile);
    const box = boxOfTile(layout, tile);
    if (value === null || !box || value === (box.notes[tile] ?? "")) return;
    const side = box.notesSide ?? (geometry ? roomierSide(geometry, box.id) : "right");
    editor.apply(setNote(layout, tile, value, side), value ? MAP_INSIDE_COPY.noted(tileName(tile)) : MAP_INSIDE_COPY.noteRemoved(tileName(tile)));
  };

  /* ── Part 6: text boxes ── */
  const addText = () => {
    const target = one ? (node ? one : (boxOfTile(layout, one)?.id ?? null)) : null;
    const result = addTextBox(layout, target, { fits: fitsOf });
    if (!editor.apply(result, MAP_INSIDE_COPY.textAdded) || !("layout" in result)) return;
    const id = result.changed[0];
    editor.select(id);
    setEditingText({ id, field: "title" });
  };

  /* ── the ··· menu ── */
  const more: MoreItem[] = [];
  if (oneBox) {
    if (oneBox.tiles.length > 0) {
      for (const each of LAYOUTS) {
        const checked = oneBox.layout === each.kind && (each.kind !== "grid" || (oneBox.gridColumns ?? 2) === each.columns);
        more.push({ key: each.key, label: each.label, testId: `map-layout-${each.key}`, reason: null, checked, onSelect: () => (checked ? undefined : setLayout(oneBox.id, each.kind, each.columns ?? 2, each.label)) });
      }
      for (const each of SIDES) {
        const checked = (oneBox.notesSide ?? null) === each.side;
        more.push({
          key: each.key,
          label: each.label,
          testId: `map-${each.key}`,
          reason: null,
          checked,
          onSelect: () => (checked ? undefined : void editor.apply(setNotesSide(layout, oneBox.id, each.side, { fits: fitsOf }), MAP_INSIDE_COPY.notesSet(boxName(oneBox.id), each.label))),
        });
      }
    }
    more.push({ key: "edit-title", label: MAP_INSIDE_UI_COPY.editTitle, testId: "map-edit-title", reason: null, onSelect: () => setEditingText({ id: oneBox.id, field: "title" }) });
    more.push({
      key: "box-explanation",
      label: oneBox.explanation ? MAP_INSIDE_UI_COPY.editExplanation : MAP_INSIDE_UI_COPY.addExplanation,
      testId: "map-box-explanation-edit",
      reason: null,
      onSelect: () => setEditingText({ id: oneBox.id, field: "explanation" }),
    });
  }
  if (oneTile && tileBox) {
    more.push({ key: "note", label: tileBox.notes[oneTile] ? MAP_INSIDE_UI_COPY.editNote : MAP_INSIDE_UI_COPY.addNote, testId: "map-add-note", reason: null, onSelect: () => setNoting(oneTile) });
  }

  /* ── the note field, over the canvas ── */
  const noteBox = noting ? boxOfTile(layout, noting) : null;
  const slot = noting ? geometry?.tiles[noting] : undefined;
  let layer: ReactNode = null;
  if (noting && noteBox && slot && geometry) {
    const at = geometry.notes[noting];
    const side = noteBox.notesSide ?? roomierSide(geometry, noteBox.id);
    const width = at?.width ?? Math.min(NOTE_WIDTH, slot.width);
    const place: CSSProperties = at ? { left: at.x, top: at.y, width } : { left: side === "right" ? slot.x + slot.width - width : slot.x, top: slot.y + LEADER_DROP - 11, width };
    layer = (
      <div style={{ position: "absolute", zIndex: 3, ...place, pointerEvents: "auto" }}>
        <ExplanationField
          value={noteBox.notes[noting] ?? ""}
          label={MAP_INSIDE_UI_COPY.noteOf(tileName(noting))}
          placeholder={MAP_INSIDE_UI_COPY.addNote}
          limit={MAP_LIMITS.note}
          testId="map-note-field"
          onCommit={(text) => commitNote(noting, text)}
          onCancel={() => commitNote(noting, null)}
        />
      </div>
    );
  }

  const note = offer && oneBox?.id === offer.box ? MAP_INSIDE_COPY.widenAsk(offer.count) : null;
  return { bar, more, note, onKey, within, layer, editingText, onStartText, onText, onNote, addText };
}

/** A Show checkbox on a tile's bar: a button with the checkbox role, so the bar's arrow keys reach it like its other controls. */
function ShowBox({ part, checked, onToggle }: { part: MapTilePart; checked: boolean; onToggle: () => void }) {
  const word = MAP_INSIDE_COPY.parts[part];
  return (
    <Button variant="ghost" size={28} fontSize={13} role="checkbox" aria-checked={checked} aria-label={MAP_INSIDE_UI_COPY.show(word)} data-testid={`map-show-${part}`} onClick={onToggle} style={{ padding: "0 8px", color: t.text, gap: 6 }}>
      <span
        aria-hidden="true"
        style={{ width: SHOW_BOX.size, height: SHOW_BOX.size, boxSizing: "border-box", borderRadius: SHOW_BOX.radius, border: `1.5px solid ${checked ? t.evidence : t.label}`, background: checked ? t.evidence : "transparent", flexShrink: 0 }}
      />
      {word}
    </Button>
  );
}
