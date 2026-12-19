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
      canvas looks the same in either theme.

   LC-07: each box's head (or the frame's tab that names its session) provides what it says to the tiles under it
   (`SaidAboveContext`: the harness, the session's title and how many steps the session holds), in the drawn tiles and in the
   measuring layer alike, so a line the head already says is left out of both and the slot is measured at the tile's new
   height (R6). A line that hands an output on is drawn in that output's colour (R4), the List's colour from `takenOrderOf`. */

import { NOTHING_SAID, SaidAboveProvider, type SaidAbove } from "@/lib/build/saidAbove";
import { createContext, Fragment, forwardRef, memo, useContext, useCallback, useDeferredValue, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type MutableRefObject, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { groupKey, groupOfStep, type SessionGroup, type Step } from "@/lib/build/graph";
import { outputsOfFiles } from "@/lib/build/stepGroups";
import { placeBuiltOnMap } from "@/lib/build/mapBuilt";
import type { BuiltPiece } from "@/lib/build/placement";
import { LEADER_DROP, MAP_GRID, MAP_WIDTH, geometryOf, type MapGeometry, type Measure, type Rect } from "@/lib/build/mapGeometry";
import { boxes, drawnFrames, MAP_LIMITS, nodeById, setCollapsed, type DrawnFrame, type MapBox, type MapEnd, type MapLayout, type MapNode, type MapRegion, type MapTilePart } from "@/lib/build/mapLayout";
import { hiddenCount, MAP_LINES_COPY, mapLinks, outlineOf, routeLines, type MapLine, type MapRoute } from "@/lib/build/mapLines";
import { isLevel, readingOrder } from "@/lib/build/mapOrder";
import { mapNumbers } from "@/lib/build/mapStart";
import { MAP_VIEW, lineWords, stackedLayout, type View } from "@/lib/build/mapView";
import { sessionsMetaOf } from "@/lib/build/making";
import { sessionMapFor, tileName, type MapPieceLike } from "@/lib/build/sessionMap";
import { takenOrderOf } from "@/lib/build/stepEdges";
import { toolName } from "@/lib/tools/registry";

import type { ListResult } from "./buildListModel";
import {
  BOX,
  BOX_EXPLANATION,
  BOX_PLACEHOLDER,
  BOX_TAB,
  BOX_TITLE,
  BOX_TITLE_SIDE,
  COLLAPSED,
  COLLAPSED_FACTS,
  DISCLOSURE,
  EMPTY_HINT,
  FRAME,
  FRAME_EXPLANATION,
  FRAME_TAB,
  HIDDEN_COUNTER,
  INDENT_BRACKET,
  LINE_EDIT,
  LINES,
  REMOVED_HEIGHT,
  REMOVED_SLOT,
  backgroundOf,
  boxStyle,
  SELECTION,
  SELECTION_RING,
  TILE_WORDS,
  canvasScope,
  dotGrid,
  fileInk,
  fillFor,
  inkFor,
  themeScope,
} from "./canvasRecipes";
import { ChevronRight } from "lucide-react";

import { IconButton } from "@/components/brand/IconButton";
import { t } from "@/lib/theme/tokens";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { EXPLANATION_FIELD_COPY, ExplanationField } from "./ExplanationField";
import { StepTile } from "./StepTile";
import { BuiltTile } from "./BuiltPieces";
import { PieceMenu } from "@/components/build/PieceMenu";
import { MoreHorizontal } from "lucide-react";
import { useMapNear } from "./useMapNear";

/** Every string the canvas says. */
export const MAP_CANVAS_COPY = {
  canvas: "The map",
  removed: "Removed from the build",
  session: (number: number) => `Session ${number}`,
  sessionTab: (number: number) => `S${number}`,
  textBox: "Text",
  result: "Result",
  explanationOf: (name: string) => `Explanation for ${name}`,
  titleOf: (name: string) => `Title for ${name}`,
  noteOf: (name: string) => `Note on ${name}`,
  /** MS-11: said on both ends of a two-way arrow. */
  sameTime: (other: string) => `Happens at the same time as ${other}`,
  /** MS-12: a collapsed box's line: its tile number range ("4–6", an en dash as the app's ranges) and its count. */
  range: (first: string, last: string) => (first === last ? first : `${first}–${last}`),
  tiles: (count: number) => (count === 1 ? "1 tile" : `${count} tiles`),
  /** MS-12: a reader's disclosure on a collapsed box, and on one the reader opened. */
  open: (name: string) => `Open ${name}`,
  collapse: (name: string) => `Collapse ${name}`,
};

export interface MapCanvasProps {
  layout: MapLayout;
  steps: Step[];
  groups: SessionGroup[];
  files: MapPieceLike[];
  making: unknown;
  /** The build's Results: not steps, so given beside them (`ListResult`). */
  results?: ListResult[];
  /**
   * SW-05a Part 2: what each session built (`builtBySession`): not steps, so given beside them. Each is drawn in its session's box
   * after the session's last step, unnumbered, as the List's compact built tile, with no line to it. Never stored in the layout.
   */
  built?: readonly BuiltPiece[];
  mode: "maker" | "reader";
  /** MS-06: the editor's selection, node or tile ids. */
  selected?: readonly string[];
  /** MS-06: a box or tile chosen (`add`: with Shift), or null for the canvas's background. Given: the maker can edit. */
  onSelect?: (id: string | null, add?: boolean) => void;
  /** MS-06: the geometry drawn for `layout`, once measured, and the measure it used, for the editor's checks. */
  onGeometry?: (layout: MapLayout, geometry: MapGeometry, measure: Measure) => void;
  /** A tile clicked in reader mode: the build page opens its Full prompt window. */
  onOpenTile?: (id: string) => void;
  /**
   * BP-07 (BP README Decision 13): reader mode only. Given, a click, Space or Enter on a tile picks it (the build page fills
   * Details) and a double click opens it (`onOpenTile`). Absent, a reader's click opens the tile, as before.
   */
  onPickTile?: (id: string) => void;
  /** MS-07: a line in an empty box, by box id ("Drop tiles from Session 2 here"). Maker only, never saved. */
  emptyHints?: Readonly<Record<string, string>>;
  /** MS-07: said once in every box's description while editing ("Ctrl and arrows resize."). */
  boxDescription?: string;
  /** MS-08: a press on a box's head or on a tile, which may become a drag (`useMoving`). */
  onPress?: (what: { box: string } | { tile: string }, event: ReactPointerEvent<HTMLElement>) => void;
  /** MS-08: a box, frame or tile lifted and not yet anywhere: nothing is drawn where it was. */
  lifted?: string | null;
  /** MS-09: the frame whose explanation is being edited: its line is a field. */
  explaining?: string | null;
  /** MS-09: a frame's explanation edited (`text`), or left alone (null). */
  onExplain?: (id: string, text: string | null) => void;
  /** MS-10: a box's title or explanation being edited: its line is a field. */
  editingText?: { id: string; field: BoxText } | null;
  /** MS-10: a box's title or explanation to edit (a click on it), edited (`text`) or left alone (null). */
  onStartText?: (id: string, field: BoxText) => void;
  onText?: (id: string, field: BoxText, text: string | null) => void;
  /** MS-10: a click on a tile's note, to edit it. */
  onNote?: (tile: string) => void;
  /** MS-11: the line or two-way arrow selected (`MapLine.id`, or `twoWayId(index)`), drawn in `t.evidence`. */
  selectedLine?: string | null;
  /** MS-11: the line L points at, drawn as a selected one is. */
  markedLine?: string | null;
  /** MS-11: a click on a line or two-way arrow selects it. */
  onSelectLine?: (id: string) => void;
  /** MS-13: boxes far from the screen are drawn empty and not measured. Default: on over `MAP_VIEW.minimapOver` tiles. */
  cull?: boolean;
  /** MS-13: draw the phone's stack at this width in place of the map: boxes one above the next in reading order, no lines, words for them. */
  stack?: number;
  /** MS-13: the part of the canvas in view, in canvas px, when the host knows it. Absent: read from the page's scrolling. */
  view?: View | null;
}

/** MS-11: how a two-way arrow is selected: by its place in `layout.twoWay`. */
export const twoWayId = (index: number) => `two-way:${index}`;

/** MS-10: what a box's head lets the maker write. */
export type BoxText = "title" | "explanation";

/** Sizes before anything is measured (and in a test DOM, which measures nothing). */
const ESTIMATE = { tile: 120, title: 20, explanation: 18, hint: 40 } as const;
/** A note's column width (MS-10 places the note field there too). */
export const NOTE_WIDTH = 200;
/** A drawn frame's name tab reaches this far below the frame's top edge, and as far above it. */
const FRAME_HEAD = 8;
/** MS-09: the line under a frame's tab (its explanation) adds this much to the frame's head. */
const FRAME_LINE = 22;
const FRAME_TAB_ROOM = 10;
/** MS-06: how far below the canvas wrap's top the canvas starts (the room left for a frame's tab). */
export const CANVAS_TOP = FRAME_TAB_ROOM;

/** A box head's height before it is measured: title, explanation (or the maker's placeholder for one) and an empty half's line. */
const headEstimate = (head: BoxHead) => ESTIMATE.title + (head.explanation || head.placeholder ? ESTIMATE.explanation : 0) + (head.hint ? ESTIMATE.hint : 0) + BOX.headBelow;
const tileKey = (id: string, width: number, parts: readonly MapTilePart[]) => `${id}|${Math.round(width)}|${parts.join(",")}`;
const headKey = (id: string, width: number, hint?: string) => `${id}|${Math.round(width)}${hint ? "|hint" : ""}`;
const partsOf = (box: MapBox, tile: string): MapTilePart[] => box.show[tile] ?? ["text"];

interface Request { key: string; width: number; /** Its size is in the cache. */ known: boolean }
interface TileRequest extends Request { id: string; parts: MapTilePart[] }
interface HeadRequest extends Request { box: MapBox }

/**
 * What a box's head says: its own title or the session's, the session's tab and harness, its explanation. `name` is what
 * screen readers hear, always with the session; the drawn head leaves out what its frame's tab already says.
 */
interface BoxHead {
  title: string;
  tab?: string;
  side?: string;
  explanation?: string;
  name: string;
  hint?: string;
  /** MS-10: the maker's "Add an explanation" line, where the box has none. Never for readers, never saved. */
  placeholder?: boolean;
}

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
const NO_BUILT: readonly BuiltPiece[] = [];

/** SW-03 P1: the files each step made, by step id, for the map's tiles to count in their feet ("2 outputs"). */
/**
 * LC-02: the map draws a step's made files as tiles of their own beside it, so the tile's foot need not count them. Only when every
 * output is a tile the map holds; otherwise the count stays (R2).
 */
const outputsDrawnOf = (outputs: ReturnType<typeof outputsOfFiles>, steps: readonly Step[], id: string): SaidAbove => ({ outputsShown: (outputs[id] ?? []).every((output) => steps.some((one) => one.id === output.id)) });

const MapOutputsContext = createContext<ReturnType<typeof outputsOfFiles>>({});

/** LC-07: what the head over each tile already says, by tile id, and the build's file names (the map's tiles name made files by them). */
const MapSaidContext = createContext<{ saidOf: (id: string) => SaidAbove; names: Readonly<Record<string, string>> }>({ saidOf: () => NOTHING_SAID, names: {} });

export function MapCanvas({
  layout: stored,
  steps,
  groups,
  files,
  making,
  results = [],
  built = NO_BUILT,
  mode,
  selected = NONE,
  onSelect,
  onOpenTile,
  onPickTile,
  onGeometry,
  emptyHints,
  boxDescription,
  onPress,
  lifted = null,
  explaining = null,
  onExplain,
  editingText = null,
  onStartText,
  onText,
  onNote,
  selectedLine = null,
  markedLine = null,
  onSelectLine,
  cull,
  stack,
  view = null,
}: MapCanvasProps) {
  const reader = mode === "reader";
  /** CS-05: a reader's tiles and frame tabs carry the piece menu (it draws nothing where the page gives none). */
  const pieces = reader;
  const editing = !reader && Boolean(onSelect);
  const markerId = useId().replace(/:/g, "");
  const wrap = useRef<HTMLDivElement | null>(null);
  const layer = useRef<HTMLDivElement | null>(null);
  const [room, setRoom] = useState(0);
  const [tileSizes, setTileSizes] = useState<ReadonlyMap<string, number>>(new Map());
  const [headSizes, setHeadSizes] = useState<ReadonlyMap<string, number>>(new Map());
  /** MS-12: the collapsed boxes and frames a reader opened. Never written: the stored layout stays collapsed. */
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set());

  /* ── the build ── */
  const stepById = useMemo(() => new Map(steps.map((step) => [step.id, step])), [steps]);
  const resultById = useMemo(() => new Map(results.map((result) => [result.id, result])), [results]);
  const builtById = useMemo(() => new Map(built.map((piece) => [piece.step.id, piece])), [built]);
  const exists = useCallback((id: string) => stepById.has(id) || resultById.has(id) || builtById.has(id), [stepById, resultById, builtById]);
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
    for (const piece of built) {
      const group = groups.find((each) => groupKey(each) === piece.session) ?? (piece.madeBy ? out.get(piece.madeBy.id) : undefined);
      if (group) out.set(piece.step.id, group);
    }
    return out;
  }, [steps, groups, results, built]);
  /** SW-05a Part 2: a session's number, for a built piece's "Built in Session 2". */
  const sessionNumberOfTile = useCallback((id: string) => sessionOfTile.get(id)?.number ?? null, [sessionOfTile]);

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
  const buildIndex = useCallback(
    (id: string) => {
      const at = steps.findIndex((step) => step.id === id);
      if (at >= 0) return at;
      const result = results.findIndex((each) => each.id === id);
      if (result >= 0) return steps.length + result;
      // SW-05a Part 2: a built piece follows its session's last step.
      const piece = builtById.get(id);
      if (!piece) return -1;
      const last = steps.reduce((found, step, i) => (sessionOfTile.get(step.id) && sessionOfTile.get(step.id) === sessionOfTile.get(id) ? i : found), -1);
      return (last >= 0 ? last : steps.findIndex((step) => step.id === piece.madeBy?.id)) + 0.5;
    },
    [steps, results, builtById, sessionOfTile],
  );
  /** SW-05a Part 2: the stored layout with each built piece after its session's last step; drawn, never stored. */
  const withBuilt = useMemo(
    () =>
      placeBuiltOnMap(
        stored,
        built.map((piece) => ({ id: piece.step.id, session: piece.session, madeBy: piece.madeBy?.id ?? null })),
        steps.map((step) => step.id),
        (id) => {
          const group = sessionOfTile.get(id);
          return group ? groupKey(group) : undefined;
        },
      ),
    [stored, built, steps, sessionOfTile],
  );
  const layout = useMemo(() => {
    const stripped = reader ? withoutRemoved(withBuilt, exists) : withBuilt;
    const unfolded = reader && opened.size ? setCollapsed(stripped, [...opened], false) : null;
    const shown = unfolded?.ok ? unfolded.layout : stripped;
    // MS-13: a phone's stack is worked out from the stored map and the build's order; nothing else is stored for it.
    if (stack) return stackedLayout(shown, buildIndex, stack);
    // A reader's canvas takes the reader's width, never wider than the maker's; proportions scale it (a phone stacks, above).
    const width = reader && room > 0 ? Math.max(MAP_WIDTH.min, Math.min(stored.width, room)) : stored.width;
    return width === shown.width ? shown : { ...shown, width };
  }, [stored, withBuilt, reader, exists, room, opened, stack, buildIndex]);

  /* ── MS-07b: which regions draw a frame ── */
  const drawn = useMemo(() => drawnFrames(layout), [layout]);
  const tabbed = useMemo(() => new Set(drawn.frames.map((frame) => frame.id)), [drawn]);
  /** MS-09: the frames whose head holds a line under the tab: an explanation, or the field that edits one. */
  const lined = useMemo(() => new Set(drawn.frames.filter((frame) => frame.regions.some((region) => region.explanation || region.id === explaining)).map((frame) => frame.id)), [drawn, explaining]);
  const frameHead = useCallback((id: string) => (tabbed.has(id) ? FRAME_HEAD + (lined.has(id) ? FRAME_LINE : 0) : 0), [tabbed, lined]);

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
      // MS-10: the maker sees where an explanation goes; readers never do.
      const placeholder = editing && !box.explanation;
      if (named) return { title: box.title || (onlyResults ? MAP_CANVAS_COPY.result : ""), side, explanation: box.explanation, name, hint, placeholder };
      return { title, tab: session ? MAP_CANVAS_COPY.sessionTab(session.number) : undefined, side, explanation: box.explanation, name, hint, placeholder };
    },
    [sessionOfTile, model, resultById, drawn, editing, emptyHints],
  );

  /**
   * LC-07: what a box's head says, for the tiles under it: the harness its side line names, and the session's title when the head
   * or the frame's tab draws it, with how many steps the session holds (LC-04 Decision 5). A box of no session says nothing.
   */
  const saidOfBox = useCallback(
    (box: MapBox): SaidAbove => {
      const group = box.tiles.map((id) => sessionOfTile.get(id)).find(Boolean);
      if (!group) return NOTHING_SAID;
      const head = headOf(box);
      const key = groupKey(group);
      const title = group.title?.trim();
      const region = drawn.around[box.id]?.regions.find((each) => "session" in each.of && each.of.session === key);
      const titleShown = Boolean(title) && (head.title === title || (region !== undefined && !region.title));
      const sessionSteps = steps.filter((step) => sessionOfTile.get(step.id) === group).length;
      return {
        ...(head.side ? { harness: toolName(head.side) ?? head.side } : null),
        ...(titleShown && title ? { sessionTitle: title, sessionSteps } : null),
      };
    },
    [sessionOfTile, headOf, drawn, steps],
  );

  /* ── 1. measure ── */
  /**
   * MS-13: a tile not measured yet is as tall as the tiles measured first, which is nearer than a fixed guess. It is worked out
   * once: if it followed every new measurement, the boxes not drawn would change height each time and move the ones below.
   */
  const typicalHeight = useRef<number | null>(null);
  const typical = useMemo(() => {
    if (typicalHeight.current === null && tileSizes.size > 0) {
      let total = 0;
      tileSizes.forEach((height) => (total += height));
      typicalHeight.current = Math.round(total / tileSizes.size);
    }
    return typicalHeight.current ?? ESTIMATE.tile;
  }, [tileSizes]);
  const measured = useMemo(() => {
    const tiles: TileRequest[] = [];
    const heads: HeadRequest[] = [];
    const measure: Measure = {
      tile: (id, width, parts) => {
        if (!exists(id)) return { height: REMOVED_HEIGHT, minWidth: MAP_GRID.minBoxPx };
        const key = tileKey(id, width, parts);
        const height = tileSizes.get(key);
        tiles.push({ key, id, width, parts, known: height !== undefined });
        return { height: height ?? typical, minWidth: MAP_GRID.minBoxPx };
      },
      chrome: (node, width) => {
        if (node.collapsed) return { head: COLLAPSED.height, noteWidth: NOTE_WIDTH };
        if (node.kind === "region") return { head: frameHead(node.id), noteWidth: NOTE_WIDTH };
        const key = headKey(node.id, width, headOf(node).hint);
        const height = headSizes.get(key);
        heads.push({ key, box: node, width, known: height !== undefined });
        return { head: height ?? headEstimate(headOf(node)), noteWidth: NOTE_WIDTH };
      },
    };
    const geometry = geometryOf(layout, measure);
    const unique = <T extends Request>(list: T[]) => [...new Map(list.map((item) => [item.key, item])).values()];
    return { geometry, tiles: unique(tiles), heads: unique(heads) };
  }, [layout, exists, tileSizes, headSizes, frameHead, headOf, typical]);
  const { geometry } = measured;

  /* ── MS-13: which boxes are near the screen ── */
  const tileCount = useMemo(() => boxes(layout).reduce((total, each) => total + each.tiles.length, 0), [layout]);
  const culling = cull ?? tileCount > MAP_VIEW.minimapOver;
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const tileBox = useMemo(() => new Map(boxes(layout).flatMap((each) => each.tiles.map((id) => [id, each.id] as const))), [layout]);
  /** What always stays drawn: the selection (a box, or the box holding a tile) and what is lifted or being edited. */
  const fixed = useMemo(() => {
    const out = new Set<string>();
    for (const id of [...selected, ...(lifted ? [lifted] : []), ...(editingText ? [editingText.id] : [])]) out.add(tileBox.get(id) ?? id);
    return out;
  }, [selected, lifted, editingText, tileBox]);
  // Drawing the boxes that came near is work React may do between frames: the scroll is never held up for it.
  const painted = useRef(false);
  const near = useDeferredValue(useMapNear({ canvas: canvasRef, geometry, enabled: culling, view, fixed }));
  const isNear = useCallback((boxId: string | undefined) => near === null || (boxId !== undefined && near.has(boxId)), [near]);
  /** Only what is about to be drawn is measured: the near boxes' tiles and heads. Sizes already known are reused. */
  const wanted = useMemo(() => {
    const tiles = measured.tiles.filter((request) => isNear(tileBox.get(request.id)));
    const heads = measured.heads.filter((request) => isNear(request.box.id));
    // A near box is drawn once its sizes are known, so each tile is drawn once, at its size: one pass measures, the next draws.
    const pending = new Set<string>();
    for (const request of tiles) if (!request.known) pending.add(tileBox.get(request.id) as string);
    for (const request of heads) if (!request.known) pending.add(request.box.id);
    return { tiles, heads, pending, missing: pending.size > 0 };
  }, [measured, isNear, tileBox]);
  /** The canvas stays hidden until its first sizes are in; after that a box measured as it comes near is only empty until then. */
  if (!wanted.missing) painted.current = true;
  const unmeasured = wanted.missing && !(culling && painted.current);
  /** The sizes measured so far, estimates for the rest: what the editor checks a step's result with. */
  const known = useMemo<Measure>(
    () => ({
      tile: (id, width, parts) => ({ height: exists(id) ? (tileSizes.get(tileKey(id, width, parts)) ?? typical) : REMOVED_HEIGHT, minWidth: MAP_GRID.minBoxPx }),
      chrome: (node, width) =>
        node.collapsed
          ? { head: COLLAPSED.height, noteWidth: NOTE_WIDTH }
          : node.kind === "region"
          ? { head: frameHead(node.id), noteWidth: NOTE_WIDTH }
          : { head: headSizes.get(headKey(node.id, width, headOf(node).hint)) ?? headEstimate(headOf(node)), noteWidth: NOTE_WIDTH },
    }),
    [exists, tileSizes, headSizes, frameHead, headOf, typical],
  );
  useLayoutEffect(() => {
    if (!wanted.missing) onGeometry?.(stored, geometry, known);
  }, [wanted.missing, onGeometry, stored, geometry, known]);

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
      const box = wanted.heads.find((head) => head.key === key)?.box;
      return box ? headEstimate(headOf(box)) : ESTIMATE.title + BOX.headBelow;
    });
    if (nextTiles) setTileSizes(nextTiles);
    if (nextHeads) setHeadSizes(nextHeads);
  }, [tileSizes, headSizes, wanted.heads, headOf]);
  useLayoutEffect(readLayer, [readLayer, wanted.tiles, wanted.heads]);
  // The measuring layer's tiles are real cards: nothing in it may take focus or a click.
  useLayoutEffect(() => layer.current?.setAttribute("inert", ""), []);
  useLayoutEffect(() => {
    const el = layer.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => readLayer());
    el.querySelectorAll("[data-measure]").forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [readLayer, wanted.tiles, wanted.heads]);

  /* ── numbers (README Decision 11): an agent's children follow their parent's badge (MS-12) ── */
  const badges = useMemo(() => mapNumbers(steps, groups, making, layout.numbers), [steps, groups, making, layout.numbers]);
  const badgeOf = useCallback((id: string): string | undefined => badges.get(id), [badges]);

  /** MS-12: a collapsed box's or frame's line: its tiles' number range in the scheme shown, and their count. */
  const collapsedFacts = useCallback(
    (node: MapNode): string => {
      const tiles = boxes({ root: node }).flatMap((each) => each.tiles).filter((id) => exists(id) || !reader);
      const numbered = tiles.filter((id) => stepById.has(id)).sort((a, b) => steps.indexOf(stepById.get(a) as Step) - steps.indexOf(stepById.get(b) as Step));
      const number = (id: string) => badgeOf(id) ?? (stepById.get(id) as Step).number;
      const range = numbered.length ? MAP_CANVAS_COPY.range(number(numbered[0]), number(numbered[numbered.length - 1])) : null;
      return [range, MAP_CANVAS_COPY.tiles(tiles.length)].filter(Boolean).join(" · ");
    },
    [exists, reader, stepById, steps, badgeOf],
  );
  /** MS-12: a reader's disclosure on a collapsed box or frame the maker published collapsed. */
  const storedCollapsed = useMemo(() => {
    const out = new Set<string>();
    const walk = (node: MapNode) => {
      if (node.kind !== "split" && node.collapsed) out.add(node.id);
      if (node.kind === "split") node.children.forEach(walk);
      else if (node.kind === "region") walk(node.child);
    };
    walk(stored.root);
    return out;
  }, [stored]);
  const disclosureOf = useCallback(
    (id: string) =>
      reader && storedCollapsed.has(id)
        ? {
            open: opened.has(id),
            onToggle: () =>
              setOpened((was) => {
                const next = new Set(was);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              }),
          }
        : undefined,
    [reader, storedCollapsed, opened],
  );

  /* ── lines ── */
  const lines = useMemo<MapLine[]>(() => mapLinks(steps, files, layout, results), [steps, files, layout, results]);
  const routes = useMemo<MapRoute[]>(() => routeLines(geometry, lines, layout), [geometry, lines, layout]);
  /** MS-11: what an end of a two-way arrow is called: "Prompt 4", or a box's name ("Classify, Session 1"). */
  const endName = useCallback(
    (end: MapEnd) => {
      if ("tile" in end) {
        const step = stepById.get(end.tile);
        return step ? tileName(step) : (resultById.get(end.tile)?.title ?? MAP_CANVAS_COPY.removed);
      }
      const node = nodeById(layout, end.box);
      return node?.kind === "box" ? headOf(node).name : MAP_CANVAS_COPY.textBox;
    },
    [stepById, resultById, layout, headOf],
  );
  const describe = useMemo(() => {
    const out = new Map<string, string[]>();
    for (const line of lines) {
      for (const end of [line.from, line.to]) out.set(end, [...(out.get(end) ?? []), ...line.sentences]);
    }
    // MS-11: a two-way arrow is said on both its ends, tiles here and boxes in `sameTimeOf`.
    for (const { a, b } of layout.twoWay) {
      if (!("tile" in a) || !("tile" in b)) continue;
      out.set(a.tile, [...(out.get(a.tile) ?? []), MAP_CANVAS_COPY.sameTime(endName(b))]);
      out.set(b.tile, [...(out.get(b.tile) ?? []), MAP_CANVAS_COPY.sameTime(endName(a))]);
    }
    return out;
  }, [lines, layout.twoWay, endName]);
  /** MS-11: what a box's two-way arrows say on it. */
  const sameTimeOf = useMemo(() => {
    const out = new Map<string, string[]>();
    for (const { a, b } of layout.twoWay) {
      if (!("box" in a) || !("box" in b)) continue;
      out.set(a.box, [...(out.get(a.box) ?? []), MAP_CANVAS_COPY.sameTime(endName(b))]);
      out.set(b.box, [...(out.get(b.box) ?? []), MAP_CANVAS_COPY.sameTime(endName(a))]);
    }
    return out;
  }, [layout.twoWay, endName]);

  /** MS-13: on a phone the lines are words: each tile says what it uses, and what happens at the same time as it. */
  const words = useMemo(() => {
    if (!stack) return null;
    const out = new Map<string, string[]>();
    const say = (tile: string, ...sentences: string[]) => out.set(tile, [...(out.get(tile) ?? []), ...sentences]);
    for (const line of lines) say(line.to, ...lineWords(endName({ tile: line.to }), line.sentences));
    const firstTile = (boxId: string) => {
      const node = nodeById(layout, boxId);
      return node?.kind === "box" ? node.tiles.find((id) => exists(id)) : undefined;
    };
    for (const { a, b } of layout.twoWay) {
      for (const [own, other] of [[a, b], [b, a]] as const) {
        const tile = "tile" in own ? own.tile : firstTile(own.box);
        if (tile) say(tile, MAP_CANVAS_COPY.sameTime(endName(other)));
      }
    }
    return out;
  }, [stack, lines, layout, endName, exists]);

  /** One head per box, kept between renders, so a box whose head didn't change doesn't draw again for a scroll. */
  const heads = useMemo(() => new Map(boxes(layout).map((each) => [each.id, headOf(each)])), [layout, headOf]);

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

  /** MS-12: the boxes, with each collapsed frame's line where it stands: before the first box below it, or right of it in its row. */
  const listOrder = useMemo(() => {
    const folded = drawn.frames.filter((frame) => frame.regions[frame.regions.length - 1].collapsed && geometry.nodes[frame.id]);
    const out: ({ kind: "frame"; frame: DrawnFrame } | (MapBox & { kind: "box" }))[] = [...boxOrder];
    for (const frame of folded) {
      const at = geometry.nodes[frame.id];
      const before = out.findIndex((each) => {
        const rect = geometry.nodes[each.kind === "frame" ? each.frame.id : each.id];
        return rect.y > at.y + 0.5 || (Math.abs(rect.y - at.y) <= 0.5 && rect.x > at.x);
      });
      out.splice(before < 0 ? out.length : before, 0, { kind: "frame", frame });
    }
    return out;
  }, [boxOrder, drawn, geometry]);
  /** A frame's names, as its tab says them ("Part B · S3 Draft and send"). */
  const frameName = useCallback(
    (frame: DrawnFrame) =>
      frame.regions
        .map((region) => region.title ?? ("part" in region.of ? model.parts.find((entry) => entry.key === (region.of as { part: string }).part)?.label : sessionName(model, (region.of as { session: string }).session)))
        .filter(Boolean)
        .join(" · "),
    [model],
  );

  /** MS-09: everything inside what is lifted (a box, a frame and all its boxes, or a tile): drawn as nothing while it travels. */
  const liftedIds = useMemo(() => {
    const out = new Set<string>();
    const node = lifted ? nodeById(layout, lifted) : null;
    const walk = (each: MapNode) => {
      out.add(each.id);
      if (each.kind === "split") each.children.forEach(walk);
      else if (each.kind === "region") walk(each.child);
    };
    if (node) walk(node);
    else if (lifted) out.add(lifted);
    return out;
  }, [lifted, layout]);

  const ink = inkFor(layout.background);
  const scope = useMemo(() => canvasScope(layout.background), [layout.background]);
  const click = useCallback((id: string) => (reader ? (onPickTile ?? onOpenTile)?.(id) : onSelect?.(id)), [reader, onOpenTile, onPickTile, onSelect]);
  /** BP-07: with a pick, a double click (or Enter on a card that opens on Enter) opens the tile. Never on the editing canvas. */
  const openTile = reader && onPickTile ? onOpenTile : undefined;
  // MS-06: the tiles are the List's cards, each in the tab order; on the editing canvas the boxes are, and the arrow keys reach the tiles.
  useLayoutEffect(() => {
    if (!editing) return;
    canvasRef.current?.querySelectorAll<HTMLElement>('[data-testid="map-tile"] [tabindex="0"]').forEach((el) => el.setAttribute("tabindex", "-1"));
  });
  const hidden = hiddenCount(lines);
  const outputs = useMemo(() => outputsOfFiles(steps, files), [steps, files]);
  /* LC-07: what each tile's head says, and the file names the tiles and the lines name outputs by. */
  const names = useMemo<Readonly<Record<string, string>>>(() => Object.fromEntries(files.filter((file) => file.name).map((file) => [file.id, file.name])), [files]);
  const saidByTile = useMemo(() => {
    const out = new Map<string, SaidAbove>();
    for (const box of allBoxes) {
      const said = saidOfBox(box);
      for (const id of box.tiles) out.set(id, said);
    }
    return out;
  }, [allBoxes, saidOfBox]);
  const mapSaid = useMemo(() => ({ saidOf: (id: string) => saidByTile.get(id) ?? NOTHING_SAID, names }), [saidByTile, names]);
  /* LC-07 (R4): a line that hands an output on, in the output's colour, as the canvas's ink draws it on its background. */
  const lineInks = useMemo(() => {
    const order = takenOrderOf({ steps, names });
    const out = new Map<string, { ink: string; order: number }>();
    for (const line of lines) {
      const place = line.carries ? order.get(line.carries) : undefined;
      if (place !== undefined) out.set(line.id, { ink: fileInk(place, ink.theme), order: place });
    }
    return out;
  }, [lines, steps, names, ink.theme]);

  return (
    <MapSaidContext.Provider value={mapSaid}>
    <MapOutputsContext.Provider value={outputs}>
    {/* The top padding leaves room for a frame's name tab, which sits across the canvas's top edge when a frame starts there. */}
    <div ref={wrap} data-testid="map-canvas-wrap" style={{ position: "relative", minWidth: 0, paddingTop: FRAME_TAB_ROOM }}>
      <div
        ref={canvasRef}
        data-testid="map-canvas"
        data-canvas-paint=""
        onClick={editing ? (event) => (event.target === event.currentTarget || !(event.target as HTMLElement).closest("[data-box-id]") ? onSelect?.(null) : undefined) : undefined}
        data-mode={mode}
        data-measuring={unmeasured ? "" : undefined}
        style={{
          ...scope,
          ...(layout.dotGrid ? dotGrid(ink.dots) : null),
          position: "relative",
          width: geometry.width,
          height: geometry.height,
          borderRadius: BOX.radius,
          visibility: unmeasured ? "hidden" : undefined,
        }}
      >
        <Frames
          layout={layout}
          frames={drawn.frames}
          geometry={geometry}
          model={model}
          ink={ink}
          selected={selected}
          onSelect={editing ? onSelect : undefined}
          onPress={editing ? onPress : undefined}
          lifted={liftedIds}
          explaining={editing ? explaining : null}
          onExplain={editing ? onExplain : undefined}
          sessionOfTile={sessionOfTile}
          disclosureOf={disclosureOf}
          reader={pieces}
        />
        <ul aria-label={MAP_CANVAS_COPY.canvas} style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {listOrder.map((box) =>
            box.kind === "frame" ? (
              <CollapsedFrame key={box.frame.id} frame={box.frame} rect={geometry.nodes[box.frame.id]} name={frameName(box.frame)} facts={collapsedFacts(box.frame.regions[box.frame.regions.length - 1])} ink={ink} disclosure={disclosureOf(box.frame.regions[box.frame.regions.length - 1].id)} />
            ) : (
            <BoxItem
              key={box.id}
              box={box}
              head={heads.get(box.id) ?? headOf(box)}
              region={drawn.heads[box.id]}
              geometry={geometry}
              background={layout.background}
              reader={reader}
              exists={exists}
              stepById={stepById}
              resultById={resultById}
              builtById={builtById}
              sessionNumberOf={sessionNumberOfTile}
              steps={steps}
              order={order}
              describe={describe}
              badgeOf={badgeOf}
              selected={selected}
              onClick={click}
              onOpen={openTile}
              onSelectBox={editing ? onSelect : undefined}
              description={editing ? boxDescription : undefined}
              onPress={editing ? onPress : undefined}
              lifted={liftedIds.has(box.id) ? box.id : lifted}
              far={culling && (!isNear(box.id) || wanted.pending.has(box.id))}
              words={words}
              editingText={editing && editingText?.id === box.id ? editingText.field : null}
              onStartText={editing ? onStartText : undefined}
              onText={editing ? onText : undefined}
              onNote={editing ? onNote : undefined}
              sameTime={sameTimeOf.get(box.id)}
              collapsed={box.collapsed ? collapsedFacts(box) : undefined}
              disclosure={disclosureOf(box.id)}
            />
            ),
          )}
        </ul>
        {stack ? null : <Lines geometry={geometry} layout={layout} routes={routes} ink={ink} lineInks={lineInks} markerId={markerId} chosen={selectedLine ?? markedLine} onSelectLine={editing ? onSelectLine : undefined} />}
      </div>
      {/* MS-11: a reader is never misled: the hidden links are counted under the map, as the editor's toolbar counts them. */}
      {reader && !stack && hidden > 0 ? (
        <p data-testid="map-hidden-counter" style={HIDDEN_COUNTER}>
          {MAP_LINES_COPY.hiddenCounter(hidden)}
        </p>
      ) : null}
      <MeasuringLayer layerRef={layer} tiles={wanted.tiles} heads={wanted.heads} headOf={headOf} stepById={stepById} resultById={resultById} builtById={builtById} sessionNumberOf={sessionNumberOfTile} steps={steps} badgeOf={badgeOf} scope={scope} words={words} pieces={pieces} />
    </div>
    </MapOutputsContext.Provider>
    </MapSaidContext.Provider>
  );
}

const VISUALLY_HIDDEN: CSSProperties = { position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 };

/** MS-13: a phone's words for a tile: "Uses Prompt 4", "Happens at the same time as Prompt 4". Measured with the tile it ends. */
function TileWords({ words }: { words?: readonly string[] }) {
  if (!words?.length) return null;
  return (
    <ul data-testid="map-tile-words" style={TILE_WORDS}>
      {words.map((word) => (
        <li key={word}>{word}</li>
      ))}
    </ul>
  );
}

/* ── the hidden layer that measures ── */

function MeasuringLayer({
  layerRef,
  tiles,
  heads,
  headOf,
  stepById,
  resultById,
  builtById,
  sessionNumberOf,
  steps,
  badgeOf,
  scope,
  words,
  pieces,
}: {
  pieces: boolean;
  layerRef: MutableRefObject<HTMLDivElement | null>;
  tiles: TileRequest[];
  heads: HeadRequest[];
  headOf: (box: MapBox) => BoxHead;
  stepById: ReadonlyMap<string, Step>;
  resultById: ReadonlyMap<string, ListResult>;
  builtById: ReadonlyMap<string, BuiltPiece>;
  sessionNumberOf: (id: string) => number | null;
  steps: Step[];
  badgeOf: (id: string) => string | undefined;
  scope: CSSProperties;
  words: ReadonlyMap<string, string[]> | null;
}) {
  const outputs = useContext(MapOutputsContext);
  const { saidOf, names } = useContext(MapSaidContext);
  return (
    <div ref={layerRef} aria-hidden="true" data-canvas-paint="" data-testid="map-measure" style={{ ...scope, position: "absolute", left: 0, top: 0, width: 0, height: 0, overflow: "hidden", visibility: "hidden", pointerEvents: "none" }}>
      {tiles.map((request) => {
        const step = stepById.get(request.id);
        const result = resultById.get(request.id);
        const piece = builtById.get(request.id);
        return (
          <div key={request.key} data-measure={request.key} data-measure-tile="" style={{ width: request.width, position: "absolute" }}>
            {piece ? (
              <BuiltTile piece={piece} sessionNumber={sessionNumberOf(piece.step.id)} phone={false} selected={false} onSelect={() => undefined} />
            ) : step ? (
              <>
                <SaidAboveProvider said={{ ...saidOf(step.id), ...outputsDrawnOf(outputs, steps, step.id) }}><StepTile tile={{ step }} steps={steps} names={names} outputs={outputs} show={request.parts} badge={badgeOf(step.id)} menu={tileMenu(step, pieces)} /></SaidAboveProvider>
                <TileWords words={words?.get(step.id)} />
              </>
            ) : result ? (
              <>
                <StepTile tile={{ result }} steps={steps} />
                <TileWords words={words?.get(result.id)} />
              </>
            ) : null}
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
function HeadText({
  head,
  onBadge,
  grab = false,
  measuring = false,
  onTitle,
  onExplanation,
  titleField,
  explanationField,
}: {
  head: BoxHead;
  onBadge?: () => void;
  grab?: boolean;
  measuring?: boolean;
  /** MS-10: a click on the title or on the explanation line (or its placeholder). */
  onTitle?: (event: ReactMouseEvent) => void;
  onExplanation?: (event: ReactMouseEvent) => void;
  /** MS-10: the field editing the title or the explanation, in its place. */
  titleField?: ReactNode;
  explanationField?: ReactNode;
}) {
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
        {titleField ? (
          <span style={{ flex: "1 1 120px", minWidth: 0 }}>{titleField}</span>
        ) : head.title ? (
          <span data-testid={measuring ? undefined : "map-box-title"} onClick={onTitle} style={onTitle ? { cursor: "text" } : undefined}>
            {head.title}
          </span>
        ) : null}
        {head.side && !titleField ? <span style={{ ...BOX_TITLE_SIDE, ...(head.title ? null : { marginLeft: 0 }) }}>{head.side}</span> : null}
      </p>
      {explanationField ? (
        explanationField
      ) : head.explanation ? (
        <p data-testid={measuring ? undefined : "map-box-explanation"} onClick={onExplanation} style={{ ...BOX_EXPLANATION, ...(onExplanation ? { cursor: "text" } : null) }}>
          {head.explanation}
        </p>
      ) : head.placeholder ? (
        <p data-testid={measuring ? undefined : "map-explanation-placeholder"} onClick={onExplanation} style={BOX_PLACEHOLDER}>
          {EXPLANATION_FIELD_COPY.placeholder}
        </p>
      ) : null}
      {head.hint ? (
        <p data-testid={measuring ? undefined : "map-empty-hint"} style={EMPTY_HINT}>
          {head.hint}
        </p>
      ) : null}
    </div>
  );
}


const sameRect = (a: Rect | undefined, b: Rect | undefined) => a === b || (a !== undefined && b !== undefined && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);

/**
 * MS-13: a box draws again when something it shows changed. Its own props are compared as they are; the geometry and the
 * reading order are compared as far as this box reads them (its rectangle, its tiles' slots, its notes' places), because
 * measuring another box moves the whole geometry and must not draw every box again.
 */
function sameBoxItem(a: Parameters<typeof BoxItemView>[0], b: Parameters<typeof BoxItemView>[0]): boolean {
  for (const key of Object.keys(b) as (keyof typeof b)[]) {
    if (key === "geometry" || key === "order") continue;
    if (!Object.is(a[key], b[key])) return false;
  }
  if (!sameRect(a.geometry.nodes[b.box.id], b.geometry.nodes[b.box.id])) return false;
  for (const id of b.box.tiles) {
    const was = a.geometry.tiles[id];
    const now = b.geometry.tiles[id];
    if (!sameRect(was, now) || was?.level !== now?.level) return false;
    const noteWas = a.geometry.notes[id];
    const noteNow = b.geometry.notes[id];
    if (noteWas !== noteNow && (!noteWas || !noteNow || noteWas.x !== noteNow.x || noteWas.y !== noteNow.y || noteWas.width !== noteNow.width || noteWas.side !== noteNow.side)) return false;
  }
  const rank = (order: string[]) => b.box.tiles.map((id) => order.indexOf(id)).join(",");
  return a.order === b.order || rank(a.order) === rank(b.order);
}

const BoxItem = memo(BoxItemView, sameBoxItem);

function BoxItemView({
  box,
  head,
  region,
  geometry,
  background,
  reader,
  exists,
  stepById,
  resultById,
  builtById,
  sessionNumberOf,
  steps,
  order,
  describe,
  badgeOf,
  selected,
  onClick,
  onOpen,
  onSelectBox,
  description,
  onPress,
  lifted,
  editingText,
  onStartText,
  onText,
  onNote,
  sameTime,
  collapsed,
  disclosure,
  far,
  words: tileWords,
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
  /** SW-05a Part 2: what the session built, drawn as the List's compact built tile. */
  builtById: ReadonlyMap<string, BuiltPiece>;
  sessionNumberOf: (id: string) => number | null;
  steps: Step[];
  order: string[];
  describe: ReadonlyMap<string, string[]>;
  badgeOf: (id: string) => string | undefined;
  selected: readonly string[];
  onClick: (id: string) => void;
  /** BP-07: a reader's double click opens the tile, where a click picks it. */
  onOpen?: (id: string) => void;
  /** Editing: the box can be selected and focused. */
  onSelectBox?: (id: string, add?: boolean) => void;
  /** MS-07: the line an empty box shows the maker. */
  /** MS-07: the box's description, said after its name. */
  description?: string;
  /** MS-08: a press on the head or a tile, which may become a drag. */
  onPress?: MapCanvasProps["onPress"];
  /** MS-08: the box or tile lifted: kept in place, drawn as nothing. */
  lifted: string | null;
  /** MS-10: the title or explanation being edited. */
  editingText: BoxText | null;
  onStartText?: (id: string, field: BoxText) => void;
  onText?: (id: string, field: BoxText, text: string | null) => void;
  onNote?: (tile: string) => void;
  /** MS-11: "Happens at the same time as Session 2", for each two-way arrow this box is an end of. */
  sameTime?: readonly string[];
  /** MS-12: the box is collapsed: its line's range and count ("4–6 · 3 tiles"). */
  collapsed?: string;
  /** MS-12: a reader's disclosure, on a box published collapsed. */
  disclosure?: Disclosure;
  /** MS-13: far from the screen: only the empty rectangle, at its computed size. */
  far: boolean;
  /** MS-13: a phone's stack: what each tile says in place of its lines. */
  words: ReadonlyMap<string, string[]> | null;
}) {
  const outputs = useContext(MapOutputsContext);
  const { saidOf, names } = useContext(MapSaidContext);
  const rect = geometry.nodes[box.id];
  const chosen = selected.includes(box.id);
  const standsFor = region !== undefined && selected.includes(region);
  /** A focus from the pointer is a click's, which selects on its own (and Shift-click must not select twice). */
  const pointer = useRef(false);
  /* CS-16: tiles take the page's theme, not the paint's (see themeScope). */
  const tileScope = themeScope(useResolvedTheme());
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
      aria-label={onSelectBox || far ? head.name : undefined}
      data-far={far || undefined}
      aria-describedby={description && !far ? `map-box-about-${box.id}` : undefined}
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
        padding: collapsed === undefined ? BOX.padding : `0 ${BOX.padding}px`,
        ...(collapsed === undefined ? null : { display: "flex", alignItems: "center", gap: COLLAPSED.gap }),
        ...(lifted === box.id ? { visibility: "hidden" } : null),
      }}
    >
      {far ? null : (
        <>
      {collapsed !== undefined ? (
        <section role="group" aria-label={head.name} data-testid="map-collapsed" style={{ display: "flex", alignItems: "center", gap: COLLAPSED.gap, minWidth: 0, flex: "1 1 0", paddingRight: disclosure ? COLLAPSED.disclosure : 0 }}>
          <p style={{ ...BOX_TITLE, display: "flex", alignItems: "baseline", minWidth: 0, flex: "0 1 auto", overflow: "hidden", whiteSpace: "nowrap" }}>
            {head.tab ? (
              <span aria-hidden="true" style={BOX_TAB}>
                {head.tab}
              </span>
            ) : null}
            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{head.title || head.name}</span>
          </p>
          <span data-testid="map-collapsed-facts" style={COLLAPSED_FACTS}>
            {collapsed}
          </span>
        </section>
      ) : (
      <section role="group" aria-label={head.name} aria-describedby={sameTime?.length ? `map-box-same-time-${box.id}` : undefined}>
        <HeadText
          head={head}
          onBadge={onSelectBox && region ? () => onSelectBox(region) : undefined}
          grab={Boolean(onPress)}
          // MS-10: a click on the title of the selected box edits it (the first click selects); a click on the line under it edits the explanation.
          onTitle={
            onStartText
              ? (event) => {
                  if (!chosen) return;
                  event.stopPropagation();
                  onStartText(box.id, "title");
                }
              : undefined
          }
          onExplanation={
            onStartText
              ? (event) => {
                  event.stopPropagation();
                  if (!chosen) onSelectBox?.(box.id);
                  onStartText(box.id, "explanation");
                }
              : undefined
          }
          titleField={
            editingText === "title" && onText ? (
              <ExplanationField
                value={box.title ?? ""}
                label={MAP_CANVAS_COPY.titleOf(head.name)}
                placeholder={head.title || MAP_CANVAS_COPY.textBox}
                limit={MAP_LIMITS.title}
                testId="map-title-field"
                onCommit={(text) => onText(box.id, "title", text)}
                onCancel={() => onText(box.id, "title", null)}
              />
            ) : undefined
          }
          explanationField={
            editingText === "explanation" && onText ? (
              <ExplanationField value={box.explanation ?? ""} label={MAP_CANVAS_COPY.explanationOf(head.name)} onCommit={(text) => onText(box.id, "explanation", text)} onCancel={() => onText(box.id, "explanation", null)} />
            ) : undefined
          }
        />
        {tiles.length ? (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {tiles.map((id) => {
              const slot = geometry.tiles[id];
              const step = stepById.get(id);
              const result = resultById.get(id);
              const piece = builtById.get(id);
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
                  onPointerDown={onPress && exists(id) && !piece ? (event) => onPress({ tile: id }, event) : undefined}
                  onClick={onSelectBox && !step && !result && !piece ? () => onClick(id) : undefined}
                  onDoubleClick={onOpen && (step || result || piece) ? () => onOpen(id) : undefined}
                  onKeyDown={
                    onSelectBox && !step && !result && !piece
                      ? (event) => {
                          if (event.target !== event.currentTarget || event.key !== " ") return;
                          event.preventDefault();
                          onClick(id);
                        }
                      : onOpen && (step || result || piece)
                        ? (event) => {
                            /* BP-07: Enter on the tile's card picks it, whatever its kind (a prompt's card leaves Enter to an opener the map has none of). */
                            const card = event.target as HTMLElement;
                            if (event.key !== "Enter" || (card.getAttribute("data-node-id") ?? card.getAttribute("data-tile-id")) !== id) return;
                            event.preventDefault();
                            onClick(id);
                          }
                        : undefined
                  }
                  style={{ ...tileScope, position: "absolute", left: slot.x - rect.x, top: slot.y - rect.y, width: slot.width, height: slot.height, borderRadius: SELECTION.tileRadius, ...(selected.includes(id) ? { boxShadow: SELECTION_RING } : null), ...(lifted === id ? { visibility: "hidden" } : null) }}
                >
                  {piece ? (
                    <BuiltTile piece={piece} sessionNumber={sessionNumberOf(id)} phone={false} selected={selected.includes(id)} onSelect={onClick} />
                  ) : step ? (
                    <>
                      <SaidAboveProvider said={{ ...saidOf(id), ...outputsDrawnOf(outputs, steps, id) }}><StepTile tile={{ step }} steps={steps} names={names} outputs={outputs} show={partsOf(box, id)} badge={badgeOf(id)} level={slot.level} selected={selected.includes(id)} onSelect={onClick} menu={tileMenu(step, reader)} /></SaidAboveProvider>
                      <TileWords words={tileWords?.get(id)} />
                    </>
                  ) : result ? (
                    <>
                      <StepTile tile={{ result }} steps={steps} selected={selected.includes(id)} onSelect={onClick} />
                      <TileWords words={tileWords?.get(id)} />
                    </>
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
            <p
              key={tile}
              data-testid="map-note"
              data-note-of={tile}
              onClick={
                onNote
                  ? (event) => {
                      event.stopPropagation();
                      onNote(tile);
                    }
                  : undefined
              }
              style={{ ...BOX_EXPLANATION, position: "absolute", left: at.x - rect.x, top: at.y - rect.y, width: at.width, textAlign: at.side === "left" ? "right" : "left", ...(onNote ? { cursor: "text" } : null) }}
            >
              {note}
            </p>
          );
        })}
      </section>
      )}
      {disclosure ? <DisclosureButton name={head.name} disclosure={disclosure} /> : null}
      {description ? (
        <span id={`map-box-about-${box.id}`} style={VISUALLY_HIDDEN}>
          {description}
        </span>
      ) : null}
      {sameTime?.length ? (
        <span id={`map-box-same-time-${box.id}`} data-testid="map-box-same-time" style={VISUALLY_HIDDEN}>
          {sameTime.join(". ")}.
        </span>
      ) : null}
        </>
      )}
    </li>
  );
}

/** MS-12: a collapsed frame's line in the canvas's list: over the frame's drawing, named by its tab's names, its range and count. */
function CollapsedFrame({ frame, rect, name, facts, ink, disclosure }: { frame: DrawnFrame; rect: { x: number; y: number; width: number; height: number }; name: string; facts: string; ink: ReturnType<typeof inkFor>; disclosure?: Disclosure }) {
  return (
    <li
      role="listitem"
      data-testid="map-collapsed-frame"
      data-region-id={frame.id}
      style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.width, height: rect.height, display: "flex", alignItems: "center", padding: `0 ${COLLAPSED.disclosure + 16}px 0 ${FRAME.tabInset + 6}px`, boxSizing: "border-box", pointerEvents: "none" }}
    >
      <section role="group" aria-label={name}>
        <span data-testid="map-collapsed-facts" style={{ ...COLLAPSED_FACTS, color: ink.text }}>
          {facts}
        </span>
      </section>
      {disclosure ? <DisclosureButton name={name} disclosure={disclosure} /> : null}
    </li>
  );
}

/** MS-12: a reader's way to open a box or frame published collapsed, and to fold it again. Nothing is written. */
interface Disclosure {
  open: boolean;
  onToggle: () => void;
}

function DisclosureButton({ name, disclosure }: { name: string; disclosure: Disclosure }) {
  return (
    <span style={DISCLOSURE}>
      <IconButton
        icon={ChevronRight}
        glyph={disclosure.open ? "chevd" : "chev"}
        size={COLLAPSED.disclosure}
        data-testid="map-disclosure"
        aria-expanded={disclosure.open}
        label={disclosure.open ? MAP_CANVAS_COPY.collapse(name) : MAP_CANVAS_COPY.open(name)}
        onClick={(event) => {
          event.stopPropagation();
          disclosure.onToggle();
        }}
      />
    </span>
  );
}

/* ── frames and outlines ── */

const Frames = memo(FramesView);

/* CS-05: on a reader's map a tile and a frame's tab carry the piece menu, as the List's do. */
const tileMenu = (step: Step, on: boolean) => (on ? <PieceMenu size="step" piece={{ id: step.id, name: `Step ${step.number}` }} /> : undefined);

/** A frame tab's ··· : the menu of the session or part it names. */
function FrameMenu({ region, name, model, sessionOfTile }: { region: MapRegion; name: string; model: ReturnType<typeof sessionMapFor>; sessionOfTile: ReadonlyMap<string, SessionGroup> }) {
  const of = region.of;
  if ("part" in of) {
    const part = model.parts.find((entry) => entry.key === of.part);
    return <PieceMenu size="part" piece={{ key: of.part, name, keys: part?.sessions ?? [], firstStep: firstStepOf(part?.sessions[0], sessionOfTile) }} trigger={<FrameMore label={`${name} options`} />} />;
  }
  return <PieceMenu size="session" piece={{ key: of.session, name, firstStep: firstStepOf(of.session, sessionOfTile) }} trigger={<FrameMore label={`${name} options`} />} />;
}

const firstStepOf = (session: string | undefined, sessionOfTile: ReadonlyMap<string, SessionGroup>): string | null => {
  if (!session) return null;
  for (const [id, group] of sessionOfTile) if (groupKey(group) === session) return id;
  return null;
};

const FrameMore = forwardRef<HTMLButtonElement, { label: string }>(function FrameMore({ label, ...rest }, ref) {
  return (
    <button ref={ref} type="button" aria-label={label} data-hit="" {...rest} style={{ display: "inline-flex", alignItems: "center", verticalAlign: "middle", marginLeft: 4, padding: 0, height: 18, width: 18, justifyContent: "center", background: "transparent", border: 0, borderRadius: 4, color: "inherit", cursor: "pointer", pointerEvents: "auto" }}>
      <MoreHorizontal size={14} strokeWidth={1.5} aria-hidden />
    </button>
  );
});

function FramesView({
  layout,
  frames: drawn,
  geometry,
  model,
  ink,
  selected,
  onSelect,
  onPress,
  lifted,
  explaining,
  onExplain,
  sessionOfTile,
  disclosureOf,
  reader,
}: {
  /** CS-05: a reader's frame tabs carry the piece menu. */
  reader: boolean;
  layout: MapLayout;
  frames: DrawnFrame[];
  geometry: MapGeometry;
  model: ReturnType<typeof sessionMapFor>;
  ink: ReturnType<typeof inkFor>;
  selected: readonly string[];
  /** Editing: a frame's tab, or the part of a shared tab that names a region, selects that region (MS-07b, MS-09). */
  onSelect?: (id: string) => void;
  /** Editing: a press on a tab may become a drag of the whole region (MS-09, `useMoving`). */
  onPress?: MapCanvasProps["onPress"];
  /** Every node id inside what is lifted: those frames are drawn as nothing. */
  lifted: ReadonlySet<string>;
  explaining: string | null;
  onExplain?: (id: string, text: string | null) => void;
  sessionOfTile: ReadonlyMap<string, SessionGroup>;
  /** MS-12: a reader's disclosure on a frame published collapsed. */
  disclosureOf: (id: string) => Disclosure | undefined;
}) {
  const frames: ReactNode[] = [];
  const fields: ReactNode[] = [];
  const nameOf = (region: MapRegion) =>
    region.title ?? ("part" in region.of ? model.parts.find((entry) => entry.key === (region.of as { part: string }).part)?.label : sessionName(model, (region.of as { session: string }).session));
  for (const frame of drawn) {
    const rect = geometry.nodes[frame.id];
    if (!rect) continue;
    const part = frame.regions.some((region) => "part" in region.of);
    const named = frame.regions.map((region) => ({ region, name: nameOf(region) })).filter((each): each is { region: MapRegion; name: string } => Boolean(each.name));
    const isSelected = frame.regions.some((region) => selected.includes(region.id));
    const frameStyle = frame.regions.find((region) => region.style)?.style;
    // The line under the tab: the first explanation among the regions of this frame, or the field editing one.
    const editingRegion = frame.regions.find((region) => region.id === explaining);
    const shown = editingRegion ?? frame.regions.find((region) => region.explanation) ?? null;
    frames.push(
      <div
        key={frame.id}
        data-testid={part ? "map-part-frame" : "map-session-frame"}
        data-region-id={frame.id}
        data-selected={isSelected || undefined}
        style={{
          position: "absolute",
          left: rect.x,
          top: rect.y,
          width: rect.width,
          height: rect.height,
          boxSizing: "border-box",
          borderWidth: part ? FRAME.part : FRAME.session,
          // MS-12: a frame's own style (the outer region's, else the inner's): its fill under its boxes, its line, its corners.
          borderStyle: { line: "solid", dashed: "dashed", none: "none" }[frameStyle?.border ?? "line"],
          borderColor: ink.frame,
          borderRadius: frameStyle?.corners ?? FRAME.radius,
          ...(frameStyle?.fill && frameStyle.fill !== "none" ? { background: fillFor(frameStyle.fill, layout.background) } : null),
          ...(isSelected ? { boxShadow: SELECTION_RING } : null),
          ...(lifted.has(frame.id) ? { visibility: "hidden" } : null),
        }}
      >
        {named.length ? (
          <span
            data-testid="map-frame-tab"
            // The tab's own padding and its " · " select the outer region; each name selects its own.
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
            {named.map(({ region, name }, at) => (
              <Fragment key={region.id}>
                {at > 0 ? " · " : null}
                <span
                  data-region-tab={region.id}
                  onClick={
                    onSelect
                      ? (event) => {
                          event.stopPropagation();
                          onSelect(region.id);
                        }
                      : undefined
                  }
                  onPointerDown={onPress ? (event) => onPress({ box: region.id }, event) : undefined}
                  style={onSelect ? { cursor: "grab", touchAction: "none" } : undefined}
                >
                  {name}
                </span>
                {reader ? <FrameMenu region={region} name={name} model={model} sessionOfTile={sessionOfTile} /> : null}
              </Fragment>
            ))}
          </span>
        ) : null}
        {shown && !editingRegion ? (
          <span
            data-testid="map-frame-explanation"
            onClick={
              onExplain && onSelect
                ? (event) => {
                    event.stopPropagation();
                    onSelect(shown.id);
                  }
                : undefined
            }
            style={{ ...FRAME_EXPLANATION, color: ink.text, left: FRAME.tabInset + 6, right: FRAME.tabInset, ...(onSelect ? { pointerEvents: "auto" } : null) }}
          >
            {shown.explanation}
          </span>
        ) : null}
      </div>,
    );
    // MS-12: a collapsed frame is one line: its tab names it; the canvas's list holds its line (`CollapsedFrame`).
    const folded = frame.regions[frame.regions.length - 1];
    if (!folded.collapsed) {
      // A frame a reader opened keeps its disclosure, to fold it again.
      const opened = frame.regions.find((each) => disclosureOf(each.id));
      const disclosure = opened ? disclosureOf(opened.id) : undefined;
      if (opened && disclosure) {
        fields.push(
          <div key={`disclosure-${frame.id}`} style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.width, height: COLLAPSED.height }}>
            <DisclosureButton name={named.map((each) => each.name).join(" · ")} disclosure={disclosure} />
          </div>,
        );
      }
    }
    if (editingRegion && onExplain) {
      // A field is never inside the hidden layer: it is reached by keyboard and read by screen readers.
      fields.push(
        <div key={`field-${frame.id}`} style={{ position: "absolute", left: rect.x + FRAME.tabInset + 6, top: rect.y + 10, width: Math.max(120, rect.width - 2 * FRAME.tabInset - 6), pointerEvents: "auto" }}>
          <ExplanationField value={editingRegion.explanation ?? ""} label={MAP_CANVAS_COPY.explanationOf(nameOf(editingRegion) ?? "")} onCommit={(text) => onExplain(editingRegion.id, text)} onCancel={() => onExplain(editingRegion.id, null)} />
        </div>,
      );
    }
  }
  // MS-09: outlines. A session's or part's key in `outlines` draws one line round its loose boxes, apart from boxes a drawn
  // frame of the same region already encloses: a framed region shows its frame, an open one may show its outline, never both.
  const outlines: ReactNode[] = [];
  const sessionsOf = (key: string) => model.parts.find((entry) => entry.key === key)?.sessions ?? [key];
  for (const key of layout.outlines) {
    const mine = new Set(sessionsOf(key));
    const framed = new Set(
      drawn
        .flatMap((frame) => frame.regions)
        .filter((region) => ("part" in region.of ? region.of.part : region.of.session) === key)
        .flatMap((region) => boxes({ root: region }).map((box) => box.id)),
    );
    const loose = boxes(layout).filter((box) => !framed.has(box.id) && box.tiles.some((id) => mine.has(sessionOfTile.get(id) ? groupKey(sessionOfTile.get(id) as SessionGroup) : "")));
    if (loose.length === 0) continue;
    const part = model.parts.some((entry) => entry.key === key);
    const line = outlineOf(geometry, loose.map((box) => box.id));
    const path = (points: { x: number; y: number }[], closed: boolean) => `${points.map((point, at) => `${at === 0 ? "M" : "L"}${point.x} ${point.y}`).join(" ")}${closed ? " Z" : ""}`;
    outlines.push(
      <g key={`outline-${key}`} data-testid="map-outline" data-key={key} data-kind={part ? "part" : "session"} fill="none" stroke={ink.frame} strokeWidth={1} strokeLinejoin="round" opacity={0.6}>
        {line.loops.map((loop, at) => (
          <path key={`loop-${at}`} data-testid="map-outline-loop" d={path(loop, true)} strokeDasharray={part ? "6 4" : undefined} />
        ))}
        {line.connectors.map((connector, at) => (
          <path key={`join-${at}`} data-testid="map-outline-connector" d={path(connector, false)} strokeDasharray="2 4" />
        ))}
      </g>,
    );
  }
  return (
    <>
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {frames}
        {outlines.length ? (
          <svg width={geometry.width} height={geometry.height} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", overflow: "visible" }}>
            {outlines}
          </svg>
        ) : null}
      </div>
      {fields.length ? <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 2 }}>{fields}</div> : null}
    </>
  );
}

function sessionName(model: Pick<ReturnType<typeof sessionMapFor>, "sessions">, key: string): string | undefined {
  const session = model.sessions.find((entry) => entry.key === key);
  return session ? [MAP_CANVAS_COPY.sessionTab(session.number), session.title].filter(Boolean).join(" ") : undefined;
}

/* ── lines and two-way arrows ── */

const Lines = memo(LinesView);

function LinesView({
  geometry,
  layout,
  routes,
  ink,
  lineInks,
  markerId,
  chosen,
  onSelectLine,
}: {
  geometry: MapGeometry;
  layout: MapLayout;
  routes: MapRoute[];
  ink: ReturnType<typeof inkFor>;
  /** LC-07: the lines that hand an output on, by line id: drawn in its colour, with an arrowhead of the same colour. */
  lineInks?: ReadonlyMap<string, { ink: string; order: number }>;
  markerId: string;
  /** MS-11: the line or two-way arrow selected, or the one L points at. */
  chosen: string | null;
  /** MS-11: editing: a click on a line's 9 px hit stroke selects it. */
  onSelectLine?: (id: string) => void;
}) {
  const rectOf = (end: MapEnd) => ("tile" in end ? geometry.tiles[end.tile] : geometry.nodes[end.box]);
  const arrow = LINES.arrow;
  const pick = (id: string) =>
    onSelectLine
      ? {
          onClick: (event: ReactMouseEvent) => {
            // The canvas's own click would clear the selection.
            event.stopPropagation();
            onSelectLine(id);
          },
          // A press here is never the start of a box's drag.
          onPointerDown: (event: ReactPointerEvent) => event.stopPropagation(),
        }
      : null;
  const twoWays = layout.twoWay.flatMap((pair, at) => {
    const a = rectOf(pair.a);
    const b = rectOf(pair.b);
    if (!a || !b || !isLevel(geometry, pair.a, pair.b)) return [];
    const [left, right] = a.x <= b.x ? [a, b] : [b, a];
    const y = (Math.max(left.y, right.y) + Math.min(left.y + left.height, right.y + right.height)) / 2;
    return [{ id: twoWayId(at), x1: left.x + left.width, x2: right.x, y }];
  });
  const outputPlaces = [...new Map([...(lineInks?.values() ?? [])].map((each) => [each.order, each])).values()];
  return (
    <svg aria-hidden="true" width={geometry.width} height={geometry.height} style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}>
      <defs>
        <marker id={`${markerId}-head`} viewBox={`0 0 ${arrow} ${arrow}`} refX={arrow} refY={arrow / 2} markerWidth={arrow} markerHeight={arrow} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d={`M0 0L${arrow} ${arrow / 2}L0 ${arrow}z`} fill={ink.line} />
        </marker>
        <marker id={`${markerId}-chosen`} viewBox={`0 0 ${arrow} ${arrow}`} refX={arrow} refY={arrow / 2} markerWidth={arrow} markerHeight={arrow} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d={`M0 0L${arrow} ${arrow / 2}L0 ${arrow}z`} fill={t.evidence} />
        </marker>
        <marker id={`${markerId}-two`} viewBox={`0 0 ${arrow} ${arrow}`} refX={arrow} refY={arrow / 2} markerWidth={arrow} markerHeight={arrow} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d={`M0 0L${arrow} ${arrow / 2}L0 ${arrow}z`} fill={LINES.twoWayColour} />
        </marker>
        {outputPlaces.map((place) => (
          <marker key={place.order} id={`${markerId}-o${place.order}`} viewBox={`0 0 ${arrow} ${arrow}`} refX={arrow} refY={arrow / 2} markerWidth={arrow} markerHeight={arrow} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
            <path d={`M0 0L${arrow} ${arrow / 2}L0 ${arrow}z`} fill={place.ink} />
          </marker>
        ))}
      </defs>
      {routes.map((route) => {
        const points = route.points.map((point) => `${point.x},${point.y}`).join(" ");
        const on = chosen === route.id;
        const output = lineInks?.get(route.id);
        return (
          <Fragment key={route.id}>
            <polyline
              data-testid="map-line"
              data-line-id={route.id}
              data-selected={on || undefined}
              data-output-order={output?.order}
              points={points}
              fill="none"
              stroke={on ? t.evidence : (output?.ink ?? ink.line)}
              strokeWidth={on ? LINE_EDIT.selected : LINES.width}
              strokeDasharray={route.dashed ? LINES.dash : undefined}
              markerEnd={`url(#${markerId}-${on ? "chosen" : output ? `o${output.order}` : "head"})`}
            />
            {onSelectLine ? <polyline data-testid="map-line-hit" data-line-id={route.id} points={points} fill="none" stroke="transparent" strokeWidth={LINE_EDIT.hit} style={{ pointerEvents: "stroke", cursor: "pointer" }} {...pick(route.id)} /> : null}
          </Fragment>
        );
      })}
      {twoWays.map(({ id, x1, x2, y }) => (
        <Fragment key={id}>
          <line
            data-testid="map-two-way"
            data-line-id={id}
            data-selected={chosen === id || undefined}
            x1={x1}
            y1={y}
            x2={x2}
            y2={y}
            stroke={LINES.twoWayColour}
            strokeWidth={chosen === id ? LINE_EDIT.selected : LINES.twoWay}
            markerStart={`url(#${markerId}-two)`}
            markerEnd={`url(#${markerId}-two)`}
          />
          {onSelectLine ? <line data-testid="map-line-hit" data-line-id={id} x1={x1} y1={y} x2={x2} y2={y} stroke="transparent" strokeWidth={LINE_EDIT.hit} style={{ pointerEvents: "stroke", cursor: "pointer" }} {...pick(id)} /> : null}
        </Fragment>
      ))}
      {/* MS-10: the thin bracket from the tile above down to an indented tile, level with its badge. */}
      {boxes(layout).flatMap((box) =>
        box.tiles.map((tile, at) => {
          const slot = geometry.tiles[tile];
          const above = at > 0 ? geometry.tiles[box.tiles[at - 1]] : undefined;
          if (!slot?.level || !above) return null;
          const x = slot.x - INDENT_BRACKET.inset;
          return <path key={`indent-${tile}`} data-testid="map-indent-bracket" d={`M${x} ${above.y + above.height} V${slot.y + LEADER_DROP} H${slot.x}`} fill="none" stroke={ink.frame} strokeWidth={INDENT_BRACKET.width} />;
        }),
      )}
      {/* Notes' leader lines: from the note to the tile, level with its badge. */}
      {Object.values(geometry.notes).map((note) => {
        const x1 = note.side === "left" ? note.x + note.width : note.x;
        return <line key={`note-${note.tile}`} x1={x1} y1={note.leader.y} x2={note.leader.x} y2={note.leader.y} stroke={ink.frame} strokeWidth={1} />;
      })}
    </svg>
  );
}
