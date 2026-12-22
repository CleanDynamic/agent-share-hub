/* CN-05 H4: Home's Your threads: the topics and step threads the reader started or replied in that hold something new, newest first,
   five at most. PURE: what the two reads return, in; the rows, out. */

import { pieceAddress } from "@/lib/build/addresses";
import type { StepThread } from "@/lib/watch/stepThreads";
import type { ThreadRow } from "@/pages/site/openbuilds/yourThreads";

export const HOME_THREADS_MAX = 5;

export const HOME_THREADS_COPY = {
  title: "Your threads",
  fresh: (n: number) => `${n} new`,
} as const;

export interface HomeThreadRow {
  key: string;
  title: string;
  /** "Design systems · 2 new". */
  detail: string;
  /** The thread at the first reply the reader has not seen. */
  href: string;
}

const detail = (where: string | null, unseen: number): string => [where, HOME_THREADS_COPY.fresh(unseen)].filter(Boolean).join(" · ");

/**
 * The rows, or undefined while neither read can say what is unseen (before their migrations, or signed out): Home then keeps its
 * Requests for help. An empty list draws nothing.
 */
export function homeThreadRows(topics: readonly ThreadRow[] | null | undefined, steps: readonly StepThread[] | null | undefined): HomeThreadRow[] | undefined {
  if (!topics && !steps) return undefined;
  const rows = [
    ...(topics ?? []).filter((row) => row.unseen > 0 && (row.reason === "started" || row.reason === "replied")).map((row) => ({ key: `topic:${row.id}`, title: row.title, detail: detail(row.space, row.unseen), href: row.to, at: row.at })),
    ...(steps ?? []).map((row) => ({ key: row.address, title: row.step, detail: detail(row.build, row.unseen), href: pieceAddress(row.slug, { kind: "comment", id: row.firstUnseen }) ?? row.address, at: row.at })),
  ];
  return rows
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, HOME_THREADS_MAX)
    .map(({ at: _at, ...row }) => row);
}
