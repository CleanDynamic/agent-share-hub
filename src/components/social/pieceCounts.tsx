/* CS-07: each piece's conversation count, handed down by the page that fetched it (`usePartCommentCounts`).

   A step's tile footer, a session's head, a part's head and a window's conversation head draw "3 comments · 1 suggestion", and nothing
   at zero. Where no page provides counts (the composer, the maps of other pages), `usePieceCountsLine` is null and nothing is drawn. */

import { createContext, useContext, type ReactNode } from "react";

import { countsLine, sumCounts, type PieceCounts } from "@/lib/social";

const Context = createContext<PieceCounts | null>(null);

export function PieceCountsProvider({ counts, children }: { counts: PieceCounts | null | undefined; children: ReactNode }) {
  return <Context.Provider value={counts ?? null}>{children}</Context.Provider>;
}

/** "3 comments · 1 suggestion" for a step (by its node id), a session or a part (by its key); null at zero or with no counts. */
export function usePieceCountsLine(kind: keyof PieceCounts, id: string | null | undefined): string | null {
  const counts = useContext(Context);
  return counts && id ? countsLine(counts[kind][id]) : null;
}

/** SW-03a P5: one line for a step's whole group: its own count and its tiles' added together. Null at zero or with no counts. */
export function usePieceGroupCountsLine(ids: readonly string[]): string | null {
  const counts = useContext(Context);
  return counts && ids.length > 0 ? countsLine(sumCounts(counts.node, ids)) : null;
}
