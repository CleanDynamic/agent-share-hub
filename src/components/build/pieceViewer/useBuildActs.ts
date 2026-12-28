// useBuildActs: the build's own Rebuild and Save, and its counts, for a viewer opened on the build's result (VW-04).

import { useViewerActions, type ViewerActions } from "@/components/post/media/useViewerActions";
import { useEngagement } from "@/hooks/useEngagement";

import type { StepViewerSource } from "../stepViewer/stepViewerSource";

/** Null on a draft, and until the counts are read. */
export function useBuildActs({ build, engagement }: Pick<StepViewerSource, "build" | "engagement">, returnTo: HTMLElement | null): ViewerActions | null {
  const own = useEngagement(engagement || !build.published ? [] : [build.id]);
  const counts = engagement ?? (own.loaded ? { counts: own.counts[build.id], liked: own.liked.has(build.id), saved: own.saved.has(build.id) } : null);
  const about = { id: build.id, slug: build.slug, title: build.title ?? "" };
  return useViewerActions({ build: about, items: [], index: 0, srcByPath: new Map(), returnTo }, build.published && counts ? { build: about, items: [], srcByPath: new Map(), engagement: counts, rebuildCount: build.rebuildCount } : null);
}
