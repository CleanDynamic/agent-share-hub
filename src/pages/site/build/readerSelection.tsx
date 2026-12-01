/* CS-02 — the build page's selected step, shared by the List (in the main column) and Details (in the side column).

   `StepsList` reads it when a provider stands above it (`DesktopBuild` at 1024 and up) and keeps its own state otherwise
   (the phone view, a tier with no Details, the tests). `requestOpen` is "Open Step 4" in Details: the List opens the
   step's window, the way a double click on the tile does. */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export interface ReaderSelection {
  selectedId: string | null;
  select: (id: string | null) => void;
  /** Details asked for the step's window; `n` changes on every ask. */
  request: { id: string; n: number } | null;
  requestOpen: (id: string) => void;
}

const Context = createContext<ReaderSelection | null>(null);

export function ReaderSelectionProvider({ children }: { children: ReactNode }) {
  const [selectedId, select] = useState<string | null>(null);
  const [request, setRequest] = useState<{ id: string; n: number } | null>(null);
  const requestOpen = useCallback((id: string) => setRequest((before) => ({ id, n: (before?.n ?? 0) + 1 })), []);
  const value = useMemo(() => ({ selectedId, select, request, requestOpen }), [selectedId, request, requestOpen]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** The shared selection, or null where the List keeps its own. */
export const useSharedSelection = (): ReaderSelection | null => useContext(Context);
