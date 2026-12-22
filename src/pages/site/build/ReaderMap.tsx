/* CA-17 P4 — the build page's map. MS-05: on a wide screen, the same column head the composer draws (`SessionMap`) over the
   map canvas in reader mode (`MapCanvas`): the maker's stored layout, or the plain arrangement (`startFromBuild`), at the
   reader's width, scaled down by proportions and never up past the width the maker set. A reader gets tiles that open the Full
   prompt window, collapsed boxes they can open and the hidden-links line, and nothing that edits: no placeholders, no
   "Removed from the build", no tiles the maker left unplaced. Fit to screen is offered only when the map is wider than the column.

   MS-13: below 768 wide (`useIsPhone`, the breakpoint the build page's phone view uses) the map is the stack (`MapStack`): the
   boxes one above the next in reading order, frames round the boxes they hold, no lines, and each tile saying in words what
   it uses. It replaces the 420 tall well Prompt 22 drew, which panned and pinched a drawing of the sessions.

   It is loaded on demand when a reader chooses Map, as `StepsList` always did. Whether the reader is offered the Map at all
   is the maker's choice (`readerSeesMap`, CA-17 P6). */

import type { BuiltPiece } from "@/lib/build/placement";
import { useEffect, useMemo, useRef } from "react";

import { resultHoldsWord, type SessionGroup, type Step } from "@/lib/build/graph";
import { mapLayoutOf } from "@/lib/build/mapLayout";
import { startFromBuild } from "@/lib/build/mapStart";
import { sessionMapFor } from "@/lib/build/sessionMap";
import { BETWEEN, useMinWidth } from "@/components/shell/useMinWidth";
import type { ListResult } from "@/pages/site/compose/buildListModel";
import { MapCanvas } from "@/pages/site/compose/MapCanvas";
import { MapStack } from "@/pages/site/compose/MapStack";
import { MAP_COLUMN, MAP_STACKED } from "@/pages/site/compose/mapRecipes";
import { SessionMapColumn } from "@/pages/site/compose/SessionMap";

import type { BuildStepsView } from "./buildModel";

export interface ReaderMapProps {
  view: BuildStepsView;
  announce: (text: string) => void;
  /** Open the full prompt window on a step. */
  onRead: (id: string) => void;
  /** BP-07 (BP README Decision 13): pick a step for Details. Used at 1024 and up, where Details is drawn: a click picks and a
      double click reads. Under 1024 a click reads, as CS Decision 7 says. */
  onPick?: (id: string) => void;
  /** Where the map starts: a session selected (a link to it, or `#session-` in the address). */
  start?: { selected: string | null } | null;
  /** Below 768 wide: the map is the stack. */
  phone?: boolean;
  /** CS-06: what an address selected (tile and box ids), drawn with the map's selection ring. */
  selected?: readonly string[];
}

export default function ReaderMap({ view, start, onRead, onPick, phone = false, selected }: ReaderMapProps) {
  const steps = useMemo(() => view.steps.map((entry) => entry.step), [view.steps]);
  // SW-05a Part 2: what each session built, after its last step, unnumbered.
  const built = useMemo<BuiltPiece[]>(() => (view.built ?? []).map((piece) => ({ step: piece.entry.step as Step, madeBy: piece.madeBy, session: piece.session, ...(piece.version ? { version: piece.version } : null) })), [view.built]);
  const model = useMemo(() => sessionMapFor({ groups: view.map.groups, steps, files: view.map.files, making: view.making ?? {} }), [view.map, steps, view.making]);
  const stacked = !useMinWidth(BETWEEN.stack);
  // A reader's Result is drawn by the List's own card, which takes the List's shape.
  const results = useMemo<ListResult[]>(() => view.results.map((result) => ({ id: result.id, title: result.title, holds: resultHoldsWord(result.facts), facts: result.facts, from: result.from })), [view.results]);
  const layout = useMemo(() => mapLayoutOf(view.making) ?? startFromBuild(steps, view.map.groups, view.making ?? {}, results), [view.making, view.map.groups, steps, results]);

  // A link to a session lands on it: on the stack, its first box is brought into view.
  const phoneRoot = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!phone || !start?.selected) return;
    const first = steps.find((step) => step.session === start.selected);
    const box = first ? phoneRoot.current?.querySelector<HTMLElement>(`[data-testid="map-tile"][data-tile-id="${first.id}"]`)?.closest<HTMLElement>("[data-box-id]") : null;
    box?.scrollIntoView?.({ block: "start" });
  }, [phone, start?.selected, steps]);

  if (phone) {
    return (
      <div ref={phoneRoot} data-testid="reader-map" data-phone="" style={MAP_STACKED}>
        <MapStack layout={layout} steps={steps as Step[]} groups={view.map.groups as SessionGroup[]} files={[...view.map.files]} making={view.making ?? {}} results={results} built={built} mode="reader" onOpenTile={onRead} />
      </div>
    );
  }
  return (
    <div data-testid="reader-map" style={stacked ? MAP_STACKED : { display: "flex", minWidth: 0 }}>
      <div style={MAP_COLUMN}>
        <SessionMapColumn
          model={model}
          canvas={{
            width: layout.width,
            node: <MapCanvas layout={layout} steps={steps as Step[]} groups={view.map.groups as SessionGroup[]} files={[...view.map.files]} making={view.making ?? {}} results={results} built={built} mode="reader" onOpenTile={onRead} onPickTile={stacked ? undefined : onPick} selected={selected} />,
          }}
        />
      </div>
    </div>
  );
}
