/* MS-08 — moving boxes and tiles in the editor (`05-moving.png`). Constrain, then explain: a dragged thing can only settle in
   an allowed place, so the map never has to refuse a drop; a reason is given when someone rests on a blocked place.

   BY POINTER. A press on a box's head (or on a tile, or on an unplaced tile's row in "On the map") that moves `MOVE.start` px
   lifts it: a copy follows the pointer at its own size with the List's held shadow (`heldShadow`), hidden from screen readers
   and carrying no ids; where it was, nothing is drawn until it has a place. Its places are worked out once (`placesFor`).
   The place under the pointer that is allowed becomes the target, and its result is drawn in place of the layout (the
   editor's preview: one layout on screen). Places are found on the canvas as it was when the thing lifted (`spotAt` on the
   stored layout's geometry), so a place is where it was whatever the result drawn moves: the target depends only on where
   the pointer is, never on the way it came. What marks them is drawn on the boxes where they are drawn now: allowed edges
   near the pointer as 4 px `t.evidence` bars, the target box of a swap or a move in with a dashed outline. What is drawn is
   always what a drop would do: over a blocked place there is no target, the stored layout is drawn, the place is dimmed, and
   resting on it `MOVE.rest` ms shows its reason by the pointer, once; moving on clears it. Release applies the target as one
   step with its sentence; with no target (a blocked place, no place, off the canvas) nothing changes: "Not moved." Escape
   puts it back.

   BY KEY. With a box or tile selected, or an unplaced tile's row in "On the map" focused, M picks it up. The arrow keys move
   through the allowed places in reading order (`keyOrder`; for a row, the same places a drag from it offers), drawing each
   one's result. Each press says one thing: how many blocked places it skipped and the first reason not yet said in this
   pick-up ("Skipped 3 places. …"), then where it landed. Enter drops (one step), Escape puts it back.

   The last tile of a box doesn't lift: it says "Remove the box instead."

   MS-10: INSIDE ITS OWN BOX a tile's places are its box's (`within`, from `useInside`): where among the other tiles it would
   land, only where the build's order allows, marked with a line in the gap before it; a step right or left at its own place
   indents it or brings it back. A blocked place says why after a rest, as any other. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useResolvedTheme } from "@/contexts/ThemeContext";
import { geometryOf, MAP_GRID, TILE_GAP, type MapGeometry } from "@/lib/build/mapGeometry";
import { boxOfTile, MAP_LAYOUT_COPY, nodeById } from "@/lib/build/mapLayout";
import type { Drop, OrderFacts } from "@/lib/build/mapOrder";

import { canvasScope, MOVE, MOVE_BAR, MOVE_BLOCKED_BOX, MOVE_OUTLINE, moveBlockedEdge, REORDER, REORDER_LINE } from "./canvasRecipes";
import { heldShadow } from "./listNest";
import { distanceToEdge, dropSentence, keyOrder, MAP_MOVING_COPY, placeKey, placesFor, spotAt, type MovingThing } from "./mapMoving";
import type { MapEditor } from "./useMapEditor";

const { gutter: GUTTER } = MAP_GRID;

export interface MovingInput {
  editor: MapEditor;
  facts: OrderFacts;
  /** What a box is called in sentences: its title, or its session's ("Classify"). */
  boxName: (id: string) => string;
  /** What a tile is called in sentences ("Prompt 4"). */
  tileName: (id: string) => string;
  /** A pointer's place on the canvas, in canvas px. */
  toCanvas: (clientX: number, clientY: number) => { x: number; y: number };
  /** A canvas point where a refusal by the pointer is shown. */
  pointerAt: (x: number, y: number) => { x: number; y: number };
  /** The canvas's zoom: a lifted copy from the canvas is drawn at it. */
  zoom: number;
  /** The canvas background, whose paint a lifted copy from the canvas keeps. */
  background: string;
  /** Focus a box once it is drawn. */
  focusBox: (id: string) => void;
  announce: (message: string) => void;
  /**
   * MS-10: a tile's place inside its own box under the pointer (`start`: where it lifted, in canvas px): a "within" place,
   * null for no place (its own), or undefined when the pointer isn't over its box (the moves' places then).
   */
  within?: (tile: string, pointer: { x: number; y: number }, start: { x: number; y: number }) => Drop | null | undefined;
}

export interface Moving {
  /** A press on a box's head or a tile on the canvas. */
  onPress: (what: { box: string } | { tile: string }, event: ReactPointerEvent<HTMLElement>) => void;
  /** A press on an unplaced tile's row in "On the map". */
  onPressSource: (tile: string, event: ReactPointerEvent<HTMLElement>) => void;
  /** The keys: M, and while carrying the arrows, Enter and Escape. True when one was used. */
  onKey: (event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }, selected: string | null) => boolean;
  /** The keys on an unplaced tile's row in "On the map": M picks the tile up, then the arrows, Enter and Escape. */
  onSourceKey: (event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }, tile: string) => boolean;
  /** Something is lifted or picked up. */
  carrying: boolean;
  /** A box or tile lifted and not yet anywhere: the canvas draws nothing where it was. */
  lifted: string | null;
  /** Bars, outlines and dimmed places, over the canvas in canvas px. */
  layer: ReactNode;
  /** The lifted copy, following the pointer. */
  copy: ReactNode;
}

interface Carry {
  moving: MovingThing;
  via: "pointer" | "keys";
  places: Drop[];
  /** The allowed place the drop would apply. */
  target: Drop | null;
  /** By pointer: the blocked place under it. */
  over: Drop | null;
  /** By pointer: canvas px. */
  pointer: { x: number; y: number } | null;
  /** By pointer: where it lifted, canvas px (MS-10: a step right from here indents). */
  start: { x: number; y: number } | null;
  /** By key: the places in reading order, where the keys are, and the reasons already said. */
  order: Drop[];
  at: number;
  told: Set<string>;
}

interface Copy {
  el: HTMLElement;
  /** Where in the copy it was pressed, in screen px. */
  grabX: number;
  grabY: number;
  scale: number;
  canvas: boolean;
}

interface Press {
  what: MovingThing;
  el: HTMLElement;
  x: number;
  y: number;
}

/** A reason by the pointer is shown this far above the lifted copy's top, in canvas px (its line, and room). */
const REASON_ABOVE = 40;

/** Things inside a tile that keep their own press: its ··· menu, links, fields. */
const OWN_PRESS = '[aria-haspopup], a[href], input, textarea, select, [contenteditable="true"]';

export function useMoving({ editor, facts, boxName, tileName, toCanvas, pointerAt, zoom, background, focusBox, announce, within }: MovingInput): Moving {
  const [carry, setCarry] = useState<Carry | null>(null);
  const [copy, setCopy] = useState<Copy | null>(null);
  const [client, setClient] = useState<{ x: number; y: number } | null>(null);
  const press = useRef<Press | null>(null);
  /** How far below the lifted copy's top the pointer holds it, in screen px. */
  const grabbed = useRef(0);
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopListening = useRef<(() => void) | null>(null);
  const dusk = useResolvedTheme() === "dusk";

  /** The canvas as drawn: the target's result while one is shown, else the stored layout. Marks are drawn on it. */
  const drawn = useMemo<MapGeometry | null>(() => (editor.preview && editor.measure ? geometryOf(editor.preview, editor.measure) : editor.geometry), [editor.preview, editor.measure, editor.geometry]);

  const latest = useRef({ editor, carry, facts, boxName, tileName, toCanvas, pointerAt, announce, zoom, within });
  latest.current = { editor, carry, facts, boxName, tileName, toCanvas, pointerAt, announce, zoom, within };

  const nameOf = useCallback((moving: MovingThing) => ("box" in moving ? latest.current.boxName(moving.box) : latest.current.tileName("tile" in moving ? moving.tile : moving.source)), []);
  const sentenceOf = useCallback((moving: MovingThing, drop: Drop) => drop.sentence ?? dropSentence(moving, nameOf(moving), drop, latest.current.boxName(drop.target)), [nameOf]);

  const clearRest = useCallback(() => {
    if (rest.current) clearTimeout(rest.current);
    rest.current = null;
  }, []);

  /** Every way a carry ends: the listeners go, the text selection comes back. */
  const end = useCallback(() => {
    clearRest();
    stopListening.current?.();
    stopListening.current = null;
    press.current = null;
    setCarry(null);
    setCopy(null);
    setClient(null);
    if (typeof document !== "undefined") document.body.style.userSelect = "";
  }, [clearRest]);

  /** Put it back: nothing changes. */
  const putBack = useCallback(
    (say: boolean) => {
      const now = latest.current.carry;
      latest.current.editor.setPreview(null);
      latest.current.editor.clearRefusal();
      if (say && now) latest.current.announce(MAP_MOVING_COPY.putBack(nameOf(now.moving)));
      end();
    },
    [end, nameOf],
  );

  /** Apply the target as one step. */
  const drop = useCallback(
    (focus: boolean) => {
      const now = latest.current.carry;
      const { editor: state } = latest.current;
      if (!now?.target?.result) {
        state.setPreview(null);
        state.clearRefusal();
        if (now) latest.current.announce(MAP_MOVING_COPY.notMoved);
        return end();
      }
      state.clearRefusal();
      const applied = state.apply({ ok: true, layout: now.target.result, changed: [] }, sentenceOf(now.moving, now.target));
      end();
      if (applied && focus && "box" in now.moving) focusBox(now.moving.box);
    },
    [end, sentenceOf, focusBox],
  );

  /* ── by pointer ── */

  /** The pointer moved over the canvas: the place under it decides the target, or dims a blocked place. */
  const follow = useCallback(
    (now: Carry, clientX: number, clientY: number): Carry => {
      const { toCanvas: to, editor: state } = latest.current;
      // The stored layout's geometry, kept while a result is drawn in its place.
      const geometry = state.geometry;
      const pointer = to(clientX, clientY);
      if (!geometry) return { ...now, pointer };
      // MS-10: over its own box, away from its edges (which still split the tile out beside it), a tile's places are among
      // its box's tiles.
      const found = spotAt(pointer, now.places, geometry);
      const inside = "tile" in now.moving && !(found && found !== "out" && found.kind === "insert") ? latest.current.within?.(now.moving.tile, pointer, now.start ?? pointer) : undefined;
      const spot = inside !== undefined ? inside : found;
      // Only an allowed place under the pointer is a target: a blocked place, or none, draws the stored layout.
      const target = spot && spot !== "out" && spot.allowed ? spot : null;
      const over = spot && spot !== "out" && !spot.allowed ? spot : null;
      if (target !== now.target) state.setPreview(target?.result ?? null);
      if ((over && placeKey(over)) !== (now.over && placeKey(now.over))) {
        clearRest();
        state.clearRefusal();
        if (over?.reason) {
          const reason = over.reason;
          // Above the lifted copy, which covers the pointer's lower right.
          const above = Math.max(-REASON_ABOVE, pointer.y - grabbed.current / latest.current.zoom - REASON_ABOVE);
          rest.current = setTimeout(() => {
            rest.current = null;
            latest.current.editor.refuse(reason, { pointer: latest.current.pointerAt(pointer.x, above) });
          }, MOVE.rest);
        }
      }
      return { ...now, target, over, pointer };
    },
    [clearRest],
  );

  /** The press has moved far enough: lift it, or say why it can't. */
  const lift = useCallback(
    (held: Press, clientX: number, clientY: number) => {
      const { editor: state, facts: order, toCanvas: to, pointerAt: at, zoom: scale } = latest.current;
      const { layout, geometry, measure } = state;
      press.current = null;
      if (!geometry || !measure) return end();
      if ("tile" in held.what && (boxOfTile(layout, held.what.tile)?.tiles.length ?? 0) <= 1) {
        const point = to(clientX, clientY);
        state.refuse(MAP_LAYOUT_COPY.lastTile, { pointer: at(point.x, point.y) });
        return end();
      }
      state.clearRefusal();
      const places = placesFor(layout, measure, order, held.what);
      const rect = held.el.getBoundingClientRect();
      grabbed.current = held.y - rect.top;
      setCopy({ el: liftedCopy(held.el, heldShadow(dusk), rect), grabX: held.x - rect.left, grabY: held.y - rect.top, scale: "source" in held.what ? 1 : scale, canvas: !("source" in held.what) });
      setClient({ x: clientX, y: clientY });
      if (typeof document !== "undefined") document.body.style.userSelect = "none";
      const started: Carry = { moving: held.what, via: "pointer", places, target: null, over: null, pointer: null, start: to(clientX, clientY), order: [], at: -1, told: new Set() };
      setCarry(follow(started, clientX, clientY));
    },
    [dusk, end, follow],
  );

  const onWindowMove = useCallback(
    (event: PointerEvent) => {
      const held = press.current;
      if (held) {
        if (Math.hypot(event.clientX - held.x, event.clientY - held.y) < MOVE.start) return;
        return lift(held, event.clientX, event.clientY);
      }
      const now = latest.current.carry;
      if (!now || now.via !== "pointer") return;
      setClient({ x: event.clientX, y: event.clientY });
      setCarry(follow(now, event.clientX, event.clientY));
    },
    [lift, follow],
  );
  const onWindowUp = useCallback(() => {
    const now = latest.current.carry;
    if (!now || now.via !== "pointer") return end();
    // The click that ends a drag selects nothing.
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
    drop(false);
  }, [drop, end]);

  const handlers = useRef({ move: onWindowMove, up: onWindowUp });
  handlers.current = { move: onWindowMove, up: onWindowUp };
  const listen = useCallback(() => {
    stopListening.current?.();
    const move = (event: PointerEvent) => handlers.current.move(event);
    const up = () => handlers.current.up();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("pointercancel", up, { passive: true });
    stopListening.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);
  useEffect(() => () => stopListening.current?.(), []);

  const start = useCallback(
    (what: MovingThing, event: ReactPointerEvent<HTMLElement>, el: HTMLElement) => {
      if (event.button > 0 || latest.current.carry) return;
      if ((event.target as HTMLElement).closest?.(OWN_PRESS)) return;
      press.current = { what, el, x: event.clientX, y: event.clientY };
      listen();
    },
    [listen],
  );
  const onPress = useCallback<Moving["onPress"]>(
    (what, event) => {
      const el = (event.currentTarget.closest("box" in what ? "[data-box-id], [data-region-id]" : "[data-tile-id]") as HTMLElement | null) ?? event.currentTarget;
      start(what, event, el);
    },
    [start],
  );
  const onPressSource = useCallback<Moving["onPressSource"]>((tile, event) => start({ source: tile }, event, event.currentTarget), [start]);

  // Escape during a drag puts it back, wherever the focus is.
  const dragging = carry?.via === "pointer";
  useEffect(() => {
    if (!dragging) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      putBack(false);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [dragging, putBack]);

  // A change to the map from elsewhere (undo, another tool) ends a carry by key: its places were worked out for the old one.
  const layoutNow = editor.layout;
  const carriedOn = useRef(layoutNow);
  useEffect(() => {
    if (carriedOn.current === layoutNow) return;
    carriedOn.current = layoutNow;
    if (latest.current.carry?.via === "keys") end();
  }, [layoutNow, end]);

  /* ── by key ── */

  const pickUp = (moving: MovingThing): boolean => {
    const { layout, geometry, measure } = editor;
    if (!geometry || !measure) return false;
    if ("tile" in moving && (boxOfTile(layout, moving.tile)?.tiles.length ?? 0) <= 1) {
      editor.refuse(MAP_LAYOUT_COPY.lastTile);
      return true;
    }
    editor.clearRefusal();
    const places = placesFor(layout, measure, facts, moving);
    const order = keyOrder(places, layout, geometry);
    const allowed = order.filter((each) => each.allowed).length;
    if (!allowed) {
      announce(MAP_MOVING_COPY.nowhere(nameOf(moving)));
      return true;
    }
    carriedOn.current = layout;
    setCarry({ moving, via: "keys", places, target: null, over: null, pointer: null, start: null, order, at: -1, told: new Set() });
    announce(MAP_MOVING_COPY.pickedUp(nameOf(moving), allowed));
    return true;
  };
  const step = (now: Carry, by: 1 | -1) => {
    const told = new Set(now.told);
    let skipped = 0;
    let reason: string | null = null;
    let at = now.at === -1 && by === -1 ? now.order.length : now.at;
    /** One announcement a press: the count skipped and the first reason not yet said, then where it landed. */
    const say = (landed: string) => {
      const head = skipped ? [MAP_MOVING_COPY.skipped(skipped), ...(reason ? [reason] : [])] : [];
      announce([...head, landed].join(" "));
    };
    for (;;) {
      at += by;
      const place = now.order[at];
      if (!place) {
        say(MAP_MOVING_COPY.noMore);
        return setCarry({ ...now, told });
      }
      if (place.allowed) break;
      skipped += 1;
      if (!reason && place.reason && !told.has(place.reason)) {
        reason = place.reason;
        told.add(place.reason);
      }
    }
    const target = now.order[at];
    editor.setPreview(target.result ?? null);
    setCarry({ ...now, at, target, told });
    say(MAP_MOVING_COPY.at(MAP_MOVING_COPY.place(target, boxName(target.target))));
  };
  const onKey: Moving["onKey"] = (event, selected) => {
    const now = carry;
    if (now?.via === "keys") {
      if (event.key === "ArrowRight" || event.key === "ArrowDown") return step(now, 1), true;
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") return step(now, -1), true;
      if (event.key === "Enter") return drop(true), true;
      if (event.key === "Escape") return putBack(true), true;
      return false;
    }
    if (now) return false;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
    if (!plain || event.key.toLowerCase() !== "m" || !selected) return false;
    // MS-09: a frame is picked up like a box, whole.
    const moving: MovingThing | null = ["box", "region"].includes(nodeById(editor.layout, selected)?.kind ?? "") ? { box: selected } : boxOfTile(editor.layout, selected) ? { tile: selected } : null;
    return moving ? pickUp(moving) : false;
  };
  /** An unplaced tile's row: M picks the tile up; while it is carried, the same keys as on the canvas. */
  const onSourceKey: Moving["onSourceKey"] = (event, tile) => {
    if (carry?.via === "keys") return "source" in carry.moving && carry.moving.source === tile ? onKey(event, null) : false;
    if (carry) return false;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
    return plain && event.key.toLowerCase() === "m" ? pickUp({ source: tile }) : false;
  };

  /* ── drawing ── */

  const shown = carry?.via === "pointer" ? carry : null;
  /** The canvas as it was when the thing lifted, where places are found. */
  const was = editor.geometry;
  const lifted = shown && !shown.target ? ("box" in shown.moving ? shown.moving.box : "tile" in shown.moving ? shown.moving.tile : null) : null;
  const layer =
    shown && drawn && shown.pointer ? (
      <div aria-hidden="true" data-testid="map-moving-layer" style={{ position: "absolute", left: 0, top: 0, width: drawn.width, height: drawn.height, pointerEvents: "none" }}>
        {shown.places.map((place) => {
          const rect = drawn.nodes[place.target];
          const found = was?.nodes[place.target];
          if (!place.allowed || place.kind !== "insert" || !place.side || !rect || !found) return null;
          const target = shown.target === place;
          // Near the pointer as the places are found; drawn on the box where it is drawn now.
          if (!target && distanceToEdge(shown.pointer as { x: number; y: number }, found, place.side) > MOVE.reach) return null;
          return <span key={placeKey(place)} data-testid="map-drop-bar" data-place={placeKey(place)} data-target={target || undefined} style={{ ...MOVE_BAR, ...barRect(rect, place.side, drawn) }} />;
        })}
        {/* MS-10: where a tile lands among its box's tiles: a line in the gap before it, on the result drawn. */}
        {shown.target?.kind === "within" && "tile" in shown.moving && drawn.tiles[shown.moving.tile] ? (
          <span data-testid="map-reorder-line" style={{ ...REORDER_LINE, ...reorderLine(drawn, shown.moving.tile) }} />
        ) : null}
        {shown.target && shown.target.kind !== "insert" && shown.target.kind !== "within" && drawn.nodes[shown.target.target] ? (
          <span data-testid="map-drop-outline" data-place={placeKey(shown.target)} style={{ ...MOVE_OUTLINE, ...boxRect(drawn, shown.target.target) }} />
        ) : null}
        {/* A blocked place is dimmed where the pointer rests on it: where it was found. */}
        {shown.over && was?.nodes[shown.over.target] ? (
          shown.over.kind === "insert" && shown.over.side ? (
            <span data-testid="map-drop-blocked" data-place={placeKey(shown.over)} style={{ ...moveBlockedEdge(shown.over.side === "top" || shown.over.side === "bottom"), ...barRect(was.nodes[shown.over.target], shown.over.side, was) }} />
          ) : (
            <span data-testid="map-drop-blocked" data-place={placeKey(shown.over)} style={{ ...MOVE_BLOCKED_BOX, ...boxRect(was, shown.over.target) }} />
          )
        ) : null}
      </div>
    ) : null;

  return { onPress, onPressSource, onKey, onSourceKey, carrying: carry !== null, lifted, layer, copy: shown && copy && client ? <LiftedCopy copy={copy} client={client} background={background} /> : null };
}

function swallow(event: MouseEvent) {
  event.stopPropagation();
  event.preventDefault();
}

/** Where a bar for a box's edge is drawn: 4 px, along the edge, in the middle of the gutter beside it, kept on the canvas. */
function barRect(rect: { x: number; y: number; width: number; height: number }, side: string, geometry: MapGeometry): CSSProperties {
  const half = MOVE.bar / 2;
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max - MOVE.bar);
  if (side === "left" || side === "right") {
    const middle = side === "left" ? rect.x - GUTTER / 2 : rect.x + rect.width + GUTTER / 2;
    return { left: clamp(middle - half, geometry.width), top: rect.y, width: MOVE.bar, height: rect.height };
  }
  const middle = side === "top" ? rect.y - GUTTER / 2 : rect.y + rect.height + GUTTER / 2;
  return { left: rect.x, top: clamp(middle - half, geometry.height), width: rect.width, height: MOVE.bar };
}

/** The line before a tile where it lands: across its top in a Stack, down its left side side by side. */
function reorderLine(geometry: MapGeometry, tile: string): CSSProperties {
  const slot = geometry.tiles[tile];
  const box = geometry.nodes[slot.box];
  const stacked = !box || Object.values(geometry.tiles).every((other) => other.box !== slot.box || other === slot || Math.abs(other.y - slot.y) > 0.5);
  const gap = TILE_GAP / 2;
  return stacked
    ? { left: slot.x, top: slot.y - gap - REORDER.line / 2, width: slot.width, height: REORDER.line }
    : { left: slot.x - gap - REORDER.line / 2, top: slot.y, width: REORDER.line, height: slot.height };
}

const boxRect = (geometry: MapGeometry, id: string): CSSProperties => {
  const rect = geometry.nodes[id];
  return { left: rect.x, top: rect.y, width: rect.width, height: rect.height };
};

/**
 * A copy of what was pressed, at its own size, for the pointer to carry: hidden from screen readers, with no id a test or a
 * label could find, and the List's held shadow.
 */
function liftedCopy(el: HTMLElement, shadow: string, rect: DOMRect): HTMLElement {
  const made = el.cloneNode(true) as HTMLElement;
  const strip = ["id", "data-box-id", "data-tile-id", "data-testid", "data-selected", "tabindex", "role", "aria-describedby", "aria-labelledby", "aria-label", "aria-pressed", "for"];
  for (const node of [made, ...made.querySelectorAll<HTMLElement>("*")]) strip.forEach((name) => node.removeAttribute(name));
  Object.assign(made.style, { position: "relative", left: "0px", top: "0px", margin: "0px", visibility: "visible", contentVisibility: "visible", boxShadow: shadow });
  if (!made.style.width && rect.width) made.style.width = `${rect.width}px`;
  return made;
}

function LiftedCopy({ copy, client, background }: { copy: Copy; client: { x: number; y: number }; background: string }) {
  const holder = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    holder.current?.replaceChildren(copy.el);
  }, [copy.el]);
  useLayoutEffect(() => holder.current?.setAttribute("inert", ""), []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={holder}
      aria-hidden="true"
      data-testid="map-lifted"
      style={{
        ...(copy.canvas ? canvasScope(background) : null),
        position: "fixed",
        left: client.x - copy.grabX,
        top: client.y - copy.grabY,
        zIndex: 1000,
        pointerEvents: "none",
        transform: copy.scale === 1 ? undefined : `scale(${copy.scale})`,
        transformOrigin: "0 0",
      }}
    />,
    document.body,
  );
}
