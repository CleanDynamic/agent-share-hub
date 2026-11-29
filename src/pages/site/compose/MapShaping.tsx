/* MS-07 — the shaping tools in the editor (`03-shaping-tools.png`): Split, Merge, Shared edge, Span, Even out and Match
   width; MS-07b — Add space below, and one way to do each thing (README Decisions 15 and 16).

   Each tool shows its result before it applies (the editor's `preview`, which the canvas draws in place of the layout:
   only one layout is ever on screen), checks the build's order on it (`editor.check`), and changes the map only through
   `editor.apply`, so each is one undo step. A drag shows only its result; releasing applies it, Escape puts the stored
   layout back. Hovering or focusing Span, Even out or Match width draws its result the same way, keeps the control
   highlighted and says "Preview. Click to apply." under the bar. The sums are in `mapShaping.ts`.

   THE BAR shows only what can act for the selection; everything else is in its ··· menu (`more`), where a control that
   can't act is shown with its reason as its description and pressing it says the reason.
   - One box: Split, Even out (when its row can be evened); in ···, Span, Add space below, Remove space (when it has some).
   - Two or more boxes: Merge (when the two can merge), Even out (when they can be evened); in ···, Match width.

   SPLIT. The bar's Split menu (or S): Side by side or Top and bottom. Side by side shows the cut as a dashed line, dragged
   with the pointer or stepped with the arrows, snapping to the grid and to other edges; Enter or a click splits, Escape
   cancels. Top and bottom splits at once: the new half sits below the contents, and heights come from contents.

   WIDTHS. One pointer way and one keyboard way. Every shared edge has a hit area over its gutter, for the pointer only
   (hidden from screen readers; the keyboard way is said in every box's description). Hovering shows the edge as a 2px
   line; dragging moves it with a readout beside the pointer: "534 | 370" for the two boxes' widths that trade, "Width 534"
   for one box's outer edge. Alt drags one box's edge where that leaves no gap, else says so and moves the shared edge. A
   selected box has a handle on its left and right edges where that edge can move (`sideEdge`); nothing else has handles.
   Ctrl or Cmd with → or ← moves the box's right edge (→ grows it), with Shift its left edge, one grid column a press; a
   move that can't be made whole is refused with its reason. ↑ and ↓ change no height.

   SPACE. Heights come from contents. The one stored height is Add space below in ···: 24 px a press, from 0 to 240, kept in
   the nearest column that holds the box (`spaceStep`). The menu stays open, with the space beside the control. */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";

import { Button } from "@/components/brand/Button";
import { geometryOf, MAP_GRID, type MapGeometry, type SharedEdge } from "@/lib/build/mapGeometry";
import { boxes, nodeById, type MapLayout, type MapSplit, type TreeResult } from "@/lib/build/mapLayout";
import type { OrderFacts } from "@/lib/build/mapOrder";
import { hoverFill } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";

import { CUT, EDGE, EDGE_LINE, GUIDE, READOUT, SELECTION } from "./canvasRecipes";
import { MenuContent } from "./ComposeMenu";
import {
  altAllowed,
  edgeChain,
  evenOutOf,
  keyMove,
  leafOf,
  MAP_SHAPING_COPY,
  matchWidth,
  mergeOf,
  moveEdges,
  sameTree,
  sidesOf,
  snapEdge,
  spaceOf,
  spaceStep,
  spanOf,
  splitAt,
  splitBelow,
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
  at: SplitAt;
  /** A press on the box: where, and whether it has moved enough to be a drag. */
  press: { x: number; y: number; moved: boolean } | null;
}

interface Dragging {
  /** The edge pressed (a gutter's, or a handle's), with the edges in line that move with it. */
  edge: SharedEdge;
  edges: SharedEdge[];
  start: { x: number; y: number };
  /** A handle's box: its readout is that box's width where the far side isn't one box. */
  box: string | null;
  base: MapLayout;
  geometry: MapGeometry;
  result: TreeResult | null;
  guide: SplitAt["guide"];
  pointer: { x: number; y: number };
  /** Alt was held where only the shared edge can move: said once, at the start. */
  fellBack: boolean;
  refused: string | null;
}

/** One control in the floating bar's ··· menu. */
export interface MoreItem {
  key: string;
  label: string;
  testId: string;
  /** Why it can't act: shown as its description, and said when it is pressed. Null when it can. */
  reason: string | null;
  onSelect: () => void;
  /** A readout beside the control ("Space 24"). */
  value?: string;
  /** Pressing it keeps the menu open, to press again. */
  keepOpen?: boolean;
  /** Hover or focus: its result drawn in place. */
  onPreview?: (on: boolean) => void;
  previewing?: boolean;
  /** MS-10: one of a set of choices (a box's layout, its notes side): drawn as a radio item, this one chosen or not. */
  checked?: boolean;
  /** MS-12: the heading of the set of choices it starts or belongs to ("Fill"): consecutive items with one heading are one group. */
  group?: string;
  /** MS-12: a paint drawn beside its name (a fill's swatch), ringed while it is the chosen one. */
  swatch?: string;
  /** MS-12: its accessible name when the label alone is short ("Line" under Border is "Line border"). */
  ariaLabel?: string;
}

export interface Shaping {
  /** The keys the tools take, before the editor's own; true when one was used. */
  onKey: (event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }, oneBox: string | null, region?: string | null) => boolean;
  splitting: boolean;
  splitMenu: boolean;
  setSplitMenu: (open: boolean) => void;
  /** The lines in empty new halves, for the canvas. */
  hints: Readonly<Record<string, string>>;
  /** The line under the floating bar while a tool's result is drawn in place ("Preview. Click to apply."), or null. */
  previewNote: string | null;
  /** The floating bar's tools for the selection, before Remove: only those that can act. */
  bar: ReactNode;
  /** The ··· menu's controls for the selection. */
  more: MoreItem[];
  /** The ··· menu closed: whatever it was previewing goes. */
  endPreview: () => void;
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
  /** The tool whose result is drawn in place, from a hover or focus of its control. */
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

  /** A new box made by a step: selected, focused, and told where its tiles come from. */
  const welcome = useCallback(
    (before: MapLayout, after: MapLayout, box: string) => {
      const was = new Set(boxes(before).map((each) => each.id));
      const fresh = boxes(after).find((each) => !was.has(each.id));
      if (!fresh) return;
      const session = sessionOf(box);
      if (session) setHints((hinted) => ({ ...hinted, [fresh.id]: MAP_SHAPING_COPY.dropHere(session) }));
      editor.select(fresh.id);
      focusBox(fresh.id);
    },
    [sessionOf, editor, focusBox],
  );

  /* ── Split ── */
  const showCut = useCallback(
    (box: string, cut: number, press: Splitting["press"] = null) => {
      if (!geometry) return;
      const at = splitAt(layout, geometry, box, cut);
      const result = check(at.result);
      setSplitting({ box, at: { ...at, result }, press });
      setPreview(result.ok ? result.layout : null);
    },
    [geometry, layout, check, setPreview],
  );
  const startSplit = useCallback(
    (box: string, dir: MapSplit["dir"]) => {
      setSplitMenu(false);
      const rect = geometry?.nodes[box];
      if (!geometry || !rect) return;
      if (dir === "down") {
        const result = splitBelow(layout, box);
        if (editor.apply(result, MAP_SHAPING_COPY.splitDone(nameOf(box), dir)) && result.ok) welcome(layout, result.layout, box);
        return;
      }
      const short = splitShort(geometry, box);
      if (short !== null) return editor.refuse(MAP_SHAPING_COPY.needsRoom(short));
      showCut(box, rect.x + (rect.width - GUTTER) / 2);
      announce(MAP_SHAPING_COPY.splitting);
    },
    [geometry, layout, editor, nameOf, welcome, showCut, announce],
  );
  const cancelSplit = useCallback(() => {
    setSplitting(null);
    setPreview(null);
    announce(MAP_SHAPING_COPY.splitCancelled);
  }, [setPreview, announce]);
  const confirmSplit = useCallback(() => {
    if (!splitting) return;
    const { box, at } = splitting;
    setSplitting(null);
    if (!editor.apply(at.result, MAP_SHAPING_COPY.splitDone(nameOf(box), "across"))) return setPreview(null);
    if (at.result.ok) welcome(layout, at.result.layout, box);
  }, [splitting, layout, editor, nameOf, setPreview, welcome]);

  /* ── widths by key ── */
  const resizeByKey = useCallback(
    (box: string, side: BoxSide, forward: boolean) => {
      if (!geometry) return;
      const result = keyMove(layout, geometry, box, side, forward);
      if ("layout" in result && sameTree(result.layout, layout)) return editor.refuse(MAP_SHAPING_COPY.cantMove);
      editor.apply(result, MAP_SHAPING_COPY.resized(nameOf(box)));
    },
    [geometry, layout, editor, nameOf],
  );

  const onKey: Shaping["onKey"] = (event, oneBox, region = null) => {
    if (splitting) {
      if (event.key === "Enter") return confirmSplit(), true;
      if (event.key === "Escape") return cancelSplit(), true;
      if ((event.key === "ArrowRight" || event.key === "ArrowLeft") && geometry) {
        showCut(splitting.box, stepCut(geometry, splitting.at.cut, event.key === "ArrowRight"));
        return true;
      }
      return false;
    }
    // MS-09: a frame resizes by key like a box, by its outer edges; only a box splits.
    const node = oneBox ?? region;
    if (!node) return false;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (oneBox && plain && !event.shiftKey && event.key.toLowerCase() === "s") {
      setSplitMenu(true);
      return true;
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      resizeByKey(node, event.shiftKey ? "left" : "right", event.key === "ArrowRight");
      return true;
    }
    return false;
  };

  /* ── widths by pointer ── */
  /** A press on a gutter's edge or a handle's: Alt keeps the edge to its own row where nothing else touches it. */
  const dragPress = (edge: SharedEdge, event: ReactPointerEvent<HTMLElement>, box: string | null = null) => {
    if (!geometry || event.button > 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const pointer = toCanvas(event.clientX, event.clientY);
    const alt = event.altKey && altAllowed(layout, geometry, edge);
    const fellBack = event.altKey && !alt;
    if (fellBack) announce(MAP_SHAPING_COPY.altFallback);
    const edges = alt ? [edge] : edgeChain(geometry, edge);
    setDragging({ edge, edges, start: pointer, box, base: layout, geometry, result: null, guide: null, pointer, fellBack, refused: null });
    setHovered(edges);
  };
  const dragMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!dragging) return;
    const pointer = toCanvas(event.clientX, event.clientY);
    const from = dragging.edge.x;
    const snapped = snapEdge(dragging.base, dragging.geometry, dragging.edges, from + pointer.x - dragging.start.x);
    const result = check(moveEdges(dragging.base, dragging.geometry, dragging.edges, snapped.at - from));
    let refused = dragging.refused;
    if ("layout" in result) {
      setPreview(result.layout);
      refused = null;
    } else if (result.reason !== refused) {
      refused = result.reason;
      editor.refuse(result.reason, { pointer: pointerAt(pointer.x, pointer.y) });
    }
    setDragging({ ...dragging, result: "layout" in result ? result : dragging.result, guide: snapped.guide, pointer, refused });
  };
  const dragRelease = () => {
    if (!dragging) return;
    const { result, edge, base } = dragging;
    setDragging(null);
    setHovered(null);
    if (!result || !("layout" in result) || sameTree(result.layout, base)) return setPreview(null);
    const after = measure ? geometryOf(result.layout, measure) : dragging.geometry;
    const [left, right] = sidesOf(base, edge);
    const px = (id: string | undefined) => Math.round(id && after.nodes[id] ? after.nodes[id].width : 0);
    editor.apply(result, MAP_SHAPING_COPY.edgeMoved(px(left?.id), px(right?.id)));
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

  /* ── the selected box's handles: its left and right edges, where they can move ── */
  const oneBox = oneBoxOf(layout, selected);
  // MS-09: a frame, drawn or not, has the same handles on its own outer edges.
  const oneNode = oneBox ?? (selected.length === 1 && nodeById(layout, selected[0])?.kind === "region" ? selected[0] : null);
  const handles = useMemo(() => {
    if (!geometry || !oneNode) return [];
    return (["left", "right"] as const).flatMap((side) => {
      const edge = sideEdge(layout, geometry, oneNode, side);
      return edge ? [{ side, edge }] : [];
    });
  }, [geometry, layout, oneNode]);
  /** Where a handle is drawn: on the box as the canvas draws it, the drag's result while one is under way. */
  const handleAt = (side: BoxSide) => {
    const rect = (dragging && previewGeometry?.nodes[selected[0]]) || geometry?.nodes[selected[0]] || { x: 0, y: 0, width: 0, height: 0 };
    return { x: rect.x + (side === "right" ? rect.width : 0), y: rect.y + rect.height / 2 };
  };

  /* ── what the bar and its ··· menu offer ── */
  const tools = useMemo(() => {
    const bar: Tool[] = [];
    const more: Tool[] = [];
    if (!geometry || !measure || selected.length === 0 || !selected.every((id) => nodeById(layout, id)?.kind === "box")) return { bar, more };
    const even = evenOutOf(layout, selected);
    const evened = even ? check(even) : null;
    if (selected.length === 1) {
      const box = selected[0];
      if (evened?.ok) bar.push({ key: "even", label: MAP_SHAPING_COPY.evenOut, result: evened, sentence: MAP_SHAPING_COPY.evened, testId: "map-even-out" });
      more.push({ key: "span", label: MAP_SHAPING_COPY.span, result: check(spanOf(layout, box)), sentence: MAP_SHAPING_COPY.spanned(nameOf(box)), testId: "map-span" });
      return { bar, more };
    }
    if (selected.length === 2) {
      const merged = check(mergeOf(layout, facts, selected[0], selected[1]));
      // The merged box keeps the id of the first of the two in the tree.
      const kept = (merged.ok && selected.find((id) => nodeById(merged.layout, id))) || selected[0];
      if (merged.ok) bar.push({ key: "merge", label: MAP_SHAPING_COPY.merge, result: merged, sentence: MAP_SHAPING_COPY.merged(nameOf(kept)), testId: "map-merge" });
    }
    if (evened?.ok) bar.push({ key: "even", label: MAP_SHAPING_COPY.evenOut, result: evened, sentence: MAP_SHAPING_COPY.evened, testId: "map-even-out" });
    more.push({ key: "match-width", label: MAP_SHAPING_COPY.matchWidth, result: check(matchWidth(layout, measure, selected, nameOf)), sentence: MAP_SHAPING_COPY.matched, testId: "map-match-width" });
    return { bar, more };
  }, [geometry, measure, selected, layout, check, nameOf, facts]);

  const previewOf = (tool: Tool) => (on: boolean) => {
    const shown = on && tool.result.ok;
    setPreviewing(shown ? tool.key : null);
    setPreview(shown && tool.result.ok ? tool.result.layout : null);
  };
  const press = (tool: Tool) => ("reason" in tool.result ? editor.refuse(tool.result.reason) : editor.apply(tool.result, tool.sentence));

  const bar = oneBox || tools.bar.length ? (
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
      {tools.bar.map((tool) => (
        <ToolButton key={tool.key} tool={tool} previewing={previewing === tool.key} onPreview={previewOf(tool)} onPress={() => press(tool)} />
      ))}
    </>
  ) : null;

  const more: MoreItem[] = tools.more.map((tool) => ({
    key: tool.key,
    label: tool.label,
    testId: tool.testId,
    reason: "reason" in tool.result ? tool.result.reason : null,
    onSelect: () => press(tool),
    onPreview: previewOf(tool),
    previewing: previewing === tool.key,
  }));
  if (oneBox) {
    const place = spaceOf(layout, oneBox);
    const step = (by: 1 | -1) => {
      const result = spaceStep(layout, oneBox, by);
      const now = place ? place.space + by * MAP_GRID.gutter : 0;
      editor.apply(result, MAP_SHAPING_COPY.spaced(nameOf(oneBox), now));
    };
    const adding = spaceStep(layout, oneBox, 1);
    more.push({
      key: "add-space",
      label: MAP_SHAPING_COPY.addSpace,
      testId: "map-add-space",
      reason: "reason" in adding ? adding.reason : null,
      value: place ? MAP_SHAPING_COPY.space(place.space) : undefined,
      keepOpen: true,
      onSelect: () => step(1),
    });
    if (place && place.space > 0) more.push({ key: "remove-space", label: MAP_SHAPING_COPY.removeSpace, testId: "map-remove-space", reason: null, keepOpen: true, onSelect: () => step(-1) });
  }
  const endPreview = useCallback(() => {
    setPreviewing(null);
    setPreview(null);
  }, [setPreview]);

  /* ── the layer over the canvas ── */
  const shownEdges = dragging ? dragging.edges : hovered;
  const layer = geometry ? (
    <div aria-hidden="true" data-testid="map-shaping-layer" style={{ position: "absolute", left: 0, top: 0, width: geometry.width, height: geometry.height, pointerEvents: "none" }}>
      {splitting ? null : (
        <>
          {geometry.edges.map((edge) => (
            <span
              key={`${edge.splitId}-${edge.index}`}
              data-testid="map-edge"
              data-split={edge.splitId}
              data-index={edge.index}
              onPointerEnter={() => (dragging ? undefined : setHovered(edgeChain(geometry, edge)))}
              onPointerLeave={() => (dragging ? undefined : setHovered(null))}
              onPointerDown={(event) => dragPress(edge, event)}
              {...dragHandlers}
              style={hitArea(edge)}
            />
          ))}
          {handles.map((handle) => (
            <span
              key={handle.side}
              data-testid="map-box-handle"
              data-handle={handle.side}
              data-x={Math.round(handleAt(handle.side).x)}
              onPointerDown={(event) => dragPress(handle.edge, event, selected[0])}
              {...dragHandlers}
              style={{
                position: "absolute",
                left: handleAt(handle.side).x - SELECTION.handle / 2 - 1,
                top: handleAt(handle.side).y - SELECTION.handle / 2 - 1,
                width: SELECTION.handle,
                height: SELECTION.handle,
                boxSizing: "border-box",
                background: t.evidence,
                borderRadius: 2,
                cursor: "ew-resize",
                pointerEvents: "auto",
                touchAction: "none",
              }}
            />
          ))}
          {shownEdges?.map((edge) => {
            const drawn = (previewGeometry && dragging ? previewGeometry.edges.find((each) => each.splitId === edge.splitId && each.index === edge.index) : null) ?? edge;
            return <span key={`line-${edge.splitId}-${edge.index}`} data-testid="map-edge-line" style={edgeLine(drawn)} />;
          })}
          {dragging ? <Readout dragging={dragging} preview={previewGeometry} /> : null}
          {dragging?.guide ? <Guide guide={dragging.guide} /> : null}
        </>
      )}
      {splitting ? <SplitLayer splitting={splitting} geometry={geometry} preview={previewGeometry} toCanvas={toCanvas} onCut={showCut} onConfirm={confirmSplit} setSplitting={setSplitting} /> : null}
    </div>
  ) : null;

  const previewNote = previewing && editor.preview ? MAP_SHAPING_COPY.previewNote : null;
  return { onKey, splitting: splitting !== null, splitMenu, setSplitMenu, hints, previewNote, bar, more, endPreview, layer };
}

/** The one box selected, or null. */
const oneBoxOf = (layout: MapLayout, selected: readonly string[]): string | null => (selected.length === 1 && nodeById(layout, selected[0])?.kind === "box" ? selected[0] : null);

const BAR_BUTTON: CSSProperties = { padding: "0 8px", color: t.text };

/** A bar button for a tool that can act. Hover or focus draws its result in place and keeps it highlighted. */
function ToolButton({ tool, previewing, onPreview, onPress }: { tool: Tool; previewing: boolean; onPreview: (on: boolean) => void; onPress: () => void }) {
  return (
    <Button
      variant="ghost"
      size={28}
      fontSize={13}
      data-testid={tool.testId}
      data-previewing={previewing || undefined}
      onMouseEnter={() => onPreview(true)}
      onMouseLeave={() => onPreview(false)}
      onFocus={() => onPreview(true)}
      onBlur={() => onPreview(false)}
      onClick={onPress}
      style={{ ...BAR_BUTTON, ...(previewing ? { background: hoverFill() } : null) }}
    >
      {tool.label}
    </Button>
  );
}

/* ── drawing ── */

/** An edge's hit area: its gutter, for the pointer only. */
function hitArea(edge: SharedEdge): CSSProperties {
  return { position: "absolute", left: edge.x, top: edge.top, width: GUTTER, height: edge.bottom - edge.top, cursor: "col-resize", pointerEvents: "auto", touchAction: "none" };
}

/** An edge drawn as a 2px line along the middle of its gutter. */
function edgeLine(edge: SharedEdge): CSSProperties {
  return { position: "absolute", left: edge.x + GUTTER / 2 - EDGE.line / 2, top: edge.top, width: EDGE.line, height: edge.bottom - edge.top, background: EDGE_LINE, pointerEvents: "none" };
}

function Guide({ guide }: { guide: NonNullable<SplitAt["guide"]> }) {
  return <span data-testid="map-snap-guide" style={{ ...GUIDE, left: guide.x, top: guide.from, width: 1, height: guide.to - guide.from }} />;
}

/**
 * What a drag measures, beside the pointer: the two widths that trade across a shared edge between two boxes ("534 | 370"),
 * or, for a handle whose far side isn't one box, that box's width ("Width 534"). And the Alt fallback, said once.
 */
function Readout({ dragging, preview }: { dragging: Dragging; preview: MapGeometry | null }) {
  const geometry = preview ?? dragging.geometry;
  const px = (id: string | undefined) => Math.round(id && geometry.nodes[id] ? geometry.nodes[id].width : 0);
  const sides = sidesOf(dragging.base, dragging.edge);
  const leaves = sides.map(leafOf);
  const words =
    leaves[0] && leaves[1]
      ? MAP_SHAPING_COPY.trade(px(leaves[0]), px(leaves[1]))
      : dragging.box
        ? MAP_SHAPING_COPY.width(px(dragging.box))
        : MAP_SHAPING_COPY.trade(px(sides[0]?.id), px(sides[1]?.id));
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
  onCut: (box: string, cut: number, press: Splitting["press"]) => void;
  onConfirm: () => void;
  setSplitting: (value: Splitting | null) => void;
}) {
  const rect = geometry.nodes[splitting.box];
  if (!rect) return null;
  // The line sits in the middle of the gutter the split will open: where the preview puts the new half, else at the cut.
  const fresh = preview ? geometry.leaves.length < preview.leaves.length && preview.leaves.find((id) => !geometry.nodes[id]) : null;
  const next = fresh && preview ? preview.nodes[fresh] : null;
  const line = (next ? next.x - GUTTER : splitting.at.cut) + GUTTER / 2;
  const along = (event: ReactPointerEvent) => {
    const point = toCanvas(event.clientX, event.clientY);
    return { point, value: point.x - GUTTER / 2 };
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
          if (moved) onCut(splitting.box, value, { ...press, moved });
        }}
        onPointerUp={() => {
          const press = splitting.press;
          setSplitting({ ...splitting, press: null });
          if (press && !press.moved) onConfirm();
        }}
        style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.width, height: rect.height, pointerEvents: "auto", cursor: "col-resize", touchAction: "none" }}
      />
      <span data-testid="map-split-cut" data-cut={Math.round(line)} style={{ ...CUT, left: line - 1, top: rect.y, height: rect.height, borderLeftWidth: 2 }} />
      {splitting.at.guide ? <Guide guide={splitting.at.guide} /> : null}
    </>
  );
}
