/* CN-07: the other builds that hold each of a build's datasets, for "in 3 other builds" on the dataset's tile (the build page and
   the composer). A build with no dataset makes no request; a read that fails says nothing. */

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { datasetRefsOf, datasetUseCounts } from "@/lib/build/gallery";
import { galleryHref } from "@/lib/build/galleryParams";
import type { NodeTree } from "@/lib/build/types";

const NONE: ReadonlyMap<string, { count: number; to: string }> = new Map();

export function useDatasetUse(buildId: string | null | undefined, tree: readonly NodeTree[], enabled = true): ReadonlyMap<string, { count: number; to: string }> {
  const refs = useMemo(() => datasetRefsOf(tree), [tree]);
  const asked = [...new Set(refs.map((ref) => ref.dataset))].sort();
  const counts = useQuery({
    queryKey: ["build", "datasetUseCounts", buildId, asked],
    queryFn: () => datasetUseCounts(buildId as string, asked.map((dataset) => ({ id: dataset, dataset }))),
    enabled: enabled && Boolean(buildId) && asked.length > 0,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  return useMemo(() => {
    if (!counts.data || counts.data.size === 0) return NONE;
    return new Map(
      refs.flatMap((ref) => {
        const count = counts.data.get(ref.dataset) ?? 0;
        return count > 0 ? [[ref.id, { count, to: galleryHref({ dataset: ref.dataset }) }] as const] : [];
      }),
    );
  }, [refs, counts.data]);
}
