// BuildViewer: a build's viewers, on a step or a session, where the page has not drawn the build (ST-04 Part 3; RP-07 for a session): it
// reads the build once, through the read every piece of it on the page shares, then opens. A build that is not there to read, or no longer
// holds the thing, says so and opens nothing.

import { useEffect, useMemo } from "react";
import { toast } from "sonner";

import { PIECE_VIEW_COPY } from "@/components/build/PieceView";
import { allParts } from "@/components/build/PartWindow";
import { useBuildReader } from "@/components/build/useBuildReader";
import { readSessionsOf } from "@/lib/build/readSession";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";

import { STEP_VIEWER_COPY } from "../stepViewer/stepViewerCopy";
import type { StepViewerSource } from "../stepViewer/stepViewerSource";
import { BuildViewers, type ViewerStart } from "./BuildViewers";
import { SESSION_VIEWER_COPY } from "./sessionViewerCopy";

export function BuildViewer({ slug, start, returnTo, onClose }: { slug: string; start: ViewerStart; returnTo: HTMLElement | null; onClose: () => void }) {
  const { state, view, published, build, tree, making } = useBuildReader(slug);
  const there = useMemo(() => {
    if (!view) return false;
    if (start.kind === "session") return readSessionsOf(view).some((session) => session.key === start.key);
    const steps = [...view.steps, ...view.built.map((piece) => piece.entry), ...view.made.map((piece) => piece.entry)].map((entry) => entry.step);
    return start.kind === "result" || allParts(steps).some((step) => step.id === start.id);
  }, [view, start]);
  const source = useMemo<StepViewerSource | null>(() => {
    if (!view || !build || !tree || !published || !there) return null;
    return {
      build: {
        id: build.id,
        slug,
        title: build.title,
        builderId: build.builderId,
        published,
        rebuildCount: 0,
        by: build.builder ?? null,
        builder: build.builderId ? { id: build.builderId, handle: build.builder ?? null, name: build.builderName ?? null, avatarUrl: build.builderAvatar ?? null } : null,
      },
      tree,
      making: making ?? null,
      pieces: buildPieceDirectory({ steps: view.steps, groups: view.map.groups ?? [], making: view.making, build: { id: build.id, title: build.title, slug }, files: view.map.files, outputs: view.map.outputs, made: view.made, built: view.built, setup: view.setup }),
    };
  }, [view, build, tree, published, there, slug, making]);
  const none = state !== "loading" && !source;
  const session = start.kind === "session";
  useEffect(() => {
    if (!none) return;
    toast(state === "failed" ? (session ? SESSION_VIEWER_COPY.failed : STEP_VIEWER_COPY.failed) : session ? SESSION_VIEWER_COPY.gone : PIECE_VIEW_COPY.gone);
    onClose();
  }, [none, state, session, onClose]);
  return source && view ? <BuildViewers source={source} view={view} start={start} returnTo={returnTo} onClose={onClose} /> : null;
}

export default BuildViewer;
