/* MS-07 — the shaping tools in the editor (`03-shaping-tools.png`): Split, Merge, Shared edge, Span, Even out and Match.

   Each tool shows its result before it applies (the editor's `preview`, which the canvas draws in place of the layout:
   only one layout is ever on screen, MS-07b), checks the build's order on it (`editor.check`), and changes the map only
   through `editor.apply`, so each is one undo step. A drag shows only its result; releasing applies it, Escape puts the
   stored layout back. Hovering or focusing a tool draws its result the same way, keeps the button highlighted and says
   "Preview. Click to apply." under the bar. A tool that would be refused says why first: its button is marked unavailable, with the reason as its title and
   description, and pressing it shows and announces the reason. The sums are in `mapShaping.ts`.

   SPLIT. The bar's Split menu (or S): Side by side or Top and bottom. The cut shows as a dashed line, dragged with the
   pointer or stepped with the arrows, snapping to the grid and to other edges; Enter or a click splits, Escape cancels.

   EDGES. Every shared edge has a hit area over its gutter, for the pointer only (hidden from screen readers; the keyboard
   way is Ctrl or Cmd and the arrows, said in every box's description). Hovering shows the edge as a 2px line; dragging
   moves it with a readout beside the pointer: "534 | 370" for the two boxes' widths that trade, "Width 534" for one box's
   outer edge. Alt drags one box's edge where that leaves no gap, else says so and moves the
   shared edge. A selected box's handles drag its edges the same way: a side handle its edge, a corner its two; a handle
   is drawn only where its edges can move (`sideEdge`).

   KEYS. Ctrl or Cmd with → or ← moves the box's right edge (→ grows it), with ↓ or ↑ its bottom edge; with Shift too, ← or
   → its left edge and ↑ or ↓ its top edge. One grid column across, 8px down; a move past the minimum is refused. */

import * as Menu from "@radix-ui/react-dropdown-menu";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import { geometryOf, MAP_GRID, type MapGeometry, type SharedEdge } from "@/lib/build/mapGeometry";
import { boxes, nodeById, type MapLayout, type MapSplit, type TreeResult } from "@/lib/build/mapLayout";
import type { OrderFacts } from "@/lib/build/mapOrder";
import { hoverFill } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";

import { CUT, EDGE, EDGE_LINE, FLOATING_RULE, GUIDE, READOUT, SELECTION } from "./canvasRecipes";
import { MenuContent } from "./ComposeMenu";
import {
  altAllowed,
  edgeAt,
  edgeChain,
  evenOutOf,
  keyMove,
  leafOf,
  MAP_SHAPING_COPY,
  matchOf,
  mergeOf,
  moveEdges,
  sameTree,
  snapEdge,
  spanOf,
  splitAt,
  splitShort,
  stepCut,
  sideEdge,
  type BoxSide,
  type SplitAt,
} from "./mapShaping";
import { menuItem, menuSurface } from "./refinedStyles";
import type { MapEditor } from "./useMapEditor";

const { gutter: GUTTER } = MAP_GRID;
/** A press that moves less than this is a click. */
const CLICK_PX = 3;

export interface ShapingInput {
  editor: MapEditor;
  facts: OrderFacts;
  /** "Box · S2": what the bar and the sentences call a box. */
  nameOf: (id: string) => string;
  /** "Session 2" for a box's session, or null for a text box. */
  sessionOf: (boxId: string) => string | null;
  /** A pointer's place on the canvas, in canvas px. */
  toCanvas: (clientX: number, clientY: number) => { x: number; y: number };
  /** A canvas point where a refusal by the pointer is shown. */
  pointerAt: (x: number, y: number) => { x: number; y: number };
  /** Focus a box once it is drawn. */
  focusBox: (id: string) => void;
  /** The composer's live region. */
  announce: (message: string) => void;
}

interface Splitting {
  box: string;
  dir: MapSplit["dir"];
  at: SplitAt;
  /** A press on the box: where, and whether it has moved enough to be a drag. */
  press: { x: number; y: number; moved: boolean } | null;
}

/** One edge a drag moves (the one pressed or the handle's), with the edges in line that move with it. */
interface DragPart {
  edge: SharedEdge;
  edges: SharedEdge[];
}

interface Dragging {
  /** A gutter's edge, or a handle's one or two (width first). */
  parts: DragPart[];
  start: { x: number; y: number };
  /** A handle's box: its readout is that box's width where the far side isn't one box. */
  box: string | null;
  base: MapLayout;
  geometry: MapGeometry;
  result: TreeResult | null;
  guides: NonNullable<SplitAt["guide"]>[];
  pointer: { x: number; y: number };
  /** Alt was held where only the shared edge can move: said once, at the start. */
  fellBack: boolean;
  refused: string | null;
}

export interface Shaping {
  /** The keys the tools take, before the editor's own; true when one was used. */
  onKey: (event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }, oneBox: string | null) => boolean;
  splitting: boolean;
  splitMenu: boolean;
  setSplitMenu: (open: boolean) => void;
  /** The lines in empty new halves, for the canvas. */
  hints: Readonly<Record<string, string>>;
  /** The line under the floating bar while a tool's result is drawn in place ("Preview. Click to apply."), or null. */
  previewNote: string | null;
  /** The floating bar's tools for the selection. */
  bar: ReactNode;
  /** Edges, the cut, guides and readouts, drawn over the canvas in canvas px. */
  layer: ReactNode;
}

/** A tool's result after the order check, and the sentence it says when applied. */
interface Tool {
  key: string;
  label: string;
  result: TreeResult;
  sentence: string;
  testId: string;
}

export function useShaping({ editor, facts, nameOf, sessionOf, toCanvas, pointerAt, focusBox, announce }: ShapingInput): Shaping {
  const { layout, selected, geometry, measure, setPreview, check } = editor;
  const [splitting, setSplitting] = useState<Splitting | null>(null);
  const [splitMenu, setSplitMenu] = useState(false);
  const [hints, setHints] = useState<Record<string, string>>({});
  const [hovered, setHovered] = useState<SharedEdge[] | null>(null);
  const [dragging, setDragging] = useState<Dragging | null>(null);
  /** The tool whose result is drawn in place, from a hover or focus of its button. */
  const [previewing, setPreviewing] = useState<string | null>(null);

  const previewGeometry = useMemo(() => (editor.preview && measure ? geometryOf(editor.preview, measure) : null), [editor.preview, measure]);

  const selectedNow = useRef(selected);
  selectedNow.current = selected;

  /* A new selection ends what the last one started: a split, a preview. */
  const selectionKey = selected.join("|");
  const lastSelection = useRef(selectionKey);
  useEffect(() => {
    if (lastSelection.current === selectionKey) return;
    lastSelection.current = selectionKey;
    setSplitting(null);
    setPreviewing(null);
    setPreview(null);
  }, [selectionKey, setPreview]);

  /* ── Split ── */
  const showCut = useCallback(
    (box: string, dir: MapSplit["dir"], cut: number, press: Splitting["press"] = null) => {
      if (!geometry || !measure) return;
      const at = splitAt(layout, geometry, measure, box, dir, cut);
      const result = check(at.result);
      setSplitting({ box, dir, at: { ...at, result }, press });
      setPreview(result.ok ? result.layout : null);
    },
    [geometry, measure, layout, check, setPreview],
  );
  const startSplit = useCallback(
    (box: string, dir: MapSplit["dir"]) => {
      setSplitMenu(false);
      const rect = geometry?.nodes[box];
      if (!geometry || !rect) return;
      const short = dir === "across" ? splitShort(geometry, box) : null;
      if (short !== null) return editor.refuse(MAP_SHAPING_COPY.needsRoom(short));
      showCut(box, dir, dir === "across" ? rect.x + (rect.width - GUTTER) / 2 : rect.y + rect.height / 2);
      announce(MAP_SHAPING_COPY.splitting);
    },
    [geometry, editor, showCut, announce],
  );
  const cancelSplit = useCallback(() => {
    setSplitting(null);
    setPreview(null);
    announce(MAP_SHAPING_COPY.splitCancelled);
  }, [setPreview, announce]);
  const confirmSplit = useCallback(() => {
    if (!splitting) return;
    const { box, dir, at } = splitting;
    const before = new Set(boxes(layout).map((each) => each.id));
    const session = sessionOf(box);
    setSplitting(null);
    if (!editor.apply(at.result, MAP_SHAPING_COPY.splitDone(nameOf(box), dir))) return setPreview(null);
    if (!at.result.ok) return;
    const fresh = boxes(at.result.layout).find((each) => !before.has(each.id));
    if (!fresh) return;
    if (session) setHints((was) => ({ ...was, [fresh.id]: MAP_SHAPING_COPY.dropHere(session) }));
    editor.select(fresh.id);
    focusBox(fresh.id);
  }, [splitting, layout, sessionOf, editor, nameOf, setPreview, focusBox]);

  /* ── edges ── */
  const resizeByKey = useCallback(
    (box: string, side: BoxSide, forward: boolean) => {
      if (!geometry) return;
      const result = keyMove(layout, geometry, box, side, forward, nameOf);
      if ("layout" in result && sameTree(result.layout, layout)) return editor.refuse(MAP_SHAPING_COPY.cantMove);
      editor.apply(result, MAP_SHAPING_COPY.resized(nameOf(box)));
    },
    [geometry, layout, editor, nameOf],
  );

  const onKey: Shaping["onKey"] = (event, oneBox) => {
    if (splitting) {
      const across = splitting.dir === "across";
      if (event.key === "Enter") return confirmSplit(), true;
      if (event.key === "Escape") return cancelSplit(), true;
      const step = across ? { ArrowRight: true, ArrowLeft: false } : { ArrowDown: true, ArrowUp: false };
      if (event.key in step && geometry) {
        showCut(splitting.box, splitting.dir, stepCut(geometry, splitting.dir, splitting.at.cut, step[event.key as keyof typeof step] as boolean));
        return true;
      }
      return false;
    }
    if (!oneBox) return false;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (plain && !event.shiftKey && event.key.toLowerCase() === "s") {
      setSplitMenu(true);
      return true;
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      const across = event.key === "ArrowLeft" || event.key === "ArrowRight";
      const side: BoxSide = across ? (event.shiftKey ? "left" : "right") : event.shiftKey ? "top" : "bottom";
      resizeByKey(oneBox, side, event.key === "ArrowRight" || event.key === "ArrowDown");
      return true;
    }
    return false;
  };

  /** A press on a gutter's edge or a handle's edges: Alt keeps a width edge to its own row where nothing else touches it. */
  const dragPress = (pressed: readonly SharedEdge[], event: ReactPointerEvent<HTMLElement>, box: string | null = null) => {
    if (!geometry || event.button > 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const pointer = toCanvas(event.clientX, event.clientY);
    let fellBack = false;
    const parts = [...pressed]
      .sort((a, b) => (a.axis === b.axis ? 0 : a.axis === "width" ? -1 : 1))
      .map((edge): DragPart => {
        const alt = event.altKey && edge.axis === "width" && altAllowed(layout, geometry, edge);
        if (event.altKey && edge.axis === "width" && !alt) fellBack = true;
        return { edge, edges: alt ? [edge] : edgeChain(geometry, edge) };
      });
    if (fellBack) announce(MAP_SHAPING_COPY.altFallback);
    setDragging({ parts, start: pointer, box, base: layout, geometry, result: null, guides: [], pointer, fellBack, refused: null });
    setHovered(parts.flatMap((part) => part.edges));
  };
  const dragMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!dragging) return;
    const pointer = toCanvas(event.clientX, event.clientY);
    let result: TreeResult = { ok: true, layout: dragging.base, changed: [] };
    const guides: NonNullable<SplitAt["guide"]>[] = [];
    for (const part of dragging.parts) {
      if (!("layout" in result)) break;
      const width = part.edge.axis === "width";
      const from = edgeAt(part.edge);
      const snapped = snapEdge(dragging.base, dragging.geometry, part.edges, from + (width ? pointer.x - dragging.start.x : pointer.y - dragging.start.y));
      if (snapped.guide) guides.push(snapped.guide);
      const before: string[] = result.changed;
      const moved = moveEdges(result.layout, dragging.geometry, part.edges, snapped.at - from);
      result = "layout" in moved ? { ...moved, changed: [...new Set([...before, ...moved.changed])] } : moved;
    }
    result = check(result);
    let refused = dragging.refused;
    if ("layout" in result) {
      setPreview(result.layout);
      refused = null;
    } else if (result.reason !== refused) {
      refused = result.reason;
      editor.refuse(result.reason, { pointer: pointerAt(pointer.x, pointer.y) });
    }
    setDragging({ ...dragging, result: "layout" in result ? result : dragging.result, guides, pointer, refused });
  };
  const dragRelease = () => {
    if (!dragging) return;
    const { result, parts, base } = dragging;
    setDragging(null);
    setHovered(null);
    if (!result || !("layout" in result) || sameTree(result.layout, base)) return setPreview(null);
    const after = measure ? geometryOf(result.layout, measure) : dragging.geometry;
    editor.apply(result, parts.map((part) => edgeSentence(after, base, part.edge)).join(" "));
  };
  const dragCancel = useCallback(() => {
    setDragging(null);
    setHovered(null);
    setPreview(null);
  }, [setPreview]);
  // Escape during a drag puts the stored layout back, wherever the focus is.
  const draggingNow = dragging !== null;
  useEffect(() => {
    if (!draggingNow) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      dragCancel();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [draggingNow, dragCancel]);
  const dragHandlers = { onPointerMove: dragMove, onPointerUp: dragRelease, onPointerCancel: dragCancel };
  const edgeSentence = (after: MapGeometry, base: MapLayout, edge: SharedEdge) => {
    const split = nodeById(base, edge.splitId) as MapSplit | null;
    const kids = split ? split.children : [];
    const px = (id: string | undefined) => Math.round(id && after.nodes[id] ? (edge.axis === "width" ? after.nodes[id].width : after.nodes[id].height) : 0);
    return edge.axis === "width" ? MAP_SHAPING_COPY.edgeMoved(px(kids[edge.index]?.id), px(kids[edge.index + 1]?.id)) : MAP_SHAPING_COPY.heightSet(px(kids[edge.index]?.id));
  };

  /* ── the selected box's handles: where its edges can move ── */
  const handles = useMemo(() => {
    if (!geometry || !oneBoxOf(layout, selected)) return [];
    const box = selected[0];
    const rect = geometry.nodes[box];
    if (!rect) return [];
    const edgeOn = (side: BoxSide) => sideEdge(layout, geometry, box, side);
    const sides = { left: edgeOn("left"), right: edgeOn("right"), top: edgeOn("top"), bottom: edgeOn("bottom") };
    const out: { key: string; fx: number; fy: number; edges: SharedEdge[]; cursor: string }[] = [];
    for (const [fx, across] of [[0, "left"], [0.5, null], [1, "right"]] as const) {
      for (const [fy, down] of [[0, "top"], [0.5, null], [1, "bottom"]] as const) {
        if (!across && !down) continue;
        const named = [across, down].filter((side): side is BoxSide => side !== null);
        const edges = named.map((side) => sides[side]);
        if (edges.some((edge) => !edge)) continue;
        const cursor = named.length === 2 ? ((across === "left") === (down === "top") ? "nwse-resize" : "nesw-resize") : across ? "ew-resize" : "ns-resize";
        out.push({ key: named.join("-"), fx, fy, edges: edges as SharedEdge[], cursor });
      }
    }
    return out;
  }, [geometry, layout, selected]);

  /** Where a handle is drawn: on the box as the canvas draws it, the drag's result while one is under way. */
  const handleAt = (handle: { fx: number; fy: number }) => {
    const rect = (dragging && previewGeometry?.nodes[selected[0]]) || geometry?.nodes[selected[0]] || { x: 0, y: 0, width: 0, height: 0 };
    return { x: rect.x + handle.fx * rect.width, y: rect.y + handle.fy * rect.height };
  };

  /* ── the bar's tools ── */
  const tools = useMemo<{ one: Tool[]; many: Tool[] }>(() => {
    const one: Tool[] = [];
    const many: Tool[] = [];
    if (!geometry || !measure || selected.length === 0 || !selected.every((id) => nodeById(layout, id)?.kind === "box")) return { one, many };
    if (selected.length === 1) {
      const box = selected[0];
      one.push({ key: "span", label: MAP_SHAPING_COPY.span, result: check(spanOf(layout, box)), sentence: MAP_SHAPING_COPY.spanned(nameOf(box)), testId: "map-span" });
      const even = evenOutOf(layout, geometry, selected, nameOf);
      if (even) one.push({ key: "even", label: MAP_SHAPING_COPY.evenOut, result: check(even), sentence: MAP_SHAPING_COPY.evened, testId: "map-even-out" });
      return { one, many };
    }
    if (selected.length === 2) {
      const merged = check(mergeOf(layout, facts, selected[0], selected[1]));
      // The merged box keeps the id of the first of the two in the tree.
      const kept = (merged.ok && selected.find((id) => nodeById(merged.layout, id))) || selected[0];
      many.push({ key: "merge", label: MAP_SHAPING_COPY.merge, result: merged, sentence: MAP_SHAPING_COPY.merged(nameOf(kept)), testId: "map-merge" });
    }
    const even = evenOutOf(layout, geometry, selected, nameOf);
    if (even) many.push({ key: "even", label: MAP_SHAPING_COPY.evenOut, result: check(even), sentence: MAP_SHAPING_COPY.evened, testId: "map-even-out" });
    for (const axis of ["width", "height"] as const) {
      many.push({
        key: `match-${axis}`,
        label: axis === "width" ? MAP_SHAPING_COPY.matchWidth : MAP_SHAPING_COPY.matchHeight,
        result: check(matchOf(layout, geometry, measure, selected, axis, nameOf)),
        sentence: MAP_SHAPING_COPY.matched(axis),
        testId: `map-match-${axis}`,
      });
    }
    return { one, many };
  }, [geometry, measure, selected, layout, check, nameOf, facts]);

  const oneBox = oneBoxOf(layout, selected);
  const toolButton = (tool: Tool) => (
    <ToolButton
      key={tool.key}
      tool={tool}
      previewing={previewing === tool.key}
      onPreview={(on) => {
        const shown = on && tool.result.ok;
        setPreviewing(shown ? tool.key : null);
        setPreview(shown && tool.result.ok ? tool.result.layout : null);
      }}
      onPress={() => ("reason" in tool.result ? editor.refuse(tool.result.reason) : editor.apply(tool.result, tool.sentence))}
    />
  );
  const bar =
    oneBox || tools.many.length ? (
      <>
        {oneBox ? (
          <Menu.Root modal={false} open={splitMenu} onOpenChange={setSplitMenu}>
            <Menu.Trigger asChild>
              <Button variant="ghost" size={28} fontSize={13} data-testid="map-split" aria-pressed={splitting ? true : undefined} style={BAR_BUTTON}>
                {MAP_SHAPING_COPY.split}
              </Button>
            </Menu.Trigger>
            <Menu.Portal>
              <MenuContent
                align="end"
                sideOffset={4}
                style={menuSurface(180)}
                // The focus goes back to the box selected now, where Enter splits and S splits again, not to the bar's button.
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  const now = selectedNow.current;
                  if (now.length === 1) focusBox(now[0]);
                }}
              >
                <Menu.Item data-testid="map-split-across" onSelect={() => startSplit(oneBox, "across")} style={menuItem(true, false)}>
                  {MAP_SHAPING_COPY.sideBySide}
                </Menu.Item>
                <Menu.Item data-testid="map-split-down" onSelect={() => startSplit(oneBox, "down")} style={menuItem(true, false)}>
                  {MAP_SHAPING_COPY.topAndBottom}
                </Menu.Item>
              </MenuContent>
            </Menu.Portal>
          </Menu.Root>
        ) : null}
        {tools.one.map(toolButton)}
        {tools.many.map(toolButton)}
        <span aria-hidden="true" style={FLOATING_RULE} />
      </>
    ) : null;

  /* ── the layer over the canvas ── */
  const shownEdges = dragging ? dragging.parts.flatMap((part) => part.edges) : hovered;
  const layer = geometry ? (
    <div aria-hidden="true" data-testid="map-shaping-layer" style={{ position: "absolute", left: 0, top: 0, width: geometry.width, height: geometry.height, pointerEvents: "none" }}>
      {splitting ? null : (
        <>
          {geometry.edges.map((edge) => (
            <span
              key={`${edge.axis}-${edge.splitId}-${edge.index}`}
              data-testid="map-edge"
              data-axis={edge.axis}
              data-split={edge.splitId}
              data-index={edge.index}
              onPointerEnter={() => (dragging ? undefined : setHovered(edgeChain(geometry, edge)))}
              onPointerLeave={() => (dragging ? undefined : setHovered(null))}
              onPointerDown={(event) => dragPress([edge], event)}
              {...dragHandlers}
              style={hitArea(edge)}
            />
          ))}
          {handles.map((handle) => (
            <span
              key={handle.key}
              data-testid="map-box-handle"
              data-handle={handle.key}
              data-x={Math.round(handleAt(handle).x)}
              onPointerDown={(event) => dragPress(handle.edges, event, selected[0])}
              {...dragHandlers}
              style={{
                position: "absolute",
                left: handleAt(handle).x - SELECTION.handle / 2 - 1,
                top: handleAt(handle).y - SELECTION.handle / 2 - 1,
                width: SELECTION.handle,
                height: SELECTION.handle,
                boxSizing: "border-box",
                background: t.evidence,
                borderRadius: 2,
                cursor: handle.cursor,
                pointerEvents: "auto",
                touchAction: "none",
              }}
            />
          ))}
          {shownEdges?.map((edge) => {
            const drawn = (previewGeometry && dragging ? previewGeometry.edges.find((each) => each.axis === edge.axis && each.splitId === edge.splitId && each.index === edge.index) : null) ?? edge;
            return <span key={`line-${edge.axis}-${edge.splitId}-${edge.index}`} data-testid="map-edge-line" style={edgeLine(drawn)} />;
          })}
          {dragging ? <Readout dragging={dragging} preview={previewGeometry} /> : null}
          {dragging?.guides.map((guide, at) => <Guide key={at} guide={guide} />)}
        </>
      )}
      {splitting ? <SplitLayer splitting={splitting} geometry={geometry} preview={previewGeometry} toCanvas={toCanvas} onCut={showCut} onConfirm={confirmSplit} setSplitting={setSplitting} /> : null}
    </div>
  ) : null;

  const previewNote = previewing && editor.preview ? MAP_SHAPING_COPY.previewNote : null;
  return { onKey, splitting: splitting !== null, splitMenu, setSplitMenu, hints, previewNote, bar, layer };
}

/** The one box selected, or null. */
const oneBoxOf = (layout: MapLayout, selected: readonly string[]): string | null => (selected.length === 1 && nodeById(layout, selected[0])?.kind === "box" ? selected[0] : null);

const BAR_BUTTON: CSSProperties = { padding: "0 8px", color: t.text };

/** A bar button for a tool: unavailable, with its reason as title and description, when the tool would be refused. */
function ToolButton({ tool, previewing, onPreview, onPress }: { tool: Tool; previewing: boolean; onPreview: (on: boolean) => void; onPress: () => void }) {
  const refused = "reason" in tool.result ? tool.result.reason : null;
  const about = `${tool.testId}-why`;
  return (
    <>
      <Button
        variant="ghost"
        size={28}
        fontSize={13}
        data-testid={tool.testId}
        data-previewing={previewing || undefined}
        aria-disabled={refused ? true : undefined}
        aria-describedby={refused ? about : undefined}
        title={refused ?? undefined}
        onMouseEnter={() => onPreview(true)}
        onMouseLeave={() => onPreview(false)}
        onFocus={() => onPreview(true)}
        onBlur={() => onPreview(false)}
        onClick={onPress}
        style={{ ...BAR_BUTTON, ...(previewing ? { background: hoverFill() } : null), ...(refused ? { opacity: 0.5, cursor: "not-allowed" } : null) }}
      >
        {tool.label}
      </Button>
      {refused ? (
        <span id={about} hidden>
          {refused}
        </span>
      ) : null}
    </>
  );
}

/* ── drawing ── */

/** An edge's hit area: its gutter, for the pointer only. */
function hitArea(edge: SharedEdge): CSSProperties {
  const box: CSSProperties =
    edge.axis === "width" ? { left: edge.x, top: edge.top, width: GUTTER, height: edge.bottom - edge.top, cursor: "col-resize" } : { left: edge.left, top: edge.y, width: edge.right - edge.left, height: GUTTER, cursor: "row-resize" };
  return { ...box, position: "absolute", pointerEvents: "auto", touchAction: "none" };
}

/** An edge drawn as a 2px line along the middle of its gutter. */
function edgeLine(edge: SharedEdge): CSSProperties {
  const middle = GUTTER / 2 - EDGE.line / 2;
  const at: CSSProperties =
    edge.axis === "width" ? { left: edge.x + middle, top: edge.top, width: EDGE.line, height: edge.bottom - edge.top } : { left: edge.left, top: edge.y + middle, width: edge.right - edge.left, height: EDGE.line };
  return { ...at, position: "absolute", background: EDGE_LINE, pointerEvents: "none" };
}

function Guide({ guide }: { guide: NonNullable<SplitAt["guide"]> }) {
  const style: CSSProperties = "x" in guide ? { left: guide.x, top: guide.from, width: 1, height: guide.to - guide.from } : { left: guide.from, top: guide.y, width: guide.to - guide.from, height: 1 };
  return <span data-testid="map-snap-guide" style={{ ...GUIDE, ...style }} />;
}

/**
 * What a drag measures, beside the pointer: the two widths that trade across a shared edge between two boxes ("534 | 370"),
 * or, for a handle whose far side isn't one box, that box's width ("Width 534"). And the Alt fallback, said once.
 */
function Readout({ dragging, preview }: { dragging: Dragging; preview: MapGeometry | null }) {
  const geometry = preview ?? dragging.geometry;
  const px = (id: string | undefined, axis: "width" | "height") => Math.round(id && geometry.nodes[id] ? geometry.nodes[id][axis] : 0);
  const words = dragging.parts
    .map(({ edge }) => {
      const split = nodeById(dragging.base, edge.splitId) as MapSplit | null;
      const kids = split?.children ?? [];
      if (edge.axis !== "width") return MAP_SHAPING_COPY.height(px(kids[edge.index]?.id, "height"));
      const sides = [kids[edge.index], kids[edge.index + 1]];
      const leaves = sides.map((kid) => (kid ? leafOf(kid) : null));
      if (leaves[0] && leaves[1]) return MAP_SHAPING_COPY.trade(px(leaves[0], "width"), px(leaves[1], "width"));
      if (dragging.box) return MAP_SHAPING_COPY.width(px(dragging.box, "width"));
      return MAP_SHAPING_COPY.trade(px(sides[0]?.id, "width"), px(sides[1]?.id, "width"));
    })
    .join(", ");
  return (
    <span data-testid="map-edge-readout" style={{ ...READOUT, left: dragging.pointer.x + 12, top: dragging.pointer.y - 30 }}>
      {words}
      {dragging.fellBack ? <span style={{ display: "block", fontFamily: "inherit", color: t.text2 }}>{MAP_SHAPING_COPY.altFallback}</span> : null}
    </span>
  );
}

/** Split's cut over the box: dragged with the pointer, a click splits. */
function SplitLayer({
  splitting,
  geometry,
  preview,
  toCanvas,
  onCut,
  onConfirm,
  setSplitting,
}: {
  splitting: Splitting;
  geometry: MapGeometry;
  preview: MapGeometry | null;
  toCanvas: ShapingInput["toCanvas"];
  onCut: (box: string, dir: MapSplit["dir"], cut: number, press: Splitting["press"]) => void;
  onConfirm: () => void;
  setSplitting: (value: Splitting | null) => void;
}) {
  const rect = geometry.nodes[splitting.box];
  if (!rect) return null;
  const across = splitting.dir === "across";
  // The line sits in the middle of the gutter the split will open: where the preview puts the new half, else at the cut.
  const fresh = preview ? geometry.leaves.length < preview.leaves.length && preview.leaves.find((id) => !geometry.nodes[id]) : null;
  const next = fresh && preview ? preview.nodes[fresh] : null;
  const line = (next ? (across ? next.x : next.y) - GUTTER : splitting.at.cut) + GUTTER / 2;
  const cut: CSSProperties = across ? { ...CUT, left: line - 1, top: rect.y, height: rect.height, borderLeftWidth: 2 } : { ...CUT, left: rect.x, top: line - 1, width: rect.width, borderTopWidth: 2 };
  const along = (event: ReactPointerEvent) => {
    const point = toCanvas(event.clientX, event.clientY);
    return { point, value: (across ? point.x : point.y) - GUTTER / 2 };
  };
  return (
    <>
      <span
        data-testid="map-split-area"
        onPointerDown={(event) => {
          if (event.button > 0) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture?.(event.pointerId);
          const { point } = along(event);
          setSplitting({ ...splitting, press: { ...point, moved: false } });
        }}
        onPointerMove={(event) => {
          const press = splitting.press;
          if (!press) return;
          const { point, value } = along(event);
          const moved = press.moved || Math.hypot(point.x - press.x, point.y - press.y) >= CLICK_PX;
          if (moved) onCut(splitting.box, splitting.dir, value, { ...press, moved });
        }}
        onPointerUp={() => {
          const press = splitting.press;
          setSplitting({ ...splitting, press: null });
          if (press && !press.moved) onConfirm();
        }}
        style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.width, height: rect.height, pointerEvents: "auto", cursor: across ? "col-resize" : "row-resize", touchAction: "none" }}
      />
      <span data-testid="map-split-cut" data-cut={Math.round(line)} style={cut} />
      {splitting.at.guide ? <Guide guide={splitting.at.guide} /> : null}
    </>
  );
}
