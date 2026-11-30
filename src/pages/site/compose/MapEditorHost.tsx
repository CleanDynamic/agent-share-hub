/* MS-15 — the map editor as its own chunk. The composer loads this module the first time the Map view opens (`lazy` in
   SandboxPage), as it loads `SessionMapPanel` and `ArchitectureMap`, so a maker who never opens the Map never downloads the
   editor, its pure models (`mapLayout`, `mapOrder`, `mapLines`, `mapStart`, `mapFile`) or the canvas.

   Once loaded it stays mounted while the build has a map, so the editor's steps (undo, selection) outlive a switch to the List,
   as they did when its state lived in the page (MS-06). The editor is drawn into the map column's slot through a portal while
   the Map view is open, and nothing is drawn while it is closed. Each step is written through `save` (`setMapLayout` in the
   build's write queue). */

import { useEffect, useMemo, type MutableRefObject } from "react";
import { createPortal } from "react-dom";

import { mapLayoutOf, type MapLayout } from "@/lib/build/mapLayout";

import { MapEditor, useMapEditorFor, type MapEditorProps } from "./MapEditor";
import { MAP_EDITOR_COPY } from "./useMapEditor";

export interface MapEditorHostProps extends Omit<MapEditorProps, "editor"> {
  /** The map column's slot while the Map view is open, else null. */
  slot: HTMLElement | null;
  save: (layout: MapLayout) => Promise<unknown>;
  /** Say that a save failed, with the editor's words for it, and offer to try again. */
  onSaveError: (cause: unknown, sentence: string, retry: () => void) => void;
  /** Where Map options finds Start from the build (MS-12), which asks first. */
  restart: MutableRefObject<(() => void) | undefined>;
}

export default function MapEditorHost({ slot, save, onSaveError, restart, ...props }: MapEditorHostProps) {
  const { steps, groups, files, making, results } = props;
  const stored = useMemo(() => mapLayoutOf(making), [making]);
  const editor = useMapEditorFor({ stored, steps, groups, files, making, results, save, onSaveError: (cause, retry) => onSaveError(cause, MAP_EDITOR_COPY.saveFailed, retry) });
  const ask = editor.restart?.ask;
  useEffect(() => {
    restart.current = ask;
  }, [restart, ask]);
  return slot ? createPortal(<MapEditor editor={editor} {...props} />, slot) : null;
}
