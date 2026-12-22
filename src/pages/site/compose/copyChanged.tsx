/* CN-09 H23: which of a draft's copied steps changed where they came from, for Details' head. With no provider nothing is said. */

import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";

import { ChangedSince } from "@/components/build/pieceParts";
import type { NodeTree } from "@/lib/build";
import { copiesIn, readCopyChanges, type CopyChange } from "@/lib/build/copyChanges";
import { WORK_COPY } from "@/lib/social/work";

const Context = createContext<ReadonlyMap<string, CopyChange> | null>(null);

/** Reads the draft's copies once per set of copies, never on a keystroke. */
export function CopyChangesProvider({ tree, buildId, parentBuildId, children }: { tree: readonly NodeTree[]; buildId: string | null; parentBuildId: string | null; children: ReactNode }) {
  const copies = useMemo(() => copiesIn(tree, buildId, parentBuildId), [tree, buildId, parentBuildId]);
  const read = useQuery({
    queryKey: ["build", "readCopyChanges", copies.map((copy) => copy.id).join(",")],
    queryFn: () => readCopyChanges(copies),
    enabled: copies.length > 0,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  return <Context.Provider value={read.data ?? null}>{children}</Context.Provider>;
}

/** "Changed since you added it · See Build the homepage now", under the head's line; nothing when the source is as it was. */
export function CopyChanged({ id }: { id: string | undefined }) {
  const change = useContext(Context)?.get(id ?? "");
  return change ? <ChangedSince words={WORK_COPY.changedSinceAdded} name={change.name} to={change.to} /> : null;
}

/** For the dev page and tests: the changes given, not read. */
export const CopyChangesGiven = Context.Provider;
