// BuildStepViewer: the step viewer on a build the page has not drawn (ST-04 Part 3): it reads the build once, through the read every
// piece of it on the page shares, then opens. A build that is not there to read, or no longer holds the step, says so and opens nothing.

import { useEffect, useMemo } from "react";
import { toast } from "sonner";

import { PIECE_VIEW_COPY } from "@/components/build/PieceView";
import { allParts } from "@/components/build/PartWindow";
import { useBuildReader } from "@/components/build/useBuildReader";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";

import { StepViewer } from "./StepViewer";
import { STEP_VIEWER_COPY } from "./stepViewerCopy";
import type { StepViewerSource } from "./stepViewerSource";

export function BuildStepViewer({ slug, openId, returnTo, onClose }: { slug: string; openId: string; returnTo: HTMLElement | null; onClose: () => void }) {
  const { state, view, published, build, tree, making } = useBuildReader(slug);
  const there = useMemo(() => Boolean(view && allParts([...view.steps, ...(view.built ?? []).map((piece) => piece.entry), ...(view.made ?? []).map((piece) => piece.entry)].map((entry) => entry.step)).some((step) => step.id === openId)), [view, openId]);
  const source = useMemo<StepViewerSource | null>(() => {
    if (!view || !build || !tree || !published || !there) return null;
    return {
      build: { id: build.id, slug, title: build.title, builderId: build.builderId, published, rebuildCount: 0, by: build.builder ?? null },
      tree,
      making: making ?? null,
      pieces: buildPieceDirectory({ steps: view.steps, groups: view.map.groups ?? [], making: view.making, build: { id: build.id, title: build.title, slug }, files: view.map.files, outputs: view.map.outputs, made: view.made, built: view.built, setup: view.setup }),
    };
  }, [view, build, tree, published, there, slug, making]);
  const none = state !== "loading" && !source;
  useEffect(() => {
    if (!none) return;
    toast(state === "failed" ? STEP_VIEWER_COPY.failed : PIECE_VIEW_COPY.gone);
    onClose();
  }, [none, state, onClose]);
  return source && view ? <StepViewer source={source} view={view} openId={openId} returnTo={returnTo} onClose={onClose} /> : null;
}

export default BuildStepViewer;
