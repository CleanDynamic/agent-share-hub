/* CN-02 H29: the reader's watch on one build, for the build's menu (CS-05). Read when the menu's Watch opens; a choice is
   written through `setWatch` and the read is refreshed. Until the CN-00 migration is applied the read answers none and the
   write does nothing (`watchStore.ts`), so the menu shows no level checked and nothing breaks. */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { buildPath } from "@/lib/build/addresses";
import { normalizeAddress } from "@/lib/relations/relations";

import { readWatches, setWatch } from "./watchStore";
import type { Watch, WatchLevel } from "./watches";

export const WATCH_FAILED = "Couldn't change the watch. Try again.";

/** The level at the build's own address, or null. Pure. */
export function buildLevelOf(slug: string, watches: readonly Watch[]): WatchLevel | null {
  const path = normalizeAddress(buildPath(slug));
  return watches.find((watch) => normalizeAddress(watch.address) === path)?.level ?? null;
}

export function useBuildWatch(slug: string, enabled: boolean): { level: WatchLevel | null; set: (level: WatchLevel) => void } {
  const queryClient = useQueryClient();
  const key = ["watches", slug] as const;
  const read = useQuery({ queryKey: key, queryFn: () => readWatches(slug), enabled: enabled && Boolean(slug), staleTime: 30_000, retry: false });
  const write = useMutation({
    mutationFn: (level: WatchLevel) => setWatch(buildPath(slug), level),
    onMutate: (level) => {
      const before = queryClient.getQueryData<Watch[]>(key);
      const rest = (before ?? []).filter((watch) => normalizeAddress(watch.address) !== normalizeAddress(buildPath(slug)));
      queryClient.setQueryData<Watch[]>(key, [...rest, { address: buildPath(slug), level }]);
      return { before };
    },
    onError: (_error, _level, context) => {
      queryClient.setQueryData(key, context?.before);
      toast.error(WATCH_FAILED);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });
  return { level: buildLevelOf(slug, read.data ?? []), set: (level) => write.mutate(level) };
}
