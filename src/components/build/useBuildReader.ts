/* CS-13b: a build read once for the pieces drawn from it. One read per build per page: every piece of one build shares the query,
   and the build page's own reads (the same keys) are reused, so a page that draws the build and pieces of it reads it once. */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { getBuildBySlug } from "@/lib/build/builds";
import { getMediaForBuild } from "@/lib/build/media";
import type { ReaderMedia } from "@/lib/build/readerSteps";
import type { Making } from "@/lib/build/making";
import type { NodeTree } from "@/lib/build/types";
import { asMaking } from "@/pages/site/build/buildModel";
import { readerViewOf, type ReaderBuildView } from "@/pages/site/build/readerView";

const STALE = 60_000;

export interface BuildReading {
  /** Read and found, and live (not a draft someone else may not read). */
  state: "loading" | "found" | "missing" | "failed";
  view: ReaderBuildView | null;
  published: boolean;
  build: { id: string; slug: string | null; title: string | null; builderId: string | null; /** The builder's handle. */ builder?: string | null; /** RP-03: their name and picture. */ builderName?: string | null; builderAvatar?: string | null } | null;
  /** ST-04: the build's own nodes and sessions, which the step viewer numbers and links. */
  tree?: readonly NodeTree[];
  making?: Making | null;
}

export function useBuildReader(slug: string | null | undefined, enabled = true): BuildReading {
  const on = enabled && Boolean(slug);
  const record = useQuery({ queryKey: ["build", "getBuildBySlug", slug], queryFn: () => getBuildBySlug(slug as string), enabled: on, staleTime: STALE, refetchOnWindowFocus: false, retry: false });
  const id = record.data?.build.id;
  const media = useQuery({ queryKey: ["build", "getMediaForBuild", id], queryFn: () => getMediaForBuild(id as string), enabled: on && Boolean(id), staleTime: STALE, refetchOnWindowFocus: false, retry: false });
  const data = record.data ?? null;
  const files = media.data;
  return useMemo<BuildReading>(() => {
    if (!on) return { state: "missing", view: null, published: false, build: null };
    if (record.isError || media.isError) return { state: "failed", view: null, published: false, build: null };
    if (record.isPending || (data && media.isPending)) return { state: "loading", view: null, published: false, build: null };
    if (!data) return { state: "missing", view: null, published: false, build: null };
    const map = new Map<string, ReaderMedia>((files ?? []).map((row) => [row.id, row]));
    return {
      state: "found",
      view: readerViewOf(data.build, data.tree, map),
      published: data.build.status !== "draft",
      build: { id: data.build.id, slug: data.build.slug ?? null, title: data.build.title ?? null, builderId: data.build.creator_id ?? null, builder: data.maker?.username ?? null, builderName: data.maker?.displayName ?? null, builderAvatar: data.maker?.avatarUrl ?? null },
      tree: data.tree,
      making: asMaking(data.build.making),
    };
  }, [on, data, files, record.isPending, record.isError, media.isError, media.isPending]);
}
