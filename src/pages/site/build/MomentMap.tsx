/* MV-02 — the Map, read-only (design/prompts/mv-series/README.md, decisions 1 and 6; source/MomentMap.tsx.txt).

   ORDER IS POSITION. Time runs down the Map: a box lower on the Map started later, and a tile lower in a box came later. A
   moment is one row, so steps that happened at the same time sit level and share a number. Placement is MV-01's
   `placeSteps`; this file only draws it.

   Each part (`making.workstreams`) is a heading above its boxes. Sessions that start on one row sit side by side as lanes of
   one stage (a session marked `withAbove` joins the stage above). A stage of one session puts its description and picture
   beside its steps, 1.7 : 1, so a tall picture never spreads the tiles apart; a lane beside a neighbour stacks, with its
   picture beside its title. A box is its fill on the Map's background; a tile is the composer's `StepTile`, compact until
   opened, in the page's own theme (CS-16). The Map scrolls inside its own frame, never sideways.

   MV-03: a file a later step takes in is a tab, in one colour, on the bottom edge of the step that made it and on the top edge of
   each step that takes it in (`EdgeTabs`, README decision 4). An output nobody takes in stays a "Made" chip under its tile. A
   tab sits on the tile's border in the tile's theme, the page's (CS-16), so its ink is the page theme's.

   MV-04: steps on one row in neighbouring boxes are joined across the gap by the same-time line (`sameTime.ts`, decision 3),
   measured after layout and drawn in one SVG over the Map. Above the Map, the bar: Start plays the build row by row, Expand all
   opens every tile, and the key. Clicking a tile picks it: its row and the steps it shares a file with stay, the rest dim;
   Escape lets go.

   MV-05: a phone shows the desktop Map, like a page of a PDF (decision 5). The Map is laid out at the desktop's width
   (`deskWidth`), with no phone branch in placement, lanes, boxes, tiles, tabs or lines, and shrunk to the frame's width with CSS
   `zoom`. The frame doesn't scroll inside itself on a phone, so the page scrolls; the reader pinches to zoom. Only the bar
   above it changes.

   MV-06: the build page draws it in its List and Map switch. A click picks a tile where Details stands beside the Map, and
   reads it where it doesn't (`clickReads`), as BP-07 said of the old Map.

   The editor (MV-07) comes later. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";

import { Glyph } from "@/components/brand/Glyph";
import { ModelMark } from "@/components/brand/ModelMark";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { groupKey, type SessionGroup, type Step } from "@/lib/build/graph";
import { sessionsMetaOf, storedWorkstreamsOf } from "@/lib/build/making";
import { MOMENT_MAP_COPY, mapBoxesOf, mapCanvasOf, placeSteps, type MapBox, type MapBoxAlign, type PlacedStep } from "@/lib/build/mapMoments";
import { signedMediaUrl } from "@/lib/build/media";
import { MAP_TILE_PARTS } from "@/lib/build/mapLayout";
import { fade, scrollBehavior } from "@/lib/theme/motion";
import { t } from "@/lib/theme/tokens";
import { tabsReach } from "@/lib/build/edgeStack";
import { stepsNote } from "@/lib/build/stepsNote";
import type { ThemeKey } from "@/lib/theme/resolve";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";
import { DEFAULT_FILL, canvasScope, fileInk, fillFor, inkFor, themeScope } from "@/pages/site/compose/canvasRecipes";
import { StepTile } from "@/pages/site/compose/StepTile";

import type { BuildStepsView } from "./buildModel";
import { EdgeTabs } from "./EdgeTabs";
import { MOMENT_MAP as M } from "./momentMapRecipes";
import { useSharedSelection } from "./readerSelection";
import { sameTimeLines, type SameTimeLine, type SameTimeTile } from "./sameTime";

export interface MomentMapProps {
  view: BuildStepsView;
  /** A phone: the desktop Map, shrunk to the frame's width (MV-05). */
  phone: boolean;
  /** A tile double-clicked, or Enter on it: the reader reads that step. */
  onRead: (id: string) => void;
  /** MV-06: told when the reader picks a tile, after the pick, so the build page can open it in the List later (BP-07). */
  onPick?: (id: string) => void;
  /** MV-06: a click reads the step, where the build page draws no Details beside the Map (under 1024, a phone: BP-07). */
  clickReads?: boolean;
}

type Placed = PlacedStep<Step>;

/** What a step takes in that another step made, and the steps an output goes on to: the Map's file tabs. */
interface Handoff {
  /** By the step that takes them in: each output, its name and the number of the step that made it. */
  takes: Map<string, { id: string; name: string; from: number }[]>;
  /** By output: the numbers of the steps that take it in. */
  usedIn: Map<string, number[]>;
  /** By output: its colour's place, in the order the outputs are first taken in. */
  colour: Map<string, number>;
}

/** The Map's file tabs, from the placement: an output's colour is its place in moment order of first use. */
function handoffOf(placed: { list: readonly Placed[]; madeBy: ReadonlyMap<string, string> }): Handoff {
  const momentOf = new Map(placed.list.map((p) => [p.step.id, p.moment]));
  const nameOf = new Map(placed.list.flatMap((p) => p.outputs.map((o) => [o.id, o.name] as const)));
  const takes: Handoff["takes"] = new Map();
  const usedIn: Handoff["usedIn"] = new Map();
  const colour: Handoff["colour"] = new Map();
  for (const p of [...placed.list].sort((a, b) => a.moment - b.moment))
    for (const id of p.inputs) {
      const maker = placed.madeBy.get(id);
      if (!maker || maker === p.step.id || !nameOf.has(id)) continue;
      takes.set(p.step.id, [...(takes.get(p.step.id) ?? []), { id, name: nameOf.get(id) as string, from: momentOf.get(maker) ?? 0 }]);
      const at = usedIn.get(id) ?? [];
      if (!at.includes(p.moment)) usedIn.set(id, [...at, p.moment].sort((x, y) => x - y));
      if (!colour.has(id)) colour.set(id, colour.size);
    }
  return { takes, usedIn, colour };
}

/** One row of boxes: the sessions that start on it, side by side. */
interface Stage {
  sessions: string[];
}

/** "25 Nov", from "2026-11-25". */
function dayOf(iso: string | undefined): string {
  if (!iso) return "";
  const day = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(day.getTime()) ? iso : day.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** A box's tiles across it: Full stretches them; Left, Centre and Right set a narrower tile there. */
const justifyOf = (align: MapBoxAlign): CSSProperties["alignItems"] => (align === "left" ? "flex-start" : align === "right" ? "flex-end" : align === "centre" ? "center" : "stretch");

/** A box's picture, as an `<img>` can load it: a blob, data or web URL as it is; a stored path signed in `build-media`. */
function usePicture(path: string | undefined): string | undefined {
  const direct = path && /^(blob:|data:|https?:)/.test(path) ? path : undefined;
  const [signed, setSigned] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => {
    if (!path || direct) return;
    let live = true;
    signedMediaUrl({ bucket: "build-media", path, kind: "image" })
      .then((url) => live && setSigned({ path, url }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [path, direct]);
  return direct ?? (signed && signed.path === path ? signed.url : undefined);
}

export function MomentMap({ view, phone, onRead, onPick, clickReads = false }: MomentMapProps) {
  const making = view.making;
  const steps = useMemo(() => view.steps.map((entry) => entry.step), [view.steps]);
  const madeBy = useMemo(() => {
    const out = new Map(Object.entries(view.madeBy ?? {}));
    for (const file of view.map.files) if (file.madeBy && !out.has(file.id)) out.set(file.id, file.madeBy);
    return out;
  }, [view.madeBy, view.map.files]);
  const placed = useMemo(() => placeSteps(steps, making, madeBy), [steps, making, madeBy]);
  const meta = useMemo(() => sessionsMetaOf(making), [making]);
  const parts = useMemo(() => storedWorkstreamsOf(making), [making]);
  const boxes = useMemo(() => mapBoxesOf(making), [making]);
  const canvas = mapCanvasOf(making);
  const groups = useMemo(() => new Map<string, SessionGroup>((view.map.groups ?? []).map((group) => [groupKey(group), group])), [view.map.groups]);
  const pageTheme = useResolvedTheme();
  const tileScope = themeScope(pageTheme);
  const handoff = useMemo(() => handoffOf(placed), [placed]);
  /* A tile picked here is picked on the build page too (BP-06), so Details beside the Map follows it. Without the build page's
     selection (the tests), the Map keeps its own. */
  const shared = useSharedSelection();
  const [ownPick, setOwnPick] = useState<string | null>(null);
  const picked = shared ? shared.selectedId : ownPick;
  const pick = useCallback((id: string | null) => (shared ? shared.select(id) : setOwnPick(id)), [shared]);
  /* A click: the reader picks the tile, or, where nothing stands beside the Map to show it, reads it. */
  const choose = useCallback(
    (id: string) => {
      if (clickReads) return onRead(id);
      pick(id);
      onPick?.(id);
    },
    [clickReads, onRead, onPick, pick],
  );
  /* MV-04 Part 3: the picked step, the steps on its row and the steps it shares a file with stay; the rest dim. */
  const lit = useMemo(() => {
    const me = picked ? placed.list.find((p) => p.step.id === picked) : undefined;
    if (!me) return null;
    const ids = new Set([me.step.id]);
    for (const p of placed.list) if (p.moment === me.moment) ids.add(p.step.id);
    for (const take of handoff.takes.get(me.step.id) ?? []) {
      const maker = placed.madeBy.get(take.id);
      if (maker) ids.add(maker);
    }
    const mine = new Set(me.outputs.map((o) => o.id));
    for (const [taker, list] of handoff.takes) if (list.some((take) => mine.has(take.id))) ids.add(taker);
    return ids;
  }, [picked, placed, handoff]);

  /* MV-04 Part 2: Start plays the build a row at a time; rows past the one shown are hidden until Next reaches them. */
  const rowsAll = useMemo(() => [...new Set(placed.list.map((p) => p.moment))].sort((a, b) => a - b), [placed.list]);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const shownUpTo = playing ? rowsAll[at] ?? Infinity : Infinity;
  const momentOf = useMemo(() => new Map(placed.list.map((p) => [p.step.id, p.moment])), [placed.list]);
  const shown = (id: string) => (momentOf.get(id) ?? 0) <= shownUpTo;
  const together = playing ? placed.list.filter((p) => p.moment === rowsAll[at]) : [];

  const stages = useMemo(() => {
    const out: Stage[] = [];
    for (const key of placed.order) {
      if (meta[key]?.withAbove && out.length > 0) out[out.length - 1].sessions.push(key);
      else out.push({ sessions: [key] });
    }
    return out;
  }, [placed.order, meta]);

  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const allOpen = placed.list.length > 0 && placed.list.every((p) => expanded.has(p.step.id));
  const toggleAll = () => setExpanded(allOpen ? new Set() : new Set(placed.list.map((p) => p.step.id)));
  const toggle = (id: string) =>
    setExpanded((before) => {
      const next = new Set(before);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /** A session's part: its stored key, or the first part when the key names none. */
  const partOf = (key: string): number => {
    if (parts.length === 0) return -1;
    const at = parts.findIndex((part) => part.key === meta[key]?.workstream);
    return at >= 0 ? at : 0;
  };

  const ink = inkFor(canvas);
  const byKey = (key: string) => placed.list.filter((p) => p.session === key);
  const numberOf = (key: string) => groups.get(key)?.number ?? placed.order.indexOf(key) + 1;
  const tileOf = (p: Placed, align: MapBoxAlign): ReactNode => (
    <MapTile key={p.step.id} placed={p} steps={steps} handoff={handoff} theme={pageTheme} align={align} open={expanded.has(p.step.id)} selected={picked === p.step.id} dim={lit !== null && !lit.has(p.step.id)} hidden={!shown(p.step.id)} onPick={choose} onToggle={() => toggle(p.step.id)} onRead={onRead} picksForDetails={Boolean(onPick) && !clickReads} scope={tileScope} />
  );

  const drawn: ReactNode[] = [];
  let lastPart = -2;
  stages.forEach((stage, index) => {
    const part = partOf(stage.sessions[0]);
    if (part >= 0 && part !== lastPart) {
      drawn.push(
        <h3
          key={`part-${parts[part].key}`}
          data-map-part={parts[part].key}
          style={{ display: "flex", alignItems: "baseline", gap: 8, margin: 0, padding: `${index === 0 ? 0 : M.gutter + 8}px 4px 12px ${M.partIndent}px`, fontFamily: FIGTREE, fontWeight: 400 }}
        >
          <span style={{ fontSize: textStep.meta, color: t.label }}>{MOMENT_MAP_COPY.part(part + 1)}</span>
          <span style={{ fontSize: textStep.section, fontWeight: 600, color: ink.text }}>{parts[part].name ?? ""}</span>
        </h3>,
      );
    }
    lastPart = part;
    const gap = index === stages.length - 1 ? 0 : M.gutter;
    if (stage.sessions.length === 1) {
      const key = stage.sessions[0];
      drawn.push(
        <AloneBox key={`stage-${key}`} sessionKey={key} number={numberOf(key)} group={groups.get(key)} meta={meta[key]} box={boxes[key] ?? {}} canvas={canvas} below={gap}>
          {(align) => byKey(key).map((p) => tileOf(p, align))}
        </AloneBox>,
      );
      return;
    }
    const rows = [...new Set(stage.sessions.flatMap((key) => byKey(key).map((p) => p.moment)))].sort((a, b) => a - b);
    const rowOf = new Map(rows.map((moment, i) => [moment, i + 2]));
    const items: ReactNode[] = [];
    stage.sessions.forEach((key, lane) => {
      const box = boxes[key] ?? {};
      const align = box.align ?? "full";
      const column = lane + 1;
      items.push(<BoxGround key={`ground-${key}`} sessionKey={key} box={box} canvas={canvas} style={{ gridRow: "1 / -1", gridColumn: column }} />);
      items.push(
        <BoxHead key={`head-${key}`} sessionKey={key} number={numberOf(key)} group={groups.get(key)} meta={meta[key]} box={box} stacked style={{ gridRow: 1, gridColumn: column }} />,
      );
      for (const p of byKey(key))
        items.push(
          <div key={`cell-${p.step.id}`} data-box-session={key} style={{ gridRow: rowOf.get(p.moment), gridColumn: column, position: "relative", minWidth: 0, padding: `0 ${M.pad}px` }}>
            {tileOf(p, align)}
          </div>,
        );
    });
    drawn.push(
      <div
        key={`stage-${stage.sessions.join(" ")}`}
        data-map-stage={stage.sessions.length}
        style={{ display: "grid", gridTemplateColumns: `repeat(${stage.sessions.length}, minmax(0, 1fr))`, gridTemplateRows: `auto ${rows.map(() => "auto").join(" ")} ${M.pad}px`, columnGap: M.gutter, marginBottom: gap, minWidth: 0 }}
      >
        {items}
      </div>,
    );
  });

  /* MV-05: on a phone, the share of the desktop width the frame has room for, measured again when the frame resizes. */
  const frameRef = useRef<HTMLElement>(null);
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!phone || !el) return;
    const fitNow = () => {
      const room = el.clientWidth - 2 * M.phonePad;
      if (room > 0) setFit(Math.min(1, room / M.deskWidth));
    };
    fitNow();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(fitNow);
    watch.observe(el);
    return () => watch.disconnect();
  }, [phone]);

  /* MV-04 Part 1: the same-time lines, measured after layout in the Map's own coordinates. `zoom` is the Map's CSS zoom (the
     phone's fit, MV-05; the editor's, MV-07): coordinates divide by it so the lines hold under it. */
  const zoom = phone ? fit : 1;
  const inner = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<SameTimeLine[]>([]);
  const measure = useCallback(() => {
    const root = inner.current;
    if (!root) return;
    const origin = root.getBoundingClientRect();
    const local = (r: DOMRect) => ({ top: (r.top - origin.top) / zoom, left: (r.left - origin.left) / zoom, right: (r.right - origin.left) / zoom });
    const cards = new Map([...root.querySelectorAll<HTMLElement>("[data-tile-wrap]")].map((el) => [el.dataset.tileWrap, el.querySelector<HTMLElement>("[data-compact]")]));
    const grounds = new Map([...root.querySelectorAll<HTMLElement>("[data-map-box]")].map((el) => [el.dataset.mapBox, el]));
    const tiles: SameTimeTile[] = [];
    for (const p of placed.list) {
      const card = cards.get(p.step.id);
      const ground = grounds.get(p.session);
      if (card && ground) tiles.push({ id: p.step.id, session: p.session, moment: p.moment, tile: local(card.getBoundingClientRect()), box: local(ground.getBoundingClientRect()) });
    }
    const next = sameTimeLines(tiles, M.sameTime);
    setLines((before) => (JSON.stringify(before) === JSON.stringify(next) ? before : next));
  }, [placed, zoom]);
  /* Again when the Map resizes (the window, a picture loading) and when a tile opens or closes. */
  useLayoutEffect(() => {
    measure();
    const root = inner.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => measure());
    watch.observe(root);
    return () => watch.disconnect();
  }, [measure, expanded]);

  /* While playing, the row shown last is picked, so it and what it takes in stay lit, and it is scrolled into the frame. */
  useEffect(() => {
    if (!playing) return;
    const first = placed.list.find((p) => p.moment === rowsAll[at]);
    if (!first) return;
    pick(first.step.id);
    const wrap = [...(inner.current?.querySelectorAll<HTMLElement>("[data-tile-wrap]") ?? [])].find((el) => el.dataset.tileWrap === first.step.id);
    wrap?.scrollIntoView?.({ block: "nearest", behavior: scrollBehavior() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, at]);

  const lineInk = ink.line;
  const ground = canvasScope(canvas).background as string | undefined;
  const sharesRow = useMemo(() => stages.some((stage) => stage.sessions.length > 1 && [...new Set(placed.list.map((p) => p.moment))].some((moment) => new Set(placed.list.filter((p) => p.moment === moment && stage.sessions.includes(p.session)).map((p) => p.session)).size > 1)), [stages, placed.list]);

  const frame = (
    <section
      ref={frameRef}
      data-moment-map=""
      data-map-scroll=""
      data-fit={phone ? "page" : undefined}
      aria-label={MOMENT_MAP_COPY.label}
      style={{ ...canvasScope(canvas), borderRadius: M.frameRadius, padding: phone ? M.phonePad : M.framePad, overflowY: phone ? "visible" : "auto", overflowX: "hidden", maxHeight: phone ? undefined : M.frameMaxHeight, overscrollBehavior: "contain", minWidth: 0, fontFamily: FIGTREE, boxSizing: "border-box" }}
    >
      <div ref={inner} data-map-inner="" data-zoom={zoom} style={{ position: "relative", minWidth: 0, width: phone ? M.deskWidth : undefined, zoom: zoom === 1 ? undefined : zoom }}>
        {drawn}
        <svg data-same-time-lines="" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", overflow: "visible", zIndex: 1 }}>
          {lines
            .filter((line) => shown(line.from) && shown(line.to))
            .map((line) => (
              <SameTime key={`${line.from}-${line.to}`} line={line} ink={lineInk} ground={ground} dim={lit !== null && !(lit.has(line.from) && lit.has(line.to))} />
            ))}
        </svg>
      </div>
    </section>
  );
  return (
    <div
      data-moment-map-wrap=""
      onKeyDown={(event) => {
        if (event.key === "Escape" && picked) pick(null);
      }}
      style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}
    >
      <MapBar
        phone={phone}
        hint={clickReads ? MOMENT_MAP_COPY.hintRead : MOMENT_MAP_COPY.hint}
        playing={playing}
        label={MOMENT_MAP_COPY.playing(at + 1, rowsAll.length)}
        together={together.length > 1 ? MOMENT_MAP_COPY.together(namesOf(together.map((p) => p.step.title ?? p.step.defaultTitle))) : null}
        allOpen={allOpen}
        atStart={at === 0}
        atEnd={at >= rowsAll.length - 1}
        onStart={() => {
          setAt(0);
          setPlaying(true);
        }}
        onBack={() => setAt((v) => Math.max(0, v - 1))}
        onNext={() => setAt((v) => Math.min(rowsAll.length - 1, v + 1))}
        onStop={() => setPlaying(false)}
        onExpand={toggleAll}
        keyTabs={handoff.colour.size > 0}
        keySame={sharesRow}
        theme={pageTheme}
      />
      {frame}
    </div>
  );
}

/** "A", "A and B", "A, B and C". */
const namesOf = (names: readonly string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** Two steps that run at the same time: a line between them, a dot on each end and a play sign in the middle (decision 3). */
function SameTime({ line, ink, ground, dim }: { line: Pick<SameTimeLine, "x1" | "x2" | "y">; ink: string; ground?: string; dim: boolean }) {
  const s = M.sameTime;
  const { x1, x2, y } = line;
  const mid = (x1 + x2) / 2;
  return (
    <g data-same-time="" data-dim={dim ? "true" : "false"} style={{ opacity: dim ? s.dim : s.on, transition: fade() }}>
      <path d={`M ${x1} ${y} H ${x2}`} stroke={ink} strokeWidth={s.line} strokeLinecap="round" />
      <circle cx={x1} cy={y} r={s.dot} fill={ink} />
      <circle cx={x2} cy={y} r={s.dot} fill={ink} />
      <circle cx={mid} cy={y} r={s.play} fill={ground ?? t.bg} stroke={ink} strokeWidth={s.line} />
      <path d={`M ${mid - 1.6} ${y - 2.6} L ${mid + 2.6} ${y} L ${mid - 1.6} ${y + 2.6} Z`} fill={ink} />
    </g>
  );
}

/** The key: two outlined tabs in one colour, "Same colour: made here, used there", and the same-time line drawn small. */
function MapKey({ theme, tabs, same }: { theme: ThemeKey; tabs: boolean; same: boolean }) {
  const k = M.keyTab;
  const q = M.keySame;
  const ink = fileInk(0, theme);
  const item: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, fontFamily: FIGTREE, fontSize: textStep.meta, color: t.label, whiteSpace: "nowrap" };
  if (!tabs && !same) return null;
  return (
    <span data-map-key="" style={{ display: "inline-flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
      {tabs ? (
        <span data-map-key-item="tabs" style={item}>
          <svg width={k.width * 2 + 8} height={k.height + 4} aria-hidden="true">
            <rect x={1} y={2} width={k.width} height={k.height} rx={k.radius} fill="none" stroke={ink} strokeWidth={k.stroke} />
            <rect x={k.width + 7} y={2} width={k.width} height={k.height} rx={k.radius} fill="none" stroke={ink} strokeWidth={k.stroke} />
          </svg>
          {MOMENT_MAP_COPY.keyTabs}
        </span>
      ) : null}
      {same ? (
        <span data-map-key-item="same" style={item}>
          <svg width={q.width} height={q.height} aria-hidden="true">
            <SameTime line={{ x1: q.from, x2: q.to, y: q.height / 2 }} ink={t.text2} ground={t.bg} dim={false} />
          </svg>
          {MOMENT_MAP_COPY.keySame}
        </span>
      ) : null}
    </span>
  );
}

/**
 * The bar above the Map: Start, or while playing Back, the row shown, Next, the steps of a shared row and Show all; Expand all
 * or Collapse all; under them the hint and the key. On a phone, the buttons alone: Start and Expand all, or Back, the row, Next
 * and Show all.
 */
function MapBar({ phone, hint, playing, label, together, allOpen, atStart, atEnd, onStart, onBack, onNext, onStop, onExpand, keyTabs, keySame, theme }: { phone: boolean; hint: string; playing: boolean; label: string; together: string | null; allOpen: boolean; atStart: boolean; atEnd: boolean; onStart: () => void; onBack: () => void; onNext: () => void; onStop: () => void; onExpand: () => void; keyTabs: boolean; keySame: boolean; theme: ThemeKey }) {
  const b = M.bar;
  return (
    <div data-testid="moment-bar" style={{ display: "flex", flexDirection: "column", gap: b.gap, padding: b.pad, borderRadius: b.radius, boxShadow: `inset 0 0 0 1px ${t.hairline}`, fontFamily: FIGTREE, minWidth: 0 }}>
      <div role="group" aria-label={MOMENT_MAP_COPY.bar} style={{ display: "flex", alignItems: "center", gap: b.gap, flexWrap: "wrap" }}>
        {playing ? (
          <>
            <Button variant="secondary" size={32} onClick={onBack} disabled={atStart} data-testid="moment-back">
              {MOMENT_MAP_COPY.back}
            </Button>
            <span role="status" data-testid="moment-row" style={{ fontSize: textStep.body, fontWeight: 500, color: t.text, padding: "0 6px", fontVariantNumeric: "tabular-nums" }}>
              {label}
            </span>
            <Button variant="primary" size={32} onClick={onNext} disabled={atEnd} data-testid="moment-next">
              {MOMENT_MAP_COPY.next}
            </Button>
            {together && !phone ? (
              <span data-testid="moment-together" style={{ fontSize: textStep.meta, color: t.label, paddingLeft: 4, minWidth: 0, overflowWrap: "anywhere" }}>
                {together}
              </span>
            ) : null}
            <span style={{ flex: 1 }} />
            <Button variant="secondary" size={32} onClick={onStop} data-testid="moment-stop">
              {MOMENT_MAP_COPY.showAll}
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" size={32} onClick={onStart} data-testid="moment-start">
              {MOMENT_MAP_COPY.start}
            </Button>
            <Button variant="secondary" size={32} aria-pressed={allOpen} onClick={onExpand} data-testid="moment-expand">
              {allOpen ? MOMENT_MAP_COPY.collapseAll : MOMENT_MAP_COPY.expandAll}
            </Button>
          </>
        )}
      </div>
      {!phone ? (
        <div style={{ display: "flex", alignItems: "center", gap: b.rowGap, padding: "0 6px 2px", flexWrap: "wrap" }}>
          {!playing ? <span style={{ fontSize: textStep.meta, color: t.label }}>{hint}</span> : null}
          <span style={{ flex: 1 }} />
          <MapKey theme={theme} tabs={keyTabs} same={keySame} />
        </div>
      ) : null}
    </div>
  );
}

/** A box's paint: its fill on the Map's background, a hairline round it and the hatched corner. */
function BoxGround({ sessionKey, box, canvas, style, children }: { sessionKey: string; box: MapBox; canvas: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div data-map-box={sessionKey} style={{ background: fillFor(box.fill ?? DEFAULT_FILL, canvas), borderRadius: M.boxRadius, boxShadow: `inset 0 0 0 1px ${t.hairline}`, position: "relative", minWidth: 0, ...style }}>
      <Hatch />
      {children}
    </div>
  );
}

/** A box's head: "Session 3 · Claude Code · Opus 5.5 · 25 Nov" with the harness's mark, then its title, and when stacked its description and picture. */
function BoxHead({ sessionKey, number, group, meta, box, stacked, style }: { sessionKey: string; number: number; group?: SessionGroup; meta?: { title?: string; date?: string; tool?: string | null; model?: string | null }; box: MapBox; stacked: boolean; style?: CSSProperties }) {
  const tool = group?.tool ?? meta?.tool ?? null;
  const model = group?.model ?? meta?.model ?? null;
  const line = [MOMENT_MAP_COPY.session(number), tool, model, dayOf(meta?.date)].filter(Boolean).join(" · ");
  const title = group?.title ?? meta?.title ?? "";
  const picture = box.layout === "picture" ? box.picture : undefined;
  /* The harness's mark is drawn for the page's theme, so its square takes the page's theme too, as a tile does (CS-16). */
  const markScope = themeScope(useResolvedTheme());
  return (
    <div data-box-session={sessionKey} data-box-head={sessionKey} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: `${M.pad - 2}px ${M.pad}px 12px`, position: "relative", minWidth: 0, ...style }}>
      <span aria-hidden="true" style={{ ...markScope, width: M.markBox, height: M.markBox, borderRadius: M.markRadius, background: t.module, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <ModelMark tool={tool} model={model} size={M.mark} />
      </span>
      <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flex: 1 }}>
        <span style={{ fontSize: textStep.meta, color: t.label, lineHeight: "16px" }}>{line}</span>
        <span style={{ fontSize: textStep.body, fontWeight: 600, color: t.text, lineHeight: "21px", overflowWrap: "anywhere" }}>{title}</span>
        {stacked && box.description ? <Description text={box.description} /> : null}
      </span>
      {stacked && picture ? (
        <span style={{ flexShrink: 0, maxWidth: M.stackedPictureWidth }}>
          <BoxPicture path={picture} where="stacked" style={{ maxWidth: "100%", maxHeight: M.stackedPicture[box.pictureSize ?? "m"], width: "auto", height: "auto" }} />
        </span>
      ) : null}
    </div>
  );
}

/** A stage of one session: the head across the box, then the steps and, beside them, the description and picture (decision 6). */
function AloneBox({ sessionKey, number, group, meta, box, canvas, below, children }: { sessionKey: string; number: number; group?: SessionGroup; meta?: { title?: string; date?: string; tool?: string | null; model?: string | null }; box: MapBox; canvas: string; below: number; children: (align: MapBoxAlign) => ReactNode }) {
  const picture = box.layout === "picture" ? box.picture : undefined;
  const aside = Boolean(box.description || picture);
  return (
    <BoxGround sessionKey={sessionKey} box={box} canvas={canvas} style={{ marginBottom: below, paddingBottom: M.pad }}>
      <BoxHead sessionKey={sessionKey} number={number} group={group} meta={meta} box={box} stacked={false} />
      <div data-box-session={sessionKey} data-map-stage={1} style={{ display: "grid", gridTemplateColumns: aside ? M.alone : "minmax(0, 1fr)", alignItems: "start", position: "relative", minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", minWidth: 0, padding: `0 ${aside ? M.gutter / 2 : M.pad}px 0 ${M.pad}px` }}>{children(box.align ?? "full")}</div>
        {aside ? (
          <div data-box-aside={sessionKey} style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0, padding: `${M.tileGap / 2}px ${M.pad}px 0 ${M.gutter / 2}px` }}>
            {box.description ? <Description text={box.description} /> : null}
            {picture ? <BoxPicture path={picture} where="aside" style={{ width: M.asidePicture[box.pictureSize ?? "m"], height: "auto" }} /> : null}
          </div>
        ) : null}
      </div>
    </BoxGround>
  );
}

function Description({ text }: { text: string }) {
  return <span style={{ fontSize: textStep.meta, color: t.text2, lineHeight: "20px", maxWidth: M.descriptionMax, overflowWrap: "anywhere" }}>{text}</span>;
}

/** The picture as the builder cropped it, at its own ratio: never boxed, never cropped again. */
function BoxPicture({ path, where, style }: { path: string; where: "stacked" | "aside"; style: CSSProperties }) {
  const src = usePicture(path);
  if (!src) return <span data-box-picture={where} data-loading="" />;
  return <img data-box-picture={where} src={src} alt="" loading="lazy" style={{ display: "block", borderRadius: M.pictureRadius, ...style }} />;
}

function Hatch() {
  const n = M.hatch;
  return (
    <svg aria-hidden="true" width={n} height={n} style={{ position: "absolute", top: 0, right: 0, borderTopRightRadius: M.boxRadius, overflow: "hidden", pointerEvents: "none" }}>
      <g stroke={t.label} strokeOpacity="0.5" strokeWidth="1">
        {[0, 6, 12, 18, 24, 30].map((o) => (
          <line key={o} x1={o} y1={0} x2={n} y2={n - o} />
        ))}
      </g>
    </svg>
  );
}

/**
 * One step on the Map: the composer's tile with its moment as the badge, compact until opened. What it takes in from another
 * step is a tab on its top edge; an output a later step takes in, a tab on its bottom edge; under it, what was sent with it
 * and what it made that nobody takes in.
 */
function MapTile({ placed, steps, handoff, theme, align, open, selected, dim, hidden, onToggle, onPick, onRead, picksForDetails, scope }: { placed: Placed; steps: readonly Step[]; handoff: Handoff; theme: ThemeKey; align: MapBoxAlign; open: boolean; selected: boolean; dim: boolean; hidden: boolean; onToggle: () => void; onPick: (id: string) => void; onRead: (id: string) => void; picksForDetails: boolean; scope: CSSProperties }) {
  const { step, outputs, sentWith } = placed;
  const sent = sentWith.map((id) => steps.find((s) => s.id === id)).filter((s): s is Step => Boolean(s));
  const inkOf = (id: string) => fileInk(handoff.colour.get(id) ?? 0, theme);
  const takes = handoff.takes.get(step.id) ?? [];
  const carried = outputs.filter((o) => handoff.usedIn.has(o.id));
  const kept = outputs.filter((o) => !handoff.usedIn.has(o.id));
  return (
    <div
      data-tile-wrap={step.id}
      data-moment={placed.moment}
      data-dim={dim ? "true" : "false"}
      data-hidden={hidden ? "true" : undefined}
      inert={hidden || undefined}
      style={{ padding: `${M.tileGap / 2}px 0`, display: "flex", flexDirection: "column", alignItems: justifyOf(align), minWidth: 0, opacity: hidden ? 0 : dim ? M.dim : 1, pointerEvents: hidden ? "none" : undefined, transition: fade() }}
    >
      <div style={{ width: align === "full" ? "100%" : M.narrow, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <div
          style={{ position: "relative", ...scope, marginTop: tabsReach(takes.length) + (takes.length > 0 ? 2 : 0), marginBottom: tabsReach(carried.length) + (carried.length > 0 ? 4 : 0) }}
          onDoubleClick={() => onRead(step.id)}
          onKeyDown={(event) => {
            /* Enter on the tile's card reads it, whatever its kind, as a double click does. Where Details stands beside the Map
               (MV-06), Enter picks, as a click does (BP-07). */
            const card = event.target as HTMLElement;
            if (event.key === "Enter" && (card.getAttribute("data-node-id") ?? card.getAttribute("data-tile-id")) === step.id) (picksForDetails ? onPick : onRead)(step.id);
          }}
        >
          {takes.length > 0 ? (
            <EdgeTabs edge="top" label={MOMENT_MAP_COPY.uses} tabs={takes.map((r) => ({ key: `u-${r.id}`, name: r.name, note: MOMENT_MAP_COPY.step(r.from), colour: inkOf(r.id) }))} />
          ) : null}
          {carried.length > 0 ? (
            <EdgeTabs edge="bottom" label={MOMENT_MAP_COPY.usedIn} tabs={carried.map((o) => ({ key: `m-${o.id}`, name: o.name, note: MOMENT_MAP_COPY.usedInSteps(stepsNote(handoff.usedIn.get(o.id) ?? [])), colour: inkOf(o.id) }))} />
          ) : null}
          {/* A compact agent or team is cut to one tile's height: its prompts open with the tile. */}
          <div data-compact={open ? "false" : "true"} style={{ borderRadius: 12, ...(!open && (step.kind === "agent" || step.kind === "team") ? { maxHeight: M.compactMax, overflow: "hidden" } : null) }}>
            <StepTile tile={{ step }} steps={steps} show={open ? MAP_TILE_PARTS : []} badge={String(placed.moment)} selected={selected} onSelect={onPick} />
          </div>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={open ? MOMENT_MAP_COPY.tileLess : MOMENT_MAP_COPY.tileMore}
            title={open ? MOMENT_MAP_COPY.tileLess : MOMENT_MAP_COPY.tileMore}
            style={{ position: "absolute", top: M.expand.inset, right: M.expand.inset, width: M.expand.width, height: M.expand.height, borderRadius: M.expand.radius, border: 0, background: "transparent", color: t.label, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", zIndex: 1 }}
          >
            <span style={{ display: "inline-flex", transform: open ? "rotate(180deg)" : "none" }}>
              <Glyph name="chevd" size={M.expand.glyph} />
            </span>
          </button>
        </div>
        {sent.length + kept.length > 0 ? (
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: M.chip.gap, padding: "6px 2px 0" }}>
            {sent.map((s) => (
              <Chip key={`w-${s.id}`} label={MOMENT_MAP_COPY.with} name={s.title ?? s.defaultTitle} />
            ))}
            {kept.map((o) => (
              <Chip key={`o-${o.id}`} id={o.id} label={MOMENT_MAP_COPY.made} name={o.name} />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Chip({ label, name, id }: { label: string; name: string; id?: string }) {
  return (
    <span data-out-chip={id} style={{ display: "inline-flex", alignItems: "center", gap: M.chip.gap, height: M.chip.height, padding: `0 ${M.chip.pad}px`, borderRadius: M.chip.radius, background: t.bg, fontFamily: DM_MONO, fontSize: textStep.meta, color: t.text2, maxWidth: "100%", minWidth: 0 }}>
      <span style={{ color: t.label, flexShrink: 0 }}>{label}</span>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
    </span>
  );
}
