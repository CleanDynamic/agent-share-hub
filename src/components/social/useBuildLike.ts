// A build's Like, written once: the engagement row on a card and the picture viewer's Like both call this, so a like, its
// count and its refusal behave the same wherever they are pressed (PV-02).

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { updateEngagement } from "@/hooks/useEngagement";
import { finishAfterSignIn, useFinishAction } from "@/lib/auth/finishAction";
import { likeBuild, unlikeBuild, type EngagementCounts } from "@/lib/social";

type Pending = { liked?: boolean; likes?: number };

/**
 * What Like shows ahead of the database: set on a press, cleared when the list's own answer changes or the write fails.
 * `signIn` and `refused` come from `useSaveAndShare`, the build's other hook, so a 401 goes to sign-in either way.
 */
export function useBuildLike(build: { id: string }, counts: EngagementCounts | null, liked: boolean, signIn: () => void, refused: (error: unknown) => void) {
  const { isLoggedIn } = useAuth();
  const queryClient = useQueryClient();
  const [optimistic, setOptimistic] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const likes = counts?.likes ?? null;
  useEffect(() => setOptimistic(null), [liked, likes]);

  const shownLiked = optimistic?.liked ?? liked;
  const shownLikes = likes === null ? null : Math.max(0, likes + (optimistic?.likes ?? 0));

  const toggleLike = async () => {
    if (!isLoggedIn) {
      finishAfterSignIn("like", build.id);
      return signIn();
    }
    if (busy) return;
    const next = !shownLiked;
    setBusy(true);
    setOptimistic((current) => ({ ...current, liked: next, likes: (current?.likes ?? 0) + (next ? 1 : -1) }));
    try {
      await (next ? likeBuild(build.id) : unlikeBuild(build.id));
      updateEngagement(queryClient, build.id, { liked: next, likes: next ? 1 : -1 });
    } catch (error) {
      setOptimistic(null);
      refused(error);
    } finally {
      setBusy(false);
    }
  };

  /* CN-12: a Like pressed signed out is finished once this reader's own likes are in, so one they had given is not counted twice. */
  useFinishAction("like", build.id, isLoggedIn && counts !== null, () => {
    if (!shownLiked) void toggleLike();
  });

  return { liked: shownLiked, likes: shownLikes, toggleLike };
}
