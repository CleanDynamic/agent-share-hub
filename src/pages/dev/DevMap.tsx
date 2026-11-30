/* CA-17 P4 — the map on a dev page, from a fixture's steps and groups (and its `making`, when it has parts). MS-15: it draws
   what the composer's Sessions view draws now: the column's head over the map editor (MS-06), on the stored layout or the
   plain arrangement. The editor (`DevMapEditor`) loads and works out its state only while the Map is shown, as the composer
   loads its editor only when the Map view opens, so a List mirror carries none of it; nothing is written. The Sessions view
   has no panel. */

import { lazy, Suspense, useMemo, useRef, useState, type ReactNode } from "react";

import type { MapFixture } from "@/dev/fixtures/sandbox";
import { sessionMapFor } from "@/lib/build/sessionMap";
import type { MapBuild } from "@/pages/site/compose/MapEditor";
import { MAP_COPY, NoMap, SessionMapColumn } from "@/pages/site/compose/SessionMap";

/** The editor on the fixture, loaded when the Map is first shown, as the composer loads it. */
const DevMapEditor = lazy(() => import("./DevMapEditor"));

export interface DevMapOptions {
  fixture: MapFixture;
  /** `builds.making`, for parts, labels, the map's settings and a stored layout. */
  making?: unknown;
  /** Draw "No map for this build." in place of the map. */
  none?: boolean;
}

/** The map's column, and no panel (the Sessions view has none). */
export function useDevMap({ fixture, making = {}, none = false }: DevMapOptions): { column: ReactNode; panel: ReactNode } {
  const [onBuildPage, setOnBuildPage] = useState(true);
  const restart = useRef<(() => void) | undefined>(undefined);
  const model = useMemo(() => sessionMapFor({ groups: fixture.groups, steps: fixture.steps, files: fixture.files, making }), [fixture, making]);
  const build = useMemo<MapBuild>(() => ({ steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: making ?? {} }), [fixture, making]);
  if (none) return { column: <NoMap onCreate={() => undefined} />, panel: null };
  return {
    column: (
      <SessionMapColumn
        model={model}
        shownLine={onBuildPage ? MAP_COPY.shown : MAP_COPY.notShown}
        editor={
          <Suspense fallback={null}>
            <DevMapEditor build={build} restart={restart} />
          </Suspense>
        }
        controls={{ onBuildPage, onToggleBuildPage: setOnBuildPage, onRemove: () => undefined, onStartFromBuild: () => restart.current?.() }}
      />
    ),
    panel: null,
  };
}
