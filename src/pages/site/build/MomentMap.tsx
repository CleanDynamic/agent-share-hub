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

   The same-time line and the bar (MV-04), the phone's fit (MV-05) and the editor (MV-07) come later. */

import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { ModelMark } from "@/components/brand/ModelMark";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { groupKey, type SessionGroup, type Step } from "@/lib/build/graph";
import { sessionsMetaOf, storedWorkstreamsOf } from "@/lib/build/making";
import { MOMENT_MAP_COPY, mapBoxesOf, mapCanvasOf, placeSteps, type MapBox, type MapBoxAlign, type PlacedStep } from "@/lib/build/mapMoments";
import { signedMediaUrl } from "@/lib/build/media";
import { MAP_TILE_PARTS } from "@/lib/build/mapLayout";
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

export interface MomentMapProps {
  view: BuildStepsView;
  /** A phone (MV-05 shrinks the desktop Map to fit; until then it is drawn as on a desktop). */
  phone: boolean;
  /** A tile double-clicked, or Enter on it: the reader reads that step. */
  onRead: (id: string) => void;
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

export function MomentMap({ view, phone, onRead }: MomentMapProps) {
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
  /* A tile picked here is picked on the build page too (BP-06), so Details beside the Map follows it. */
  const shared = useSharedSelection();
  const pick = useCallback((id: string) => shared?.select(id), [shared]);

  const stages = useMemo(() => {
    const out: Stage[] = [];
    for (const key of placed.order) {
      if (meta[key]?.withAbove && out.length > 0) out[out.length - 1].sessions.push(key);
      else out.push({ sessions: [key] });
    }
    return out;
  }, [placed.order, meta]);

  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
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
    <MapTile key={p.step.id} placed={p} steps={steps} handoff={handoff} theme={pageTheme} align={align} open={expanded.has(p.step.id)} selected={shared?.selectedId === p.step.id} onPick={pick} onToggle={() => toggle(p.step.id)} onRead={onRead} scope={tileScope} />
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

  const frame = (
    <section
      data-moment-map=""
      data-map-scroll=""
      aria-label={MOMENT_MAP_COPY.label}
      style={{ ...canvasScope(canvas), borderRadius: M.frameRadius, padding: M.framePad, overflowY: "auto", overflowX: "hidden", maxHeight: M.frameMaxHeight, overscrollBehavior: "contain", minWidth: 0, fontFamily: FIGTREE, boxSizing: "border-box" }}
    >
      {drawn}
    </section>
  );
  if (phone || handoff.colour.size === 0) return frame;
  return (
    <div data-moment-map-wrap="" style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <MapKey theme={pageTheme} />
      {frame}
    </div>
  );
}

/** The key: two outlined tabs in one colour, "Same colour: made here, used there". MV-04 sets it under the bar. */
function MapKey({ theme }: { theme: ThemeKey }) {
  const k = M.keyTab;
  const ink = fileInk(0, theme);
  return (
    <div data-map-key="" style={{ display: "flex", justifyContent: "flex-end", padding: "0 6px" }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: FIGTREE, fontSize: textStep.meta, color: t.label, whiteSpace: "nowrap" }}>
        <svg width={k.width * 2 + 8} height={k.height + 4} aria-hidden="true">
          <rect x={1} y={2} width={k.width} height={k.height} rx={k.radius} fill="none" stroke={ink} strokeWidth={k.stroke} />
          <rect x={k.width + 7} y={2} width={k.width} height={k.height} rx={k.radius} fill="none" stroke={ink} strokeWidth={k.stroke} />
        </svg>
        {MOMENT_MAP_COPY.keyTabs}
      </span>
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
function MapTile({ placed, steps, handoff, theme, align, open, selected, onToggle, onPick, onRead, scope }: { placed: Placed; steps: readonly Step[]; handoff: Handoff; theme: ThemeKey; align: MapBoxAlign; open: boolean; selected: boolean; onToggle: () => void; onPick: (id: string) => void; onRead: (id: string) => void; scope: CSSProperties }) {
  const { step, outputs, sentWith } = placed;
  const sent = sentWith.map((id) => steps.find((s) => s.id === id)).filter((s): s is Step => Boolean(s));
  const inkOf = (id: string) => fileInk(handoff.colour.get(id) ?? 0, theme);
  const takes = handoff.takes.get(step.id) ?? [];
  const carried = outputs.filter((o) => handoff.usedIn.has(o.id));
  const kept = outputs.filter((o) => !handoff.usedIn.has(o.id));
  return (
    <div data-tile-wrap={step.id} data-moment={placed.moment} style={{ padding: `${M.tileGap / 2}px 0`, display: "flex", flexDirection: "column", alignItems: justifyOf(align), minWidth: 0 }}>
      <div style={{ width: align === "full" ? "100%" : M.narrow, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <div
          style={{ position: "relative", ...scope, marginTop: tabsReach(takes.length) + (takes.length > 0 ? 2 : 0), marginBottom: tabsReach(carried.length) + (carried.length > 0 ? 4 : 0) }}
          onDoubleClick={() => onRead(step.id)}
          onKeyDown={(event) => {
            /* Enter on the tile's card reads it, whatever its kind, as a double click does. */
            const card = event.target as HTMLElement;
            if (event.key === "Enter" && (card.getAttribute("data-node-id") ?? card.getAttribute("data-tile-id")) === step.id) onRead(step.id);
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
