/* CN-02 H29: the reader's watch on one build, for the build's menu (CS-05). Read when the menu's Watch opens; a choice is
   written through `setWatch` and the read is refreshed. Until the CN-00 migration is applied the read answers none and the
   write does nothing (`watchStore.ts`), so the menu shows no level checked and nothing breaks.

   CN-03 H29: a step's watch the same way, at the step's address. One read per build serves the build and every piece of it. */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { buildPath } from "@/lib/build/addresses";
import { normalizeAddress } from "@/lib/relations/relations";

import { readWatches, setWatch } from "./watchStore";
import type { Watch, WatchLevel } from "./watches";

export const WATCH_FAILED = "Couldn't change the watch. Try again.";

/** The level at exactly this address (a build's, or a piece's), or null. Pure. */
export function levelAt(address: string, watches: readonly Watch[]): WatchLevel | null {
  const at = normalizeAddress(address);
  return watches.find((watch) => normalizeAddress(watch.address) === at)?.level ?? null;
}

/** The level at the build's own address, or null. Pure. */
export function buildLevelOf(slug: string, watches: readonly Watch[]): WatchLevel | null {
  return levelAt(buildPath(slug), watches);
}

export function useBuildWatch(slug: string, enabled: boolean): { level: WatchLevel | null; set: (level: WatchLevel) => void } {
  return useWatch(slug, buildPath(slug), enabled);
}

/** CN-03: the reader's watch at one address of the build `slug` (the build's own, or a step's). */
export function useWatch(slug: string, address: string, enabled: boolean): { level: WatchLevel | null; set: (level: WatchLevel) => void } {
  const queryClient = useQueryClient();
  const key = ["watches", slug] as const;
  const read = useQuery({ queryKey: key, queryFn: () => readWatches(slug), enabled: enabled && Boolean(slug), staleTime: 30_000, retry: false });
  const write = useMutation({
    mutationFn: (level: WatchLevel) => setWatch(address, level),
    onMutate: (level) => {
      const before = queryClient.getQueryData<Watch[]>(key);
      const rest = (before ?? []).filter((watch) => normalizeAddress(watch.address) !== normalizeAddress(address));
      queryClient.setQueryData<Watch[]>(key, [...rest, { address, level }]);
      return { before };
    },
    onError: (_error, _level, context) => {
      queryClient.setQueryData(key, context?.before);
      toast.error(WATCH_FAILED);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });
  return { level: levelAt(address, read.data ?? []), set: (level) => write.mutate(level) };
}
