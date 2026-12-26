// useStepActions: what a step's pills do in the viewer, one set for the phone's block and the desktop's bar (ST-02 Part 2, ST-03).
//
// Each goes where the page's own goes: Edit to the composer at the step, Rebuild to `/rebuild/<slug>#node-<id>`, Save through the
// Library's hook, Copy the text the step's tile copies. Signed out, Save and Rebuild ask to sign in and come back to the step.
//
// RP-08: Repost opens its window on the step, while reposts are live. What the row has no room for is in the `...` beside the title.

import { useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { useSayCopied } from "@/components/build/justCopied";
import type { PieceActions } from "@/components/build/pieceActions";
import { useReposts, type RepostThing } from "@/components/reposts/repostsContext";
import { useRepostActions } from "@/components/reposts/useRepostActions";
import { useAuth } from "@/contexts/AuthContext";
import { usePartCommentCounts } from "@/hooks/useBuildComments";
import { useSavedPieces } from "@/hooks/useSavedPieces";
import { finishAfterSignIn } from "@/lib/auth/finishAction";
import { buildPath, pieceHash } from "@/lib/build/addresses";
import type { StepViewerStep } from "@/lib/build/stepViewer";
import { DONE } from "@/lib/copy/copy";
import { useRepostsLive, type RepostAction } from "@/lib/reposts/live";
import type { PieceCount } from "@/lib/social/work";
import { copyTextOf } from "@/pages/site/build/BuildSteps";
import { discussDraftFor } from "@/pages/site/openbuilds/sendPost";

import { STEP_MENU_ITEMS } from "./StepMenu";
import type { StepViewerBuild } from "./stepViewerSource";

export interface StepActions {
  counts: (item: StepViewerStep) => PieceCount;
  /** The builder's own build: Edit stands in the place of Suggest an edit. */
  builder: boolean;
  onEdit: (id: string) => void;
  onRebuild: (id: string) => void;
  onCopy: (item: StepViewerStep) => void;
  isSaved: (id: string) => boolean;
  onSave: (id: string) => void;
  /** RP-08: nothing while reposts aren't live. */
  repost: (id: string) => RepostAction | undefined;
  /** RP-08: what the `...` beside a step's title does; null on a draft, which has none. */
  menu: PieceActions | null;
}

const NO_THINGS: readonly RepostThing[] = [];

export function useStepActions(build: StepViewerBuild, steps: readonly string[]): StepActions {
  const { user, isLoggedIn } = useAuth();
  const reposts = useReposts();
  const live = useRepostsLive();
  const thingOf = useCallback((nodeId: string): RepostThing => ({ target: { kind: "step", buildId: build.id, nodeId }, slug: build.slug }), [build.id, build.slug]);
  const repostOf = useRepostActions(useMemo(() => (build.published ? steps.map(thingOf) : NO_THINGS), [build.published, steps, thingOf]));
  const navigate = useNavigate();
  const sayCopied = useSayCopied();
  const counted = usePartCommentCounts(build.id, build.published).data;
  const saved = useSavedPieces(build.id, build.published);
  const builder = Boolean(user?.id && user.id === build.builderId);
  return useMemo<StepActions>(() => {
    const signIn = (to: string) => navigate(`/login?redirect=${encodeURIComponent(to)}`);
    const at = (id: string) => pieceHash({ kind: "node", id });
    const onRebuild = (id: string) => {
      const to = `/rebuild/${build.slug}${at(id)}`;
      if (isLoggedIn) navigate(to);
      else signIn(to);
    };
    return {
      counts: (item) => (counted ? (counted.node[item.id] ?? { comments: 0, suggestions: 0 }) : item.counts),
      builder,
      onEdit: (id) => navigate(`/compose/${build.id}?step=${encodeURIComponent(id)}`),
      onRebuild,
      onCopy: (item) => {
        void navigator.clipboard?.writeText(copyTextOf(item.entry)).then(() => {
          toast(DONE.copied);
          // CN-12: the step's tile then offers "Share what you got".
          sayCopied(item.id);
        });
      },
      isSaved: (id) => saved?.isSaved("step", id) ?? false,
      onSave: (id) => {
        if (saved) saved.toggle("step", id);
        else if (!isLoggedIn) signIn(`${buildPath(build.slug)}${at(id)}`);
      },
      repost: (id) => (live && build.published ? repostOf(thingOf(id).target) : undefined),
      menu: build.published
        ? {
            only: STEP_MENU_ITEMS,
            build: { id: build.id, slug: build.slug, title: build.title },
            viewerIsBuilder: builder,
            rebuild: (_size, piece) => piece.id && onRebuild(piece.id),
            draft: (_size, piece) => (piece.id ? { kind: "published", buildId: build.id, nodeId: piece.id } : null),
            watch: isLoggedIn,
            // Start a post opens over the viewer, and closing it comes back to the step. Signed out, the build page opens it after signing in.
            discuss:
              reposts || !isLoggedIn
                ? (_size, piece) => {
                    if (!piece.id) return;
                    if (isLoggedIn) return reposts?.startPost(discussDraftFor({ buildId: build.id, piece: { size: "step", nodeId: piece.id } }));
                    finishAfterSignIn("discuss", build.id, piece.id);
                    signIn(`${buildPath(build.slug)}${at(piece.id)}`);
                  }
                : undefined,
          }
        : null,
    };
  }, [build.id, build.slug, build.title, build.published, builder, counted, isLoggedIn, live, navigate, repostOf, reposts, saved, sayCopied, thingOf]);
}
