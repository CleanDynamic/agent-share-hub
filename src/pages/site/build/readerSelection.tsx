/* CS-02 — the build page's selected step, shared by the List (in the main column) and Details (in the side column).

   `StepsList` reads it when a provider stands above it (`DesktopBuild`, and since BP-06 `PhoneBuild`) and keeps its own state
   otherwise (the tests). `requestOpen` is "Open Step 4" in Details: the List opens the step's window, the way a double click on
   the tile does.

   BP-07 (BP README Decision 13): it also says whether the Map shows (`mapShown`), which `StepsList` reports, so the side column
   holds Details alone beside the Map.

   BP-06 (BP README Decision 11): it also holds the What you need row picked (`pick`, `needKey(row)`). A step and a row never both
   lead: picking one lets go of the other. */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export interface ReaderSelection {
  selectedId: string | null;
  select: (id: string | null) => void;
  /** Details asked for the step's window; `n` changes on every ask. */
  request: { id: string; n: number } | null;
  requestOpen: (id: string) => void;
  /** BP-06: the What you need row picked, by `needKey` ("harness:Claude Code"), or none. */
  pick: string | null;
  setPick: (key: string | null) => void;
  /** BP-07: the Map shows in place of the List. */
  mapShown: boolean;
  setMapShown: (shown: boolean) => void;
}

const Context = createContext<ReaderSelection | null>(null);

export function ReaderSelectionProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelected] = useState<string | null>(null);
  const [pick, setPicked] = useState<string | null>(null);
  const [mapShown, setMapShown] = useState(false);
  const [request, setRequest] = useState<{ id: string; n: number } | null>(null);
  const requestOpen = useCallback((id: string) => setRequest((before) => ({ id, n: (before?.n ?? 0) + 1 })), []);
  const select = useCallback((id: string | null) => {
    setSelected(id);
    if (id) setPicked(null);
  }, []);
  const setPick = useCallback((key: string | null) => {
    setPicked(key);
    if (key) setSelected(null);
  }, []);
  const value = useMemo(() => ({ selectedId, select, request, requestOpen, pick, setPick, mapShown, setMapShown }), [selectedId, select, request, requestOpen, pick, setPick, mapShown]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** The shared selection, or null where the List keeps its own. */
export const useSharedSelection = (): ReaderSelection | null => useContext(Context);

/** BP-06: whether a What you need row is lit: it is the row picked, or it is used by the step selected. */
export function rowLit(selection: Pick<ReaderSelection, "pick" | "selectedId"> | null, key: string, ids: readonly string[] | undefined): boolean {
  if (!selection) return false;
  return selection.pick === key || Boolean(selection.selectedId && ids?.includes(selection.selectedId));
}
