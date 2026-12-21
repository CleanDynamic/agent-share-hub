/* CS-07: each piece's conversation count, handed down by the page that fetched it (`usePartCommentCounts`).

   A step's tile footer, a session's head, a part's head and a window's conversation head draw "3 comments · 1 suggestion", and nothing
   at zero. Where no page provides counts (the composer, the maps of other pages), `usePieceCountsLine` is null and nothing is drawn. */

import { createContext, useContext, type ReactNode } from "react";

import { countsLine, sumCounts, type PieceCount, type PieceCounts } from "@/lib/social";

const Context = createContext<PieceCounts | null>(null);

export function PieceCountsProvider({ counts, children }: { counts: PieceCounts | null | undefined; children: ReactNode }) {
  return <Context.Provider value={counts ?? null}>{children}</Context.Provider>;
}

/**
 * "3 comments · 1 suggestion" for a step (by its node id), a session or a part (by its key); null at zero or with no counts.
 * SW-03a P5: given a list of node ids (a step's whole group: its own and its tiles'), one line for them added together.
 */
export function usePieceCountsLine(kind: keyof PieceCounts, id: string | readonly string[] | null | undefined): string | null {
  const counts = useContext(Context);
  if (!counts || !id) return null;
  if (typeof id === "string") return countsLine(counts[kind][id]);
  return id.length > 0 ? countsLine(sumCounts(counts[kind], id)) : null;
}

/** CN-03: the same count as numbers, for a row that words its parts itself (a step's count row). Null at zero or with no counts. */
export function usePieceCount(kind: keyof PieceCounts, id: string | readonly string[] | null | undefined): PieceCount | null {
  const counts = useContext(Context);
  if (!counts || !id) return null;
  if (typeof id === "string") return counts[kind][id] ?? null;
  return id.length > 0 ? sumCounts(counts[kind], id) : null;
}
