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

   MV-07: with `editing`, the composer's Map tab draws it with the build editor's tools (`MomentMapEditor`): the toolbar above
   it (Background, Open all, zoom) in place of the bar; a box or a step selected with the selection ring and its floating bar
   above it; a box's title and description edited where they are drawn. Clicking the Map's empty space, or Escape, lets go.
   A move the order forbids is refused with the reason (`moveStep`, README decisions 2 and 12).

   LP-11: the build's groups, as the List has them (`mapGroups.ts`): a repeat line round a loop's turns, a fork into the sessions
   that ran beside each other and lines into the step their work came together in, and under a step the tasks it delegated or the
   agents it started. A label opens the group's own window. A build with no groups draws as it did.

   MV-08: each change is handed to `onEdit` as one `MapEdit`, which the composer saves to the draft as one step of its history.
   The change is drawn at once, over the view, until the saved `making` comes back. Zoom is the viewer's own. */

import { sameFileOf } from "@/lib/build/codeReader";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";

import { Glyph } from "@/components/brand/Glyph";
import { ModelMark } from "@/components/brand/ModelMark";
import { useResolvedTheme } from "@/contexts/ThemeContext";
import { useLinksHeld } from "@/components/build/DefinedLinks";
import { groupKey, stepTitle, type SessionGroup, type Step } from "@/lib/build/graph";
import type { DelegatedGroup, StartedGroup } from "@/lib/build/linkGroups";
import { mapGroupLines, mapGroupsOf, type MapGroupLine, type MapLineGroup, type MapRect } from "@/lib/build/mapGroups";
import { sessionsMetaOf, storedWorkstreamsOf } from "@/lib/build/making";
import { SaidAboveProvider, type SaidAbove } from "@/lib/build/saidAbove";
import { saidByStep } from "@/lib/build/saidSources";
import { toolName } from "@/lib/tools/registry";
import { applyMapEdit, MAP_EDIT_COPY, smallCopyOf, type BoxPatch, type MapEdit } from "@/lib/build/mapEdits";
import { MOMENT_MAP_COPY, layoutOf, mapBoxesOf, mapCanvasOf, moveStep, pictureSideOf, placeSteps, setMapBox, type MapBox, type MapBoxAlign, type PlacedStep } from "@/lib/build/mapMoments";
import { signedMediaUrl } from "@/lib/build/media";
import { MAP_TILE_PARTS } from "@/lib/build/mapLayout";
import { fade } from "@/lib/theme/motion";
import { t } from "@/lib/theme/tokens";
import { tabsReach } from "@/lib/build/edgeStack";
import { stepsNote } from "@/lib/build/stepsNote";
import type { ThemeKey } from "@/lib/theme/resolve";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";
import { DEFAULT_FILL, EDITOR_SCROLL_HEIGHT, FLOATING_BAR, SELECTION_RING, canvasScope, fileInk, fillFor, inkFor, themeScope } from "@/pages/site/compose/canvasRecipes";
import { useAnnounce } from "@/pages/site/compose/BuildAnnouncer";
import { StepTile } from "@/pages/site/compose/StepTile";

import type { BuildStepsView } from "./buildModel";
import { EdgeTabs } from "./EdgeTabs";
import { BoxBar, MOMENT_EDITOR_COPY, MomentToolbar, StepBar } from "./MomentMapEditor";
import { MapGroupLabel, MapGroupLines, MapStepGroup } from "./MapGroupTiles";
import { MOMENT_MAP as M } from "./momentMapRecipes";
import { useSharedSelection, type ReaderSelection } from "./readerSelection";
import { landOnTile } from "./selectionAddress";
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
  /** MV-07: the composer's Map tab, with the build editor's tools. The build page never edits. */
  editing?: boolean;
  /** MV-08: each change the editor makes, for the composer to save to the draft as one step of its history. */
  onEdit?: (edit: MapEdit) => void;
  /** CN-11: the composer's selection, which its List and Details share. The build page's comes from `useSharedSelection`. */
  selection?: Pick<ReaderSelection, "selectedId" | "select">;
  /** LP-11: opens a group's window, or a piece named in one, by its address. */
  onGo?: (to: string) => void;
}


/** What the editor has selected, and the word field open on the selected box. */
type Field = "title" | "description";
/** A selected box's inline editing: the field open, and how to open or end one. */
interface BoxEditing {
  field: Field | null;
  open: (field: Field) => void;
  done: (field: Field, value: string, byKey: boolean) => void;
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
  const sameFile = sameFileOf(placed.list.map((p) => p.step));
  const places = new Map<string, number>();
  for (const p of [...placed.list].sort((a, b) => a.moment - b.moment))
    for (const id of p.inputs) {
      const maker = placed.madeBy.get(id);
      if (!maker || maker === p.step.id || !nameOf.has(id)) continue;
      takes.set(p.step.id, [...(takes.get(p.step.id) ?? []), { id, name: nameOf.get(id) as string, from: momentOf.get(maker) ?? 0 }]);
      const at = usedIn.get(id) ?? [];
      if (!at.includes(p.moment)) usedIn.set(id, [...at, p.moment].sort((x, y) => x - y));
      // WD-14: the versions of one file share a colour: the colour's place is the file's, not the version's.
      if (!colour.has(id)) {
        const root = sameFile(id);
        if (!places.has(root)) places.set(root, places.size);
        colour.set(id, places.get(root) as number);
      }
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

export function MomentMap({ view, phone, onRead, onPick, clickReads = false, editing = false, onEdit, selection, onGo }: MomentMapProps) {
  /* MV-08: an edit is drawn at once over the view's `making`, until the view brings a new one (the saved draft). */
  const [over, setOver] = useState<{ base: unknown; making: unknown; titles: Readonly<Record<string, string>> } | null>(null);
  const live = over && over.base === view.making ? over : null;
  const making = live ? live.making : view.making;
  const steps = useMemo(() => view.steps.map((entry) => entry.step), [view.steps]);
  const madeBy = useMemo(() => {
    const out = new Map(Object.entries(view.madeBy ?? {}));
    for (const file of view.map.files) if (file.madeBy && !out.has(file.id)) out.set(file.id, file.madeBy);
    return out;
  }, [view.madeBy, view.map.files]);
  // WD-11: made code is its step's output, not a step; the build's files carry its name.
  const outputNames = useMemo(() => new Map(view.map.files.filter((file) => file.name).map((file) => [file.id, file.name])), [view.map.files]);
  /* LC-07: the same names for the tiles, which name a made file by it, as the List does. */
  const outputNameRecord = useMemo<Readonly<Record<string, string>>>(() => Object.fromEntries(outputNames), [outputNames]);
  const placed = useMemo(() => placeSteps(steps, making, madeBy, outputNames), [steps, making, madeBy, outputNames]);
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
  const pageSelection = useSharedSelection();
  const shared = selection ?? pageSelection;
  const [ownPick, setOwnPick] = useState<string | null>(null);
  const picked = shared ? shared.selectedId : ownPick;
  const pick = useCallback((id: string | null) => (shared ? shared.select(id) : setOwnPick(id)), [shared]);
  /* MV-07: the editor's selection: a box, or a step and its box, and the word field open on the box. */
  const [editBox, setEditBox] = useState<string | null>(null);
  const [editTile, setEditTile] = useState<string | null>(null);
  const [editField, setEditField] = useState<Field | null>(null);
  /* CN-11: a step selected elsewhere in the composer (the List, Sources) is the Map's too. */
  const chosen = editing ? (selection?.selectedId ?? null) : null;
  useEffect(() => {
    if (!chosen || !placed.byId.has(chosen)) return;
    setEditTile(chosen);
    setEditBox(placed.byId.get(chosen)?.session ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen]);
  /* The editor draws the Map a little smaller, as the build editor's own Map does; − and + change it. Never saved. */
  const [editZoom, setEditZoom] = useState(0.9);
  const announce = useAnnounce();
  const selectBox = useCallback(
    (key: string) => {
      setEditTile(null);
      if (editBox !== key) setEditField(null);
      setEditBox(key);
      if (shared) shared.select(null);
      else setOwnPick(null);
    },
    [editBox, shared],
  );
  const letGo = useCallback(() => {
    setEditTile(null);
    setEditBox(null);
    setEditField(null);
    if (shared) shared.select(null);
    else setOwnPick(null);
  }, [shared]);
  /* A click: the reader picks the tile, or, where nothing stands beside the Map to show it, reads it. In the editor, it selects
     the step for its floating bar. */
  const choose = useCallback(
    (id: string) => {
      if (editing) {
        setEditTile(id);
        setEditBox(placed.byId.get(id)?.session ?? null);
        setEditField(null);
        pick(id);
        return;
      }
      if (clickReads) return onRead(id);
      pick(id);
      onPick?.(id);
    },
    [editing, placed, clickReads, onRead, onPick, pick],
  );
  /* MV-04 Part 3: the picked step, the steps on its row and the steps it shares a file with stay; the rest dim. Not while editing. */
  const lit = useMemo(() => {
    const me = picked && !editing ? placed.list.find((p) => p.step.id === picked) : undefined;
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
  }, [picked, editing, placed, handoff]);

  /* MV-04 Part 2: Start plays the build a row at a time; rows past the one shown are hidden until Next reaches them. */
  const rowsAll = useMemo(() => [...new Set(placed.list.map((p) => p.moment))].sort((a, b) => a - b), [placed.list]);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const shownUpTo = playing ? rowsAll[at] ?? Infinity : Infinity;
  const momentOf = useMemo(() => new Map(placed.list.map((p) => [p.step.id, p.moment])), [placed.list]);
  const shown = (id: string) => (momentOf.get(id) ?? 0) <= shownUpTo;
  /* LP-11: the groups whose pieces are on the Map. A group is lit with any of its pieces, and shown once its first one is. */
  const { groups: linked } = useLinksHeld();
  const mapGroups = useMemo(() => mapGroupsOf(linked, new Set(placed.list.map((p) => p.step.id)), new Set(placed.list.map((p) => p.session))), [linked, placed]);
  const lineGroup = useMemo(() => new Map(mapGroups.lines.map((one) => [one.group.id, one])), [mapGroups]);
  const holds = (one: MapLineGroup, p: Placed) => one.steps.includes(p.step.id) || one.sessions.includes(p.session) || one.join === p.step.id;
  const groupShown = (one: MapLineGroup, all = false) => {
    const own = placed.list.filter((p) => holds(one, p));
    return all ? own.every((p) => shown(p.step.id)) : own.some((p) => shown(p.step.id));
  };
  const groupDim = (one: MapLineGroup) => lit !== null && !placed.list.some((p) => p.step.id === picked && holds(one, p));
  const labelOf = (one: MapLineGroup, style?: CSSProperties) => (
    <MapGroupLabel key={`group-${one.group.id}`} group={one.group} joined={one.join ? stepTitle(placed.byId.get(one.join)?.step as Step) : null} onGo={onGo} hidden={!groupShown(one)} dim={groupDim(one)} style={style} />
  );
  /** As wide as the tile it stands over, and on its side of the box. */
  const overTile = (align: MapBoxAlign): CSSProperties => ({ alignSelf: justifyOf(align), width: align === "full" ? "100%" : M.narrow, boxSizing: "border-box" });
  const labelsOver = (stepId: string) => mapGroups.lines.filter((one) => "step" in one.above && one.above.step === stepId);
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
  const numberOf = (key: string) => groups.get(key)?.number ?? placed.sessionNumbers.get(key) ?? placed.order.indexOf(key) + 1;
  const titleOf = (key: string) => live?.titles[key] ?? groups.get(key)?.title ?? meta[key]?.title ?? "";

  /* MV-07, MV-08: one change, drawn at once and handed to the composer to save. `local` draws what the edit can't say of
     `making` yet (a picture before it is uploaded). */
  const frameRef = useRef<HTMLElement>(null);
  const commit = (edit: MapEdit, local?: (before: unknown) => unknown) => {
    const base = view.making;
    setOver((before) => {
      const now = before && before.base === base ? before : { base, making: base, titles: {} };
      if (edit.kind === "title") return { ...now, titles: { ...now.titles, [edit.session]: edit.title } };
      return { ...now, making: local ? local(now.making) : applyMapEdit(now.making, edit) };
    });
    onEdit?.(edit);
  };
  const changeBox = (key: string, sentence: string, patch: BoxPatch) => commit({ kind: "box", sentence, session: key, patch });
  const focusBox = (key: string) => frameRef.current?.querySelector<HTMLElement>(`[data-map-box="${key}"]`)?.focus({ preventScroll: true });
  const endField = (field: Field, value: string, byKey: boolean) => {
    const key = editBox;
    setEditField(null);
    if (!key) return;
    const next = value.trim();
    if (field === "title" && next !== titleOf(key)) commit({ kind: "title", session: key, title: next });
    if (field === "description" && next !== (boxes[key]?.description ?? "")) changeBox(key, MAP_EDIT_COPY.description(numberOf(key)), { description: next || undefined });
    /* Enter or Escape gives focus back to the box, never to the first tile and never to the page. */
    if (byKey) focusBox(key);
  };
  const boxEditing = (key: string): BoxEditing | undefined => (editing && editBox === key ? { field: editField, open: setEditField, done: endField } : undefined);
  const boxGround = (key: string) => ({ selected: editing && editBox === key, focusable: editing, name: MOMENT_MAP_COPY.session(numberOf(key)), onChoose: () => selectBox(key) });
  /** LC-00: what the box head above a tile already says: its harness, model, date and title. */
  const saidOfBox = (key: string): SaidAbove => {
    const meta_ = meta[key];
    const tool = groups.get(key)?.tool ?? meta_?.tool ?? null;
    const model = groups.get(key)?.model ?? meta_?.model ?? null;
    /* LC-04 (Decision 5): how many steps the box holds, so the one step of a box with its title draws no title of its own. */
    const steps_ = placed.list.filter((p) => p.session === key).length;
    return { ...(tool ? { harness: toolName(tool) ?? tool } : null), ...(model ? { model } : null), ...(dayOf(meta_?.date) ? { date: dayOf(meta_?.date) } : null), ...(titleOf(key) ? { sessionTitle: titleOf(key), sessionSteps: steps_ } : null) };
  };
  const tileOf = (p: Placed, align: MapBoxAlign): ReactNode => (
    <SaidAboveProvider key={p.step.id} said={{ ...saidOfBox(p.session), ...saidByStep(p.step) }}>
      <MapTile placed={p} groups={mapGroups.inStep.get(p.step.id)} ink={ink.line} onGo={onGo} steps={steps} names={outputNameRecord} handoff={handoff} theme={pageTheme} align={align} open={expanded.has(p.step.id)} selected={picked === p.step.id} dim={lit !== null && !lit.has(p.step.id)} hidden={!shown(p.step.id)} onPick={choose} onToggle={() => toggle(p.step.id)} onRead={onRead} picksForDetails={Boolean(onPick) && !clickReads} scope={tileScope} />
    </SaidAboveProvider>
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
    for (const one of mapGroups.lines) if ("session" in one.above && stage.sessions.includes(one.above.session)) drawn.push(labelOf(one, { padding: `0 4px 20px ${M.pad}px` }));
    const gap = index === stages.length - 1 ? 0 : M.gutter;
    if (stage.sessions.length === 1) {
      const key = stage.sessions[0];
      drawn.push(
        <AloneBox key={`stage-${key}`} sessionKey={key} number={numberOf(key)} title={titleOf(key)} group={groups.get(key)} meta={meta[key]} box={boxes[key] ?? {}} canvas={canvas} below={gap} ground={boxGround(key)} edit={boxEditing(key)}>
          {(align) => byKey(key).flatMap((p) => [...labelsOver(p.step.id).map((one) => labelOf(one, { padding: "6px 0 2px", ...overTile(align) })), tileOf(p, align)])}
        </AloneBox>,
      );
      return;
    }
    const rows = [...new Set(stage.sessions.flatMap((key) => byKey(key).map((p) => p.moment)))].sort((a, b) => a - b);
    /* LP-11: a loop's label has a row of its own over its first turn, so the steps of one moment stay level across the boxes. */
    const labelled = new Set(stage.sessions.flatMap((key) => byKey(key).flatMap((p) => (labelsOver(p.step.id).length > 0 ? [p.moment] : []))));
    let row = 1;
    const rowOf = new Map(rows.map((moment) => [moment, (row += labelled.has(moment) ? 2 : 1)]));
    const items: ReactNode[] = [];
    stage.sessions.forEach((key, lane) => {
      const box = boxes[key] ?? {};
      const align = box.align ?? "full";
      const column = lane + 1;
      items.push(<BoxGround key={`ground-${key}`} sessionKey={key} box={box} canvas={canvas} {...boxGround(key)} style={{ gridRow: "1 / -1", gridColumn: column }} />);
      items.push(
        <BoxHead key={`head-${key}`} sessionKey={key} number={numberOf(key)} title={titleOf(key)} group={groups.get(key)} meta={meta[key]} box={box} stacked edit={boxEditing(key)} style={{ gridRow: 1, gridColumn: column }} />,
      );
      for (const p of byKey(key)) {
        for (const one of labelsOver(p.step.id)) items.push(labelOf(one, { gridRow: (rowOf.get(p.moment) as number) - 1, gridColumn: column, position: "relative", margin: `0 ${M.pad}px`, padding: "6px 0 2px", alignSelf: "end", ...(align === "full" ? null : { justifySelf: justifyOf(align), width: M.narrow }) }));
        items.push(
          <div key={`cell-${p.step.id}`} data-box-session={key} style={{ gridRow: rowOf.get(p.moment), gridColumn: column, position: "relative", minWidth: 0, padding: `0 ${M.pad}px` }}>
            {tileOf(p, align)}
          </div>,
        );
      }
    });
    drawn.push(
      <div
        key={`stage-${stage.sessions.join(" ")}`}
        data-map-stage={stage.sessions.length}
        style={{ display: "grid", gridTemplateColumns: `repeat(${stage.sessions.length}, minmax(0, 1fr))`, gridTemplateRows: `${"auto ".repeat(row)}${M.pad}px`, columnGap: M.gutter, marginBottom: gap, minWidth: 0 }}
      >
        {items}
      </div>,
    );
  });

  /* MV-05: on a phone, the share of the desktop width the frame has room for, measured again when the frame resizes. */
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
  const zoom = phone ? fit : editing ? editZoom : 1;
  const inner = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState<{ top: number; right: number } | null>(null);
  const [lines, setLines] = useState<SameTimeLine[]>([]);
  const [groupLines, setGroupLines] = useState<MapGroupLine[]>([]);
  const measure = useCallback(() => {
    const root = inner.current;
    if (!root) return;
    const origin = root.getBoundingClientRect();
    const local = (r: DOMRect) => ({ top: (r.top - origin.top) / zoom, bottom: (r.bottom - origin.top) / zoom, left: (r.left - origin.left) / zoom, right: (r.right - origin.left) / zoom });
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
    if (mapGroups.lines.length > 0) {
      const stageOf = new Map(stages.flatMap((stage, at) => stage.sessions.map((key) => [key, at] as const)));
      const at = {
        boxes: new Map([...grounds].flatMap(([key, el]) => (key && stageOf.has(key) ? [[key, { ...local(el.getBoundingClientRect()), stage: stageOf.get(key) as number }] as const] : []))),
        tiles: new Map(placed.list.flatMap((p) => { const card = cards.get(p.step.id); return card ? [[p.step.id, { ...local(card.getBoundingClientRect()), session: p.session }] as const] : []; })),
        labels: new Map<string, MapRect>([...root.querySelectorAll<HTMLElement>("[data-map-group]")].map((el) => [el.dataset.mapGroup as string, { ...local(el.getBoundingClientRect()), left: local((el.firstElementChild ?? el).getBoundingClientRect()).left - 6, bottom: local((el.firstElementChild ?? el).getBoundingClientRect()).bottom }])),
      };
      const drawn = mapGroupLines(mapGroups.lines, at, M.group);
      setGroupLines((before) => (JSON.stringify(before) === JSON.stringify(drawn) ? before : drawn));
    } else setGroupLines((before) => (before.length > 0 ? [] : before));
    /* MV-07: the floating bar, `FLOATING_BAR.clear` above the selection's top-right corner, inside it when there's no room above. */
    const wrapEl = wrap.current;
    const target = !editing ? null : editTile ? (cards.get(editTile)?.closest<HTMLElement>("[data-tile-wrap]") ?? null) : editBox ? (grounds.get(editBox) ?? null) : null;
    if (wrapEl && target) {
      const w = wrapEl.getBoundingClientRect();
      const r = (editTile ? (cards.get(editTile) ?? target) : target).getBoundingClientRect();
      const above = Math.round(r.top - w.top - FLOATING_BAR.height - FLOATING_BAR.clear);
      const at = { top: above >= 0 ? above : Math.round(r.top - w.top + FLOATING_BAR.clear), right: Math.max(0, Math.round(w.right - r.right)) };
      setBar((before) => (before && before.top === at.top && before.right === at.right ? before : at));
    } else setBar((before) => (before ? null : before));
  }, [placed, stages, mapGroups, zoom, editing, editTile, editBox]);
  /* Again when the Map resizes (the window, a picture loading) and when a tile opens or closes. */
  useLayoutEffect(() => {
    measure();
    const root = inner.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => measure());
    watch.observe(root);
    /* LC-07 (R6): a tile that grows or shrinks moves the tiles below it in its lane alone, which need not resize the Map: each
       tile is watched too, so the lines are drawn again from where the tiles now stand. */
    root.querySelectorAll<HTMLElement>("[data-tile-wrap]").forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [measure, expanded, boxes, editField]);

  /* While playing, the row shown last is picked, so it and what it takes in stay lit, and it is scrolled into the frame. */
  useEffect(() => {
    if (!playing) return;
    const first = placed.list.find((p) => p.moment === rowsAll[at]);
    if (!first) return;
    pick(first.step.id);
    const wrap = [...(inner.current?.querySelectorAll<HTMLElement>("[data-tile-wrap]") ?? [])].find((el) => el.dataset.tileWrap === first.step.id);
    if (wrap) landOnTile(wrap);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, at]);

  const lineInk = ink.line;
  const ground = canvasScope(canvas).background as string | undefined;
  const sharesRow = useMemo(() => stages.some((stage) => stage.sessions.length > 1 && [...new Set(placed.list.map((p) => p.moment))].some((moment) => new Set(placed.list.filter((p) => p.moment === moment && stage.sessions.includes(p.session)).map((p) => p.session)).size > 1)), [stages, placed.list]);

  /* MV-07 Part 4: a step selected. Earlier and Later are each off when `moveStep` refuses them, a move that would change nothing
     included; every move that's off says why (README decision 12). */
  const tileP = editing && editTile ? placed.byId.get(editTile) : undefined;
  const stepBar = useMemo(() => {
    if (!tileP) return null;
    const earlier = moveStep(placed, tileP.step.id, -1);
    const later = moveStep(placed, tileP.step.id, 1);
    const refusal = earlier.refused && !earlier.nowhere ? earlier.reason : null;
    const nowhere = [earlier, later].flatMap((m) => (m.refused && m.nowhere && m.reason ? [m.reason] : []));
    const shares = placed.list.filter((p) => p.moment === tileP.moment && p.step.id !== tileP.step.id);
    const row = shares.length > 0 ? MOMENT_EDITOR_COPY.sameRow(namesOf([...new Set(shares.map((p) => MOMENT_MAP_COPY.session(numberOf(p.session))))])) : MOMENT_EDITOR_COPY.ownRow;
    return { name: MOMENT_MAP_COPY.step(tileP.moment), canEarlier: !earlier.refused, canLater: !later.refused, refusal, note: nowhere.length > 0 ? nowhere.join(". ") : row };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- numberOf reads `groups` and `placed`
  }, [tileP, placed, groups]);
  /* What the selection's bar says is said in the composer's live region too: the refusal and the note. */
  const said = stepBar ? [MOMENT_EDITOR_COPY.selected(stepBar.name), stepBar.refusal, stepBar.note].filter(Boolean).join(". ") : editing && editBox ? MOMENT_EDITOR_COPY.selected(MOMENT_MAP_COPY.session(numberOf(editBox))) : "";
  useEffect(() => {
    if (said) announce(said);
  }, [said, announce]);
  /* Escape with focus on the page itself (a button that went off under the pointer) still lets go, a step first, then its box. */
  useEffect(() => {
    if (!editing || (!editTile && !editBox)) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.activeElement !== document.body) return;
      if (editTile) {
        setEditTile(null);
        pick(null);
      } else setEditBox(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editing, editTile, editBox, pick]);
  const move = (dir: -1 | 1) => {
    if (!tileP) return;
    const result = moveStep(placed, tileP.step.id, dir);
    if (!("moments" in result)) {
      if (result.reason) announce(result.reason);
      return;
    }
    commit({ kind: "moments", sentence: MAP_EDIT_COPY.moved(tileP.moment, dir), moments: result.moments });
  };

  /* MV-07 Part 3: a box selected. */
  let floating: ReactNode = null;
  if (editing && bar && stepBar) {
    floating = <StepBar {...stepBar} top={bar.top} right={bar.right} onMove={move} />;
  } else if (editing && bar && editBox) {
    const key = editBox;
    const box = boxes[key] ?? {};
    const n = numberOf(key);
    const side = pictureSideOf(box);
    floating = (
      <BoxBar
        name={MOMENT_MAP_COPY.session(n)}
        top={bar.top}
        right={bar.right}
        align={box.align ?? "full"}
        onAlign={(align) => changeBox(key, MAP_EDIT_COPY.align(n), { align })}
        picture={Boolean(box.picture)}
        side={side}
        onSide={(next) => changeBox(key, MAP_EDIT_COPY.side(n), { layout: layoutOf(next) })}
        size={box.pictureSize ?? "m"}
        onSize={(pictureSize) => changeBox(key, MAP_EDIT_COPY.size(n), { pictureSize })}
        onPicture={(chosen) =>
          void smallCopyOf(chosen).then((small) => {
            /* An added picture shows on the right; a replaced one keeps its side, or comes back on the right when it was off. */
            const patch: BoxPatch = { layout: side === "none" ? "picture" : layoutOf(side) };
            const url = typeof URL.createObjectURL === "function" ? URL.createObjectURL(small) : "";
            commit({ kind: "picture", sentence: box.picture ? MAP_EDIT_COPY.replacedPicture(n) : MAP_EDIT_COPY.addedPicture(n), session: key, file: small, patch }, (before) => (url ? setMapBox(before as Record<string, unknown>, key, { ...patch, picture: url }) : before));
          })
        }
        fill={box.fill ?? DEFAULT_FILL}
        ground={canvas}
        onFill={(fill) => changeBox(key, MAP_EDIT_COPY.fill(n), { fill })}
        onEdit={setEditField}
      />
    );
  }

  const frame = (
    <section
      ref={frameRef}
      data-moment-map=""
      data-map-scroll=""
      data-fit={phone ? "page" : undefined}
      data-editing={editing ? "" : undefined}
      aria-label={MOMENT_MAP_COPY.label}
      onClick={
        editing
          ? (event) => {
              /* MV-07 Part 5: a click on a box or its head selects the box; on the Map's empty space it lets go. A tile selects
                 itself, and the floating bar keeps what it has. */
              const el = event.target as HTMLElement;
              if (el.closest("[data-moment-floating], [data-tile-wrap], [data-map-group]")) return;
              const box = el.closest<HTMLElement>("[data-box-session], [data-map-box]");
              const key = box?.dataset.boxSession ?? box?.dataset.mapBox;
              if (key) selectBox(key);
              else letGo();
            }
          : undefined
      }
      style={{ ...canvasScope(canvas), borderRadius: M.frameRadius, padding: phone ? M.phonePad : M.framePad, overflowY: phone ? "visible" : "auto", overflowX: "hidden", maxHeight: phone ? undefined : editing ? EDITOR_SCROLL_HEIGHT : M.frameMaxHeight, overscrollBehavior: "contain", minWidth: 0, fontFamily: FIGTREE, boxSizing: "border-box" }}
    >
      <div ref={wrap} style={{ position: "relative", minWidth: 0 }}>
        <div ref={inner} data-map-inner="" data-zoom={zoom} style={{ position: "relative", minWidth: 0, width: phone ? M.deskWidth : undefined, zoom: zoom === 1 ? undefined : zoom }}>
          {drawn}
          <svg data-same-time-lines="" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", overflow: "visible", zIndex: 1 }}>
            {lines
              .filter((line) => shown(line.from) && shown(line.to))
              .map((line) => (
                <SameTime key={`${line.from}-${line.to}`} line={line} ink={lineInk} ground={ground} dim={lit !== null && !(lit.has(line.from) && lit.has(line.to))} />
              ))}
            <MapGroupLines lines={groupLines} ink={lineInk} shown={(id) => groupShown(lineGroup.get(id) as MapLineGroup, true)} dim={(id) => groupDim(lineGroup.get(id) as MapLineGroup)} />
          </svg>
        </div>
        {floating}
      </div>
    </section>
  );
  return (
    <div
      data-moment-map-wrap=""
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        /* Escape lets go: a step first, then its box (an inline field ends itself first). */
        if (editing && editTile) {
          setEditTile(null);
          pick(null);
        } else if (editing && editBox) setEditBox(null);
        else if (picked) pick(null);
      }}
      style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}
    >
      {editing ? (
        <MomentToolbar
          canvas={canvas}
          onCanvas={(next) => commit({ kind: "canvas", sentence: MAP_EDIT_COPY.canvas, canvas: next })}
          allOpen={allOpen}
          onExpand={toggleAll}
          zoom={editZoom}
          onZoom={setEditZoom}
          hint={!editBox && !editTile}
          phone={phone}
        />
      ) : (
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
      )}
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

/** A box's paint: its fill on the Map's background, a hairline round it and the hatched corner. In the editor, selected, the selection ring. */
function BoxGround({ sessionKey, box, canvas, style, children, selected = false, focusable = false, name, onChoose }: { sessionKey: string; box: MapBox; canvas: string; style?: CSSProperties; children?: ReactNode; selected?: boolean; focusable?: boolean; name?: string; onChoose?: () => void }) {
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    onChoose?.();
  };
  return (
    <div
      data-map-box={sessionKey}
      data-selected={focusable ? (selected ? "true" : "false") : undefined}
      tabIndex={focusable ? 0 : undefined}
      role={focusable ? "group" : undefined}
      aria-label={focusable ? name : undefined}
      onKeyDown={focusable ? keys : undefined}
      style={{ background: fillFor(box.fill ?? DEFAULT_FILL, canvas), borderRadius: M.boxRadius, boxShadow: selected ? `inset ${SELECTION_RING}` : `inset 0 0 0 1px ${t.hairline}`, position: "relative", minWidth: 0, ...style }}
    >
      <Hatch />
      {children}
    </div>
  );
}

/** A word field drawn where the words were: Enter (a title, or a description without Shift) or Escape ends it, as does leaving it. */
function InlineField({ field, value, edit, style }: { field: Field; value: string; edit: BoxEditing; style: CSSProperties }) {
  const [words, setWords] = useState(value);
  const ended = useRef(false);
  const end = (byKey: boolean) => {
    if (ended.current) return;
    ended.current = true;
    edit.done(field, words, byKey);
  };
  const common = {
    "data-edit-field": field,
    "aria-label": field === "title" ? MOMENT_EDITOR_COPY.title : MOMENT_EDITOR_COPY.description,
    autoFocus: true,
    value: words,
    onBlur: () => end(false),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      event.stopPropagation();
      if (event.key === "Escape" || (event.key === "Enter" && (field === "title" || !event.shiftKey))) {
        event.preventDefault();
        end(true);
      }
    },
    style: { font: "inherit", color: t.text, background: t.well, border: 0, borderRadius: 8, padding: "4px 8px", margin: "-4px -8px", outline: `2px solid ${t.evidence}`, width: "100%", boxSizing: "border-box", ...style } as CSSProperties,
  };
  return field === "title" ? <input {...common} onChange={(e) => setWords(e.target.value)} /> : <textarea {...common} rows={3} onChange={(e) => setWords(e.target.value)} />;
}

/** A box's description; in the editor, on its selected box, a field to edit, or the way to add one. */
function BoxWords({ box, edit }: { box: MapBox; edit?: BoxEditing }) {
  if (edit?.field === "description") return <InlineField field="description" value={box.description ?? ""} edit={edit} style={{ fontSize: textStep.meta, lineHeight: "20px", resize: "vertical" }} />;
  if (box.description) return <Description text={box.description} onOpen={edit ? () => edit.open("description") : undefined} />;
  if (!edit) return null;
  return (
    <button type="button" data-add-description="" onClick={() => edit.open("description")} style={{ alignSelf: "flex-start", padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: textStep.meta, color: t.label, cursor: "text", textAlign: "left" }}>
      {MOMENT_EDITOR_COPY.addDescription}
    </button>
  );
}

/** A box's head: "Session 3 · Claude Code · Opus 5.5 · 25 Nov" with the harness's mark, then its title, and when stacked its description and picture. */
function BoxHead({ sessionKey, number, title, group, meta, box, stacked, style, edit }: { sessionKey: string; number: number; title: string; group?: SessionGroup; meta?: { title?: string; date?: string; tool?: string | null; model?: string | null }; box: MapBox; stacked: boolean; style?: CSSProperties; edit?: BoxEditing }) {
  const tool = group?.tool ?? meta?.tool ?? null;
  const model = group?.model ?? meta?.model ?? null;
  const line = [MOMENT_MAP_COPY.session(number), tool, model, dayOf(meta?.date)].filter(Boolean).join(" · ");
  const side = pictureSideOf(box);
  const picture = side !== "none" ? box.picture : undefined;
  /* The harness's mark is drawn for the page's theme, so its square takes the page's theme too, as a tile does (CS-16). */
  const markScope = themeScope(useResolvedTheme());
  const shownPicture =
    stacked && picture ? (
      <span style={{ flexShrink: 0, maxWidth: M.stackedPictureWidth, order: side === "left" ? -1 : undefined }}>
        <BoxPicture path={picture} where="stacked" style={{ maxWidth: "100%", maxHeight: M.stackedPicture[box.pictureSize ?? "m"], width: "auto", height: "auto" }} />
      </span>
    ) : null;
  return (
    <div data-box-session={sessionKey} data-box-head={sessionKey} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: `${M.pad - 2}px ${M.pad}px 12px`, position: "relative", minWidth: 0, ...style }}>
      <span aria-hidden="true" style={{ ...markScope, width: M.markBox, height: M.markBox, borderRadius: M.markRadius, background: t.module, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <ModelMark tool={tool} model={model} size={M.mark} />
      </span>
      <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flex: 1 }}>
        <span style={{ fontSize: textStep.meta, color: t.label, lineHeight: "16px" }}>{line}</span>
        {edit?.field === "title" ? (
          <InlineField field="title" value={title} edit={edit} style={{ fontSize: textStep.body, fontWeight: 600, lineHeight: "21px" }} />
        ) : (
          <Words data="data-box-title" onOpen={edit ? () => edit.open("title") : undefined} label={MOMENT_EDITOR_COPY.editTitle} style={{ fontSize: textStep.body, fontWeight: 600, color: t.text, lineHeight: "21px" }}>
            {title}
          </Words>
        )}
        {stacked ? <BoxWords box={box} edit={edit} /> : null}
      </span>
      {shownPicture}
    </div>
  );
}

/** A stage of one session: the head across the box, then the steps and, beside them, the description and picture (decision 6). A picture on the left puts them on the left. */
function AloneBox({ sessionKey, number, title, group, meta, box, canvas, below, ground, edit, children }: { sessionKey: string; number: number; title: string; group?: SessionGroup; meta?: { title?: string; date?: string; tool?: string | null; model?: string | null }; box: MapBox; canvas: string; below: number; ground?: { selected: boolean; focusable: boolean; name: string; onChoose: () => void }; edit?: BoxEditing; children: (align: MapBoxAlign) => ReactNode }) {
  const side = pictureSideOf(box);
  const picture = side !== "none" ? box.picture : undefined;
  const aside = Boolean(box.description || picture || edit);
  const left = aside && side === "left";
  return (
    <BoxGround sessionKey={sessionKey} box={box} canvas={canvas} {...ground} style={{ marginBottom: below, paddingBottom: M.pad }}>
      <BoxHead sessionKey={sessionKey} number={number} title={title} group={group} meta={meta} box={box} stacked={false} edit={edit} />
      <div data-box-session={sessionKey} data-map-stage={1} style={{ display: "grid", gridTemplateColumns: !aside ? "minmax(0, 1fr)" : left ? M.aloneLeft : M.alone, alignItems: "start", position: "relative", minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", minWidth: 0, padding: aside ? (left ? `0 ${M.pad}px 0 ${M.gutter / 2}px` : `0 ${M.gutter / 2}px 0 ${M.pad}px`) : `0 ${M.pad}px`, order: left ? 1 : undefined }}>{children(box.align ?? "full")}</div>
        {aside ? (
          <div data-box-aside={sessionKey} data-side={left ? "left" : "right"} style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0, padding: left ? `${M.tileGap / 2}px ${M.gutter / 2}px 0 ${M.pad}px` : `${M.tileGap / 2}px ${M.pad}px 0 ${M.gutter / 2}px` }}>
            <BoxWords box={box} edit={edit} />
            {picture ? <BoxPicture path={picture} where="aside" style={{ width: M.asidePicture[box.pictureSize ?? "m"], height: "auto" }} /> : null}
          </div>
        ) : null}
      </div>
    </BoxGround>
  );
}

function Description({ text, onOpen }: { text: string; onOpen?: () => void }) {
  return (
    <Words data="data-box-description" onOpen={onOpen} label={MOMENT_EDITOR_COPY.editDescription} style={{ fontSize: textStep.meta, color: t.text2, lineHeight: "20px", maxWidth: M.descriptionMax }}>
      {text}
    </Words>
  );
}

/** A box's words: text on the build page; in the editor, on the selected box, a button that opens them for editing. */
function Words({ data, onOpen, label, style, children }: { data: "data-box-title" | "data-box-description"; onOpen?: () => void; label: string; style: CSSProperties; children: ReactNode }) {
  const look: CSSProperties = { ...style, overflowWrap: "anywhere" };
  if (!onOpen) return <span {...{ [data]: "" }} style={look}>{children}</span>;
  return (
    <button type="button" {...{ [data]: "" }} title={label} onClick={onOpen} style={{ ...look, display: "block", padding: 0, margin: 0, border: 0, background: "transparent", font: "inherit", fontSize: style.fontSize, fontWeight: style.fontWeight, textAlign: "left", cursor: "text" }}>
      {children}
    </button>
  );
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
function MapTile({ placed, groups = [], ink, onGo, steps, names, handoff, theme, align, open, selected, dim, hidden, onToggle, onPick, onRead, picksForDetails, scope }: { placed: Placed; /** LP-11: what this step delegated or started. */ groups?: readonly (StartedGroup | DelegatedGroup)[]; ink: string; onGo?: (to: string) => void; steps: readonly Step[]; names: Readonly<Record<string, string>>; handoff: Handoff; theme: ThemeKey; align: MapBoxAlign; open: boolean; selected: boolean; dim: boolean; hidden: boolean; onToggle: () => void; onPick: (id: string) => void; onRead: (id: string) => void; picksForDetails: boolean; scope: CSSProperties }) {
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
            {/* LC-02: this map draws the step's outputs beside the tile (tabs and chips), so the tile's foot does not count them. */}
            <SaidAboveProvider said={{ outputsShown: true }}>
              {/* LC-07: an output's "Used in" keeps clear of the chevron drawn over the tile's top right corner. */}
              <StepTile tile={{ step }} steps={steps} names={names} show={open ? MAP_TILE_PARTS : []} badge={String(placed.moment)} selected={selected} onSelect={onPick} headRoom={M.expand.width} />
            </SaidAboveProvider>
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
        {groups.map((group) => <MapStepGroup key={group.id} group={group} ink={ink} onGo={onGo} />)}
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
