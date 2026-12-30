// pieceViewerOf: whether a piece of the build has a full screen viewer of its own, and which (VW-03, VW-04, VW-05, VW-07). A step has the step
// viewer; everything else keeps its window.

import { datasetItemOf } from "@/lib/build/datasetItem";
import { liveLinkOf } from "@/lib/build/liveResult";
import { isOutputFile } from "@/lib/build/outputItems";
import type { NodeTree } from "@/lib/build/types";

import type { StepViewerView } from "../stepViewer/stepViewerSource";

export type PieceViewerName = "output" | "result" | "code" | "dataset";

/** The same for anything that can be pressed in a build. A step has the step viewer, except a dataset with sample rows: its table. */
export function viewerInBuild(view: Pick<StepViewerView, "steps" | "made" | "results">, tree: readonly NodeTree[], id: string): PieceViewerName | null {
  const own = pieceViewerOf(view, tree, id);
  return own !== "dataset" && view.steps.some((entry) => entry.step.id === id) ? null : own;
}

export function pieceViewerOf(view: Pick<StepViewerView, "made" | "results">, tree: readonly NodeTree[], id: string): PieceViewerName | null {
  if (liveLinkOf(view.results.find((result) => result.id === id))) return "result";
  const step = view.made?.find((piece) => piece.entry.step.id === id)?.entry.step;
  // One with no sample rows to show, or whose builder kept them back, keeps its window.
  if (!step) return datasetItemOf(tree, id) ? "dataset" : null;
  return step.kind === "code" ? "code" : isOutputFile(step) ? "output" : null;
}
