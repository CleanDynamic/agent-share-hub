// useStepActions: what a step's pills do in the viewer, one set for the phone's block and the desktop's bar (ST-02 Part 2, ST-03).
//
// Each goes where the page's own goes: Edit to the composer at the step, Rebuild to `/rebuild/<slug>#node-<id>`, Save through the
// Library's hook, Copy the text the step's tile copies. Signed out, Save and Rebuild ask to sign in and come back to the step.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { useSayCopied } from "@/components/build/justCopied";
import { useAuth } from "@/contexts/AuthContext";
import { usePartCommentCounts } from "@/hooks/useBuildComments";
import { useSavedPieces } from "@/hooks/useSavedPieces";
import { buildPath, pieceHash } from "@/lib/build/addresses";
import type { StepViewerStep } from "@/lib/build/stepViewer";
import { DONE } from "@/lib/copy/copy";
import type { PieceCount } from "@/lib/social/work";
import { copyTextOf } from "@/pages/site/build/BuildSteps";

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
}

export function useStepActions(build: StepViewerBuild): StepActions {
  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const sayCopied = useSayCopied();
  const live = usePartCommentCounts(build.id, build.published).data;
  const saved = useSavedPieces(build.id, build.published);
  const builder = Boolean(user?.id && user.id === build.builderId);
  return useMemo<StepActions>(() => {
    const signIn = (to: string) => navigate(`/login?redirect=${encodeURIComponent(to)}`);
    const at = (id: string) => pieceHash({ kind: "node", id });
    return {
      counts: (item) => (live ? (live.node[item.id] ?? { comments: 0, suggestions: 0 }) : item.counts),
      builder,
      onEdit: (id) => navigate(`/compose/${build.id}?step=${encodeURIComponent(id)}`),
      onRebuild: (id) => {
        const to = `/rebuild/${build.slug}${at(id)}`;
        if (isLoggedIn) navigate(to);
        else signIn(to);
      },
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
    };
  }, [build.id, build.slug, builder, isLoggedIn, live, navigate, saved, sayCopied]);
}
