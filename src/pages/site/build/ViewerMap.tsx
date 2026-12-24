/* PV-03 — the build's own Map inside the picture viewer: the Map item, the last one.

   It is the build page's Map component, given the same reader view the page builds (`MomentMap`, or `ReaderMap` where the view has no
   sessions to place), never a picture of it. A tile that is read opens its step's window above the viewer, the way "Open Step 4" in
   Details does (`requestOpen`): the page's List owns the windows, so Back from one returns to the viewer.

   PV-05 — on desktop a click picks the tile (the shared selection, which the Map rings) and a double click reads it; there is no
   Details column in the viewer, so the ring is what a pick shows there. */

import { lazy, Suspense, useMemo } from "react";

import { BuildLinksProvider } from "@/components/build/DefinedLinks";
import type { Step } from "@/lib/build/graph";
import { parseLinkTo } from "@/lib/build/linkGroups";
import { parseRefTo } from "@/lib/build/thread";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import type { BuildStepsView } from "./buildModel";
import { useSharedSelection } from "./readerSelection";

const MomentMap = lazy(() => import("./MomentMap").then((module) => ({ default: module.MomentMap })));
const ReaderMap = lazy(() => import("./ReaderMap"));

export const VIEWER_MAP_COPY = { drawing: "Drawing the map…" } as const;

const none = () => {};

/** Whether the view has sessions to place on the Map by moments (`placesSessions`, `BuildSteps.tsx`). */
const places = (view: Pick<BuildStepsView, "map">): boolean => (view.map?.groups ?? []).length > 0;

export function ViewerMap({ view, phone }: { view: BuildStepsView; phone: boolean }) {
  const shared = useSharedSelection();
  const read = (id: string) => shared?.requestOpen(id);
  /* LP-11: the build's groups, as the page's own Map draws them. The page's List opens their windows too. */
  const whole = useMemo(() => ({ steps: view.steps.map((entry) => entry.step), groups: view.map.groups, outputs: view.map.outputs, built: (view.built ?? []).map((piece) => ({ step: piece.entry.step as Step, madeBy: piece.madeBy, session: piece.session })) }), [view.steps, view.map, view.built]);
  const go = (to: string) => read(parseLinkTo(to) ? to : (parseRefTo(to)?.id ?? to));
  return (
    <Suspense fallback={<div role="status" style={{ fontFamily: FIGTREE, fontSize: 13, color: t.text2, padding: "24px 0" }}>{VIEWER_MAP_COPY.drawing}</div>}>
      {/* PV-05: on desktop a click picks the tile, which the Map rings, and a double click opens its window; on the phone a tap reads it. */}
      {places(view) ? <BuildLinksProvider making={view.making} build={whole}><MomentMap view={view} phone={phone} onRead={read} clickReads={phone} onGo={go} /></BuildLinksProvider> : <ReaderMap view={view} announce={none} onRead={read} onPick={phone ? undefined : (id) => shared?.select(id)} phone={phone} selected={!phone && shared?.selectedId ? [shared.selectedId] : undefined} />}
    </Suspense>
  );
}

export default ViewerMap;
