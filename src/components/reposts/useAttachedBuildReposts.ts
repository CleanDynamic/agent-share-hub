// RP-03: Repost on the build a post carries, where the post's card has that build's row (OpenBuilds, a space, the post's page).

import { useMemo } from "react";

import type { RepostAction } from "@/lib/reposts/live";

import type { RepostThing } from "./repostsContext";
import { useRepostActions } from "./useRepostActions";

export function useAttachedBuildReposts(builds: readonly { id: string; slug: string }[]): (buildId: string) => RepostAction | undefined {
  const key = builds.map((build) => `${build.id} ${build.slug}`).join("\n");
  const things = useMemo(() => builds.map((build): RepostThing => ({ target: { kind: "build", buildId: build.id }, slug: build.slug })), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const actionOf = useRepostActions(things);
  return (buildId) => actionOf({ kind: "build", buildId });
}
