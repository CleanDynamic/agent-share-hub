/* MS-05 — the map canvas, drawn for the maker (the composer's Sessions view) and for readers (the build page). MS-06 edits it
   through `selected` and `onSelect` (the editor's state is `useMapEditor`, its chrome `MapEditor`): a box's title area or its
   empty space selects the box, Shift adds boxes, a tile selects the tile, the canvas's own background clears. Selected things
   get a 2px `t.evidence` ring; one selected box's handles are the editor's (MS-07, `MapShaping`). Boxes take the focus in reading
   order; the tiles inside are reached with the arrow keys (`MapEditor`), so they leave the tab order.

   1. MEASURE. Every tile is the List's own card (`StepTile`, README Decision 14), so heights come from the card as drawn: a
      hidden layer renders each tile once at its slot's width, and each box's head at its width, and `geometryOf` reads
      those heights. Widths never depend on heights, so one pass settles it; the layer is read in a layout effect, before
      the browser paints, and the canvas stays hidden until every size it uses is measured, so nothing jumps. A
      `ResizeObserver` on the layer catches later changes (fonts arriving).
   2. DRAW. Frames for regions, boxes with their heads, tiles in their slots, notes with leader lines, then one SVG on top
      for the build's lines (`routeLines`, MS-04) and two-way arrows. Containers never repeat (MS-07b, `drawnFrames`): a
      session holding one box draws no frame (its head's S badge stands for it, and selects it); a part and a session
      enclosing the same boxes draw one frame named "Part B · S3 Draft and send"; a box head never repeats the session its
      frame's tab names. Part frames are a 1.5px line, session frames 1px, both solid.
   3. READ. The canvas is a list of boxes in reading order (`readingOrder`, MS-03), each a group named by its title and
      session, holding its tiles as list items. Lines, frames and outlines are hidden from screen readers; each tile's
      description says what it uses and what uses it, from the lines' sentences.
   4. PAINT. The canvas's tokens are re-declared from the theme whose ink reads on its background (`canvasScope`), so the
      canvas looks the same in either theme. */

import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type MutableRefObject, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { groupKey, groupOfStep, type SessionGroup, type Step } from "@/lib/build/graph";
import { MAP_GRID, MAP_WIDTH, geometryOf, type MapGeometry, type Measure } from "@/lib/build/mapGeometry";
import { boxes, drawnFrames, type DrawnFrame, type MapBox, type MapEnd, type MapLayout, type MapLineStyle, type MapNode, type MapRegion, type MapTilePart } from "@/lib/build/mapLayout";
import { hiddenCount, mapLinks, placeLabels, routeLines, styleOfLine, type LabelItem, type LabelPlace, type MapLine, type MapRoute } from "@/lib/build/mapLines";
import { isLevel, readingOrder } from "@/lib/build/mapOrder";
import { sessionsMetaOf } from "@/lib/build/making";
import { sessionMapFor, type MapPieceLike } from "@/lib/build/sessionMap";
import { workstreamMark } from "@/lib/build/workstreams";

import type { ListResult } from "./buildListModel";
import {
  BOX,
  BOX_EXPLANATION,
  BOX_TAB,
  BOX_TITLE,
  BOX_TITLE_SIDE,
  EMPTY_HINT,
  FRAME,
  FRAME_TAB,
  LINES,
  LINE_HIT,
  LINE_LABEL,
  LINE_LABEL_CHIP,
  lineColourFor,
  lineLabelWidth,
  REMOVED_HEIGHT,
  REMOVED_SLOT,
  backgroundOf,
  boxStyle,
  SELECTION,
  SELECTION_RING,
  canvasScope,
  dotGrid,
  inkFor,
} from "./canvasRecipes";
import { t } from "@/lib/theme/tokens";
import { StepTile } from "./StepTile";

/** Every string the canvas says. */
export const MAP_CANVAS_COPY = {
  canvas: "The map",
  removed: "Removed from the build",
  session: (number: number) => `Session ${number}`,
  sessionTab: (number: number) => `S${number}`,
  textBox: "Text",
  result: "Result",
  hidden: (count: number) => (count === 1 ? "1 link is hidden on this map." : `${count} links are hidden on this map.`),
};

export interface MapCanvasProps {
  layout: MapLayout;
  steps: Step[];
  groups: SessionGroup[];
  files: MapPieceLike[];
  making: unknown;
  /** The build's Results: not steps, so given beside them (`ListResult`). */
  results?: ListResult[];
  mode: "maker" | "reader";
  /** MS-06: the editor's selection, node or tile ids. */
  selected?: readonly string[];
  /** MS-06: a box or tile chosen (`add`: with Shift), or null for the canvas's background. Given: the maker can edit. */
  onSelect?: (id: string | null, add?: boolean) => void;
  /** MS-06: the geometry drawn for `layout`, once measured, and the measure it used, for the editor's checks. */
  onGeometry?: (layout: MapLayout, geometry: MapGeometry, measure: Measure) => void;
  /** A tile clicked in reader mode: the build page opens its Full prompt window. */
  onOpenTile?: (id: string) => void;
  /** MS-07: a line in an empty box, by box id ("Drop tiles from Session 2 here"). Maker only, never saved. */
  emptyHints?: Readonly<Record<string, string>>;
  /** MS-07: said once in every box's description while editing ("Ctrl and arrows resize."). */
  boxDescription?: string;
  /** MS-08: a press on a box's head or on a tile, which may become a drag (`useMoving`). */
  onPress?: (what: { box: string } | { tile: string }, event: ReactPointerEvent<HTMLElement>) => void;
  /** MS-08: a box or tile lifted and not yet anywhere: nothing is drawn where it was. */
  lifted?: string | null;
  /**
   * MS-08b: what is being moved (a box, or tiles): its lines and two-way arrows are hidden, wherever it is drawn, until it
   * lands or goes back. Nothing marks where they were.
   */
  moving?: { box?: string; tiles: readonly string[] } | null;
  /** MS-08b: a drag is under way (moving, a split cut, an edge, a handle): the other lines are drawn at 40 %, with no labels. */
  quiet?: boolean;
  /** MS-08b: the lines selected (`line:<id>`, `two:<index>`): drawn 2 px wider in `t.evidence`. */
  selectedLines?: readonly string[];
  /** MS-08b: the line the L key has reached, drawn as selected would be until Enter selects it. */
  currentLine?: string | null;
  /** MS-08b: a line or two-way arrow clicked (with Shift: added). Given: lines can be selected. */
  onSelectLine?: (key: string, add: boolean) => void;
  /** MS-08b: what the lines drawn are, for the editor's bar and keys. */
  onLines?: (drawn: DrawnLines) => void;
}

/** MS-08b: the lines on the canvas, as drawn: build lines' routes and two-way arrows' ends, each by key, and the labels placed. */
export interface DrawnLines {
  lines: MapLine[];
  routes: MapRoute[];
  twoWay: { key: string; index: number; from: { x: number; y: number }; to: { x: number; y: number } }[];
  labels: LabelPlace[];
}

/** Sizes before anything is measured (and in a test DOM, which measures nothing). */
const ESTIMATE = { tile: 120, title: 20, explanation: 18, hint: 40 } as const;
const NOTE_WIDTH = 200;
/** A drawn frame's name tab reaches this far below the frame's top edge, and as far above it. */
const FRAME_HEAD = 8;
const FRAME_TAB_ROOM = 10;
/** MS-06: how far below the canvas wrap's top the canvas starts (the room left for a frame's tab). */
export const CANVAS_TOP = FRAME_TAB_ROOM;

/** A box head's height before it is measured: title, explanation and an empty half's line. */
const headEstimate = (box: MapBox, hint?: string) => ESTIMATE.title + (box.explanation ? ESTIMATE.explanation : 0) + (hint ? ESTIMATE.hint : 0) + BOX.headBelow;
const tileKey = (id: string, width: number, parts: readonly MapTilePart[]) => `${id}|${Math.round(width)}|${parts.join(",")}`;
const headKey = (id: string, width: number, hint?: string) => `${id}|${Math.round(width)}${hint ? "|hint" : ""}`;
const partsOf = (box: MapBox, tile: string): MapTilePart[] => box.show[tile] ?? ["text"];

interface Request { key: string; width: number }
interface TileRequest extends Request { id: string; parts: MapTilePart[] }
interface HeadRequest extends Request { box: MapBox }

/**
 * What a box's head says: its own title or the session's, the session's tab and harness, its explanation. `name` is what
 * screen readers hear, always with the session; the drawn head leaves out what its frame's tab already says.
 */
interface BoxHead { title: string; tab?: string; side?: string; explanation?: string; name: string; hint?: string }

/** The layout a reader sees: tiles the build no longer has are left out (README Decision 6). */
function withoutRemoved(layout: MapLayout, exists: (id: string) => boolean): MapLayout {
  const strip = (node: MapNode): MapNode => {
    if (node.kind === "box") return node.tiles.every(exists) ? node : { ...node, tiles: node.tiles.filter(exists) };
    if (node.kind === "region") return { ...node, child: strip(node.child) };
    return { ...node, children: node.children.map(strip) };
  };
  return { ...layout, root: strip(layout.root) };
}


const NONE: readonly string[] = [];

export function MapCanvas({ layout: stored, steps, groups, files, making, results = [], mode, selected = NONE, onSelect, onOpenTile, onGeometry, emptyHints, boxDescription, onPress, lifted = null, moving = null, quiet = false, selectedLines = NONE, currentLine = null, onSelectLine, onLines }: MapCanvasProps) {
  const reader = mode === "reader";
  const editing = !reader && Boolean(onSelect);
  const markerId = useId().replace(/:/g, "");
  const wrap = useRef<HTMLDivElement | null>(null);
  const layer = useRef<HTMLDivElement | null>(null);
  const [room, setRoom] = useState(0);
  const [tileSizes, setTileSizes] = useState<ReadonlyMap<string, number>>(new Map());
  const [headSizes, setHeadSizes] = useState<ReadonlyMap<string, number>>(new Map());

  /* ── the build ── */
  const stepById = useMemo(() => new Map(steps.map((step) => [step.id, step])), [steps]);
  const resultById = useMemo(() => new Map(results.map((result) => [result.id, result])), [results]);
  const exists = useCallback((id: string) => stepById.has(id) || resultById.has(id), [stepById, resultById]);
  const model = useMemo(() => {
    const made = sessionMapFor({ groups, steps, files, making });
    // A session's title is the maker's (`sessions_meta`) when its group has none.
    const meta = sessionsMetaOf(making);
    return { ...made, sessions: made.sessions.map((session) => (session.title ? session : { ...session, title: meta[session.key]?.title || undefined })) };
  }, [groups, steps, files, making]);
  const sessionOfTile = useMemo(() => {
    const out = new Map<string, SessionGroup>();
    for (const step of steps) {
      const group = groupOfStep(groups, step);
      if (group) out.set(step.id, group);
    }
    for (const result of results) {
      const from = steps.find((step) => step.number === result.from);
      const group = from ? out.get(from.id) : undefined;
      if (group) out.set(result.id, group);
    }
    return out;
  }, [steps, groups, results]);

  /* ── the layout at the width it is drawn ── */
  useLayoutEffect(() => {
    if (!reader) return;
    const el = wrap.current;
    if (!el) return;
    const read = () => setRoom(el.clientWidth);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [reader]);
  const layout = useMemo(() => {
    const shown = reader ? withoutRemoved(stored, exists) : stored;
    // A reader's canvas takes the reader's width, never wider than the maker's; proportions scale it (phones are MS-13's).
    const width = reader && room > 0 ? Math.max(MAP_WIDTH.min, Math.min(stored.width, room)) : stored.width;
    return width === shown.width ? shown : { ...shown, width };
  }, [stored, reader, exists, room]);

  /* ── MS-07b: which regions draw a frame ── */
  const drawn = useMemo(() => drawnFrames(layout), [layout]);
  const tabbed = useMemo(() => new Set(drawn.frames.map((frame) => frame.id)), [drawn]);

  const headOf = useCallback(
    (box: MapBox): BoxHead => {
      const group = box.tiles.map((id) => sessionOfTile.get(id)).find(Boolean);
      const session = group ? model.sessions.find((entry) => entry.key === groupKey(group)) : undefined;
      const sessionTitle = session ? (session.title ?? MAP_CANVAS_COPY.session(session.number)) : undefined;
      const onlyResults = box.tiles.length > 0 && box.tiles.every((id) => resultById.has(id));
      const title = box.title || (onlyResults ? MAP_CANVAS_COPY.result : sessionTitle) || MAP_CANVAS_COPY.textBox;
      const name = [title, session && title !== MAP_CANVAS_COPY.session(session.number) ? MAP_CANVAS_COPY.session(session.number) : null].filter(Boolean).join(", ");
      const side = onlyResults ? undefined : (session?.app ?? undefined);
      // The frame's tab already names this box's session: the head says only what the tab doesn't.
      const named = group && drawn.around[box.id]?.regions.some((region) => "session" in region.of && region.of.session === groupKey(group));
      // MS-07b: an empty half's line for the maker is part of its head, so the box is measured tall enough to show it.
      const hint = editing && box.tiles.length === 0 ? emptyHints?.[box.id] : undefined;
      if (named) return { title: box.title || (onlyResults ? MAP_CANVAS_COPY.result : ""), side, explanation: box.explanation, name, hint };
      return { title, tab: session ? MAP_CANVAS_COPY.sessionTab(session.number) : undefined, side, explanation: box.explanation, name, hint };
    },
    [sessionOfTile, model, resultById, drawn, editing, emptyHints],
  );

  /* ── 1. measure ── */
  const measured = useMemo(() => {
    const tiles: TileRequest[] = [];
    const heads: HeadRequest[] = [];
    let missing = false;
    const measure: Measure = {
      tile: (id, width, parts) => {
        if (!exists(id)) return { height: REMOVED_HEIGHT, minWidth: MAP_GRID.minBoxPx };
        const key = tileKey(id, width, parts);
        tiles.push({ key, id, width, parts });
        const height = tileSizes.get(key);
        if (height === undefined) missing = true;
        return { height: height ?? ESTIMATE.tile, minWidth: MAP_GRID.minBoxPx };
      },
      chrome: (node, width) => {
        if (node.kind === "region") return { head: tabbed.has(node.id) ? FRAME_HEAD : 0, noteWidth: NOTE_WIDTH };
        const key = headKey(node.id, width, headOf(node).hint);
        heads.push({ key, box: node, width });
        const height = headSizes.get(key);
        if (height === undefined) missing = true;
        return { head: height ?? headEstimate(node, headOf(node).hint), noteWidth: NOTE_WIDTH };
      },
    };
    const geometry = geometryOf(layout, measure);
    const unique = <T extends Request>(list: T[]) => [...new Map(list.map((item) => [item.key, item])).values()];
    return { geometry, tiles: unique(tiles), heads: unique(heads), missing };
  }, [layout, exists, tileSizes, headSizes, tabbed, headOf]);
  const { geometry } = measured;
  /** The sizes measured so far, estimates for the rest: what the editor checks a step's result with. */
  const known = useMemo<Measure>(
    () => ({
      tile: (id, width, parts) => ({ height: exists(id) ? (tileSizes.get(tileKey(id, width, parts)) ?? ESTIMATE.tile) : REMOVED_HEIGHT, minWidth: MAP_GRID.minBoxPx }),
      chrome: (node, width) =>
        node.kind === "region"
          ? { head: tabbed.has(node.id) ? FRAME_HEAD : 0, noteWidth: NOTE_WIDTH }
          : { head: headSizes.get(headKey(node.id, width, headOf(node).hint)) ?? headEstimate(node, headOf(node).hint), noteWidth: NOTE_WIDTH },
    }),
    [exists, tileSizes, headSizes, tabbed, headOf],
  );
  useLayoutEffect(() => {
    if (!measured.missing) onGeometry?.(stored, geometry, known);
  }, [measured.missing, onGeometry, stored, geometry, known]);

  const readLayer = useCallback(() => {
    const el = layer.current;
    if (!el) return;
    const read = (selector: string, sizes: ReadonlyMap<string, number>, extra: number, fallback: (key: string) => number) => {
      let next: Map<string, number> | null = null;
      el.querySelectorAll<HTMLElement>(selector).forEach((item) => {
        const key = item.dataset.measure as string;
        const height = item.offsetHeight > 0 ? item.offsetHeight + extra : fallback(key);
        if (sizes.get(key) !== height) (next ??= new Map(sizes)).set(key, height);
      });
      return next;
    };
    const nextTiles = read("[data-measure-tile]", tileSizes, 0, () => ESTIMATE.tile);
    const nextHeads = read("[data-measure-head]", headSizes, BOX.headBelow, (key) => {
      const box = measured.heads.find((head) => head.key === key)?.box;
      return box ? headEstimate(box, headOf(box).hint) : ESTIMATE.title + BOX.headBelow;
    });
    if (nextTiles) setTileSizes(nextTiles);
    if (nextHeads) setHeadSizes(nextHeads);
  }, [tileSizes, headSizes, measured.heads, headOf]);
  useLayoutEffect(readLayer, [readLayer, measured.tiles, measured.heads]);
  // The measuring layer's tiles are real cards: nothing in it may take focus or a click.
  useLayoutEffect(() => layer.current?.setAttribute("inert", ""), []);
  useLayoutEffect(() => {
    const el = layer.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => readLayer());
    el.querySelectorAll("[data-measure]").forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [readLayer, measured.tiles, measured.heads]);

  /* ── numbers (README Decision 11) ── */
  const badgeOf = useCallback(
    (id: string): string | undefined => {
      if (layout.numbers === "build" || !stepById.has(id)) return undefined;
      const group = sessionOfTile.get(id);
      if (!group) return undefined;
      const position = group.stepNumbers.indexOf((stepById.get(id) as Step).number) + 1;
      const session = `S${group.number}·${position}`;
      if (layout.numbers === "session") return session;
      const part = model.parts.find((entry) => entry.sessions.includes(groupKey(group)));
      return part ? `${workstreamMark(part.index, model.labels)}·${session}` : session;
    },
    [layout.numbers, stepById, sessionOfTile, model],
  );

  /* ── lines ── */
  const lines = useMemo<MapLine[]>(() => mapLinks(steps, files, layout, results), [steps, files, layout, results]);
  /** MS-08b: the tiles drawn on screen; a line is drawn only between two of them (never into a lifted box's empty place). */
  const drawnTiles = useMemo(() => {
    const out = new Set(Object.keys(geometry.tiles));
    if (lifted) {
      out.delete(lifted);
      for (const box of boxes(layout)) if (box.id === lifted) box.tiles.forEach((tile) => out.delete(tile));
    }
    return out;
  }, [geometry, layout, lifted]);
  /** The tiles whose lines are drawn: drawn, and not being moved. */
  const linedTiles = useMemo(() => {
    if (!moving?.tiles.length) return drawnTiles;
    const out = new Set(drawnTiles);
    moving.tiles.forEach((tile) => out.delete(tile));
    return out;
  }, [drawnTiles, moving]);
  const routes = useMemo<MapRoute[]>(() => routeLines(geometry, lines, layout, { drawn: linedTiles }), [geometry, lines, layout, linedTiles]);
  const describe = useMemo(() => {
    const out = new Map<string, string[]>();
    for (const line of lines) {
      // MS-08b: a label joins its line's sentence: "Prompt 3 uses Prompt 4: feeds the rules".
      const label = styleOfLine(layout.lineStyles, line).label?.trim();
      const said = line.sentences.map((sentence, at) => (label && at === line.sentences.length - 1 ? `${sentence}: ${label}` : sentence));
      for (const end of [line.from, line.to]) out.set(end, [...(out.get(end) ?? []), ...said]);
    }
    return out;
  }, [lines, layout.lineStyles]);

  /* ── MS-08b: two-way arrows drawn, and every label placed ── */
  const twoWays = useMemo<DrawnLines["twoWay"]>(() => {
    const rectOf = (end: MapEnd) => ("tile" in end ? geometry.tiles[end.tile] : geometry.nodes[end.box]);
    const shown = (end: MapEnd) => ("tile" in end ? linedTiles.has(end.tile) : end.box !== (moving?.box ?? lifted));
    return layout.twoWay.flatMap((pair, index) => {
      const a = rectOf(pair.a);
      const b = rectOf(pair.b);
      if (!a || !b || !shown(pair.a) || !shown(pair.b) || !isLevel(geometry, pair.a, pair.b)) return [];
      const [left, right] = a.x <= b.x ? [a, b] : [b, a];
      const y = (Math.max(left.y, right.y) + Math.min(left.y + left.height, right.y + right.height)) / 2;
      return [{ key: `two:${index}`, index, from: { x: left.x + left.width, y }, to: { x: right.x, y } }];
    });
  }, [layout.twoWay, geometry, linedTiles, moving, lifted]);
  const labels = useMemo<LabelPlace[]>(() => {
    const items: LabelItem[] = [];
    const lineById = new Map(lines.map((line) => [line.id, line]));
    for (const route of routes) {
      const line = lineById.get(route.id);
      const text = line ? styleOfLine(layout.lineStyles, line).label?.trim() : undefined;
      if (text) items.push({ id: `line:${route.id}`, points: route.points, width: lineLabelWidth(text), height: LINE_LABEL.height });
    }
    for (const two of twoWays) {
      const text = layout.twoWay[two.index]?.style?.label?.trim();
      if (text) items.push({ id: two.key, points: [two.from, two.to], width: lineLabelWidth(text), height: LINE_LABEL.height });
    }
    if (!items.length) return [];
    // Frame tabs sit across a frame's top edge: labels keep off them.
    const tabs = drawn.frames.flatMap((frame) => {
      const rect = geometry.nodes[frame.id];
      const name = frameName(model, frame);
      return rect && name ? [{ x: rect.x + FRAME.tabInset, y: rect.y - FRAME_TAB_ROOM, width: lineLabelWidth(name), height: 2 * FRAME_TAB_ROOM }] : [];
    });
    return placeLabels(items, geometry, tabs);
  }, [routes, twoWays, lines, layout.lineStyles, layout.twoWay, geometry, drawn, model]);
  useLayoutEffect(() => {
    onLines?.({ lines, routes, twoWay: twoWays, labels });
  }, [onLines, lines, routes, twoWays, labels]);

  /* ── reading order ── */
  const order = useMemo(() => readingOrder(geometry), [geometry]);
  const allBoxes = useMemo(() => boxes(layout), [layout]);
  const boxOrder = useMemo(() => {
    const first = (box: MapBox) => Math.min(...box.tiles.map((id) => order.indexOf(id)).filter((at) => at >= 0), Number.POSITIVE_INFINITY);
    const rect = (box: MapBox) => geometry.nodes[box.id];
    return allBoxes
      .filter((box) => rect(box))
      .sort((a, b) => first(a) - first(b) || rect(a).y - rect(b).y || rect(a).x - rect(b).x);
  }, [allBoxes, order, geometry]);

  const ink = inkFor(layout.background);
  const scope = useMemo(() => canvasScope(layout.background), [layout.background]);
  const click = useCallback((id: string) => (reader ? onOpenTile?.(id) : onSelect?.(id)), [reader, onOpenTile, onSelect]);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  // MS-06: the tiles are the List's cards, each in the tab order; on the editing canvas the boxes are, and the arrow keys reach the tiles.
  useLayoutEffect(() => {
    if (!editing) return;
    canvasRef.current?.querySelectorAll<HTMLElement>('[data-testid="map-tile"] [tabindex="0"]').forEach((el) => el.setAttribute("tabindex", "-1"));
  });
  const hidden = hiddenCount(lines);

  return (
    // The top padding leaves room for a frame's name tab, which sits across the canvas's top edge when a frame starts there.
    <div ref={wrap} data-testid="map-canvas-wrap" style={{ position: "relative", minWidth: 0, paddingTop: FRAME_TAB_ROOM }}>
      <div
        ref={canvasRef}
        data-testid="map-canvas"
        data-canvas-paint=""
        onClick={editing ? (event) => (event.target === event.currentTarget || !(event.target as HTMLElement).closest("[data-box-id]") ? onSelect?.(null) : undefined) : undefined}
        data-mode={mode}
        data-measuring={measured.missing ? "" : undefined}
        style={{
          ...scope,
          ...(layout.dotGrid ? dotGrid(ink.dots) : null),
          position: "relative",
          width: geometry.width,
          height: geometry.height,
          borderRadius: BOX.radius,
          visibility: measured.missing ? "hidden" : undefined,
        }}
      >
        <Frames layout={layout} frames={drawn.frames} geometry={geometry} model={model} ink={ink} selected={selected} onSelect={editing ? onSelect : undefined} />
        <ul aria-label={MAP_CANVAS_COPY.canvas} style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {boxOrder.map((box) => (
            <BoxItem
              key={box.id}
              box={box}
              head={headOf(box)}
              region={drawn.heads[box.id]}
              geometry={geometry}
              background={layout.background}
              reader={reader}
              exists={exists}
              stepById={stepById}
              resultById={resultById}
              steps={steps}
              order={order}
              describe={describe}
              badgeOf={badgeOf}
              selected={selected}
              onClick={click}
              onSelectBox={editing ? onSelect : undefined}
              description={editing ? boxDescription : undefined}
              onPress={editing ? onPress : undefined}
              lifted={lifted}
            />
          ))}
        </ul>
        <Lines
          geometry={geometry}
          layout={layout}
          lines={lines}
          routes={routes}
          twoWays={twoWays}
          labels={quiet ? [] : labels}
          ink={ink}
          markerId={markerId}
          quiet={quiet}
          selected={selectedLines}
          current={currentLine}
          onSelect={editing ? onSelectLine : undefined}
        />
        {reader && hidden > 0 ? <p style={VISUALLY_HIDDEN}>{MAP_CANVAS_COPY.hidden(hidden)}</p> : null}
      </div>
      <MeasuringLayer layerRef={layer} tiles={measured.tiles} heads={measured.heads} headOf={headOf} stepById={stepById} resultById={resultById} steps={steps} badgeOf={badgeOf} scope={scope} />
    </div>
  );
}

const VISUALLY_HIDDEN: CSSProperties = { position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 };

/* ── the hidden layer that measures ── */

function MeasuringLayer({
  layerRef,
  tiles,
  heads,
  headOf,
  stepById,
  resultById,
  steps,
  badgeOf,
  scope,
}: {
  layerRef: MutableRefObject<HTMLDivElement | null>;
  tiles: TileRequest[];
  heads: HeadRequest[];
  headOf: (box: MapBox) => BoxHead;
  stepById: ReadonlyMap<string, Step>;
  resultById: ReadonlyMap<string, ListResult>;
  steps: Step[];
  badgeOf: (id: string) => string | undefined;
  scope: CSSProperties;
}) {
  return (
    <div ref={layerRef} aria-hidden="true" data-canvas-paint="" data-testid="map-measure" style={{ ...scope, position: "absolute", left: 0, top: 0, width: 0, height: 0, overflow: "hidden", visibility: "hidden", pointerEvents: "none" }}>
      {tiles.map((request) => {
        const step = stepById.get(request.id);
        const result = resultById.get(request.id);
        return (
          <div key={request.key} data-measure={request.key} data-measure-tile="" style={{ width: request.width, position: "absolute" }}>
            {step ? <StepTile tile={{ step }} steps={steps} show={request.parts} badge={badgeOf(step.id)} /> : result ? <StepTile tile={{ result }} steps={steps} /> : null}
          </div>
        );
      })}
      {heads.map((request) => (
        <div key={request.key} data-measure={request.key} data-measure-head="" style={{ width: request.width - 2 * BOX.padding, position: "absolute" }}>
          <HeadText head={headOf(request.box)} measuring />
        </div>
      ))}
    </div>
  );
}

/* ── boxes ── */

/** A box's head. `onBadge`: the S badge selects the session region the box stands for (MS-07b), for the pointer. */
function HeadText({ head, onBadge, grab = false, measuring = false }: { head: BoxHead; onBadge?: () => void; grab?: boolean; measuring?: boolean }) {
  return (
    <div data-testid={measuring ? undefined : "map-box-head"} style={{ display: "flex", flexDirection: "column", gap: BOX.headGap, minWidth: 0, ...(grab ? { cursor: "grab", touchAction: "none" } : null) }}>
      <p style={{ ...BOX_TITLE, display: "flex", alignItems: "baseline", flexWrap: "wrap" }}>
        {head.tab ? (
          <span
            aria-hidden="true"
            data-testid={measuring ? undefined : "map-box-badge"}
            onClick={
              onBadge
                ? (event) => {
                    event.stopPropagation();
                    onBadge();
                  }
                : undefined
            }
            style={{ ...BOX_TAB, ...(onBadge ? { cursor: "pointer" } : null) }}
          >
            {head.tab}
          </span>
        ) : null}
        {head.title ? <span>{head.title}</span> : null}
        {head.side ? <span style={{ ...BOX_TITLE_SIDE, ...(head.title ? null : { marginLeft: 0 }) }}>{head.side}</span> : null}
      </p>
      {head.explanation ? <p style={BOX_EXPLANATION}>{head.explanation}</p> : null}
      {head.hint ? (
        <p data-testid={measuring ? undefined : "map-empty-hint"} style={EMPTY_HINT}>
          {head.hint}
        </p>
      ) : null}
    </div>
  );
}

function BoxItem({
  box,
  head,
  region,
  geometry,
  background,
  reader,
  exists,
  stepById,
  resultById,
  steps,
  order,
  describe,
  badgeOf,
  selected,
  onClick,
  onSelectBox,
  description,
  onPress,
  lifted,
}: {
  box: MapBox;
  head: BoxHead;
  /** MS-07b: the session region this box stands for, drawn with no frame of its own. */
  region?: string;
  geometry: MapGeometry;
  background: string;
  reader: boolean;
  exists: (id: string) => boolean;
  stepById: ReadonlyMap<string, Step>;
  resultById: ReadonlyMap<string, ListResult>;
  steps: Step[];
  order: string[];
  describe: ReadonlyMap<string, string[]>;
  badgeOf: (id: string) => string | undefined;
  selected: readonly string[];
  onClick: (id: string) => void;
  /** Editing: the box can be selected and focused. */
  onSelectBox?: (id: string, add?: boolean) => void;
  /** MS-07: the line an empty box shows the maker. */
  /** MS-07: the box's description, said after its name. */
  description?: string;
  /** MS-08: a press on the head or a tile, which may become a drag. */
  onPress?: MapCanvasProps["onPress"];
  /** MS-08: the box or tile lifted: kept in place, drawn as nothing. */
  lifted: string | null;
}) {
  const rect = geometry.nodes[box.id];
  const chosen = selected.includes(box.id);
  const standsFor = region !== undefined && selected.includes(region);
  /** A focus from the pointer is a click's, which selects on its own (and Shift-click must not select twice). */
  const pointer = useRef(false);
  const tiles = box.tiles.filter((id) => geometry.tiles[id] && (exists(id) || !reader)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return (
    <li
      data-testid="map-box"
      data-box-id={box.id}
      data-selected={chosen || undefined}
      role="listitem"
      tabIndex={onSelectBox ? 0 : undefined}
      onKeyDown={
        onSelectBox
          ? (event) => {
              // Space does what a click on the box does; with Shift it adds the box to the boxes selected.
              if (event.target !== event.currentTarget || event.key !== " ") return;
              event.preventDefault();
              onSelectBox(box.id, event.shiftKey);
            }
          : undefined
      }
      aria-label={onSelectBox ? head.name : undefined}
      aria-describedby={description ? `map-box-about-${box.id}` : undefined}
      onPointerDown={
        onSelectBox
          ? (event) => {
              pointer.current = true;
              // MS-08: the head's band (the padding above the head, the head, down to the first tile) lifts the box.
              const el = event.currentTarget;
              const band = (tiles.length ? Math.min(...tiles.map((id) => geometry.tiles[id].y)) : rect.y + rect.height) - rect.y;
              const scale = el.offsetHeight > 0 ? el.getBoundingClientRect().height / el.offsetHeight : 1;
              if (onPress && !(event.target as HTMLElement).closest('[data-testid="map-tile"]') && event.clientY - el.getBoundingClientRect().top < band * scale) onPress({ box: box.id }, event);
            }
          : undefined
      }
      onFocus={
        onSelectBox
          ? (event) => {
              if (event.target === event.currentTarget && !pointer.current && !chosen) onSelectBox(box.id);
              pointer.current = false;
            }
          : undefined
      }
      onClick={
        onSelectBox
          ? (event) => {
              pointer.current = false;
              if ((event.target as HTMLElement).closest('[data-testid="map-tile"]')) return;
              event.stopPropagation();
              onSelectBox(box.id, event.shiftKey);
            }
          : undefined
      }
      style={{
        ...boxStyle(box.style, background),
        ...(chosen || standsFor ? { boxShadow: SELECTION_RING } : null),
        ...(onSelectBox ? { cursor: "default" } : null),
        position: "absolute",
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        padding: BOX.padding,
        // MS-13 measures this: boxes far off screen skip their drawing, keeping their size. A selected box draws its ring
        // outside its edge, which the containment would clip.
        contentVisibility: chosen || standsFor ? undefined : "auto",
        containIntrinsicSize: `${rect.width}px ${rect.height}px`,
        ...(lifted === box.id ? { visibility: "hidden" } : null),
      }}
    >
      <section role="group" aria-label={head.name}>
        <HeadText head={head} onBadge={onSelectBox && region ? () => onSelectBox(region) : undefined} grab={Boolean(onPress)} />
        {tiles.length ? (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {tiles.map((id) => {
              const slot = geometry.tiles[id];
              const step = stepById.get(id);
              const result = resultById.get(id);
              const words = describe.get(id);
              const descriptionId = `map-tile-${box.id}-${id}`;
              return (
                <li
                  key={id}
                  data-testid="map-tile"
                  data-tile-id={id}
                  aria-describedby={words?.length ? descriptionId : undefined}
                  data-selected={selected.includes(id) || undefined}
                  role="listitem"
                  tabIndex={onSelectBox ? -1 : undefined}
                  onPointerDown={onPress && exists(id) ? (event) => onPress({ tile: id }, event) : undefined}
                  onClick={onSelectBox && !step && !result ? () => onClick(id) : undefined}
                  onKeyDown={
                    onSelectBox && !step && !result
                      ? (event) => {
                          if (event.target !== event.currentTarget || event.key !== " ") return;
                          event.preventDefault();
                          onClick(id);
                        }
                      : undefined
                  }
                  style={{ position: "absolute", left: slot.x - rect.x, top: slot.y - rect.y, width: slot.width, height: slot.height, borderRadius: SELECTION.tileRadius, ...(selected.includes(id) ? { boxShadow: SELECTION_RING } : null), ...(lifted === id ? { visibility: "hidden" } : null) }}
                >
                  {step ? (
                    <StepTile tile={{ step }} steps={steps} show={partsOf(box, id)} badge={badgeOf(id)} selected={selected.includes(id)} onSelect={onClick} />
                  ) : result ? (
                    <StepTile tile={{ result }} steps={steps} selected={selected.includes(id)} onSelect={onClick} />
                  ) : (
                    <div data-testid="map-removed-tile" style={{ ...REMOVED_SLOT, height: slot.height }}>
                      {MAP_CANVAS_COPY.removed}
                    </div>
                  )}
                  {words?.length ? (
                    <span id={descriptionId} style={VISUALLY_HIDDEN}>
                      {words.join(". ")}.
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
        {Object.entries(box.notes).map(([tile, note]) => {
          const at = geometry.notes[tile];
          if (!at) return null;
          return (
            <p key={tile} data-testid="map-note" style={{ ...BOX_EXPLANATION, position: "absolute", left: at.x - rect.x, top: at.y - rect.y, width: at.width, textAlign: at.side === "left" ? "right" : "left" }}>
              {note}
            </p>
          );
        })}
      </section>
      {description ? (
        <span id={`map-box-about-${box.id}`} style={VISUALLY_HIDDEN}>
          {description}
        </span>
      ) : null}
    </li>
  );
}

/* ── frames and outlines ── */

function Frames({
  layout,
  frames: drawn,
  geometry,
  model,
  ink,
  selected,
  onSelect,
}: {
  layout: MapLayout;
  frames: DrawnFrame[];
  geometry: MapGeometry;
  model: ReturnType<typeof sessionMapFor>;
  ink: ReturnType<typeof inkFor>;
  selected: readonly string[];
  /** Editing: a frame's tab selects its outer region (MS-07b), for the pointer. */
  onSelect?: (id: string) => void;
}) {
  const frames: ReactNode[] = [];
  for (const frame of drawn) {
    const rect = geometry.nodes[frame.id];
    if (!rect) continue;
    const part = frame.regions.some((region) => "part" in region.of);
    const name = frameName(model, frame);
    frames.push(
      <div
        key={frame.id}
        data-testid={part ? "map-part-frame" : "map-session-frame"}
        data-region-id={frame.id}
        data-selected={selected.includes(frame.id) || undefined}
        style={{
          position: "absolute",
          left: rect.x,
          top: rect.y,
          width: rect.width,
          height: rect.height,
          boxSizing: "border-box",
          borderWidth: part ? FRAME.part : FRAME.session,
          borderStyle: "solid",
          borderColor: ink.frame,
          borderRadius: FRAME.radius,
          ...(selected.includes(frame.id) ? { boxShadow: SELECTION_RING } : null),
        }}
      >
        {name ? (
          <span
            data-testid="map-frame-tab"
            onClick={
              onSelect
                ? (event) => {
                    event.stopPropagation();
                    onSelect(frame.id);
                  }
                : undefined
            }
            style={{ ...FRAME_TAB, left: FRAME.tabInset, color: ink.text, background: backgroundOf(layout.background), ...(onSelect ? { pointerEvents: "auto", cursor: "pointer" } : null) }}
          >
            {name}
          </span>
        ) : null}
      </div>,
    );
  }
  // Outlines: a session or part drawn round its loose boxes (MS-09 shapes them; here each box gets its own line).
  for (const key of layout.outlines) {
    for (const box of boxes(layout)) {
      const rect = geometry.nodes[box.id];
      const mine = box.tiles.some((id) => model.tiles[key]?.some((tile) => tile.id === id));
      if (!rect || !mine) continue;
      frames.push(
        <div key={`${key}-${box.id}`} data-testid="map-outline" style={{ position: "absolute", left: rect.x - 4, top: rect.y - 4, width: rect.width + 8, height: rect.height + 8, boxSizing: "border-box", border: `${FRAME.session}px dashed ${ink.frame}`, borderRadius: BOX.radius + 4 }} />,
      );
    }
  }
  return (
    <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {frames}
    </div>
  );
}

/** A frame's tab: its regions' names, "Part B · S3 Draft and send". */
function frameName(model: ReturnType<typeof sessionMapFor>, frame: DrawnFrame): string {
  const nameOf = (region: MapRegion) =>
    region.title ?? ("part" in region.of ? model.parts.find((entry) => entry.key === (region.of as { part: string }).part)?.label : sessionName(model, (region.of as { session: string }).session));
  return frame.regions.map(nameOf).filter(Boolean).join(" · ");
}

function sessionName(model: Pick<ReturnType<typeof sessionMapFor>, "sessions">, key: string): string | undefined {
  const session = model.sessions.find((entry) => entry.key === key);
  return session ? [MAP_CANVAS_COPY.sessionTab(session.number), session.title].filter(Boolean).join(" ") : undefined;
}

/* ── lines and two-way arrows ── */

function Lines({
  geometry,
  layout,
  lines,
  routes,
  twoWays,
  labels,
  ink,
  markerId,
  quiet,
  selected,
  current,
  onSelect,
}: {
  geometry: MapGeometry;
  layout: MapLayout;
  lines: MapLine[];
  routes: MapRoute[];
  /** MS-08b: the two-way arrows drawn (both ends drawn and level). */
  twoWays: DrawnLines["twoWay"];
  labels: LabelPlace[];
  ink: ReturnType<typeof inkFor>;
  markerId: string;
  quiet: boolean;
  selected: readonly string[];
  current: string | null;
  onSelect?: (key: string, add: boolean) => void;
}) {
  const lineById = useMemo(() => new Map(lines.map((line) => [line.id, line])), [lines]);
  /** Each line's paint: the maker's colour and width (README Decision 18), `t.evidence` and 2 px wider while selected. */
  const paintOf = (key: string, style: MapLineStyle, fallback: { colour: string; width: number }) => {
    const chosen = selected.includes(key) || current === key;
    const colour = chosen ? t.evidence : style.color ? lineColourFor(style.color, layout.background) : fallback.colour;
    const own = style.width ?? fallback.width;
    const width = own + (chosen ? LINE_HIT.selectedExtra : 0);
    // The arrowhead grows with the maker's thickness, never with a selection's extra width.
    return { colour, width, head: own, chosen, base: style.color ? lineColourFor(style.color, layout.background) : fallback.colour };
  };
  const drawnRoutes = routes.map((route) => {
    const line = lineById.get(route.id);
    const style = line ? styleOfLine(layout.lineStyles, line) : {};
    return { route, key: `line:${route.id}`, style, paint: paintOf(`line:${route.id}`, style, { colour: ink.line, width: LINES.width }) };
  });
  const drawnTwoWays = twoWays.map((two) => {
    const style = layout.twoWay[two.index]?.style ?? {};
    return { two, style, paint: paintOf(two.key, style, { colour: LINES.twoWayColour, width: LINES.twoWay }) };
  });
  // One arrowhead per colour and width drawn: it takes the line's colour and grows with its width.
  const heads = new Map<string, { colour: string; width: number }>();
  const headOf = (paint: { colour: string; head: number }) => {
    const key = `${paint.colour}|${paint.head}`;
    if (!heads.has(key)) heads.set(key, { colour: paint.colour, width: paint.head });
    return `${markerId}-h${[...heads.keys()].indexOf(key)}`;
  };
  const routeHeads = drawnRoutes.map(({ paint }) => headOf(paint));
  const twoHeads = drawnTwoWays.map(({ paint }) => headOf(paint));
  const labelOf = new Map(labels.map((place) => [place.id, place]));
  const hit = (key: string) =>
    onSelect
      ? {
          "data-testid": "map-line-hit",
          "data-line-key": key,
          stroke: "transparent",
          strokeWidth: LINE_HIT.width,
          fill: "none",
          style: { pointerEvents: "stroke" as const, cursor: "pointer" },
          onClick: (event: ReactMouseEvent) => {
            event.stopPropagation();
            onSelect(key, event.shiftKey);
          },
        }
      : null;
  return (
    <>
    <svg aria-hidden="true" width={geometry.width} height={geometry.height} style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}>
      <defs>
        {[...heads.values()].map((paint, at) => {
          const arrow = (LINES.arrow * paint.width) / LINES.width;
          return (
            <marker key={at} id={`${markerId}-h${at}`} viewBox={`0 0 ${arrow} ${arrow}`} refX={arrow} refY={arrow / 2} markerWidth={arrow} markerHeight={arrow} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
              <path d={`M0 0L${arrow} ${arrow / 2}L0 ${arrow}z`} fill={paint.colour} />
            </marker>
          );
        })}
      </defs>
      <g data-lines="" opacity={quiet ? LINES.quiet : undefined}>
      {drawnRoutes.map(({ route, key, paint }, at) => {
        const points = route.points.map((point) => `${point.x},${point.y}`).join(" ");
        const hitProps = hit(key);
        return (
          <g key={route.id}>
            <polyline
              data-testid="map-line"
              data-line-id={route.id}
              data-selected={paint.chosen || undefined}
              data-colour={paint.base}
              points={points}
              fill="none"
              stroke={paint.colour}
              strokeWidth={paint.width}
              strokeDasharray={route.dashed ? LINES.dash : undefined}
              markerEnd={`url(#${routeHeads[at]})`}
            />
            {hitProps ? <polyline points={points} {...hitProps} /> : null}
          </g>
        );
      })}
      {drawnTwoWays.map(({ two, paint }, at) => {
        const hitProps = hit(two.key);
        return (
          <g key={two.key}>
            <line
              data-testid="map-two-way"
              data-line-key={two.key}
              data-selected={paint.chosen || undefined}
              x1={two.from.x}
              y1={two.from.y}
              x2={two.to.x}
              y2={two.to.y}
              stroke={paint.colour}
              strokeWidth={paint.width}
              markerStart={`url(#${twoHeads[at]})`}
              markerEnd={`url(#${twoHeads[at]})`}
            />
            {hitProps ? <line x1={two.from.x} y1={two.from.y} x2={two.to.x} y2={two.to.y} {...hitProps} /> : null}
          </g>
        );
      })}
      {/* A label with no clear place sits by its line's start, joined to it by a short leader. */}
      {labels.flatMap((place) => (place.leader ? [<line key={`leader-${place.id}`} data-testid="map-label-leader" x1={place.leader[0].x} y1={place.leader[0].y} x2={place.leader[1].x} y2={place.leader[1].y} stroke={ink.frame} strokeWidth={1} />] : []))}
      </g>
      {/* Notes' leader lines: from the note to the tile, level with its badge. */}
      {Object.values(geometry.notes).map((note) => {
        const x1 = note.side === "left" ? note.x + note.width : note.x;
        return <line key={`note-${note.tile}`} x1={x1} y1={note.leader.y} x2={note.leader.x} y2={note.leader.y} stroke={ink.frame} strokeWidth={1} />;
      })}
    </svg>
    {/* MS-08b: labels, chips in the canvas's own colour so the line looks cut where one sits. Words for readers are in each tile's description. */}
    <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {[...drawnRoutes.map(({ key, style, paint }) => ({ key, style, paint })), ...drawnTwoWays.map(({ two, style, paint }) => ({ key: two.key, style, paint }))].map(({ key, style, paint }) => {
        const place = labelOf.get(key);
        const text = style.label?.trim();
        if (!place || !text) return null;
        return (
          <span key={`label-${key}`} data-testid="map-line-label" data-line-key={key} data-fallback={place.fallback || undefined} style={{ ...LINE_LABEL_CHIP, left: place.x, top: place.y, width: place.width, height: place.height, color: paint.colour, background: backgroundOf(layout.background) }}>
            {text}
          </span>
        );
      })}
    </div>
    </>
  );
}
