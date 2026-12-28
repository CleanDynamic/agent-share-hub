// BuildOutputViewer: the output viewer on a comment's output, where all there is to go on is the build's address (VW-03 Part 1). It reads
// the build through the read every piece of it on the page shares. A build that is not there to read says so and opens nothing.

import { useEffect, useMemo } from "react";
import { toast } from "sonner";

import { useBuildReader } from "@/components/build/useBuildReader";
import type { BuildComment } from "@/lib/social/types";

import type { StepViewerSource } from "../stepViewer/stepViewerSource";
import { OutputViewer } from "./OutputViewer";
import { OUTPUT_VIEWER_COPY } from "./outputViewerCopy";

export function BuildOutputViewer({ slug, comment, returnTo, onClose }: { slug: string; comment: BuildComment; returnTo: HTMLElement | null; onClose: () => void }) {
  const { state, published, build, tree, making } = useBuildReader(slug);
  const source = useMemo<StepViewerSource | null>(
    () => (build && tree ? { build: { id: build.id, slug, title: build.title, builderId: build.builderId, published, rebuildCount: 0, by: build.builder ?? null }, tree, making: making ?? null, pieces: null } : null),
    [build, tree, slug, published, making],
  );
  const none = state !== "loading" && !source;
  useEffect(() => {
    if (!none) return;
    toast(state === "failed" ? OUTPUT_VIEWER_COPY.failed : OUTPUT_VIEWER_COPY.gone);
    onClose();
  }, [none, state, onClose]);
  return source ? <OutputViewer source={source} openId={comment.id} comment={comment} returnTo={returnTo} onClose={onClose} /> : null;
}

export default BuildOutputViewer;
