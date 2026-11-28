/* MS-11 — lines and two-way arrows in the editor (`08-lines.png`, `04-order-and-two-way.png`). The pure sums are in
   `mapLines.ts` (hiding, the gutters a middle segment can move to) and `mapOrder.ts` (adding, sliding level, suggesting and
   fixing two-way arrows); this is the editor's side of them. Every change goes through `editor.apply`: one undo step each,
   said in the live region. Nothing here adds or removes a link of the build.

   SELECTING. A line or a two-way arrow is selected by a click on its 9 px hit stroke (`MapCanvas`), or from a selected tile
   with L (each press points at the tile's next line, said aloud) and Enter. The editor's selection holds boxes and tiles, so
   the line's selection lives here beside it: choosing a line clears the editor's, choosing anything else clears the line's.
   A line's floating bar says its sentences ("Prompt 3 uses Prompt 4") and has Hide, and Reset once it was moved; a two-way
   arrow's has Remove.

   HIDING. Hide puts a line's links in `hiddenLinks`. The toolbar's counter ("2 links hidden") shows while any is hidden and
   opens the list, with Show for each and Show all. Readers see the same count under the map (`MapCanvas`).

   MOVING A MIDDLE SEGMENT. A selected line's middle segment has a handle; dragging it shows every gutter the line could run
   through instead (`gutterChoices`), and a drop on one stores `linkGutters[id]`. With the line selected, the arrow keys move
   it to the next gutter that way.

   TWO-WAY ARROWS. Arrow ▾ Two-way turns the pointer into a crosshair over the canvas: press on a tile or a box and drag to
   another. While it runs, every possible end is marked: allowed ones outlined in `t.evidence`, refused ones dimmed, with the
   reason when the pointer is over one. A release on an allowed end adds the arrow when the two are level; when they aren't,
   the moving end is selected and its bar asks "Slide Session 2 level with Session 1?" (Slide applies `slideToLevel` and adds
   the arrow as one step). By keyboard: with Two-way on, A on a selected tile or box marks one end, and A on another adds.
   Where two sessions ran side by side and nothing joins them yet, one suggestion shows above the canvas until it is added
   or dismissed (`twoWayDismissed`). */

import * as Menu from "@radix-ui/react-dropdown-menu";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import type { Step } from "@/lib/build/graph";
import { geometryOf, type MapGeometry, type Rect } from "@/lib/build/mapGeometry";
import { boxes, boxOfTile, type MapEnd, type MapLayout } from "@/lib/build/mapLayout";
import { gutterChoices, hideLine, MAP_LINES_COPY, mapLinks, middleSegment, routeLines, setLinkGutter, showAllLines, showLine, type MapLine, type MapRoute } from "@/lib/build/mapLines";
import { addTwoWay, dismissTwoWay, MAP_ORDER_COPY, removeTwoWay, slideToLevel, twoWaySuggestion, type OrderFacts } from "@/lib/build/mapOrder";
import type { MapPieceLike } from "@/lib/build/sessionMap";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import type { ListResult } from "./buildListModel";
import { GUTTER_CHOICE, GUTTER_CHOICE_ON, LINE_EDIT, TWO_WAY_END, TWO_WAY_END_REFUSED } from "./canvasRecipes";
import { MenuContent } from "./ComposeMenu";
import { twoWayId } from "./MapCanvas";
import { RecipeButton } from "./modalRecipes";
import { ellipsis, menuItem, menuSurface, text } from "./refinedStyles";
import type { MapEditor } from "./useMapEditor";

/** Every string the line tools say. */
export const MAP_LINE_TOOLS_COPY = {
  hide: "Hide",
  show: "Show",
  showAll: "Show all",
  reset: "Reset",
  remove: "Remove",
  hiddenList: "Hidden links",
  lineHidden: (name: string) => `Line hidden: ${name}.`,
  lineShown: (name: string) => `Line shown: ${name}.`,
  allShown: (count: number) => (count === 1 ? "1 line shown." : `${count} lines shown.`),
  moved: "Line moved to another gutter.",
  reset_: "Line back where the map routes it.",
  noOtherGutter: "This line has no other gutter to run through.",
  noGutterThatWay: "No gutter that way.",
  // L from a tile.
  pointing: (name: string, at: number, of: number) => `${name}. Line ${at} of ${of}. Enter selects it.`,
  noLines: (tile: string) => `${tile} has no lines.`,
  // Two-way.
  arrow: "Arrow",
  arrowMenu: "Arrow tools",
  twoWay: "Two-way",
  twoWayOn: "Two-way arrow: drag from one tile or box to another, or press A on each.",
  twoWayOff: "Select.",
  twoWayName: (a: string, b: string) => `${a} and ${b} at the same time`,
  added: (a: string, b: string) => `Two-way arrow added between ${a} and ${b}.`,
  removed: (a: string, b: string) => `Two-way arrow between ${a} and ${b} removed.`,
  slideAsk: (mover: string, other: string) => `Slide ${mover} level with ${other}?`,
  slide: "Slide",
  cancel: "Cancel",
  slid: (mover: string, other: string) => `${mover} slid level with ${other}, and a two-way arrow added.`,
  notAdded: "No arrow added.",
  firstEnd: (name: string) => `Two-way arrow from ${name}. Select the other end and press A.`,
  suggest: (a: string, b: string) => `${a} and ${b} ran side by side. Add a two-way arrow?`,
  add: "Add",
  dismiss: "Dismiss",
  dismissed: "Suggestion dismissed.",
};

export interface LinesInput {
  editor: MapEditor;
  facts: OrderFacts;
  steps: Step[];
  files: MapPieceLike[];
  results: ListResult[];
  /** Pairs of session keys the build's stages say ran side by side. */
  sideBySide: readonly (readonly [string, string])[];
  /** What a two-way arrow's end is called: "Prompt 4", "Session 2". */
  endName: (end: MapEnd) => string;
  /** What a tile is called: "Tile 5". */
  tileName: (id: string) => string;
  toCanvas: (clientX: number, clientY: number) => { x: number; y: number };
  pointerAt: (x: number, y: number) => { x: number; y: number };
  focusCanvas: () => void;
  announce: (message: string) => void;
}

export interface LineTools {
  /** The line or two-way arrow selected (`MapLine.id` or `twoWayId(index)`), for the canvas. */
  selected: string | null;
  /** The line L points at. */
  marked: string | null;
  select: (id: string) => void;
  /** A click on the canvas (anything but a line) ends a line's selection. */
  clear: () => void;
  /** The Arrow tool's choice: Two-way, or none (Select). */
  tool: "twoWay" | null;
  setTool: (tool: "twoWay" | null) => void;
  /** The toolbar's Arrow ▾ and the hidden-links counter. */
  toolbar: ReactNode;
  /** The floating bar for a selected line or arrow, in canvas px. */
  bar: { rect: { x: number; y: number; right: number; bottom: number }; name: string; tools: ReactNode } | null;
  /** On the selection's own bar: the Slide question and its buttons. */
  offer: { note: string; tools: ReactNode } | null;
  /** Over the canvas, in canvas px: the middle segment's handle and gutters, the Two-way tool's ends. */
  layer: ReactNode;
  /** Above the canvas: the one suggested arrow. */
  suggestion: ReactNode;
  /** L, Enter, A, the arrows on a selected line, and Escape. True when one was used. */
  onKey: (event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">, at: { tile: string | null; box: string | null; inBar: boolean }) => boolean;
}

const twoWayIndex = (id: string | null): number | null => (id?.startsWith("two-way:") ? Number(id.slice("two-way:".length)) : null);
const endId = (end: MapEnd) => ("tile" in end ? end.tile : end.box);
const inside = (rect: Rect, at: { x: number; y: number }, reach = 0) => at.x >= rect.x - reach && at.x <= rect.x + rect.width + reach && at.y >= rect.y - reach && at.y <= rect.y + rect.height + reach;

/** The rectangle round a drawn line's points. */
function boundsOf(points: readonly { x: number; y: number }[]) {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return { x: Math.min(...xs), y: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

export function useLines({ editor, facts, steps, files, results, sideBySide, endName, tileName, toCanvas, pointerAt, focusCanvas, announce }: LinesInput): LineTools {
  const { layout, geometry, measure, selected: chosen } = editor;
  const [line, setLine] = useState<string | null>(null);
  const [marked, setMarked] = useState<{ tile: string; id: string } | null>(null);
  const [tool, setToolState] = useState<"twoWay" | null>(null);
  /** The Two-way drag: where it started, where the pointer is, and the end under it. */
  const [drawing, setDrawing] = useState<{ from: MapEnd; ends: { end: MapEnd; rect: Rect; reason: string | null }[]; pointer: { x: number; y: number }; over: MapEnd | null } | null>(null);
  /** By keyboard: the first end marked with A. */
  const [firstEnd, setFirstEnd] = useState<MapEnd | null>(null);
  /** A middle segment being dragged: the gutters it may go to and the one under the pointer. */
  const [segment, setSegment] = useState<{ choices: number[]; over: number | null } | null>(null);
  const [offer, setOffer] = useState<{ a: MapEnd; b: MapEnd; mover: MapEnd; other: MapEnd; result: MapLayout; on: MapLayout } | null>(null);

  /* ── the lines as drawn ── */
  const lines = useMemo<MapLine[]>(() => mapLinks(steps, files, layout, results), [steps, files, layout, results]);
  const routes = useMemo<MapRoute[]>(() => (geometry ? routeLines(geometry, lines, layout) : []), [geometry, lines, layout]);
  const lineById = useMemo(() => new Map(lines.map((each) => [each.id, each])), [lines]);
  const hidden = useMemo(() => lines.filter((each) => each.hidden), [lines]);

  /* ── selection ── */
  // Anything the editor selects ends a line's selection; a line no longer drawn is no longer selected.
  const selectionKey = chosen.join("|");
  useEffect(() => {
    if (chosen.length) setLine(null);
    setMarked((was) => (was && chosen.length === 1 && chosen[0] === was.tile ? was : null));
  }, [selectionKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const index = twoWayIndex(line);
  const route = line && index === null ? routes.find((each) => each.id === line) : undefined;
  const pair = index !== null ? layout.twoWay[index] : undefined;
  const live = line !== null && (route !== undefined || (pair !== undefined && geometry !== null));
  // Only once the canvas has drawn the layout: between a change and its drawing there is no geometry to judge by.
  useEffect(() => {
    if (line && geometry && !live) setLine(null);
  }, [line, live, geometry]);

  const select = useCallback(
    (id: string) => {
      editor.select(null);
      setLine(id);
      setMarked(null);
      focusCanvas();
    },
    [editor, focusCanvas],
  );
  const clear = useCallback(() => setLine(null), []);
  const setTool = useCallback(
    (next: "twoWay" | null) => {
      setToolState(next);
      setDrawing(null);
      setFirstEnd(null);
      announce(next ? MAP_LINE_TOOLS_COPY.twoWayOn : MAP_LINE_TOOLS_COPY.twoWayOff);
    },
    [announce],
  );

  /* ── hiding ── */
  const lineName = (each: MapLine) => each.sentences.join(". ");
  const hide = (each: MapLine) => {
    if (editor.apply(hideLine(layout, each), MAP_LINE_TOOLS_COPY.lineHidden(lineName(each)))) {
      setLine(null);
      focusCanvas();
    }
  };
  const show = (each: MapLine) => editor.apply(showLine(layout, each), MAP_LINE_TOOLS_COPY.lineShown(lineName(each)));
  const showAll = () => editor.apply(showAllLines(layout), MAP_LINE_TOOLS_COPY.allShown(hidden.length));

  /* ── the middle segment ── */
  const moveTo = (each: MapLine, gutter: number | null) => {
    if (!geometry) return false;
    return editor.apply(setLinkGutter(layout, geometry, each, gutter), gutter === null ? MAP_LINE_TOOLS_COPY.reset_ : MAP_LINE_TOOLS_COPY.moved);
  };
  const dragSegment = useRef<{ line: MapLine; choices: number[]; over: number | null } | null>(null);
  const onPressSegment = (event: ReactPointerEvent<HTMLElement>) => {
    const each = line ? lineById.get(line) : undefined;
    if (!each || !geometry || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const choices = gutterChoices(geometry, each, layout);
    if (!choices.length) {
      const at = toCanvas(event.clientX, event.clientY);
      editor.refuse(MAP_LINE_TOOLS_COPY.noOtherGutter, { pointer: pointerAt(at.x, at.y) });
      return;
    }
    dragSegment.current = { line: each, choices, over: null };
    setSegment({ choices, over: null });
    const move = (moved: PointerEvent) => {
      const held = dragSegment.current;
      if (!held) return;
      const at = toCanvas(moved.clientX, moved.clientY);
      const over = held.choices.find((gutter) => inside(geometry.gutters[gutter], at, LINE_EDIT.reach)) ?? null;
      if (over !== held.over) {
        held.over = over;
        setSegment({ choices: held.choices, over });
      }
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const held = dragSegment.current;
      dragSegment.current = null;
      setSegment(null);
      if (held && held.over !== null) moveTo(held.line, held.over);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("pointercancel", up, { passive: true });
  };
  /** The arrow keys on a selected line: its middle segment to the nearest gutter that way. */
  const stepSegment = (key: string): boolean => {
    const each = line ? lineById.get(line) : undefined;
    if (!each || !route || !geometry) return false;
    const middle = middleSegment(route.points);
    if (!middle) return false;
    const along = middle.vertical ? key === "ArrowLeft" || key === "ArrowRight" : key === "ArrowUp" || key === "ArrowDown";
    if (!along) return false;
    const forward = key === "ArrowRight" || key === "ArrowDown";
    const here = middle.vertical ? middle.a.x : middle.a.y;
    const centre = (gutter: number) => {
      const rect = geometry.gutters[gutter];
      return middle.vertical ? rect.x + rect.width / 2 : rect.y + rect.height / 2;
    };
    const ahead = gutterChoices(geometry, each, layout)
      .filter((gutter) => (forward ? centre(gutter) > here + 1 : centre(gutter) < here - 1))
      .sort((a, b) => Math.abs(centre(a) - here) - Math.abs(centre(b) - here));
    if (!ahead.length) {
      editor.refuse(MAP_LINE_TOOLS_COPY.noGutterThatWay);
      return true;
    }
    moveTo(each, ahead[0]);
    return true;
  };

  /* ── two-way arrows ── */
  /** Why `b` can't be the other end of an arrow from `a`; null when it can (a slide may be offered first). */
  const endRefusal = useCallback(
    (a: MapEnd, b: MapEnd): string | null => {
      if (!geometry) return MAP_ORDER_COPY.tileNotPlaced;
      const added = addTwoWay(layout, geometry, facts, a, b);
      return !("reason" in added) || added.reason === MAP_ORDER_COPY.notLevel ? null : added.reason;
    },
    [geometry, layout, facts],
  );
  /** The tile or the box under a canvas point: a tile's slot first, then a box that holds it. */
  const endAt = useCallback(
    (at: { x: number; y: number }): MapEnd | null => {
      if (!geometry) return null;
      for (const [tile, slot] of Object.entries(geometry.tiles)) if (boxOfTile(layout, tile) && inside(slot, at)) return { tile };
      for (const box of boxes(layout)) {
        const rect = geometry.nodes[box.id];
        if (rect && inside(rect, at)) return { box: box.id };
      }
      return null;
    },
    [geometry, layout],
  );
  /** Every other end of the same kind as `from`, each with the reason it is refused, or null. */
  const endsFor = useCallback(
    (from: MapEnd): { end: MapEnd; rect: Rect; reason: string | null }[] => {
      if (!geometry) return [];
      const out: { end: MapEnd; rect: Rect; reason: string | null }[] = [];
      if ("tile" in from) {
        for (const [tile, slot] of Object.entries(geometry.tiles)) if (tile !== from.tile && boxOfTile(layout, tile)) out.push({ end: { tile }, rect: slot, reason: endRefusal(from, { tile }) });
      } else {
        for (const box of boxes(layout)) {
          const rect = geometry.nodes[box.id];
          if (rect && box.id !== from.box) out.push({ end: { box: box.id }, rect, reason: endRefusal(from, { box: box.id }) });
        }
      }
      return out;
    },
    [geometry, layout, endRefusal],
  );

  /** Two ends chosen: added when level; otherwise the moving end is selected and its bar offers to slide it level. */
  const join = (a: MapEnd, b: MapEnd, at?: { x: number; y: number }) => {
    if (!geometry || !measure) return;
    const where = at ? { pointer: pointerAt(at.x, at.y) } : undefined;
    const added = addTwoWay(layout, geometry, facts, a, b);
    if (!("reason" in added)) {
      editor.apply(added, MAP_LINE_TOOLS_COPY.added(endName(a), endName(b)), where);
      return;
    }
    if (added.reason !== MAP_ORDER_COPY.notLevel) return editor.refuse(added.reason, where);
    const slid = slideToLevel(layout, measure, facts, a, b);
    if ("reason" in slid) return editor.refuse(slid.reason, where);
    // The end whose place changed is the one that slides.
    const after = geometryOf(slid.layout, measure);
    const shift = (end: MapEnd) => {
      const before = "tile" in end ? geometry.tiles[end.tile] : geometry.nodes[end.box];
      const now = "tile" in end ? after.tiles[end.tile] : after.nodes[end.box];
      return before && now ? Math.abs(now.y - before.y) + Math.abs(now.x - before.x) : 0;
    };
    const [mover, other] = shift(a) >= shift(b) ? [a, b] : [b, a];
    setOffer({ a, b, mover, other, result: slid.layout, on: layout });
    editor.select(endId(mover));
    announce(MAP_LINE_TOOLS_COPY.slideAsk(endName(mover), endName(other)));
  };
  const offerOn = offer && offer.on === layout && chosen.length === 1 && chosen[0] === endId(offer.mover) ? offer : null;
  const slide = () => {
    if (!offerOn) return;
    const next: MapLayout = { ...offerOn.result, twoWay: [...offerOn.result.twoWay, { a: offerOn.a, b: offerOn.b }] };
    if (editor.apply({ ok: true, layout: next, changed: [] }, MAP_LINE_TOOLS_COPY.slid(endName(offerOn.mover), endName(offerOn.other)))) setOffer(null);
  };
  const cancelOffer = () => {
    setOffer(null);
    announce(MAP_LINE_TOOLS_COPY.notAdded);
  };

  // The drag of a two-way arrow, from a press on the tool's layer.
  const lastReason = useRef<string | null>(null);
  const onPressTool = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const start = toCanvas(event.clientX, event.clientY);
    const from = endAt(start);
    if (!from) return;
    event.preventDefault();
    const ends = endsFor(from);
    const endOf = (at: { x: number; y: number }) => {
      const tile = ends.find((each) => "tile" in each.end && inside(each.rect, at));
      return tile ?? ends.find((each) => inside(each.rect, at)) ?? null;
    };
    lastReason.current = null;
    setDrawing({ from, ends, pointer: start, over: null });
    const move = (moved: PointerEvent) => {
      const at = toCanvas(moved.clientX, moved.clientY);
      const over = endOf(at);
      setDrawing((was) => (was ? { ...was, pointer: at, over: over?.end ?? null } : was));
      // A refused end says why while the pointer is over it.
      const reason = over?.reason ?? null;
      if (reason !== lastReason.current) {
        lastReason.current = reason;
        if (reason) editor.refuse(reason, { pointer: pointerAt(at.x, at.y) });
        else editor.clearRefusal();
      }
    };
    const up = (released: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const at = toCanvas(released.clientX, released.clientY);
      const over = endOf(at);
      setDrawing(null);
      lastReason.current = null;
      if (released.type === "pointercancel" || !over) return;
      if (over.reason) return editor.refuse(over.reason, { pointer: pointerAt(at.x, at.y) });
      editor.clearRefusal();
      join(from, over.end, at);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("pointercancel", up, { passive: true });
  };

  /* ── the suggestion ── */
  const suggested = useMemo(() => (geometry ? twoWaySuggestion(layout, geometry, facts, sideBySide) : null), [geometry, layout, facts, sideBySide]);
  const sessionName = (key: string) => facts.sessionName.get(key) ?? key;
  const suggestion = suggested ? (
    <div data-testid="map-two-way-suggestion" style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
      <p style={{ ...text(textStep.meta, 400, t.text), ...ellipsis, margin: 0, flex: "1 1 0" }}>{MAP_LINE_TOOLS_COPY.suggest(sessionName(suggested.sessions[0]), sessionName(suggested.sessions[1]))}</p>
      <RecipeButton small data-testid="map-two-way-suggestion-add" onClick={() => join(suggested.a, suggested.b)}>
        {MAP_LINE_TOOLS_COPY.add}
      </RecipeButton>
      <RecipeButton small data-testid="map-two-way-suggestion-dismiss" onClick={() => editor.apply(dismissTwoWay(layout, suggested.sessions[0], suggested.sessions[1]), MAP_LINE_TOOLS_COPY.dismissed)}>
        {MAP_LINE_TOOLS_COPY.dismiss}
      </RecipeButton>
    </div>
  ) : null;

  /* ── keys ── */
  /** A tile's lines, for L: its drawn lines in the build's order, then the two-way arrows on it or on its box. */
  const linesOfTile = (tile: string): string[] => {
    const box = boxOfTile(layout, tile)?.id;
    const own = routes.filter((each) => each.from === tile || each.to === tile).map((each) => each.id);
    const arrows = layout.twoWay.flatMap((each, at) => ([each.a, each.b].some((end) => ("tile" in end ? end.tile === tile : end.box === box)) && geometry && routesTwoWay(geometry, each) ? [twoWayId(at)] : []));
    return [...own, ...arrows];
  };
  const nameOf = (id: string): string => {
    const at = twoWayIndex(id);
    if (at !== null) {
      const each = layout.twoWay[at];
      return each ? MAP_LINE_TOOLS_COPY.twoWayName(endName(each.a), endName(each.b)) : "";
    }
    const each = lineById.get(id);
    return each ? lineName(each) : "";
  };
  const onKey: LineTools["onKey"] = (event, at) => {
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (event.key === "Escape") {
      if (drawing || segment) return true;
      if (offerOn) return cancelOffer(), true;
      if (firstEnd) return setFirstEnd(null), announce(MAP_LINE_TOOLS_COPY.notAdded), true;
      if (line) return setLine(null), true;
      if (tool) return setTool(null), true;
      return false;
    }
    if (line && plain && !at.inBar && event.key.startsWith("Arrow")) return stepSegment(event.key);
    if (plain && !event.shiftKey && (event.key === "l" || event.key === "L") && at.tile) {
      const ids = linesOfTile(at.tile);
      if (!ids.length) {
        announce(MAP_LINE_TOOLS_COPY.noLines(tileName(at.tile)));
        return true;
      }
      const was = marked && marked.tile === at.tile ? ids.indexOf(marked.id) : -1;
      const next = ids[(was + 1) % ids.length];
      setMarked({ tile: at.tile, id: next });
      announce(MAP_LINE_TOOLS_COPY.pointing(nameOf(next), ids.indexOf(next) + 1, ids.length));
      return true;
    }
    if (event.key === "Enter" && plain && marked && at.tile === marked.tile) {
      select(marked.id);
      return true;
    }
    if (tool === "twoWay" && plain && (event.key === "a" || event.key === "A") && !at.inBar) {
      const end: MapEnd | null = at.tile ? { tile: at.tile } : at.box ? { box: at.box } : null;
      if (!end) return false;
      if (!firstEnd || endId(firstEnd) === endId(end)) {
        setFirstEnd(end);
        announce(MAP_LINE_TOOLS_COPY.firstEnd(endName(end)));
        return true;
      }
      const reason = endRefusal(firstEnd, end);
      if (reason) {
        editor.refuse(reason);
        return true;
      }
      setFirstEnd(null);
      join(firstEnd, end);
      return true;
    }
    return false;
  };

  /* ── the bar ── */
  let bar: LineTools["bar"] = null;
  if (line && route) {
    const each = lineById.get(line);
    if (each) {
      bar = {
        rect: boundsOf(route.points),
        name: lineName(each),
        tools: (
          <>
            <BarButton testId="map-line-hide" onClick={() => hide(each)}>
              {MAP_LINE_TOOLS_COPY.hide}
            </BarButton>
            {each.id in layout.linkGutters ? (
              <BarButton testId="map-line-reset" onClick={() => moveTo(each, null)}>
                {MAP_LINE_TOOLS_COPY.reset}
              </BarButton>
            ) : null}
          </>
        ),
      };
    }
  } else if (line && pair && geometry && index !== null) {
    const drawn = routesTwoWay(geometry, pair);
    if (drawn) {
      bar = {
        rect: { x: drawn.x1, y: drawn.y, right: drawn.x2, bottom: drawn.y },
        name: nameOf(line),
        tools: (
          <BarButton
            testId="map-two-way-remove"
            onClick={() => {
              if (editor.apply(removeTwoWay(layout, index), MAP_LINE_TOOLS_COPY.removed(endName(pair.a), endName(pair.b)))) {
                setLine(null);
                focusCanvas();
              }
            }}
          >
            {MAP_LINE_TOOLS_COPY.remove}
          </BarButton>
        ),
      };
    }
  }

  /* ── over the canvas ── */
  const middle = route && !route.inner && !segment ? middleSegment(route.points) : null;
  const layer = (
    <>
      {segment && geometry
        ? segment.choices.map((gutter) => {
            const rect = geometry.gutters[gutter];
            return <span key={gutter} data-testid="map-gutter-choice" data-gutter={gutter} data-over={segment.over === gutter || undefined} style={{ ...GUTTER_CHOICE, ...(segment.over === gutter ? GUTTER_CHOICE_ON : null), left: rect.x, top: rect.y, width: rect.width, height: rect.height }} />;
          })
        : null}
      {middle && !tool ? (
        <span
          data-testid="map-line-middle"
          onPointerDown={onPressSegment}
          style={{
            position: "absolute",
            touchAction: "none",
            cursor: middle.vertical ? "ew-resize" : "ns-resize",
            ...(middle.vertical
              ? { left: middle.a.x - LINE_EDIT.grab / 2, top: Math.min(middle.a.y, middle.b.y), width: LINE_EDIT.grab, height: Math.abs(middle.b.y - middle.a.y) }
              : { left: Math.min(middle.a.x, middle.b.x), top: middle.a.y - LINE_EDIT.grab / 2, width: Math.abs(middle.b.x - middle.a.x), height: LINE_EDIT.grab }),
          }}
        />
      ) : null}
      {tool === "twoWay" && geometry ? (
        <div data-testid="map-two-way-tool" onPointerDown={onPressTool} style={{ position: "absolute", left: 0, top: 0, width: geometry.width, height: geometry.height, cursor: "crosshair", touchAction: "none" }}>
          {drawing ? <TwoWayEnds from={drawing.from} pointer={drawing.pointer} over={drawing.over} ends={drawing.ends} geometry={geometry} /> : null}
          {firstEnd ? <span data-testid="map-two-way-first" style={{ ...TWO_WAY_END, ...rectStyle(("tile" in firstEnd ? geometry.tiles[firstEnd.tile] : geometry.nodes[firstEnd.box]) ?? { x: 0, y: 0, width: 0, height: 0 }) }} /> : null}
        </div>
      ) : null}
    </>
  );

  /* ── the toolbar ── */
  const toolbar = (
    <>
      <Menu.Root modal={false}>
        <Menu.Trigger asChild>
          <Button variant={tool ? "secondary" : "ghost"} size={28} fontSize={12} aria-label={MAP_LINE_TOOLS_COPY.arrowMenu} aria-pressed={tool !== null} data-testid="map-tool-arrow" style={{ padding: "0 10px" }}>
            {MAP_LINE_TOOLS_COPY.arrow}
            <span aria-hidden="true">▾</span>
          </Button>
        </Menu.Trigger>
        <Menu.Portal>
          <MenuContent align="start" sideOffset={4} style={menuSurface(180)} data-testid="map-arrow-menu">
            <Menu.Item data-testid="map-tool-two-way" role="menuitemradio" aria-checked={tool === "twoWay"} onSelect={() => tool !== "twoWay" && setTool("twoWay")} style={{ ...menuItem(true, false), ...(tool === "twoWay" ? { background: t.control } : null) }}>
              {MAP_LINE_TOOLS_COPY.twoWay}
            </Menu.Item>
          </MenuContent>
        </Menu.Portal>
      </Menu.Root>
      {hidden.length ? (
        <Menu.Root modal={false}>
          <Menu.Trigger asChild>
            <Button variant="ghost" size={28} fontSize={12} data-testid="map-hidden-counter" style={{ padding: "0 10px" }}>
              {MAP_LINES_COPY.hiddenCounter(hidden.length)}
            </Button>
          </Menu.Trigger>
          <Menu.Portal>
            <MenuContent align="start" sideOffset={4} style={menuSurface(280)} data-testid="map-hidden-list" aria-label={MAP_LINE_TOOLS_COPY.hiddenList}>
              {hidden.map((each) => (
                <Menu.Item key={each.id} data-testid="map-hidden-show" data-line-id={each.id} onSelect={() => show(each)} style={{ ...menuItem(true, false), height: "auto", paddingTop: 6, paddingBottom: 6, gap: 8 }}>
                  <span style={{ ...text(textStep.meta, 400, t.text2), flex: "1 1 auto", whiteSpace: "normal" }}>{lineName(each)}</span>
                  <span style={{ flexShrink: 0 }}>{MAP_LINE_TOOLS_COPY.show}</span>
                </Menu.Item>
              ))}
              <Menu.Item data-testid="map-hidden-show-all" onSelect={showAll} style={menuItem(true, false)}>
                {MAP_LINE_TOOLS_COPY.showAll}
              </Menu.Item>
            </MenuContent>
          </Menu.Portal>
        </Menu.Root>
      ) : null}
    </>
  );

  return {
    selected: live ? line : null,
    marked: marked?.id ?? null,
    select,
    clear,
    tool,
    setTool,
    toolbar,
    bar,
    offer: offerOn
      ? {
          note: MAP_LINE_TOOLS_COPY.slideAsk(endName(offerOn.mover), endName(offerOn.other)),
          tools: (
            <>
              <BarButton testId="map-two-way-slide" onClick={slide}>
                {MAP_LINE_TOOLS_COPY.slide}
              </BarButton>
              <BarButton testId="map-two-way-cancel" onClick={cancelOffer}>
                {MAP_LINE_TOOLS_COPY.cancel}
              </BarButton>
            </>
          ),
        }
      : null,
    layer,
    suggestion,
    onKey,
  };
}

/** Where a stored arrow is drawn, when it is: as `MapCanvas` draws it, between the facing edges at the middle of the shared height. */
function routesTwoWay(geometry: MapGeometry, pair: { a: MapEnd; b: MapEnd }): { x1: number; x2: number; y: number } | null {
  const a = "tile" in pair.a ? geometry.tiles[pair.a.tile] : geometry.nodes[pair.a.box];
  const b = "tile" in pair.b ? geometry.tiles[pair.b.tile] : geometry.nodes[pair.b.box];
  if (!a || !b) return null;
  const [left, right] = a.x <= b.x ? [a, b] : [b, a];
  const top = Math.max(left.y, right.y);
  const bottom = Math.min(left.y + left.height, right.y + right.height);
  if (bottom <= top) return null;
  return { x1: left.x + left.width, x2: right.x, y: (top + bottom) / 2 };
}

const rectStyle = (rect: Rect): CSSProperties => ({ left: rect.x, top: rect.y, width: rect.width, height: rect.height });

/** While a two-way arrow is drawn: every possible end marked, and a straight line from where it started to the pointer. */
function TwoWayEnds({ from, pointer, over, ends, geometry }: { from: MapEnd; pointer: { x: number; y: number }; over: MapEnd | null; ends: { end: MapEnd; rect: Rect; reason: string | null }[]; geometry: MapGeometry }) {
  const start = "tile" in from ? geometry.tiles[from.tile] : geometry.nodes[from.box];
  return (
    <>
      {ends.map(({ end, rect, reason }) => (
        <span
          key={endId(end)}
          data-testid={reason ? "map-two-way-end-refused" : "map-two-way-end"}
          data-end={endId(end)}
          data-over={(over && endId(over) === endId(end)) || undefined}
          title={reason ?? undefined}
          style={{ ...(reason ? TWO_WAY_END_REFUSED : TWO_WAY_END), ...rectStyle(rect), pointerEvents: "none" }}
        />
      ))}
      {start ? (
        <svg aria-hidden="true" width={geometry.width} height={geometry.height} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", overflow: "visible" }}>
          <line x1={start.x + start.width / 2} y1={start.y + start.height / 2} x2={pointer.x} y2={pointer.y} stroke={t.evidence} strokeWidth={LINE_EDIT.selected} />
        </svg>
      ) : null}
    </>
  );
}

function BarButton({ children, onClick, testId }: { children: ReactNode; onClick: () => void; testId: string }) {
  return (
    <Button variant="ghost" size={28} fontSize={13} data-testid={testId} onClick={onClick} style={{ padding: "0 8px", color: t.text }}>
      {children}
    </Button>
  );
}
