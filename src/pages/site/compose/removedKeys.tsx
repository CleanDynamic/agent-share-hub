/* CS-12: the keys the connector removed from each import, handed to the session heads of the draft that took them in.

   A session made from an import is keyed by the import's id. Where no page provides the counts (the build page, the maps), the hook is
   null and nothing is drawn. */

import { createContext, useContext, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { keysRemovedLine, readRemovedKeys } from "@/lib/build/imports";

const Context = createContext<Record<string, number> | null>(null);

export function RemovedKeysProvider({ buildId, children }: { buildId: string | null | undefined; children: ReactNode }) {
  const removed = useQuery({
    queryKey: ["build", "removedKeys", buildId],
    queryFn: () => readRemovedKeys(buildId as string),
    enabled: Boolean(buildId),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  return <Context.Provider value={removed.data ?? null}>{children}</Context.Provider>;
}

/** "1 key removed on import" for a session that came in with keys taken out; null otherwise. */
export function useRemovedKeysLine(sessionKey: string): string | null {
  const counts = useContext(Context);
  const n = counts?.[sessionKey] ?? 0;
  return n > 0 ? keysRemovedLine(n) : null;
}
