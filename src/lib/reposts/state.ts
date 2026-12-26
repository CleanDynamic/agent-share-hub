// RP-03: what each Repost button shows, for a page of things: one read, kept in the query cache.
// A press writes to it through show.ts.

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { useAuth } from "@/contexts/AuthContext";

import { repostState } from "./reads";
import { REPOST_STATE_KEY } from "./show";
import { targetKey, type RepostState, type RepostTarget } from "./types";

/** As for likes: not a ticker. */
const STALE_MS = 30_000;

export type States = Record<string, RepostState>;

/** Where each of these stands. Nothing for one the database hasn't answered yet, or while reposts aren't live. */
export function useRepostStates(targets: readonly RepostTarget[]): States {
  const { user } = useAuth();
  const joined = targets.map(targetKey).sort().join(" ");
  const keyed = useMemo(() => new Map(targets.map((target) => [targetKey(target), target])), [joined]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data } = useQuery<States | null>({
    queryKey: [...REPOST_STATE_KEY, user?.id ?? null, joined],
    queryFn: async () => {
      const found = await repostState([...keyed.values()]);
      return found && Object.fromEntries(found);
    },
    enabled: keyed.size > 0,
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
    // A list that grows keeps what it knew while it asks again.
    placeholderData: keepPreviousData,
  });
  return data ?? NONE;
}

const NONE: States = {};
