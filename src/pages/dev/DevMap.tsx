/* CA-17 P4 — the map on a dev page, from a fixture's steps and groups (and its `making`, when it has parts). MS-15: it draws
   what the composer's Sessions view draws now: the column's head over the map editor (MS-06), on the stored layout or the
   plain arrangement. The editor's steps are kept on the page and nothing is written. The Sessions view has no panel. */

import { useMemo, useState, type ReactNode } from "react";

import type { MapFixture } from "@/dev/fixtures/sandbox";
import { mapLayoutOf } from "@/lib/build/mapLayout";
import { sessionMapFor } from "@/lib/build/sessionMap";
import { MapEditor, useMapEditorFor } from "@/pages/site/compose/MapEditor";
import { MAP_COPY, NoMap, SessionMapColumn } from "@/pages/site/compose/SessionMap";

export interface DevMapOptions {
  fixture: MapFixture;
  /** `builds.making`, for parts, labels, the map's settings and a stored layout. */
  making?: unknown;
  /** Draw "No map for this build." in place of the map. */
  none?: boolean;
}

const keep = () => Promise.resolve();

/** The map's column, and no panel (the Sessions view has none). */
export function useDevMap({ fixture, making = {}, none = false }: DevMapOptions): { column: ReactNode; panel: ReactNode } {
  const [onBuildPage, setOnBuildPage] = useState(true);
  const model = useMemo(() => sessionMapFor({ groups: fixture.groups, steps: fixture.steps, files: fixture.files, making }), [fixture, making]);
  const build = useMemo(() => ({ steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: (making ?? {}) as Record<string, unknown> }), [fixture, making]);
  const stored = useMemo(() => mapLayoutOf(making), [making]);
  const editor = useMapEditorFor({ ...build, stored, save: keep });
  if (none) return { column: <NoMap onCreate={() => undefined} />, panel: null };
  return {
    column: (
      <SessionMapColumn
        model={model}
        shownLine={onBuildPage ? MAP_COPY.shown : MAP_COPY.notShown}
        editor={<MapEditor editor={editor} {...build} />}
        controls={{ onBuildPage, onToggleBuildPage: setOnBuildPage, onRemove: () => undefined, onStartFromBuild: editor.restart?.ask }}
      />
    ),
    panel: null,
  };
}
