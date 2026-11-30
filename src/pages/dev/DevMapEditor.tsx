/* MS-15 — the map editor on a dev page's fixture (`useDevMap`), its own chunk: its steps are kept here and nothing is written. */

import { useEffect, useMemo, type MutableRefObject } from "react";

import { mapLayoutOf } from "@/lib/build/mapLayout";
import { MapEditor, useMapEditorFor, type MapBuild } from "@/pages/site/compose/MapEditor";

const keep = () => Promise.resolve();

export default function DevMapEditor({ build, restart }: { build: MapBuild; restart: MutableRefObject<(() => void) | undefined> }) {
  const stored = useMemo(() => mapLayoutOf(build.making), [build.making]);
  const editor = useMapEditorFor({ ...build, stored, save: keep });
  const ask = editor.restart?.ask;
  useEffect(() => {
    restart.current = ask;
  }, [restart, ask]);
  return <MapEditor editor={editor} {...build} />;
}
