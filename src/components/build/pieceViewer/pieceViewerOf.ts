// pieceViewerOf: whether a piece of the build has a full screen viewer of its own, and which (VW-03, VW-04, VW-05). A step has the step
// viewer; everything else keeps its window.

import { liveLinkOf } from "@/lib/build/liveResult";
import { isOutputFile } from "@/lib/build/outputItems";

import type { StepViewerView } from "../stepViewer/stepViewerSource";

export type PieceViewerName = "output" | "result" | "code";

export function pieceViewerOf(view: Pick<StepViewerView, "made" | "results">, id: string): PieceViewerName | null {
  if (liveLinkOf(view.results.find((result) => result.id === id))) return "result";
  const step = view.made?.find((piece) => piece.entry.step.id === id)?.entry.step;
  if (!step) return null;
  return step.kind === "code" ? "code" : isOutputFile(step) ? "output" : null;
}
